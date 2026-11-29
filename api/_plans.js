function parsePositiveAmount(raw, fallback) {
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? Number(num.toFixed(2)) : fallback;
}

function getPlansCatalog() {
  return {
    monthly: {
      key: 'monthly',
      label: 'Mensal',
      amount: parsePositiveAmount(process.env.MP_PLAN_MONTHLY ?? process.env.MP_PLAN_AMOUNT, 29.90),
      reason: process.env.MP_PLAN_REASON_MONTHLY || process.env.MP_PLAN_REASON || 'Assinatura PrecificaMkt Pro (Mensal)',
      frequency: 1,
      frequencyType: 'months',
      durationDays: 32
    },
    quarterly: {
      key: 'quarterly',
      label: 'Trimestral',
      amount: parsePositiveAmount(process.env.MP_PLAN_QUARTERLY, 79.90),
      reason: process.env.MP_PLAN_REASON_QUARTERLY || 'Assinatura PrecificaMkt Pro (Trimestral)',
      frequency: 3,
      frequencyType: 'months',
      durationDays: 93
    },
    annual: {
      key: 'annual',
      label: 'Anual',
      amount: parsePositiveAmount(process.env.MP_PLAN_ANNUAL, 269.90),
      reason: process.env.MP_PLAN_REASON_ANNUAL || 'Assinatura PrecificaMkt Pro (Anual)',
      frequency: 12,
      frequencyType: 'months',
      durationDays: 368
    }
  };
}

function resolvePlan(planKey) {
  if (typeof planKey !== 'string') return null;
  const normalized = planKey.trim().toLowerCase();
  const catalog = getPlansCatalog();
  if (!Object.prototype.hasOwnProperty.call(catalog, normalized)) return null;
  return catalog[normalized];
}

module.exports = {
  getPlansCatalog,
  resolvePlan
};
