const { createClient } = require('@supabase/supabase-js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  const mpAccessToken = process.env.MP_ACCESS_TOKEN;
  const appUrl = (process.env.APP_URL || '').replace(/\/$/, '');
  const planAmount = Number(process.env.MP_PLAN_AMOUNT || '29.90');
  const planReason = process.env.MP_PLAN_REASON || 'Assinatura PrecificaPro Pro (Mensal)';

  if (!supabaseUrl || !supabaseAnonKey || !mpAccessToken || !appUrl) {
    return res.status(500).json({ error: 'Variaveis de ambiente nao configuradas no servidor.' });
  }

  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!token) {
      return res.status(401).json({ error: 'Token de autenticacao ausente.' });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData || !userData.user) {
      return res.status(401).json({ error: 'Sessao invalida ou expirada.' });
    }

    const user = userData.user;
    const payload = {
      reason: planReason,
      external_reference: user.id,
      payer_email: user.email,
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        transaction_amount: planAmount,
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
      preapproval_id: mpJson.id
    });
  } catch (err) {
    console.error('create-subscription error:', err);
    return res.status(500).json({ error: 'Erro interno ao criar assinatura.' });
  }
};
