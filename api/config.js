const { getPlansCatalog } = require('./_plans');

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const catalog = getPlansCatalog();
  const plans = {};
  for (const [key, plan] of Object.entries(catalog)) {
    plans[key] = {
      key: plan.key,
      label: plan.label,
      amount: plan.amount,
      reason: plan.reason,
      frequency: plan.frequency,
      frequencyType: plan.frequencyType
    };
  }

  return res.status(200).json({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
    serverNow: new Date().toISOString(),
    planAmount: plans.monthly.amount,
    planReason: plans.monthly.reason,
    plans
  });
};
