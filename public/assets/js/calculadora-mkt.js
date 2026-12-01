(function (root) {
  'use strict';

  function fmtBRL(val) {
    if (val === null || val === undefined || !Number.isFinite(val)) return '—';
    return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function fmtPct(val) {
    if (val === null || val === undefined || !Number.isFinite(val)) return '—';
    return val.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  }

  function parseDecimal(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
    if (typeof raw !== 'string') return NaN;
    var s = raw.replace(/R\$/gi, '').replace(/%/g, '').replace(/\s+/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') !== -1) {
      s = s.replace(/\./g, '').replace(',', '.');
    }
    var n = parseFloat(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function getFeeBreakdown(platformId, price, opts) {
    var cfg = opts || {};

    if (platformId === 'shopee') {
      var campPct = cfg.shopeeCampaign ? 2.5 : 0.0;
      var cpfExtra = cfg.shopeeCpfHigh ? 3.0 : 0.0;
      var commPct = 20;
      var fixed = price < 9 ? Math.min(4.5, price / 2) : 4.5;
      var tierLabel = 'Até R$ 79,99';

      if (price >= 200) {
        commPct = 14;
        fixed = 26.0;
        tierLabel = 'R$ 200,00 ou mais';
      } else if (price >= 100) {
        commPct = 14;
        fixed = 20.0;
        tierLabel = 'R$ 100,00 a R$ 199,99';
      } else if (price >= 80) {
        commPct = 14;
        fixed = 16.0;
        tierLabel = 'R$ 80,00 a R$ 99,99';
      }

      fixed += cpfExtra;
      var totalPct = commPct + campPct;
      var commissionVal = price * (totalPct / 100);
      var totalFee = commissionVal + fixed;

      return {
        commissionPct: commPct,
        extraPct: campPct,
        totalPct: totalPct,
        commissionVal: commissionVal,
        fixedFee: fixed,
        totalFee: totalFee,
        tierLabel: tierLabel
      };
    }

    if (platformId === 'ml') {
      var mlRate = Number.isFinite(cfg.mlRate) ? cfg.mlRate : 12.0;
      var mlFixedUnder79 = cfg.mlFixedUnder79 !== false;
      var mlFixed = 0;
      if (mlFixedUnder79) {
        if (price < 19) mlFixed = 6.25;
        else if (price < 49) mlFixed = 6.65;
        else if (price < 79) mlFixed = 7.75;
      }
      var mlCommVal = price * (mlRate / 100);
      return {
        commissionPct: mlRate,
        extraPct: 0,
        totalPct: mlRate,
        commissionVal: mlCommVal,
        fixedFee: mlFixed,
        totalFee: mlCommVal + mlFixed,
        tierLabel: (cfg.mlMode === 'premium' ? 'Premium' : 'Clássico') + (mlFixed > 0 ? ' + Fixa < R$ 79' : '')
      };
    }

    if (platformId === 'tiktok') {
      var affPct = Math.max(0, Number(cfg.tiktokAffiliate) || 0);
      var shipFee = cfg.tiktokShippingProg ? Math.min(50.0, price * 0.06) : 0;
      var shipEffPct = price > 0 ? (shipFee / price) * 100 : 0;
      var ttCommPct = price < 50 ? 10 : 6;
      var ttFixed = price < 50 ? 4.0 : 6.0;
      var ttCommVal = price * ((ttCommPct + affPct) / 100) + shipFee;
      return {
        commissionPct: ttCommPct,
        extraPct: affPct + shipEffPct,
        totalPct: ttCommPct + affPct + shipEffPct,
        commissionVal: ttCommVal,
        fixedFee: ttFixed,
        totalFee: ttCommVal + ttFixed,
        tierLabel: price < 50 ? 'Abaixo de R$ 50,00' : 'R$ 50,00 ou mais'
      };
    }

    var sheinRate = Number.isFinite(cfg.sheinRate) ? cfg.sheinRate : 18.0;
    var sheinFixed = Math.max(0, Number(cfg.sheinFixed) || 0);
    var shCommVal = price * (sheinRate / 100);
    return {
      commissionPct: sheinRate,
      extraPct: 0,
      totalPct: sheinRate,
      commissionVal: shCommVal,
      fixedFee: sheinFixed,
      totalFee: shCommVal + sheinFixed,
      tierLabel: sheinRate === 20 ? 'Vestuário Feminino' : 'Outras Categorias'
    };
  }

  function getTiers(platformId, opts) {
    var cfg = opts || {};

    if (platformId === 'shopee') {
      var cpfExtra = cfg.shopeeCpfHigh ? 3.0 : 0.0;
      var camp = cfg.shopeeCampaign ? 0.025 : 0.0;
      return [
        { min: 0.01, max: 8.9999, pct: 0.20 + 0.50 + camp, fixed: cpfExtra },
        { min: 9.0, max: 79.9999, pct: 0.20 + camp, fixed: 4.5 + cpfExtra },
        { min: 80.0, max: 99.9999, pct: 0.14 + camp, fixed: 16.0 + cpfExtra },
        { min: 100.0, max: 199.9999, pct: 0.14 + camp, fixed: 20.0 + cpfExtra },
        { min: 200.0, max: Infinity, pct: 0.14 + camp, fixed: 26.0 + cpfExtra }
      ];
    }

    if (platformId === 'ml') {
      var pct = (Number.isFinite(cfg.mlRate) ? cfg.mlRate : 12.0) / 100;
      if (cfg.mlFixedUnder79 !== false) {
        return [
          { min: 0.01, max: 18.9999, pct: pct, fixed: 6.25 },
          { min: 19.0, max: 48.9999, pct: pct, fixed: 6.65 },
          { min: 49.0, max: 78.9999, pct: pct, fixed: 7.75 },
          { min: 79.0, max: Infinity, pct: pct, fixed: 0 }
        ];
      }
      return [{ min: 0.01, max: Infinity, pct: pct, fixed: 0 }];
    }

    if (platformId === 'tiktok') {
      var aff = Math.max(0, Number(cfg.tiktokAffiliate) || 0) / 100;
      var shipPct = cfg.tiktokShippingProg ? 0.06 : 0;
      if (cfg.tiktokShippingProg) {
        return [
          { min: 0.01, max: 49.9999, pct: 0.10 + aff + shipPct, fixed: 4.0 },
          { min: 50.0, max: 833.3333, pct: 0.06 + aff + shipPct, fixed: 6.0 },
          { min: 833.3334, max: Infinity, pct: 0.06 + aff, fixed: 6.0 + 50.0 }
        ];
      }
      return [
        { min: 0.01, max: 49.9999, pct: 0.10 + aff, fixed: 4.0 },
        { min: 50.0, max: Infinity, pct: 0.06 + aff, fixed: 6.0 }
      ];
    }

    var shPct = Math.max(0, Number.isFinite(cfg.sheinRate) ? cfg.sheinRate : 18.0) / 100;
    var shFix = Math.max(0, Number(cfg.sheinFixed) || 0);
    return [{ min: 0.01, max: Infinity, pct: shPct, fixed: shFix }];
  }

  function solvePrice(platformId, cost, marginPct, opts) {
    if (!Number.isFinite(cost) || cost <= 0) {
      return { feasible: false, reason: 'empty', price: 0 };
    }
    if (!Number.isFinite(marginPct) || marginPct < 0 || marginPct >= 80) {
      return { feasible: false, reason: 'margin', price: null };
    }

    var m = marginPct / 100;
    var tiers = getTiers(platformId, opts);
    var bestCandidate = null;

    for (var i = 0; i < tiers.length; i++) {
      var tier = tiers[i];
      var denom = 1 - tier.pct - m;
      if (denom <= 0.0001) continue;

      var rawP = (cost + tier.fixed) / denom;
      var candidateP = null;
      var adjusted = false;

      if (rawP >= tier.min && rawP <= tier.max) {
        candidateP = rawP;
      } else if (rawP < tier.min) {
        candidateP = tier.min;
        adjusted = true;
      }

      if (candidateP !== null) {
        var roundedP = Math.ceil(candidateP * 100) / 100;
        if (roundedP <= tier.max + 0.0001) {
          var bd = getFeeBreakdown(platformId, roundedP, opts);
          var profit = roundedP - cost - bd.totalFee;
          var actualM = roundedP > 0 ? (profit / roundedP) * 100 : 0;

          if (actualM >= marginPct - 0.15) {
            if (!bestCandidate || roundedP < bestCandidate.price) {
              bestCandidate = {
                feasible: true,
                price: roundedP,
                commissionPct: bd.commissionPct,
                extraPct: bd.extraPct,
                totalPct: bd.totalPct,
                commissionVal: bd.commissionVal,
                fixedFee: bd.fixedFee,
                totalFee: bd.totalFee,
                netReceive: roundedP - bd.totalFee,
                profit: profit,
                actualMarginPct: actualM,
                tierLabel: bd.tierLabel,
                bracketAdjusted: adjusted
              };
            }
          }
        }
      }
    }

    if (!bestCandidate) {
      return { feasible: false, reason: 'infeasible', price: null };
    }

    return bestCandidate;
  }

  function evaluateAtPrice(platformId, cost, price, opts) {
    var bd = getFeeBreakdown(platformId, price, opts);
    var profit = price - cost - bd.totalFee;
    var marginPct = price > 0 ? (profit / price) * 100 : 0;
    return {
      price: price,
      bd: bd,
      netReceive: price - bd.totalFee,
      profit: profit,
      marginPct: marginPct
    };
  }

  function getDegrauAlert(platformId, cost, marginPct, solved, opts) {
    if (platformId !== 'shopee' || !solved || !solved.feasible || !solved.price) return null;

    var at7990 = evaluateAtPrice('shopee', cost, 79.90, opts);
    var at8000 = evaluateAtPrice('shopee', cost, 80.00, opts);

    if (solved.price >= 80.00 && solved.price <= 96.00 && at7990.profit > 0) {
      var feeSaved = solved.totalFee - at7990.bd.totalFee;
      if (at7990.profit >= solved.profit - 0.01) {
        return {
          kind: 'sweetspot',
          title: '💡 Oportunidade no Degrau de R$ 80,00',
          message: 'Ajustando o anúncio para R$ 79,90, você economiza ' + fmtBRL(feeSaved) + ' em tarifas Shopee por venda e ainda lucra ' + fmtBRL(at7990.profit) + ' (' + fmtPct(at7990.marginPct) + ') cobrando menos que o preço calculado.'
        };
      }
      return {
        kind: 'cliff-jump',
        title: '⚠️ Alerta de Degrau: Zona Crítica acima de R$ 79,99',
        message: 'Para atingir ' + fmtPct(marginPct) + ' de margem, o preço precisou saltar para ' + fmtBRL(solved.price) + ' porque a partir de R$ 80,00 a taxa fixa sobe para ' + fmtBRL(at8000.bd.fixedFee) + '. Ajustando o preço para R$ 79,90, você economiza ' + fmtBRL(feeSaved) + ' em taxas Shopee por item (tarifa cai para ' + fmtBRL(at7990.bd.totalFee) + ') e mantém ' + fmtBRL(at7990.profit) + ' de lucro (' + fmtPct(at7990.marginPct) + ') — evitando a zona crítica de R$ 80,00 (onde sobrariam apenas ' + fmtBRL(at8000.profit) + ').'
      };
    }

    if (solved.price >= 70.00 && solved.price < 80.00) {
      var dropLoss = solved.profit - at8000.profit;
      if (dropLoss > 0.50) {
        return {
          kind: 'guard',
          title: '🛡️ Preço Protegido Abaixo do Degrau de R$ 80,00',
          message: 'Seu preço sugerido (' + fmtBRL(solved.price) + ') aproveita a taxa fixa reduzida (' + fmtBRL(solved.fixedFee) + '). Evite subir para R$ 80,00: ao cruzar esse degrau, a taxa fixa salta para ' + fmtBRL(at8000.bd.fixedFee) + ' e seu lucro cairia para ' + fmtBRL(at8000.profit) + '.'
        };
      }
    }

    var upperCliffs = [
      { min: 100.00, max: 112.00, below: 99.90, threshold: 100.00 },
      { min: 200.00, max: 218.00, below: 199.90, threshold: 200.00 }
    ];
    for (var i = 0; i < upperCliffs.length; i++) {
      var uc = upperCliffs[i];
      if (solved.price >= uc.min && solved.price <= uc.max) {
        var atBelow = evaluateAtPrice('shopee', cost, uc.below, opts);
        var upperSaved = solved.totalFee - atBelow.bd.totalFee;
        if (upperSaved > 2.50 && atBelow.profit > 0) {
          return {
            kind: 'upper-cliff',
            title: '💡 Atenção ao Degrau de ' + fmtBRL(uc.threshold),
            message: 'Seu preço cruzou ' + fmtBRL(uc.threshold) + '. Avalie testar ' + fmtBRL(uc.below) + ': você economiza ' + fmtBRL(upperSaved) + ' em taxas Shopee por venda e preserva ' + fmtBRL(atBelow.profit) + ' de lucro (' + fmtPct(atBelow.marginPct) + ').'
          };
        }
      }
    }

    return null;
  }

  var api = {
    fmtBRL: fmtBRL,
    fmtPct: fmtPct,
    parseDecimal: parseDecimal,
    getFeeBreakdown: getFeeBreakdown,
    solvePrice: solvePrice,
    evaluateAtPrice: evaluateAtPrice,
    getDegrauAlert: getDegrauAlert
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PMCalcEngine = api;
  }

  if (typeof document === 'undefined') return;

  // Vercel Web Analytics (apenas fora de localhost)
  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };
  try {
    var host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      var vaScript = document.createElement('script');
      vaScript.defer = true;
      vaScript.src = '/_vercel/insights/script.js';
      document.head.appendChild(vaScript);
    }
  } catch (e) {}

  function trackEvent(name, data) {
    try {
      if (typeof window.va === 'function') {
        window.va('event', { name: name, data: data || {} });
      }
    } catch (e) {}
  }

  // Captura de UTMs em localStorage (sem dados pessoais)
  try {
    var params = new URLSearchParams(window.location.search);
    var utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    var utmObj = {};
    var hasUtm = false;
    for (var uIdx = 0; uIdx < utmKeys.length; uIdx++) {
      var k = utmKeys[uIdx];
      var val = params.get(k);
      if (val) {
        val = val.trim().slice(0, 100);
        if (val) {
          utmObj[k] = val;
          hasUtm = true;
        }
      }
    }
    if (hasUtm) {
      utmObj.landing = window.location.pathname || '/calculadora-shopee';
      utmObj.ts = new Date().toISOString();
      var serialized = JSON.stringify(utmObj);
      window.localStorage.setItem('pm_utm_last', serialized);
      if (!window.localStorage.getItem('pm_utm_first')) {
        window.localStorage.setItem('pm_utm_first', serialized);
      }
    }
  } catch (e) {}

  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-cta]') : null;
    if (el) {
      trackEvent('cta_click', {
        position: el.getAttribute('data-cta') || 'unknown',
        page: window.location.pathname || '/'
      });
    }
  });

  var appEl = document.getElementById('calcApp');
  if (!appEl) return;

  var platformId = appEl.getAttribute('data-platform') || 'shopee';
  var costInput = document.getElementById('calcCost');
  var marginInput = document.getElementById('calcMargin');
  var presetBtns = document.querySelectorAll('[data-margin-preset]');
  var resPrice = document.getElementById('resPrice');
  var resTierBadge = document.getElementById('resTierBadge');
  var resTotalFee = document.getElementById('resTotalFee');
  var resFeeDetail = document.getElementById('resFeeDetail');
  var resNetReceive = document.getElementById('resNetReceive');
  var resProfit = document.getElementById('resProfit');
  var resMarginReal = document.getElementById('resMarginReal');
  var resErrorMsg = document.getElementById('resErrorMsg');
  var resMetrics = document.getElementById('resMetrics');
  var resDegrauBox = document.getElementById('resDegrauBox');
  var resDegrauTitle = document.getElementById('resDegrauTitle');
  var resDegrauText = document.getElementById('resDegrauText');
  var calcTracked = false;

  function syncPresetActive(marginVal) {
    for (var i = 0; i < presetBtns.length; i++) {
      var btn = presetBtns[i];
      var presetNum = Number(btn.getAttribute('data-margin-preset'));
      var isMatch = Number.isFinite(marginVal) && Math.abs(marginVal - presetNum) < 0.05;
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
      if (isMatch) btn.classList.add('is-active');
      else btn.classList.remove('is-active');
    }
  }

  function getSelectedOpts() {
    var campChecked = document.querySelector('input[name="calcCampaign"]:checked');
    var accChecked = document.querySelector('input[name="calcAccount"]:checked');
    return {
      shopeeCampaign: campChecked ? campChecked.value === '1' : false,
      shopeeCpfHigh: accChecked ? accChecked.value === 'cpf_high' : false
    };
  }

  function render(fromUser) {
    var cost = parseDecimal(costInput.value);
    var marginPct = parseDecimal(marginInput.value);
    var opts = getSelectedOpts();

    syncPresetActive(marginPct);

    if (fromUser && !calcTracked) {
      calcTracked = true;
      trackEvent('calc_mkt_used', { platform: platformId });
    }

    var solved = solvePrice(platformId, cost, marginPct, opts);

    if (!solved.feasible) {
      resMetrics.hidden = true;
      resDegrauBox.hidden = true;
      resErrorMsg.hidden = false;
      resPrice.textContent = '—';
      if (solved.reason === 'empty') {
        resTierBadge.textContent = 'Aguardando custo';
        resErrorMsg.textContent = 'Informe o custo do produto (maior que R$ 0,00) para calcular o preço ideal.';
      } else if (solved.reason === 'margin') {
        resTierBadge.textContent = 'Margem fora da faixa';
        resErrorMsg.textContent = 'Informe uma margem desejada entre 0% e 79%.';
      } else {
        resTierBadge.textContent = 'Combinação inviável';
        resErrorMsg.textContent = 'A soma de comissão Shopee + margem desejada atingiu ou superou 100%. Reduza a margem desejada.';
      }
      return;
    }

    resErrorMsg.hidden = true;
    resMetrics.hidden = false;
    resPrice.textContent = fmtBRL(solved.price);
    resTierBadge.textContent = solved.tierLabel;
    resTotalFee.textContent = fmtBRL(solved.totalFee);
    resFeeDetail.textContent =
      fmtPct(solved.totalPct) +
      ' (' + fmtBRL(solved.commissionVal) + ') + ' +
      fmtBRL(solved.fixedFee) + ' fixa';
    resNetReceive.textContent = fmtBRL(solved.netReceive);
    resProfit.textContent = fmtBRL(solved.profit);
    resMarginReal.textContent = fmtPct(solved.actualMarginPct) + ' sobre o preço';

    var degrau = getDegrauAlert(platformId, cost, marginPct, solved, opts);
    if (degrau) {
      resDegrauBox.hidden = false;
      resDegrauBox.setAttribute('data-kind', degrau.kind);
      resDegrauTitle.textContent = degrau.title;
      resDegrauText.textContent = degrau.message;
    } else {
      resDegrauBox.hidden = true;
      resDegrauTitle.textContent = '';
      resDegrauText.textContent = '';
    }
  }

  for (var pIdx = 0; pIdx < presetBtns.length; pIdx++) {
    presetBtns[pIdx].addEventListener('click', function (ev) {
      var val = ev.currentTarget.getAttribute('data-margin-preset');
      marginInput.value = val;
      render(true);
    });
  }

  costInput.addEventListener('input', function () { render(true); });
  marginInput.addEventListener('input', function () { render(true); });

  var radios = document.querySelectorAll('input[name="calcCampaign"], input[name="calcAccount"]');
  for (var rIdx = 0; rIdx < radios.length; rIdx++) {
    radios[rIdx].addEventListener('change', function () { render(true); });
  }

  render(false);
})(typeof window !== 'undefined' ? window : null);
