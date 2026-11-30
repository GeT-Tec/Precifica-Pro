const { createClient } = require('@supabase/supabase-js');
const { resolvePlan } = require('./_plans');

function isValidAppUrl(candidate, isProduction) {
  if (!candidate) return false;
  try {
    const parsed = new URL(candidate);
    if (isProduction) {
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return false;
      return true;
    }
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch (err) {
    return false;
  }
}

function resolveAppUrl() {
  const isProduction = process.env.VERCEL_ENV === 'production';
  const raw = String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (isValidAppUrl(raw, isProduction)) {
    return raw;
  }

  const prodHost = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  if (prodHost) {
    const fallback = `https://${prodHost}`;
    if (isValidAppUrl(fallback, isProduction)) {
      return fallback;
    }
  }

  return '';
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  const mpAccessToken = process.env.MP_ACCESS_TOKEN;
  const appUrl = resolveAppUrl();

  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ error: 'Variaveis de ambiente do Supabase nao configuradas no servidor.' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (err) {
    return res.status(400).json({ error: 'Corpo da requisicao invalido.' });
  }

  const requestedPlanKey = body && body.plan ? String(body.plan) : 'monthly';
  const plan = resolvePlan(requestedPlanKey);
  if (!plan) {
    return res.status(400).json({ error: 'Plano selecionado invalido.' });
  }

  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Token de autenticacao ausente.' });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData || !userData.user) {
      return res.status(401).json({ error: 'Sessao invalida ou expirada.' });
    }

    if (!mpAccessToken || !appUrl) {
      return res.status(500).json({ error: 'Variaveis de ambiente de pagamento nao configuradas no servidor.' });
    }

    const user = userData.user;
    const payload = {
      reason: plan.reason,
      external_reference: `${user.id}:${plan.key}`,
      payer_email: user.email,
      auto_recurring: {
        frequency: plan.frequency,
        frequency_type: plan.frequencyType,
        transaction_amount: plan.amount,
        currency_id: 'BRL'
      },
      back_url: `${appUrl}/?checkout=return`,
      status: 'pending'
    };

    const mpResp = await fetch('https://api.mercadopago.com/preapproval', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const mpJson = await mpResp.json();
    if (!mpResp.ok || !mpJson.init_point) {
      console.error('Mercado Pago error:', mpJson);
      return res.status(502).json({
        error: 'Nao foi possivel gerar o link de assinatura no Mercado Pago.',
        details: mpJson.message || null
      });
    }

    return res.status(200).json({
      init_point: mpJson.init_point,
      preapproval_id: mpJson.id,
      plan: plan.key
    });
  } catch (err) {
    console.error('create-subscription error:', err);
    return res.status(500).json({ error: 'Erro interno ao criar assinatura.' });
  }
}

handler.resolveAppUrl = resolveAppUrl;
module.exports = handler;
