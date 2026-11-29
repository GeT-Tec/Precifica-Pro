module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
    planAmount: Number(process.env.MP_PLAN_AMOUNT || '29.90'),
    planReason: process.env.MP_PLAN_REASON || 'Assinatura PrecificaPro Pro (Mensal)'
  });
};
