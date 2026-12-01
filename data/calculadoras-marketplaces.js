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
    inPrep: 'na',
    ofPrep: 'da',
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
    inPrep: 'no',
    ofPrep: 'do',
    footerLabel: 'Calculadora Mercado Livre',
    published: true,
    metaTitle: 'Calculadora de Taxas Mercado Livre: Clássico, Premium e Taxa Fixa',
    metaDescription: 'Calcule grátis o preço ideal no Mercado Livre considerando Clássico ou Premium, taxa fixa abaixo de R$ 79 e margem líquida real.',
    h1: 'Calculadora de Taxas e Precificação Mercado Livre',
    eyebrow: 'Simulador Gratuito · Clássico, Premium e Faixas < R$ 79',
    heroLead: 'Descubra em segundos por quanto anunciar no Mercado Livre descontando comissão Clássico ou Premium, taxa fixa abaixo de R$ 79,00 e garantindo sua margem.',
    defaults: {
      cost: 42.00,
      marginPct: 20,
      mlMode: 'classico',
      mlRate: 12,
      mlFixedUnder79: true
    },
    includedNote: 'Regras vigentes de tarifa fixa escalonada (< R$ 79) e comissão configurável por categoria.',
    lockedTitle: 'Raio-X de Lucro Real e Frete ML',
    lockedSubtitle: 'Veja o que ainda falta descontar antes de publicar seu anúncio no Mercado Livre:',
    lockedFeatures: [
      {
        title: 'Cálculo de Frete Grátis obrigatório (>= R$ 79) e Mercado Envios',
        preview: '− R$ 18,90 / envio'
      },
      {
        title: 'Desconto real de Impostos (Simples Nacional / MEI) e Embalagem',
        preview: '− R$ 7,45 (6,0%)'
      },
      {
        title: 'Comparativo lado a lado (Mercado Livre vs. Shopee vs. TikTok Shop vs. Shein)',
        preview: '4 preços ideais'
      },
      {
        title: 'Salvar precificação e grade de margens (10% a 30%) na nuvem',
        preview: 'Catálogo salvo'
      }
    ],
    lockedCtaLabel: 'Desbloquear Análise Completa Grátis',
    educational: {
      heading: 'Como funcionam as comissões e a taxa fixa do Mercado Livre',
      intro: 'No Mercado Livre, o custo da venda combina a comissão percentual da categoria (que varia entre anúncio Clássico e Premium) com uma tarifa fixa por unidade vendida em itens abaixo de R$ 79,00. A partir de R$ 79,00 a tarifa fixa cai para zero, mas entra a obrigatoriedade de frete grátis conforme peso e reputação.',
      tiersTable: [
        {
          range: 'Até R$ 18,99',
          commission: '10% a 14% (Clássico) · 15% a 19% (Premium)',
          fixedFee: 'R$ 6,25 por unidade',
          note: 'Tarifa fixa pesa bastante em itens de ticket muito baixo; avalie vender em kits.'
        },
        {
          range: 'R$ 19,00 a R$ 48,99',
          commission: '10% a 14% (Clássico) · 15% a 19% (Premium)',
          fixedFee: 'R$ 6,65 por unidade',
          note: 'Faixa intermediária comum para giro; atenção à virada aos R$ 49,00.'
        },
        {
          range: 'R$ 49,00 a R$ 78,99',
          commission: '10% a 14% (Clássico) · 15% a 19% (Premium)',
          fixedFee: 'R$ 7,75 por unidade',
          note: 'Maior taxa fixa por unidade; em produtos próximos a R$ 79, compare a sobra após o frete.'
        },
        {
          range: 'R$ 79,00 ou mais',
          commission: '10% a 14% (Clássico) · 15% a 19% (Premium)',
          fixedFee: 'R$ 0,00 (sem taxa fixa)',
          note: 'Isento de taxa fixa, porém exige considerar o custo de Frete Grátis conforme peso e reputação.'
        }
      ],
      highlights: [
        {
          title: 'Clássico vs. Premium: quando vale pagar mais comissão',
          text: 'O anúncio Clássico costuma ficar entre 10% e 14% e atende bem compras à vista ou com juros ao comprador. Já o Premium (15% a 19%) oferece parcelamento sem acréscimo em até 12x e maior exposição, sendo decisivo em tickets acima de R$ 100.'
        },
        {
          title: 'A virada dos R$ 79,00: taxa fixa zero vs. frete grátis',
          text: 'Ao cruzar R$ 79,00, você deixa de pagar R$ 7,75 de tarifa fixa por item, mas passa a arcar com sua parcela do Frete Grátis. Se o frete com desconto de reputação custar R$ 18,00, vender a R$ 79,90 pode deixar menos dinheiro no bolso do que vender a R$ 76,90.'
        },
        {
          title: 'Por que kits resolvem produtos baratos',
          text: 'Em itens abaixo de R$ 19,00, a taxa fixa de R$ 6,25 pode consumir mais de 30% do preço antes mesmo da comissão. Montar kits com 2 ou 3 unidades dilui a tarifa fixa por unidade e viabiliza a margem líquida.'
        }
      ]
    },
    faqs: [
      {
        question: 'Qual a diferença de comissão entre anúncio Clássico e Premium no Mercado Livre?',
        answer: 'Na maioria das categorias, o anúncio Clássico cobra entre 10% e 14% e não inclui parcelamento sem acréscimo para o comprador. O anúncio Premium cobra entre 15% e 19% e libera parcelamento em até 12x sem juros no preço do anúncio.'
      },
      {
        question: 'Como funciona a taxa fixa do Mercado Livre abaixo de R$ 79,00?',
        answer: 'Para anúncios abaixo de R$ 79,00 (regra vigente Flex / envio próprio), além da comissão percentual há uma taxa fixa por unidade: R$ 6,25 (até R$ 18,99), R$ 6,65 (de R$ 19,00 a R$ 48,99) e R$ 7,75 (de R$ 49,00 a R$ 78,99). A partir de R$ 79,00, a taxa fixa por unidade é zerada.'
      },
      {
        question: 'Por que devo tomar cuidado ao precificar logo acima de R$ 79,00?',
        answer: 'Porque embora a taxa fixa de R$ 7,75 deixe de existir aos R$ 79,00, o anúncio passa a ter Frete Grátis obrigatório, cujo custo descontado do vendedor varia conforme o peso/dimensão e a cor da sua reputação (termômetro).'
      },
      {
        question: 'Posso ajustar a porcentagem exata da minha categoria na calculadora?',
        answer: 'Sim! Basta escolher Clássico ou Premium e editar o campo Alíquota da Categoria (%) para simular exatamente a comissão aplicada ao seu nicho no Mercado Livre.'
      },
      {
        question: 'Como incluir frete grátis, impostos e embalagem no cálculo do Mercado Livre?',
        answer: 'Nesta página gratuita você simula comissão, taxa fixa e margem bruta instantaneamente. Criando sua conta gratuita no PrecificaMkt (5 minutos de degustação sem cartão), você adiciona frete, embalagem, imposto (MEI/Simples), salva seus produtos na nuvem e compara com Shopee, TikTok Shop e Shein.'
      }
    ]
  },

  'tiktok-shop': {
    slug: 'calculadora-tiktok-shop',
    platformId: 'tiktok',
    platformName: 'TikTok Shop',
    inPrep: 'no',
    ofPrep: 'do',
    footerLabel: 'Calculadora TikTok Shop',
    published: true,
    metaTitle: 'Calculadora de Taxas TikTok Shop: Comissão, Afiliados e Margem',
    metaDescription: 'Simule grátis o preço ideal no TikTok Shop considerando a faixa de R$ 50, Programa de Taxas de Envio (+6%) e comissão de afiliados/criadores.',
    h1: 'Calculadora de Taxas e Precificação TikTok Shop',
    eyebrow: 'Simulador Gratuito · Regras TikTok Shop Brasil',
    heroLead: 'Calcule por quanto vender no TikTok Shop considerando a virada de 10% para 6% aos R$ 50,00, comissão de afiliados/criadores e o Programa de Taxas de Envio.',
    defaults: {
      cost: 28.00,
      marginPct: 20,
      tiktokShippingProg: false,
      tiktokAffiliate: 0
    },
    includedNote: 'Regras vigentes no Brasil: 10% + R$ 4,00 (< R$ 50) e 6% + R$ 6,00 (>= R$ 50).',
    lockedTitle: 'Raio-X de Lucro Real e Afiliados',
    lockedSubtitle: 'Veja o que ainda falta descontar antes de escalar um vídeo no TikTok Shop:',
    lockedFeatures: [
      {
        title: 'Desconto real de Impostos (Simples Nacional / MEI)',
        preview: '− R$ 3,60 (6,0%)'
      },
      {
        title: 'Custo de Embalagem, Amostras enviadas a Criadores e Frete',
        preview: '− R$ 4,50 / un.'
      },
      {
        title: 'Comparativo lado a lado (TikTok Shop vs. Shopee vs. Mercado Livre vs. Shein)',
        preview: '4 preços ideais'
      },
      {
        title: 'Salvar precificação e grade de margens (10% a 30%) na nuvem',
        preview: 'Catálogo salvo'
      }
    ],
    lockedCtaLabel: 'Desbloquear Análise Completa Grátis',
    educational: {
      heading: 'Como funcionam as taxas do TikTok Shop no Brasil',
      intro: 'O TikTok Shop trabalha com uma estrutura de taxas bastante competitiva para acelerar vendas por vídeo curto e live commerce, mas exige atenção especial quando o lojista combina a comissão base com comissões agressivas para criadores/afiliados e o Programa de Taxas de Envio.',
      tiersTable: [
        {
          range: 'Abaixo de R$ 50,00',
          commission: '10%',
          fixedFee: 'R$ 4,00 por item',
          note: 'Comissão base maior para itens de entrada; atenção à margem quando há afiliado.'
        },
        {
          range: 'R$ 50,00 ou mais',
          commission: '6%',
          fixedFee: 'R$ 6,00 por item',
          note: 'Redução de 4 pontos percentuais na comissão base favorece tickets a partir de R$ 50.'
        },
        {
          range: 'Programa de Taxas de Envio (opcional)',
          commission: '+6% sobre o preço',
          fixedFee: 'Teto de R$ 50,00 por produto',
          note: 'Aumenta conversão com benefícios de frete ao comprador; precisa estar embutido no preço.'
        },
        {
          range: 'Afiliados / Criadores (opcional)',
          commission: 'Livre (comum 10% a 20%)',
          fixedFee: 'R$ 0,00',
          note: 'Incide sobre o preço de venda quando a venda vem pelo conteúdo de um criador.'
        }
      ],
      highlights: [
        {
          title: 'Não deixe a comissão de afiliado comer seu lucro',
          text: 'É muito comum definir 15% ou 20% para atrair criadores no TikTok Shop sem recalcular o preço de venda. Somando 6% ou 10% da plataforma + 6% do Programa de Envio + 15% de afiliado + imposto, as deduções passam de 30% fácil.'
        },
        {
          title: 'A vantagem da faixa a partir de R$ 50,00',
          text: 'Quando um produto custa perto de R$ 46–R$ 49, subir o ticket para R$ 50,00 (ou montar um kit simples) reduz a comissão base do TikTok Shop de 10% para 6%, compensando a diferença de R$ 2,00 na taxa fixa.'
        },
        {
          title: 'Teto de R$ 50,00 no Programa de Envio',
          text: 'Se você participa do Programa de Taxas de Envio (+6%), o valor máximo cobrado por unidade é limitado a R$ 50,00 (atingido em produtos acima de R$ 833,33), ajudando na previsibilidade de itens de alto valor.'
        }
      ]
    },
    faqs: [
      {
        question: 'Quais são as taxas do TikTok Shop por venda hoje?',
        answer: 'Para produtos abaixo de R$ 50,00, a taxa padrão é de 10% de comissão + R$ 4,00 fixos por item. Para produtos de R$ 50,00 ou mais, a comissão cai para 6% + R$ 6,00 fixos por item.'
      },
      {
        question: 'Como funciona o Programa de Taxas de Envio do TikTok Shop?',
        answer: 'É um programa opcional que acrescenta 6% sobre o preço do item (com teto máximo de R$ 50,00 por produto) em troca de subsídios e benefícios de frete para aumentar a taxa de conversão nos vídeos e lives.'
      },
      {
        question: 'Como calcular o preço incluindo comissão de afiliado no TikTok Shop?',
        answer: 'Basta digitar o percentual que você oferece aos criadores no campo Comissão de Afiliado / Criador (%) nesta calculadora. O simulador soma automaticamente a comissão da plataforma, o programa de envio (se ativo) e o afiliado na fórmula de margem.'
      },
      {
        question: 'Vale a pena vender produtos abaixo de R$ 50,00 no TikTok Shop?',
        answer: 'Sim para itens de alto giro viral, desde que o custo de aquisição comporte a taxa fixa de R$ 4,00 e a comissão de 10%. Sempre que o preço calculado ficar entre R$ 45 e R$ 49, teste simular R$ 50,00 para comparar o lucro.'
      },
      {
        question: 'Como simular também impostos e embalagem no TikTok Shop?',
        answer: 'Esta página gratuita calcula preço sugerido, taxas da plataforma, envio e afiliado. Ao criar sua conta gratuita no PrecificaMkt (5 minutos de degustação sem cartão), você inclui imposto, embalagem, frete próprio e compara com Shopee, Mercado Livre e Shein.'
      }
    ]
  },

  shein: {
    slug: 'calculadora-shein',
    platformId: 'shein',
    platformName: 'Shein',
    inPrep: 'na',
    ofPrep: 'da',
    footerLabel: 'Calculadora Shein',
    published: true,
    metaTitle: 'Calculadora de Taxas Shein Marketplace: Comissão 18% e 20%',
    metaDescription: 'Calcule grátis seu preço de venda na Shein Marketplace considerando comissão de 18% (geral) ou 20% (vestuário feminino) sem taxa fixa por item.',
    h1: 'Calculadora de Taxas e Precificação Shein',
    eyebrow: 'Simulador Gratuito · Shein Marketplace Brasil',
    heroLead: 'Descubra em segundos o preço ideal para anunciar na Shein descontando a comissão oficial de 18% ou 20% (sem tarifa fixa por unidade) e protegendo sua margem.',
    defaults: {
      cost: 45.00,
      marginPct: 20,
      sheinCategory: 'geral',
      sheinRate: 18,
      sheinFixed: 0
    },
    includedNote: 'Sem tarifa fixa por item na tabela vigente (18% Geral · 20% Vestuário Feminino).',
    lockedTitle: 'Raio-X de Lucro Real na Shein',
    lockedSubtitle: 'Veja o que ainda falta descontar antes de publicar seus SKUs na Shein:',
    lockedFeatures: [
      {
        title: 'Frete logístico conforme tabela da Central do Vendedor',
        preview: '− R$ 11,90 / pedido'
      },
      {
        title: 'Desconto real de Impostos (Simples Nacional / MEI) e Embalagem',
        preview: '− R$ 6,92 (6,0%)'
      },
      {
        title: 'Comparativo lado a lado (Shein vs. Shopee vs. Mercado Livre vs. TikTok Shop)',
        preview: '4 preços ideais'
      },
      {
        title: 'Salvar precificação e grade de margens (10% a 30%) na nuvem',
        preview: 'Catálogo salvo'
      }
    ],
    lockedCtaLabel: 'Desbloquear Análise Completa Grátis',
    educational: {
      heading: 'Como funcionam as taxas da Shein Marketplace no Brasil',
      intro: 'Diferente de outros marketplaces que cobram tarifa fixa por faixa de preço, a Shein adota uma estrutura percentual direta sobre o preço final do produto — facilitando o cálculo, mas exigindo atenção ao peso da categoria e aos custos logísticos de envio e trocas.',
      tiersTable: [
        {
          range: 'Outras Categorias (Geral)',
          commission: '18%',
          fixedFee: 'R$ 0,00',
          note: 'Aplicável a acessórios, casa, beleza, eletrônicos e demais categorias fora de vestuário feminino.'
        },
        {
          range: 'Vestuário Feminino',
          commission: '20%',
          fixedFee: 'R$ 0,00',
          note: 'Alíquota padrão para moda feminina na plataforma (vigente desde Outubro/2025).'
        },
        {
          range: 'Cupons & Campanhas Promocionais',
          commission: 'Variável conforme adesão',
          fixedFee: 'R$ 0,00',
          note: 'Se sua loja participar de cupons co-participados, adicione o percentual na alíquota aplicada.'
        }
      ],
      highlights: [
        {
          title: 'Por que a ausência de taxa fixa ajuda em itens baratos',
          text: 'Como a Shein não cobra R$ 4,50 ou R$ 6,25 fixos por unidade, produtos entre R$ 15 e R$ 40 costumam ter margem proporcionalmente mais saudável na Shein do que em canais com tarifa fixa mínima alta.'
        },
        {
          title: 'Diferença de 18% para 20% no preço final',
          text: 'Em Vestuário Feminino (20%), para manter os mesmos 20% de margem líquida em um produto de custo R$ 45,00, o denominador cai para 0,60 (contra 0,62 na categoria geral de 18%), elevando o preço sugerido — simular evita absorver esses 2% do próprio lucro.'
        },
        {
          title: 'Atenção à logística e taxa de devolução em moda',
          text: 'No segmento de vestuário, trocas por tamanho e custos da tabela logística da Central do Vendedor precisam estar contemplados no custo base ou margem de segurança dentro do aplicativo PrecificaMkt.'
        }
      ]
    },
    faqs: [
      {
        question: 'Qual é a comissão da Shein Marketplace para vendedores no Brasil?',
        answer: 'Nas regras vigentes de referência, a Shein cobra 20% sobre o preço final em Vestuário Feminino e 18% nas demais categorias (Outras Categorias).'
      },
      {
        question: 'A Shein cobra taxa fixa por item vendido ou por pedido?',
        answer: 'Não. Diferente da Shopee, Mercado Livre e TikTok Shop, a Shein não cobra tarifa fixa por item nem possui degraus de mudança de faixa de preço na comissão.'
      },
      {
        question: 'O frete já está incluso na comissão de 18% ou 20% da Shein?',
        answer: 'Não necessariamente: o custo logístico pode variar conforme a modalidade de envio e tabela da Central do Vendedor. Por isso é importante conferir sua faixa logística e somá-la ao custo do produto na versão completa do PrecificaMkt.'
      },
      {
        question: 'Posso simular um percentual diferente caso tenha campanha ou cupom na Shein?',
        answer: 'Sim! Selecione a categoria base e edite livremente o campo Alíquota Aplicada (%) nesta calculadora para testar o impacto de descontos co-participados na sua margem.'
      },
      {
        question: 'Como comparar o preço da Shein com Shopee, Mercado Livre e TikTok Shop?',
        answer: 'Crie sua conta gratuita no PrecificaMkt (5 minutos de degustação sem cartão) para preencher seu custo uma única vez e visualizar lado a lado o preço ideal nas 4 plataformas, já com impostos e embalagem.'
      }
    ]
  }
};

module.exports = { CALCULADORAS_MARKETPLACES };
