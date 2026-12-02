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
    if (!solved || !solved.feasible || !solved.price) return null;

    if (platformId === 'ml') {
      var mlFixedOn = !opts || opts.mlFixedUnder79 !== false;
      if (mlFixedOn && solved.price >= 68.00 && solved.price < 79.00) {
        var at79 = evaluateAtPrice('ml', cost, 79.00, opts);
        if (at79.profit > solved.profit + 0.50) {
          return {
            kind: 'sweetspot',
            title: '💡 Oportunidade no Degrau de R$ 79,00',
            message: 'A partir de R$ 79,00 a taxa fixa por item (' + fmtBRL(solved.fixedFee) + ') cai para R$ 0,00. Testar R$ 79,00 eleva a sobra antes do frete para ' + fmtBRL(at79.profit) + ' (' + fmtPct(at79.marginPct) + ') — lembre-se de simular o custo do Frete Grátis obrigatório no app PrecificaMkt.'
          };
        }
      }
      if (mlFixedOn && solved.price >= 49.00 && solved.price <= 52.00) {
        var at4890 = evaluateAtPrice('ml', cost, 48.90, opts);
        if (at4890.profit > 0 && (solved.fixedFee - at4890.bd.fixedFee) >= 1.0) {
          return {
            kind: 'upper-cliff',
            title: '💡 Degrau de Taxa Fixa aos R$ 49,00',
            message: 'A partir de R$ 49,00 a taxa fixa sobe de R$ 6,65 para R$ 7,75. Em R$ 48,90 você economiza R$ 1,10 na tarifa fixa e mantém ' + fmtBRL(at4890.profit) + ' de lucro (' + fmtPct(at4890.marginPct) + ').'
          };
        }
      }
      return null;
    }

    if (platformId === 'tiktok') {
      if (solved.price >= 45.00 && solved.price < 50.00) {
        var at50 = evaluateAtPrice('tiktok', cost, 50.00, opts);
        if (at50.profit > solved.profit) {
          return {
            kind: 'sweetspot',
            title: '💡 Degrau de R$ 50,00 no TikTok Shop',
            message: 'A partir de R$ 50,00 a comissão base do TikTok Shop cai de 10% para 6% (+ R$ 6,00 fixos). Posicionando em R$ 50,00, seu lucro sobe para ' + fmtBRL(at50.profit) + ' (' + fmtPct(at50.marginPct) + ').'
          };
        }
      }
      return null;
    }

    if (platformId !== 'shopee') return null;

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

  // Captura de UTMs + atribuição orgânica em localStorage (sem dados pessoais)
  function safeTouchVal(v) {
    return typeof v === 'string' ? v.replace(/[\r\n<>]/g, ' ').trim().slice(0, 120) : '';
  }
  function inferOrganicSource(ref) {
    if (!ref) return 'direct';
    try {
      var host = (new URL(ref)).hostname.toLowerCase();
      if (host.indexOf('google.') !== -1) return 'google';
      if (host.indexOf('bing.') !== -1) return 'bing';
      if (host.indexOf('instagram.') !== -1) return 'instagram';
      if (host.indexOf('facebook.') !== -1 || host.indexOf('fb.') !== -1) return 'facebook';
      if (host.indexOf('tiktok.') !== -1) return 'tiktok';
      if (host.indexOf('youtube.') !== -1 || host.indexOf('youtu.be') !== -1) return 'youtube';
      return safeTouchVal(host) || 'referral';
    } catch (e) {
      return 'referral';
    }
  }
  try {
    var params = new URLSearchParams(window.location.search);
    var paidKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid', 'ttclid'];
    var touch = {};
    var hasPaid = false;
    for (var uIdx = 0; uIdx < paidKeys.length; uIdx++) {
      var k = paidKeys[uIdx];
      var val = safeTouchVal(params.get(k) || '');
      if (val) {
        touch[k] = val;
        hasPaid = true;
      }
    }
    var landingPath = safeTouchVal(window.location.pathname || '/calculadora-shopee') || '/calculadora-shopee';
    var existingFirst = window.localStorage.getItem('pm_utm_first');
    var existingLast = null;
    try {
      var rawLast = window.localStorage.getItem('pm_utm_last');
      existingLast = rawLast ? JSON.parse(rawLast) : null;
    } catch (e) {}

    var refStr = safeTouchVal(document.referrer || '');
    var sameHost = false;
    if (refStr) {
      try { sameHost = (new URL(refStr)).hostname === window.location.hostname; } catch (e) {}
    }

    if (hasPaid) {
      touch.type = 'paid';
      touch.landing = landingPath;
      touch.ts = new Date().toISOString();
      var serializedPaid = JSON.stringify(touch);
      window.localStorage.setItem('pm_utm_last', serializedPaid);
      if (!existingFirst) window.localStorage.setItem('pm_utm_first', serializedPaid);
    } else {
      var orgSrc = inferOrganicSource(sameHost ? '' : refStr);
      var orgTouch = {
        type: orgSrc === 'direct' ? 'direct' : 'organic',
        utm_source: orgSrc,
        utm_medium: orgSrc === 'direct' ? 'none' : 'seo',
        landing: landingPath,
        ts: new Date().toISOString()
      };
      if (refStr && !sameHost) orgTouch.referrer = refStr.slice(0, 120);
      var serializedOrg = JSON.stringify(orgTouch);
      if (!existingFirst) window.localStorage.setItem('pm_utm_first', serializedOrg);
      if (!existingLast || (existingLast.type !== 'paid' && !existingLast.utm_campaign)) {
        window.localStorage.setItem('pm_utm_last', serializedOrg);
      }
    }
  } catch (e) {}

  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-cta]') : null;
    if (!el) return;
    trackEvent('cta_click', {
      position: el.getAttribute('data-cta') || 'unknown',
      page: window.location.pathname || '/'
    });
    try {
      var href = el.getAttribute('href') || '';
      if (href.indexOf('signup=1') !== -1) {
        var q = new URL(href, window.location.origin).searchParams;
        var ctx = { ts: Date.now() };
        var m = q.get('mkt');
        var c = q.get('cost');
        if (m) ctx.mkt = m;
        if (c && Number(c) > 0) ctx.cost = Number(c);
        window.localStorage.setItem('pm_onboarding_ctx', JSON.stringify(ctx));
      }
    } catch (e) {}
  });

  var appEl = document.getElementById('calcApp');
  if (!appEl) return;

  var platformId = appEl.getAttribute('data-platform') || 'shopee';
  var platformName = appEl.getAttribute('data-platform-name') || 'Shopee';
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

  function clampPct(raw, fallback) {
    var n = parseDecimal(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(60, Math.max(0, n));
  }

  function getSelectedOpts() {
    if (platformId === 'ml') {
      var mlModeChecked = document.querySelector('input[name="mlMode"]:checked');
      var mlFixedChecked = document.querySelector('input[name="mlFixedUnder79"]:checked');
      var mlRateEl = document.getElementById('mlRateInput');
      var mlMode = mlModeChecked ? mlModeChecked.value : 'classico';
      var fallbackRate = mlMode === 'premium' ? 17 : 12;
      return {
        mlMode: mlMode,
        mlRate: mlRateEl ? clampPct(mlRateEl.value, fallbackRate) : fallbackRate,
        mlFixedUnder79: mlFixedChecked ? mlFixedChecked.value === '1' : true
      };
    }

    if (platformId === 'tiktok') {
      var shipChecked = document.querySelector('input[name="tiktokShipProg"]:checked');
      var affEl = document.getElementById('tiktokAffiliateInput');
      return {
        tiktokShippingProg: shipChecked ? shipChecked.value === '1' : false,
        tiktokAffiliate: affEl ? clampPct(affEl.value, 0) : 0
      };
    }

    if (platformId === 'shein') {
      var shCatChecked = document.querySelector('input[name="sheinCategory"]:checked');
      var shRateEl = document.getElementById('sheinRateInput');
      var fallbackSh = shCatChecked && shCatChecked.value === '20' ? 20 : 18;
      return {
        sheinRate: shRateEl ? clampPct(shRateEl.value, fallbackSh) : fallbackSh,
        sheinFixed: 0
      };
    }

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
        resErrorMsg.textContent = 'A soma de comissão ' + platformName + ' + margem desejada atingiu ou superou 100%. Reduza a margem desejada.';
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

    var ctaLinks = document.querySelectorAll('[data-cta]');
    var ctaHref = '/?signup=1&mkt=' + encodeURIComponent(platformId) + '&cost=' + encodeURIComponent(cost.toFixed(2));
    for (var cIdx = 0; cIdx < ctaLinks.length; cIdx++) {
      if (ctaLinks[cIdx].tagName === 'A') {
        ctaLinks[cIdx].setAttribute('href', ctaHref);
      }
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

  var mlRateInputEl = document.getElementById('mlRateInput');
  if (mlRateInputEl) {
    mlRateInputEl.addEventListener('input', function () { render(true); });
  }
  var tiktokAffiliateInputEl = document.getElementById('tiktokAffiliateInput');
  if (tiktokAffiliateInputEl) {
    tiktokAffiliateInputEl.addEventListener('input', function () { render(true); });
  }
  var sheinRateInputEl = document.getElementById('sheinRateInput');
  if (sheinRateInputEl) {
    sheinRateInputEl.addEventListener('input', function () { render(true); });
  }

  var mlModeRadios = document.querySelectorAll('input[name="mlMode"]');
  for (var mIdx = 0; mIdx < mlModeRadios.length; mIdx++) {
    mlModeRadios[mIdx].addEventListener('change', function (ev) {
      var defRate = ev.currentTarget.getAttribute('data-default-rate');
      if (mlRateInputEl && defRate) {
        mlRateInputEl.value = defRate;
      }
    });
  }

  var sheinCatRadios = document.querySelectorAll('input[name="sheinCategory"]');
  for (var sIdx = 0; sIdx < sheinCatRadios.length; sIdx++) {
    sheinCatRadios[sIdx].addEventListener('change', function (ev) {
      if (sheinRateInputEl) {
        sheinRateInputEl.value = ev.currentTarget.value;
      }
    });
  }

  var formRadios = document.querySelectorAll('#calcForm input[type="radio"]');
  for (var rIdx = 0; rIdx < formRadios.length; rIdx++) {
    formRadios[rIdx].addEventListener('change', function () { render(true); });
  }

  render(false);
})(typeof window !== 'undefined' ? window : null);
