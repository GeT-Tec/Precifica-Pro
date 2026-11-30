const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { resolvePlan } = require('./_plans');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_REPLAY_SKEW_SEC = 300;
const MP_FETCH_TIMEOUT_MS = 8000;
const PAYMENT_DURATION_DAYS = {
  monthly: 30,
  quarterly: 90,
  annual: 365
};

function verifyMercadoPagoSignature(req, dataId, secret, nowMs = Date.now()) {
  if (!secret) return false; // Fail-closed: MP_WEBHOOK_SECRET obrigatorio

  const xSignature = req.headers && req.headers['x-signature'];
  const xRequestId = req.headers && req.headers['x-request-id'];
  if (!xSignature || !xRequestId || !dataId) return false;

  const parts = {};
  String(xSignature).split(',').forEach(part => {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) return;
    const k = part.slice(0, eqIdx).trim();
    const v = part.slice(eqIdx + 1).trim();
    if (k && v) parts[k] = v;
  });

  if (!parts.ts || !parts.v1 || !/^\d{10,13}$/.test(parts.ts)) return false;

  const tsRaw = Number(parts.ts);
  const tsSec = tsRaw > 1e12 ? Math.floor(tsRaw / 1000) : tsRaw;
  const nowSec = Math.floor(nowMs / 1000);
  if (!Number.isFinite(tsSec) || Math.abs(nowSec - tsSec) > MAX_REPLAY_SKEW_SEC) {
    return false;
  }

  const normalizedId = String(dataId).trim().toLowerCase();
  const manifest = `id:${normalizedId};request-id:${String(xRequestId).trim()};ts:${parts.ts};`;
  const computed = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(String(parts.v1).toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function mapMpStatus(mpStatus) {
  switch (mpStatus) {
    case 'authorized':
      return 'active';
    case 'paused':
      return 'past_due';
    case 'cancelled':
      return 'canceled';
    default:
      return 'pending';
  }
}

function parseExternalReference(extRef) {
  if (!extRef || typeof extRef !== 'string') return { userId: null, planKey: null };
  const [rawUid, rawPlan] = extRef.split(':');
  const userId = rawUid && UUID_RE.test(rawUid.trim()) ? rawUid.trim() : null;
  const planKey = rawPlan ? rawPlan.trim().toLowerCase() : null;
  return { userId, planKey };
}

function inferPlanFromPreapproval(planKeyHint, preapproval) {
  const fromHint = planKeyHint ? resolvePlan(planKeyHint) : null;
  if (fromHint) return fromHint;

  const freq = Number(preapproval && preapproval.auto_recurring && preapproval.auto_recurring.frequency);
  if (freq === 3) return resolvePlan('quarterly');
  if (freq === 12) return resolvePlan('annual');
  return resolvePlan('monthly');
}

function computeExpiresAt(preapproval, plan) {
  const nextPayRaw = preapproval && preapproval.next_payment_date;
  if (nextPayRaw) {
    const nextPayMs = Date.parse(nextPayRaw);
    if (!Number.isNaN(nextPayMs) && nextPayMs > Date.now()) {
      return new Date(nextPayMs + 2 * 86400e3).toISOString();
    }
  }
  return new Date(Date.now() + plan.durationDays * 86400e3).toISOString();
}

function computePaymentExpiresAt(currentExpiresAt, planKey, nowMs = Date.now()) {
  const days = PAYMENT_DURATION_DAYS[planKey] || PAYMENT_DURATION_DAYS.monthly;
  const parsedCurrent = currentExpiresAt ? Date.parse(currentExpiresAt) : NaN;
  const baseMs = Number.isFinite(parsedCurrent) && parsedCurrent > nowMs ? parsedCurrent : nowMs;
  return new Date(baseMs + days * 86400e3).toISOString();
}

async function handlePaymentRevocation(res, dataId, payment, env) {
  const supabaseAdmin = createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false }
  });

  const payRef = `pay_${String(payment.id || dataId)}`;
  const { userId } = parseExternalReference(payment.external_reference);
  let profile = null;
  let fetchErr = null;

  if (userId) {
    ({ data: profile, error: fetchErr } = await supabaseAdmin
      .from('user_profiles')
      .select('id, role, is_master, subscription_status, mp_preapproval_id')
      .eq('id', userId)
      .maybeSingle());
  } else {
    ({ data: profile, error: fetchErr } = await supabaseAdmin
      .from('user_profiles')
      .select('id, role, is_master, subscription_status, mp_preapproval_id')
      .eq('mp_preapproval_id', payRef)
      .maybeSingle());

    if (!fetchErr && !profile && payment.preapproval_id) {
      ({ data: profile, error: fetchErr } = await supabaseAdmin
        .from('user_profiles')
        .select('id, role, is_master, subscription_status, mp_preapproval_id')
        .eq('mp_preapproval_id', String(payment.preapproval_id))
        .maybeSingle());
    }
  }

  if (fetchErr) {
    console.error('Erro ao consultar perfil para revogacao no Supabase:', fetchErr);
    return res.status(500).json({ error: 'Erro ao consultar perfil no banco.' });
  }

  if (!profile || profile.is_master === true || profile.role === 'admin') {
    return res.status(200).json({ ok: true, ignored: true });
  }

  // Evita que estorno de pagamento antigo revogue assinatura Pix mais recente (chargeback sempre revoga)
  if (
    payment.status === 'refunded' &&
    profile.mp_preapproval_id &&
    String(profile.mp_preapproval_id).startsWith('pay_') &&
    profile.mp_preapproval_id !== payRef
  ) {
    return res.status(200).json({ ok: true, ignored: true, reason: 'stale_payment' });
  }

  const nowIso = new Date().toISOString();
  const { error: updateErr } = await supabaseAdmin
    .from('user_profiles')
    .update({
      subscription_status: 'canceled',
      plan_type: 'none',
      access_exempt: false,
      expires_at: nowIso,
      subscription_updated_at: nowIso
    })
    .eq('id', profile.id);

  if (updateErr) {
    console.error('Erro ao revogar assinatura estornada no Supabase:', updateErr);
    return res.status(500).json({ error: 'Erro ao atualizar perfil no banco.' });
  }

  return res.status(200).json({ ok: true, revoked: true, reason: payment.status });
}

