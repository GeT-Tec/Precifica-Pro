'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const CSS_PATH = path.join(PUBLIC_DIR, 'assets', 'css', 'calculadora-mkt.css');

const { CALCULADORAS_MARKETPLACES } = require(path.join(ROOT_DIR, 'data', 'calculadoras-marketplaces.js'));
const engine = require(path.join(PUBLIC_DIR, 'assets', 'js', 'calculadora-mkt.js'));

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

function buildFooterCalcLinks(currentSlug) {
  const items = [
    '<li><a href="/comecar">Visão Geral · 4 Marketplaces</a></li>'
  ];

  for (const key of Object.keys(CALCULADORAS_MARKETPLACES)) {
    const cfg = CALCULADORAS_MARKETPLACES[key];
    if (cfg.published) {
      const currentAttr = cfg.slug === currentSlug ? ' aria-current="page"' : '';
      items.push(`<li><a href="/${esc(cfg.slug)}"${currentAttr}>${esc(cfg.footerLabel)}</a></li>`);
    } else {
      items.push(`<li><span class="footer-soon">${esc(cfg.footerLabel)} (em breve)</span></li>`);
    }
  }

  return items.join('\n            ');
}

function buildPlatformControlsHtml(cfg) {
  const defaults = cfg.defaults || {};
  const includedHtml = cfg.includedNote
    ? `<div class="included-pill" style="margin-bottom:14px;">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" style="flex-shrink:0;margin-top:1px;"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>
              <span>${esc(cfg.includedNote)}</span>
            </div>`
    : '';

  if (cfg.platformId === 'ml') {
    const isPremium = defaults.mlMode === 'premium';
    const rateVal = Number.isFinite(defaults.mlRate) ? defaults.mlRate : (isPremium ? 17 : 12);
    const fixedUnder79 = defaults.mlFixedUnder79 !== false;
    return `${includedHtml}
            <fieldset class="choice-group">
              <legend>Modalidade do Anúncio</legend>
              <div class="choice-grid cols-2">
                <div class="choice-opt">
                  <input type="radio" name="mlMode" id="mlModeClassico" value="classico" data-default-rate="12"${isPremium ? '' : ' checked'} />
                  <label for="mlModeClassico">
                    <strong>Anúncio Clássico</strong>
                    <span>10% a 14% (sem 12x s/ juros)</span>
                  </label>
                </div>
                <div class="choice-opt">
                  <input type="radio" name="mlMode" id="mlModePremium" value="premium" data-default-rate="17"${isPremium ? ' checked' : ''} />
                  <label for="mlModePremium">
                    <strong>Anúncio Premium</strong>
                    <span>15% a 19% (até 12x s/ juros)</span>
                  </label>
                </div>
              </div>
            </fieldset>

            <div class="field-block">
              <label class="field-label" for="mlRateInput">Alíquota da Categoria (%)</label>
              <div class="input-wrap">
                <input id="mlRateInput" class="text-input has-suffix tabular" type="text" inputmode="decimal" value="${esc(String(rateVal))}" autocomplete="off" />
                <span class="input-suffix" aria-hidden="true">%</span>
              </div>
            </div>

            <fieldset class="choice-group">
              <legend>Taxa Fixa abaixo de R$ 79,00</legend>
              <div class="choice-grid cols-2">
                <div class="choice-opt">
                  <input type="radio" name="mlFixedUnder79" id="mlFixedYes" value="1"${fixedUnder79 ? ' checked' : ''} />
                  <label for="mlFixedYes">
                    <strong>Aplicar regra padrão</strong>
                    <span>R$ 6,25 / R$ 6,65 / R$ 7,75</span>
                  </label>
                </div>
                <div class="choice-opt">
                  <input type="radio" name="mlFixedUnder79" id="mlFixedNo" value="0"${fixedUnder79 ? '' : ' checked'} />
                  <label for="mlFixedNo">
                    <strong>Sem taxa fixa</strong>
                    <span>Isento ou acima de R$ 79</span>
                  </label>
                </div>
              </div>
            </fieldset>`;
  }

  if (cfg.platformId === 'tiktok') {
    const shipProg = Boolean(defaults.tiktokShippingProg);
    const affVal = Number.isFinite(defaults.tiktokAffiliate) ? defaults.tiktokAffiliate : 0;
    return `${includedHtml}
            <fieldset class="choice-group">
              <legend>Programa de Taxas de Envio</legend>
              <div class="choice-grid cols-2">
                <div class="choice-opt">
                  <input type="radio" name="tiktokShipProg" id="ttShipNo" value="0"${shipProg ? '' : ' checked'} />
                  <label for="ttShipNo">
                    <strong>Padrão (Sem programa)</strong>
                    <span>Comissão 10% (&lt;R$50) ou 6%</span>
                  </label>
                </div>
                <div class="choice-opt">
                  <input type="radio" name="tiktokShipProg" id="ttShipYes" value="1"${shipProg ? ' checked' : ''} />
                  <label for="ttShipYes">
                    <strong>Programa de Envio</strong>
                    <span>+6% (teto de R$ 50,00)</span>
                  </label>
                </div>
              </div>
            </fieldset>

            <div class="field-block">
              <label class="field-label" for="tiktokAffiliateInput">Comissão de Afiliado / Criador (%)</label>
              <div class="input-wrap">
                <input id="tiktokAffiliateInput" class="text-input has-suffix tabular" type="text" inputmode="decimal" value="${esc(String(affVal))}" autocomplete="off" />
                <span class="input-suffix" aria-hidden="true">%</span>
              </div>
            </div>`;
  }

  if (cfg.platformId === 'shein') {
    const isModa = defaults.sheinCategory === 'moda' || Number(defaults.sheinRate) === 20;
    const rateVal = Number.isFinite(defaults.sheinRate) ? defaults.sheinRate : (isModa ? 20 : 18);
    return `${includedHtml}
            <fieldset class="choice-group">
              <legend>Categoria na Shein</legend>
              <div class="choice-grid cols-2">
                <div class="choice-opt">
                  <input type="radio" name="sheinCategory" id="shCatGeral" value="18"${isModa ? '' : ' checked'} />
                  <label for="shCatGeral">
                    <strong>Outras Categorias</strong>
                    <span>Comissão padrão 18%</span>
                  </label>
                </div>
                <div class="choice-opt">
                  <input type="radio" name="sheinCategory" id="shCatModa" value="20"${isModa ? ' checked' : ''} />
                  <label for="shCatModa">
                    <strong>Vestuário Feminino</strong>
                    <span>Comissão de 20%</span>
                  </label>
                </div>
              </div>
            </fieldset>

            <div class="field-block">
              <label class="field-label" for="sheinRateInput">Alíquota Aplicada (%)</label>
              <div class="input-wrap">
                <input id="sheinRateInput" class="text-input has-suffix tabular" type="text" inputmode="decimal" value="${esc(String(rateVal))}" autocomplete="off" />
                <span class="input-suffix" aria-hidden="true">%</span>
              </div>
            </div>`;
  }

  return `
            <fieldset class="choice-group">
              <legend>Participa do Programa de Frete Grátis / Campanha?</legend>
              <div class="included-pill" style="margin-bottom:8px;">
                <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" style="flex-shrink:0;margin-top:1px;"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>
                <span>${esc(cfg.includedNote)}</span>
              </div>
              <div class="choice-grid cols-2">
                <div class="choice-opt">
                  <input type="radio" name="calcCampaign" id="campNo" value="0"${defaults.shopeeCampaign ? '' : ' checked'} />
                  <label for="campNo">
                    <strong>Padrão Frete Grátis</strong>
                    <span>Sem campanha extra (0%)</span>
                  </label>
                </div>
                <div class="choice-opt">
                  <input type="radio" name="calcCampaign" id="campYes" value="1"${defaults.shopeeCampaign ? ' checked' : ''} />
                  <label for="campYes">
                    <strong>Campanha Destaque</strong>
                    <span>Adicional de +2,5%</span>
                  </label>
                </div>
              </div>
            </fieldset>

            <fieldset class="choice-group">
              <legend>Tipo de Conta</legend>
              <div class="choice-grid cols-2">
                <div class="choice-opt">
                  <input type="radio" name="calcAccount" id="accCnpj" value="cnpj"${defaults.shopeeCpfHigh ? '' : ' checked'} />
                  <label for="accCnpj">
                    <strong>CNPJ (ou CPF inicial)</strong>
                    <span>Até 450 pedidos/90d</span>
                  </label>
                </div>
                <div class="choice-opt">
                  <input type="radio" name="calcAccount" id="accCpfHigh" value="cpf_high"${defaults.shopeeCpfHigh ? ' checked' : ''} />
                  <label for="accCpfHigh">
                    <strong>CPF &gt; 450 pedidos</strong>
                    <span>+ R$ 3,00 por item (90d)</span>
                  </label>
                </div>
              </div>
            </fieldset>`;
}

