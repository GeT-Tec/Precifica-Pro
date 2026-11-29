const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

function verifyMercadoPagoSignature(req, dataId, secret) {
  if (!secret) return true; // Configure MP_WEBHOOK_SECRET em producao!
  const xSignature = req.headers['x-signature'];
  const xRequestId = req.headers['x-request-id'];
  if (!xSignature || !xRequestId || !dataId) return false;

  const parts = {};
  String(xSignature).split(',').forEach(part => {
    const [k, v] = part.split('=').map(s => s && s.trim());
    if (k && v) parts[k] = v;
  });

  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId};request-id:${xRequestId};ts:${parts.ts};`;
  const computed = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(parts.v1, 'utf8');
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

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const mpAccessToken = process.env.MP_ACCESS_TOKEN;
  const mpWebhookSecret = process.env.MP_WEBHOOK_SECRET || '';

  if (!supabaseUrl || !serviceRoleKey || !mpAccessToken) {
    return res.status(500).json({ error: 'Variaveis de ambiente ausentes.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const topic = body.type || body.topic || req.query.type || req.query.topic || '';
    const dataId = (body.data && body.data.id) || req.query['data.id'] || req.query.id || '';

    if (mpWebhookSecret && !verifyMercadoPagoSignature(req, dataId, mpWebhookSecret)) {
      return res.status(401).json({ error: 'Assinatura HMAC invalida.' });
    }

    // Processa eventos de assinatura (subscription_preapproval)
    if (!dataId || !String(topic).includes('preapproval')) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    // Sempre consulta o status real diretamente na API do Mercado Pago
    const mpResp = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` }
    });

    if (!mpResp.ok) {
      console.error('Falha ao consultar preapproval no MP:', mpResp.status);
      return res.status(502).json({ error: 'Falha ao consultar assinatura no Mercado Pago.' });
    }

    const preapproval = await mpResp.json();
    const userId = preapproval.external_reference;
    const mappedStatus = mapMpStatus(preapproval.status);

    if (!userId) {
      return res.status(200).json({ ok: true, note: 'Sem external_reference.' });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false }
    });

    const { error: updateErr } = await supabaseAdmin
      .from('user_profiles')
      .update({
        subscription_status: mappedStatus,
        mp_preapproval_id: String(preapproval.id || dataId),
        subscription_updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    if (updateErr) {
      console.error('Erro ao atualizar assinatura no Supabase:', updateErr);
      return res.status(500).json({ error: 'Erro ao atualizar perfil no banco.' });
    }

    return res.status(200).json({ ok: true, userId, subscription_status: mappedStatus });
  } catch (err) {
    console.error('webhook-mercadopago error:', err);
    return res.status(500).json({ error: 'Erro interno no webhook.' });
  }
};