async function handlePaymentEvent(res, dataId, env) {
  const mpResp = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
    headers: { Authorization: `Bearer ${env.mpAccessToken}` },
    signal: AbortSignal.timeout(MP_FETCH_TIMEOUT_MS)
  });

  if (!mpResp.ok) {
    console.error('Falha ao consultar pagamento no MP:', mpResp.status);
    return res.status(502).json({ error: 'Falha ao consultar pagamento no Mercado Pago.' });
  }

  const payment = await mpResp.json();
  if (payment.status === 'refunded' || payment.status === 'charged_back') {
    return await handlePaymentRevocation(res, dataId, payment, env);
  }

  if (payment.status !== 'approved') {
    return res.status(200).json({ ok: true, ignored: true });
  }

  const { userId, planKey } = parseExternalReference(payment.external_reference);
  const plan = planKey ? resolvePlan(planKey) : null;
  if (!userId || !plan) {
    return res.status(200).json({ ok: true, ignored: true });
  }

  const paid = Number(payment.transaction_amount);
  if (
    !Number.isFinite(paid) ||
    paid < plan.amount - 0.01 ||
    (payment.currency_id && payment.currency_id !== 'BRL')
  ) {
    console.error('Divergencia de valor no pagamento MP', {
      paid,
      expected: plan.amount,
      currency: payment.currency_id,
      plan: plan.key
    });
    return res.status(200).json({ ok: true });
  }

  const supabaseAdmin = createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false }
  });

  const { data: profile, error: fetchErr } = await supabaseAdmin
    .from('user_profiles')
    .select('expires_at, mp_preapproval_id')
    .eq('id', userId)
    .maybeSingle();

  if (fetchErr) {
    console.error('Erro ao consultar perfil no Supabase:', fetchErr);
    return res.status(500).json({ error: 'Erro ao consultar perfil no banco.' });
  }
  if (!profile) {
    return res.status(200).json({ ok: true, ignored: true });
  }

  const payRef = `pay_${String(payment.id || dataId)}`;
  if (profile.mp_preapproval_id === payRef) {
    return res.status(200).json({ ok: true, duplicate: true });
  }

  const nowIso = new Date().toISOString();
  const { error: updateErr } = await supabaseAdmin
    .from('user_profiles')
    .update({
      subscription_status: 'active',
      plan_type: plan.key,
      access_exempt: false,
      mp_preapproval_id: payRef,
      expires_at: computePaymentExpiresAt(profile.expires_at, plan.key),
      subscription_updated_at: nowIso
    })
    .eq('id', userId);

  if (updateErr) {
    console.error('Erro ao atualizar assinatura via Pix no Supabase:', updateErr);
    return res.status(500).json({ error: 'Erro ao atualizar perfil no banco.' });
  }

  return res.status(200).json({ ok: true });
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const mpAccessToken = process.env.MP_ACCESS_TOKEN;
  const mpWebhookSecret = process.env.MP_WEBHOOK_SECRET;

  if (!supabaseUrl || !serviceRoleKey || !mpAccessToken || !mpWebhookSecret) {
    return res.status(500).json({ error: 'Variaveis de ambiente obrigatorias ausentes.' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (err) {
    return res.status(400).json({ error: 'Payload JSON invalido.' });
  }

  try {
    const topic = body.type || body.topic || (req.query && (req.query.type || req.query.topic)) || '';
    const dataId = (body.data && body.data.id) || (req.query && (req.query['data.id'] || req.query.id)) || '';

    if (!verifyMercadoPagoSignature(req, dataId, mpWebhookSecret)) {
      return res.status(401).json({ error: 'Assinatura HMAC invalida ou expirada.' });
    }

    const topicStr = String(topic).toLowerCase();
    if (!dataId) {
      return res.status(200).json({ ok: true, ignored: true });
    }
    if (topicStr === 'payment') {
      return await handlePaymentEvent(res, dataId, { supabaseUrl, serviceRoleKey, mpAccessToken });
    }
    if (!topicStr.includes('preapproval')) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    // Sempre consulta o status real diretamente na API do Mercado Pago
    const mpResp = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` },
      signal: AbortSignal.timeout(MP_FETCH_TIMEOUT_MS)
    });

    if (!mpResp.ok) {
      console.error('Falha ao consultar preapproval no MP:', mpResp.status);
      return res.status(502).json({ error: 'Falha ao consultar assinatura no Mercado Pago.' });
    }

    const preapproval = await mpResp.json();
    const { userId, planKey } = parseExternalReference(preapproval.external_reference);
    if (!userId) {
      return res.status(200).json({ ok: true });
    }

    const mappedStatus = mapMpStatus(preapproval.status);
    const plan = inferPlanFromPreapproval(planKey, preapproval);
    const nowIso = new Date().toISOString();

    const updatePayload = {
      subscription_status: mappedStatus,
      mp_preapproval_id: String(preapproval.id || dataId),
      subscription_updated_at: nowIso
    };

    if (mappedStatus === 'active') {
      const paidAmount = Number(preapproval.auto_recurring && preapproval.auto_recurring.transaction_amount);
      if (Number.isFinite(paidAmount) && paidAmount < plan.amount - 0.01) {
        console.error('Divergencia de valor na assinatura MP:', { paidAmount, expected: plan.amount, plan: plan.key });
        return res.status(200).json({ ok: true });
      }
      updatePayload.plan_type = plan.key;
      updatePayload.expires_at = computeExpiresAt(preapproval, plan);
      updatePayload.access_exempt = false;
    } else if (mappedStatus === 'canceled') {
      updatePayload.plan_type = 'none';
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false }
    });

    const { error: updateErr } = await supabaseAdmin
      .from('user_profiles')
      .update(updatePayload)
      .eq('id', userId);

    if (updateErr) {
      console.error('Erro ao atualizar assinatura no Supabase:', updateErr);
      return res.status(500).json({ error: 'Erro ao atualizar perfil no banco.' });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('webhook-mercadopago error:', err);
    return res.status(500).json({ error: 'Erro interno no webhook.' });
  }
}

handler.verifyMercadoPagoSignature = verifyMercadoPagoSignature;
handler.parseExternalReference = parseExternalReference;
handler.computePaymentExpiresAt = computePaymentExpiresAt;
module.exports = handler;
