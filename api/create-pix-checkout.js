const { createClient } = require('@supabase/supabase-js');
const { resolvePlan } = require('./_plans');
const createSubscription = require('./create-subscription');

const resolveAppUrl = createSubscription.resolveAppUrl;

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
      items: [
        {
          id: `precificamkt-${plan.key}`,
          title: plan.reason,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: plan.amount
        }
      ],
      external_reference: `${user.id}:${plan.key}`,
      payer: {
        email: user.email
      },
      back_urls: {
        success: `${appUrl}/?checkout=return`,
        pending: `${appUrl}/?checkout=return`,
        failure: `${appUrl}/?checkout=return`
      },
      auto_return: 'approved',
      notification_url: `${appUrl}/api/webhook-mercadopago`,
      statement_descriptor: 'PRECIFICAMKT'
    };

    const mpResp = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const mpJson = await mpResp.json();
    if (!mpResp.ok || !mpJson.init_point) {
      console.error('Mercado Pago Checkout Pro error:', mpJson);
      return res.status(502).json({
        error: 'Nao foi possivel gerar o checkout Pix no Mercado Pago.',
        details: mpJson.message || null
      });
    }

    return res.status(200).json({
      init_point: mpJson.init_point,
      preference_id: mpJson.id,
      plan: plan.key
    });
  } catch (err) {
    console.error('create-pix-checkout error:', err);
    return res.status(500).json({ error: 'Erro interno ao criar checkout Pix.' });
  }
}

module.exports = handler;