function renderCalculatorPage(cfg, cssText) {
  const url = `https://precificamkt.vercel.app/${cfg.slug}`;
  const defaults = cfg.defaults;
  const inPrep = cfg.inPrep || 'na';
  const ofPrep = cfg.ofPrep || 'da';
  const priceDefault = ({ shopee: 85, ml: 75, tiktok: 49.9, shein: 69.9 }[cfg.platformId] || 85);

  const softwareLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: cfg.h1,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    inLanguage: 'pt-BR',
    url: url,
    description: cfg.metaDescription,
    offers: {
      '@type': 'Offer',
      price: '29.90',
      priceCurrency: 'BRL'
    }
  };

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: cfg.faqs.map(function (item) {
      return {
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer
        }
      };
    })
  };

  const costDisplay = Number(defaults.cost).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const priceDisplay = Number(priceDefault).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const presets = [10, 15, 20, 25, 30].map(function (m) {
    const active = m === defaults.marginPct;
    return `<button type="button" class="preset-btn${active ? ' is-active' : ''}" data-margin-preset="${m}" aria-pressed="${active ? 'true' : 'false'}">${m}%</button>`;
  }).join('\n              ');

  const lockedRows = cfg.lockedFeatures.map(function (feat) {
    return `<li class="raiox-item">
                <span class="raiox-name">
                  <svg class="raiox-lock-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                  <span>${esc(feat.title)}</span>
                </span>
                <span class="raiox-blur-pill" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                  <span class="raiox-blur-val">${esc(feat.preview)}</span>
                </span>
              </li>`;
  }).join('\n              ');

  const tierRows = cfg.educational.tiersTable.map(function (row) {
    return `<tr>
                <td><strong>${esc(row.range)}</strong></td>
                <td class="tabular">${esc(row.commission)}</td>
                <td>${esc(row.fixedFee)}</td>
                <td>${esc(row.note)}</td>
              </tr>`;
  }).join('\n              ');

  const highlightCards = cfg.educational.highlights.map(function (hl) {
    return `<article class="info-card">
            <h3>${esc(hl.title)}</h3>
            <p>${esc(hl.text)}</p>
          </article>`;
  }).join('\n          ');

  const faqItems = cfg.faqs.map(function (item) {
    return `<details class="faq-item">
            <summary>${esc(item.question)}</summary>
            <p class="faq-answer">${esc(item.answer)}</p>
          </details>`;
  }).join('\n          ');

  const initialTeaserHref = `/?signup=1&mkt=${esc(cfg.platformId)}&cost=${esc(Number(defaults.cost).toFixed(2))}&price=${esc(Number(priceDefault).toFixed(2))}&margin=${esc(String(defaults.marginPct))}`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(cfg.metaTitle)}</title>
  <meta name="description" content="${esc(cfg.metaDescription)}" />
  <meta name="robots" content="index,follow" />
  <meta name="theme-color" content="#4F46E5" />
  <link rel="canonical" href="${esc(url)}" />

  <link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png" />
  <link rel="icon" type="image/png" sizes="192x192" href="/assets/img/logo-icon.png" />
  <link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png" />

  <!-- Open Graph -->
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="PrecificaMkt" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:url" content="${esc(url)}" />
  <meta property="og:title" content="${esc(cfg.metaTitle)}" />
  <meta property="og:description" content="${esc(cfg.metaDescription)}" />
  <meta property="og:image" content="https://precificamkt.vercel.app/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(cfg.h1)} — PrecificaMkt" />

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(cfg.metaTitle)}" />
  <meta name="twitter:description" content="${esc(cfg.metaDescription)}" />
  <meta name="twitter:image" content="https://precificamkt.vercel.app/og-image.png" />

  <script type="application/ld+json">
