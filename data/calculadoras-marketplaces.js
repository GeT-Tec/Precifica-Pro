/**
 * Configuração modular das páginas orgânicas de calculadora por marketplace.
 * Alimenta `scripts/build-calculadoras.js` para gerar HTML estático otimizado para SEO.
 *
 * @typedef {Object} MarketplaceFaq
 * @property {string} question
 * @property {string} answer
 *
 * @typedef {Object} MarketplaceTierRow
 * @property {string} range
 * @property {string} commission
 * @property {string} fixedFee
 * @property {string} note
 *
 * @typedef {Object} MarketplaceConfig
 * @property {string} slug
 * @property {string} platformId
 * @property {string} platformName
 * @property {string} footerLabel
 * @property {boolean} published
 * @property {string} metaTitle
 * @property {string} metaDescription
 * @property {string} h1
 * @property {string} eyebrow
 * @property {string} heroLead
 */

/** @type {Record<string, MarketplaceConfig>} */
const CALCULADORAS_MARKETPLACES = {
  shopee: {
    slug: 'calculadora-shopee',
    platformId: 'shopee',
    platformName: 'Shopee',
    footerLabel: 'Calculadora Shopee',
    published: true,
    metaTitle: 'Calculadora de Taxas Shopee: Calcule Preço de Venda e Margem Real',
    metaDescription: 'Simule grátis as comissões, taxa fixa por item e o degrau de R$ 80 na Shopee. Descubra o preço ideal para não perder margem nos seus anúncios.',
    h1: 'Calculadora de Taxas e Precificação Shopee',
    eyebrow: 'Simulador Gratuito · Regras de Referência Vigentes',
    heroLead: 'Descubra em segundos por quanto anunciar na Shopee descontando comissão percentual, taxa fixa por unidade e evitando a armadilha do degrau de R$ 80,00.',
    defaults: {
      cost: 44.00,
      marginPct: 20,
      shopeeCampaign: false,
      shopeeCpfHigh: false
    },
    includedNote: 'Programa de Frete Grátis padrão já incluso nas alíquotas da tabela vigente.',
    lockedTitle: 'Raio-X de Lucro Real e Comparativo',
    lockedSubtitle: 'Veja o que ainda falta descontar antes de publicar seu anúncio na Shopee:',
    lockedFeatures: [
      {
        title: 'Desconto real de Impostos (Simples Nacional / MEI)',
        preview: '− R$ 5,45 (6,0%)'
      },
      {
        title: 'Custo de Embalagem, Insumos e Shopee Ads (ROAS)',
        preview: '− R$ 3,20 / un.'
      },
      {
        title: 'Comparativo lado a lado (Shopee vs. Mercado Livre vs. TikTok Shop vs. Shein)',
        preview: '4 preços ideais'
      },
      {
        title: 'Salvar precificação no histórico na nuvem',
        preview: 'Catálogo salvo'
      }
    ],
    lockedCtaLabel: 'Desbloquear Análise Completa Grátis',
    educational: {
      heading: 'Como funcionam as taxas e faixas de preço da Shopee',
      intro: 'A Shopee utiliza uma estrutura de comissão percentual combinada com uma taxa fixa por unidade vendida, variando conforme a faixa de preço do anúncio. Os valores abaixo seguem a tabela de referência vigente no Brasil e podem ser ajustados manualmente dentro do aplicativo PrecificaMkt.',
      tiersTable: [
        {
          range: 'Até R$ 79,99',
          commission: '20%',
          fixedFee: 'R$ 4,50 por item (abaixo de R$ 9,00, limitada a 50% do preço)',
          note: 'Ideal para giro rápido; atenção redobrada ao se aproximar de R$ 80,00.'
        },
        {
          range: 'R$ 80,00 a R$ 99,99',
          commission: '14%',
          fixedFee: 'R$ 16,00 por item',
          note: 'Zona crítica de degrau: o salto de R$ 11,50 na taxa fixa reduz o lucro líquido logo acima de R$ 80.'
        },
        {
          range: 'R$ 100,00 a R$ 199,99',
          commission: '14%',
          fixedFee: 'R$ 20,00 por item',
          note: 'A comissão de 14% ajuda a diluir a tarifa fixa conforme o ticket sobe.'
        },
        {
          range: 'R$ 200,00 ou mais',
          commission: '14%',
          fixedFee: 'R$ 26,00 por item',
          note: 'Maior previsibilidade percentual para produtos de ticket médio e alto.'
        }
      ],
      highlights: [
        {
          title: 'Por que a taxa fixa por unidade pesa tanto',
          text: 'A tarifa fixa é cobrada sobre cada unidade vendida, e não por pedido. Se um cliente compra 3 unidades avulsas de um item de R$ 25,00, a taxa fixa incide 3 vezes — por isso kits bem estruturados mudam a margem real.'
        },
        {
          title: 'A armadilha matemática do degrau de R$ 80,00',
          text: 'Ao passar de R$ 79,99 para R$ 80,00, a comissão cai de 20% para 14% (−R$ 4,80), mas a taxa fixa salta de R$ 4,50 para R$ 16,00 (+R$ 11,50). Na prática, entre R$ 80 e R$ 88 o vendedor recebe menos dinheiro no bolso do que vendendo a R$ 79,90.'
        },
        {
          title: 'Conta CNPJ vs. CPF de alto volume e Campanhas',
          text: 'Vendedores com CPF que ultrapassam 450 pedidos em 90 dias pagam adicional de R$ 3,00 por item sobre a taxa fixa. Já a participação em campanhas de destaque acrescenta 2,5% sobre o preço de venda.'
        }
      ]
    },
    faqs: [
      {
        question: 'Qual é a comissão e a taxa fixa da Shopee por venda?',
        answer: 'Na tabela de referência vigente com Frete Grátis incluso, anúncios até R$ 79,99 têm comissão de 20% + taxa fixa de R$ 4,50 por item (com teto de 50% em itens abaixo de R$ 9,00). De R$ 80,00 a R$ 99,99 a comissão passa para 14% + R$ 16,00 fixos; de R$ 100,00 a R$ 199,99 são 14% + R$ 20,00 fixos; e a partir de R$ 200,00 são 14% + R$ 26,00 fixos.'
      },
      {
        question: 'Por que vender a R$ 85 na Shopee pode dar menos lucro que vender a R$ 79,90?',
        answer: 'Porque a mudança de faixa aos R$ 80,00 eleva a taxa fixa em R$ 11,50 (de R$ 4,50 para R$ 16,00), enquanto a redução de 6 pontos percentuais na comissão compensa menos da metade disso nessa faixa de preço. Em um produto com custo de R$ 44,00, por exemplo, anunciar a R$ 79,90 gera R$ 15,42 de lucro antes de impostos, contra R$ 13,10 a R$ 85,00.'
      },
      {
        question: 'A taxa fixa da Shopee é cobrada por pedido ou por unidade vendida?',
        answer: 'A taxa fixa é cobrada por unidade (item) vendida no pedido. Se o comprador adicionar duas unidades do mesmo SKU no carrinho, a Shopee desconta duas vezes a taxa fixa da respectiva faixa de preço unitário.'
      },
      {
        question: 'Qual a diferença de taxas entre vender com CPF ou CNPJ na Shopee?',
        answer: 'Contas CNPJ e contas CPF com até 450 pedidos nos últimos 90 dias pagam apenas a comissão e a taxa fixa padrão da faixa. Contas CPF que superam 450 pedidos em 90 dias têm acréscimo de R$ 3,00 por item vendido na taxa fixa.'
      },
      {
        question: 'Como calcular na Shopee incluindo impostos, embalagem e comparando outros marketplaces?',
        answer: 'No simulador gratuito desta página você calcula preço ideal, comissão, taxa fixa e alerta de degrau da Shopee. Ao criar sua conta gratuita no PrecificaMkt (com degustação de 5 minutos sem cartão), você libera o cálculo com imposto (MEI/Simples Nacional), embalagem, frete, histórico salvo na nuvem e comparativo simultâneo com Mercado Livre, TikTok Shop e Shein.'
      }
    ]
  },

  'mercado-livre': {
    slug: 'calculadora-mercado-livre',
    platformId: 'ml',
    platformName: 'Mercado Livre',
    footerLabel: 'Calculadora Mercado Livre',
    published: false
  },

  'tiktok-shop': {
    slug: 'calculadora-tiktok-shop',
    platformId: 'tiktok',
    platformName: 'TikTok Shop',
    footerLabel: 'Calculadora TikTok Shop',
    published: false
  },

  shein: {
    slug: 'calculadora-shein',
    platformId: 'shein',
    platformName: 'Shein',
    footerLabel: 'Calculadora Shein',
    published: false
  }
};

module.exports = { CALCULADORAS_MARKETPLACES };