${safeJsonLd(softwareLd)}
  </script>
  <script type="application/ld+json">
${safeJsonLd(faqLd)}
  </script>

  <style>
${cssText}
  </style>
</head>
<body>
  <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/comecar" aria-label="PrecificaMKT — início">
        <img class="brand-logo" src="/assets/img/logo-icon-96.png" width="40" height="40" alt="" aria-hidden="true" />
        <span class="brand-name"><span class="brand-precifica">Precifica</span><span class="brand-mkt">MKT</span></span>
      </a>
      <nav class="header-actions" aria-label="Navegação principal">
        <a class="link-login" href="/">Entrar</a>
        <a class="btn btn-primary btn-sm" href="/?signup=1&mkt=${esc(cfg.platformId)}" data-cta="header">Testar grátis</a>
      </nav>
    </div>
  </header>

  <main id="conteudo">
    <section class="hero-calc" aria-labelledby="pageTitle">
      <div class="container">
        <nav class="breadcrumb" aria-label="Caminho da página">
          <a href="/comecar">PrecificaMkt</a>
          <span aria-hidden="true">/</span>
          <span>${esc(cfg.footerLabel)}</span>
        </nav>

        <span class="eyebrow">${esc(cfg.eyebrow)}</span>
        <h1 id="pageTitle">${esc(cfg.h1)}</h1>
        <p class="hero-lead">${esc(cfg.heroLead)}</p>

        <div id="calcApp" class="calc-grid" data-platform="${esc(cfg.platformId)}" data-platform-name="${esc(cfg.platformName)}">
          <!-- Formulário aberto (sem login) -->
          <form class="panel" id="calcForm" novalidate aria-label="Simulador de precificação ${esc(cfg.platformName)}">
            <h2 class="panel-title">Dados do anúncio ${esc(inPrep)} ${esc(cfg.platformName)}</h2>

            <div class="field-block">
              <label class="field-label" for="calcCost">Custo do Produto (R$)</label>
              <div class="input-wrap">
                <span class="input-prefix" aria-hidden="true">R$</span>
                <input id="calcCost" class="text-input has-prefix tabular" type="text" inputmode="decimal" value="${esc(costDisplay)}" autocomplete="off" />
              </div>
            </div>

            <div class="field-block">
              <label class="field-label" for="calcPrice">Preço de Venda Pretendido (R$)</label>
              <div class="input-wrap">
                <span class="input-prefix" aria-hidden="true">R$</span>
                <input id="calcPrice" class="text-input has-prefix tabular" type="text" inputmode="decimal" value="${esc(priceDisplay)}" autocomplete="off" />
              </div>
            </div>

            <div class="field-block">
              <label class="field-label" for="calcMargin">Margem de Lucro Desejada (%)</label>
              <div class="margin-presets" role="group" aria-label="Atalhos de margem">
              ${presets}
              </div>
              <div class="input-wrap">
                <input id="calcMargin" class="text-input has-suffix tabular" type="text" inputmode="decimal" value="${esc(String(defaults.marginPct))}" autocomplete="off" />
                <span class="input-suffix" aria-hidden="true">%</span>
              </div>
            </div>

            ${buildPlatformControlsHtml(cfg)}

            <button id="btnCalcSubmit" class="btn btn-primary btn-full" type="submit" style="margin-top:16px;">Calcular meu lucro real</button>
          </form>

          <!-- Preview Borrado + Gatilho Raio-X -->
          <div>
            <div class="result-panel" aria-live="polite">
              <div class="result-hero">
                <div class="result-top-row">
                  <span class="result-kicker">Preço de Venda Sugerido</span>
                  <span class="tier-badge" id="resTierBadge">Diagnóstico protegido</span>
                </div>
                <p class="result-price tabular is-blurred-mask" aria-hidden="true">R$ ••,••</p>
              </div>

              <div class="result-body">
                <p class="error-msg" id="resErrorMsg" hidden></p>

                <div class="teaser-gate-box" id="resTeaserGate">
                  <span class="teaser-gate-pill" id="resTeaserPill">Simulador ${esc(cfg.platformName)}</span>
                  <p class="teaser-gate-title" id="resTeaserTitle">Cálculo pronto! Veja seu lucro real e o Alerta de Degrau</p>
                  <p class="teaser-gate-desc" id="resTeaserDesc">Preencha seus valores ao lado e clique em "Calcular meu lucro real", ou crie sua conta grátis em 10s para desbloquear 5 minutos de acesso completo.</p>
                  <a class="btn btn-emerald-cta btn-full" id="btnTeaserUnlock" href="${initialTeaserHref}" data-cta="teaser-unlock">Ver meu lucro real grátis (5 min)</a>
                </div>

                <div class="teaser-blur-wrap" aria-hidden="true">
                  <div class="metrics-grid">
                    <div class="metric-card">
                      <span class="metric-label">Total de Taxas ${esc(cfg.platformName)}</span>
                      <strong class="metric-val tabular">R$ ••,••</strong>
                      <span class="metric-sub tabular">••,•% + R$ ••,•• fixa</span>
                    </div>

                    <div class="metric-card">
                      <span class="metric-label">Lucro Líquido Estimado</span>
                      <strong class="metric-val profit tabular">R$ ••,••</strong>
                      <span class="metric-sub tabular">••,•% sobre o preço</span>
                    </div>

                    <div class="metric-card full">
                      <span class="metric-label">Repasse líquido estimado ${esc(ofPrep)} ${esc(cfg.platformName)}</span>
                      <strong class="metric-val tabular">R$ ••,••</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Bloco 4: Gatilho de Conversão -->
            <aside class="raiox-card" aria-labelledby="raioxTitle">
              <div class="raiox-head">
                <h2 class="raiox-head-title" id="raioxTitle">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                  <span>${esc(cfg.lockedTitle)}</span>
                </h2>
                <span class="raiox-badge">Teste grátis 5 min</span>
              </div>
              <div class="raiox-body">
                <p class="raiox-sub">${esc(cfg.lockedSubtitle)}</p>
                <ul class="raiox-list">
              ${lockedRows}
                </ul>
                <a class="btn btn-primary btn-full" href="${initialTeaserHref}" data-cta="raiox">${esc(cfg.lockedCtaLabel)}</a>
                <p class="cta-note">Cadastro rápido com degustação gratuita de 5 minutos · sem cartão</p>
                <div class="trust-strip" role="note" aria-label="Garantia de 7 dias e suporte humano">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.2" aria-hidden="true" style="flex-shrink:0;margin-top:2px;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
                  <span><strong>Garantia Incondicional de 7 Dias (CDC)</strong> + <strong>Suporte humano no app</strong> após assinar.</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>

    <!-- Bloco 5: Conteúdo Educativo -->
    <section class="section section-alt" aria-labelledby="eduTitle">
      <div class="container">
        <h2 id="eduTitle">${esc(cfg.educational.heading)}</h2>
        <p class="section-intro">${esc(cfg.educational.intro)}</p>

        <div class="table-wrap">
          <table class="tiers-table">
            <thead>
              <tr>
                <th scope="col">Faixa de preço do anúncio</th>
                <th scope="col">Comissão</th>
                <th scope="col">Taxa fixa por unidade</th>
                <th scope="col">Observação prática</th>
              </tr>
            </thead>
            <tbody>
              ${tierRows}
            </tbody>
          </table>
        </div>

        <div class="highlights-grid">
          ${highlightCards}
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="section" aria-labelledby="faqTitle">
      <div class="container">
        <h2 id="faqTitle">Perguntas frequentes sobre taxas e precificação ${esc(inPrep)} ${esc(cfg.platformName)}</h2>
        <div class="faq-list">
          ${faqItems}
        </div>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <a class="brand" href="/comecar" aria-label="PrecificaMKT — início">
            <img class="brand-logo" src="/assets/img/logo-icon-96.png" width="40" height="40" alt="" aria-hidden="true" />
            <span class="brand-name"><span class="brand-precifica">Precifica</span><span class="brand-mkt">MKT</span></span>
          </a>
          <p style="margin:12px 0 0;">© 2026 PrecificaMkt · CNPJ 70.215.202/0001-36</p>
        </div>

        <div>
          <strong style="color:var(--text);">Calculadoras</strong>
          <ul class="footer-links">
            ${buildFooterCalcLinks(cfg.slug)}
          </ul>
        </div>

        <div>
          <strong style="color:var(--text);">Legal</strong>
          <ul class="footer-links">
            <li><a href="/termos">Termos de Uso</a></li>
            <li><a href="/termos">Política de Privacidade (LGPD)</a></li>
          </ul>
        </div>

        <div>
          <strong style="color:var(--text);">Atendimento</strong>
          <ul class="footer-links">
            <li><a href="mailto:rsrv.lake@gmail.com">rsrv.lake@gmail.com</a></li>
            <li><a href="https://wa.me/5527999993008" target="_blank" rel="noopener">WhatsApp: (27) 99999-3008</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        Mercado Livre, Shopee, TikTok Shop e Shein são marcas de seus respectivos titulares. O PrecificaMkt é uma ferramenta independente, sem afiliação ou endosso dessas empresas. Simulações com base em taxas de referência vigentes, ajustáveis pelo usuário no aplicativo.
      </div>
    </div>
  </footer>

  <script defer src="/assets/js/calculadora-mkt.js"></script>
</body>
</html>
`;
}

function main() {
  const cssText = fs.readFileSync(CSS_PATH, 'utf8').trim();
  const built = [];

  for (const key of Object.keys(CALCULADORAS_MARKETPLACES)) {
    const cfg = CALCULADORAS_MARKETPLACES[key];
    if (!cfg.published) continue;
    const outPath = path.join(PUBLIC_DIR, cfg.slug + '.html');
    const html = renderCalculatorPage(cfg, cssText);
    fs.writeFileSync(outPath, html, 'utf8');
    built.push({ slug: cfg.slug, file: outPath, bytes: Buffer.byteLength(html, 'utf8') });
  }

  console.log('Generated pages:', built);
}

main();
