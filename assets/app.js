"use strict";
/* =====================================================================
   CONFIGURAÇÃO (edite aqui)
   ===================================================================== */
const CONFIG = {
  // true = pede senha antes de mostrar o conteúdo. Proteção simples (site estático): não use para dado sigiloso.
  MODO_PRIVADO: false,
  // SHA-256 da senha (padrão: trocar-senha). Para gerar: python -c "import hashlib;print(hashlib.sha256(b'SUA_SENHA').hexdigest())"
  SENHA_SHA256: "7602b08c32dd3c35d59593cc17cbd28dd80aa1da77558496207d0c69ded5dc36",
  // mínimo de critérios avaliados para entrar na classificação ponderada
  CRITERIOS_MIN: 6,
  // limites dos selos de destaque na página de cada empresa
  RISCOS: { divliq_ebitda_max: 3, cobertura_juros_min: 2, fcl_negativo_anos: 2, payout_max: 1, diluicao_3a_max: 0.10,
    armadilha_pl_max: 8, gap_crescimento_max: 0.05, bdr_agio_max: 0.05, liquidez_min: 5e6 },
  FORTALEZAS: { piotroski_min: 7, roe_min: 0.15, roic_min: 0.12, divliq_ebitda_max: 1, anos_pagando_min: 8, bdr_desagio_min: 0.03 },
  SMALL_CAP_MAX: 10e9,
  SMALL_CAP_MAX_USD: 2e9,
  NOVO_HORAS: 48,
};

const CENARIOS = {
  selic_caindo: "Selic caindo", dolar_subindo: "Dólar subindo", commodities_subindo: "Commodities subindo",
  pib_acelerando: "PIB acelerando", inflacao_subindo: "Inflação subindo", risco_fiscal_subindo: "Risco fiscal subindo",
};
const TIPO_CURTO = { ACAO_BR: "Ação", BDR_EXPOSICAO_BR: "BDR (empresa brasileira)", BDR_EXTERIOR: "BDR", STOCK_US: "Stock (bolsa americana)" };
const SIMBOLO_MOEDA = { USD: "US$", BRL: "R$", EUR: "€", TWD: "NT$", KRW: "₩", CAD: "C$", MXN: "MX$", GBP: "£" };
const SEGMENTO_B3 = { NM: "Novo Mercado", N1: "Nível 1", N2: "Nível 2", MA: "Bovespa Mais", M2: "Bovespa Mais Nível 2", BOLSA: "Tradicional", DR3: "BDR Nível III" };
const NAO_FIN = new Set(["divida_bruta", "divida_liquida", "ev", "p_ebitda", "p_ebit", "psr", "p_capital_giro", "p_acl", "ev_ebitda", "ev_ebit",
  "ev_receita", "earnings_yield", "fcf_yield", "divliq_pl", "divliq_ebitda", "divliq_ebit", "liquidez_corrente", "liquidez_seca",
  "liquidez_imediata", "cobertura_juros", "divida_cp_pct", "margem_bruta", "margem_ebitda", "margem_ebit", "giro_ativo", "pmr", "pme",
  "pmp", "ciclo_financeiro", "roic", "roic_spread", "fco", "capex", "fcl", "ebitda", "capex_depreciacao", "conversao_caixa",
  "dividendos_sobre_fcl", "tir_caixa", "tir_dcf", "evebitda_vs_media5", "cagr_ebitda_5a", "cagr_ebitda_10a", "piotroski", "margem_fcl", "passivos_ativos", "pl_ativos"]);
const SUPRIME_REC = new Set(["pl", "peg", "earnings_yield", "p_ebit", "p_ebitda", "ev_ebit", "ev_ebitda", "tir_implicita"]);
const ROT = {
  empresa: "Empresa", setor_micro: "Setor", preco: "Preço", var_12m: "12 meses", var_ano: "No ano", valor_mercado_brl: "Valor de mercado",
  tir_implicita: "TIR implícita", divliq_ebitda: "Dív. líq./EBITDA", caixa_liquido: "Caixa líquido", caixa_liq_vm: "Caixa líq./Valor mercado", nota_saude: "Nota", ev_ebit: "EV/EBIT", margem_liquida: "Margem líquida", margem_bruta: "Margem bruta",
  margem_ebitda: "Margem EBITDA", cagr_lucro_5a: "CAGR lucro 5a", cagr_receita_5a: "CAGR receita 5a", ev_ebitda: "EV/EBITDA", dy: "Dividend yield",
  pl: "P/L", pvp: "P/VP", roe: "ROE", roic: "ROIC", roa: "ROA", piotroski: "Qualidade contábil", payout: "Payout", lpa: "LPA", vpa: "VPA",
  psr: "PSR", liquidez_corrente: "Liquidez corrente", giro_ativo: "Giro do ativo", pl_ativos: "Patrimônio/Ativos", passivos_ativos: "Passivos/Ativos",
  nota_criterios: "Nota", cresc_lucro_ltm: "Lucro 12m vs anterior", cresc_receita_ltm: "Receita 12m vs anterior", dy_medio_5a: "DY médio 5 anos", anos_pagando: "Anos pagando", aluguel_pct_ff: "Vendida / free float", aluguel_dias: "Dias para cobrir", aluguel_valor: "Posição vendida", free_float: "Free float", margem_fcl: "Margem FCL", fcf_yield: "FCF yield", conversao_caixa: "Conversão de caixa", fcl: "Fluxo de caixa livre",
};
const EXTRA_META = {
  empresa: { nome: "Empresa", unidade: "txt" }, nome: { nome: "Nome", unidade: "txt" }, ticker: { nome: "Ticker", unidade: "txt" },
  setor_micro: { nome: "Setor", unidade: "txt", grupo: "Geral" }, setor_macro: { nome: "Setor macro", unidade: "txt", grupo: "Geral" },
  porte: { nome: "Porte", unidade: "txt", grupo: "Geral" }, tipo: { nome: "Tipo", unidade: "txt", grupo: "Geral" },
  var_ano: { nome: "Variação no ano", unidade: "pct", direcao: 1, grupo: "Preço" }, var_12m: { nome: "Variação em 12 meses", unidade: "pct", direcao: 1, grupo: "Preço" },
  var_5a: { nome: "Variação em 5 anos", unidade: "pct", direcao: 1, grupo: "Preço" },
  margem_fcl: { nome: "Margem de fluxo de caixa livre", unidade: "pct", direcao: 1, grupo: "Caixa", formula: "Fluxo de caixa livre de 12 meses (caixa operacional - investimentos) / receita de 12 meses. Mostra quanto de cada R$ 100 vendidos sobra em caixa." },
  valor_mercado_brl: { nome: "Valor de mercado em R$", unidade: "moeda_grande_brl", direcao: 0, grupo: "Geral", formula: "Valor de mercado em reais (BDR: em dólar x PTAX)." },
  caixa_liquido: { nome: "Caixa líquido", unidade: "moeda_grande", direcao: 1, grupo: "Endividamento", formula: "Caixa e aplicações menos a dívida bruta (o contrário da dívida líquida)." },
  caixa_liq_vm: { nome: "Caixa líquido / valor de mercado", unidade: "pct", direcao: 1, grupo: "Endividamento", formula: "Quanto do valor de mercado da empresa está em caixa líquido." },
  nota_saude: { nome: "Nota saudável", unidade: "x", direcao: 1, grupo: "Geral", formula: "De 0 a 10, média de quatro posições dentro da lista: caixa líquido (caixa menos dívida) / valor de mercado, ROE e FCF yield (maior é melhor) e P/L (menor é melhor). Prejuízo ou caixa livre negativo ficam com zero no item." },
};
const ICONE_GRAF = '<svg viewBox="0 0 24 24"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>';
const ICONE_LUPA = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

/* =====================================================================
   ESTADO E UTILITÁRIOS
   ===================================================================== */
const D = {};
const PAGINA_VIVA = { fn: null };
const HOME_REDESENHAR = { fn: null };   // redesenho da página inicial, usado só no clique em Atualizar   // página com preço de tela que se redesenha a cada cotação ao vivo
let charts = [];
const EST = { homeSeg: "ACAO_BR", tab: { seg: "TODOS", setor: "", porte: "", busca: "", preset: "padrao", sort: { k: "valor_mercado_brl", d: -1 }, colunas: null },
  rkSeg: "TODOS", rkSetor: "", rkAbertos: {}, rkListas: {}, scrFiltros: [],
  scr: { seg: "TODOS", macro: "", micro: "", porte: "", tirMin: "", liqMin: "", pioMin: "", semRec: true, cenario: "" } };

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ok = (v) => typeof v === "number" && isFinite(v);
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };
const NF = (d) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const nf0 = NF(0), nf2 = NF(2);
const ND = '<span class="muted">n/d</span>';

function dataBR(s) { if (!s) return "n/d"; const m = String(s).match(/(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : s; }
function grande(v) {
  const a = Math.abs(v);
  if (a >= 1e12) return nf2.format(v / 1e12) + " tri";
  if (a >= 1e9) return nf2.format(v / 1e9) + " bi";
  if (a >= 1e6) return nf2.format(v / 1e6) + " mi";
  if (a >= 1e3) return nf2.format(v / 1e3) + " mil";
  return nf2.format(v);
}
function meta(k) { return (D.imeta.indicadores[k]) || EXTRA_META[k] || { nome: k, unidade: "x", direcao: 0, formula: "" }; }
function rot(k) { return ROT[k] || meta(k).nome; }
function moedaDe(t) { const m = D.fund[t] && D.fund[t].moeda; return SIMBOLO_MOEDA[m] || "R$"; }
// moeda em que o papel é negociado (preço, liquidez): reais na B3, dólar nas stocks americanas
function moedaPreco(t) { return isStock(t) ? "US$" : "R$"; }
function fmtU(v, u, moeda = "R$") {
  if (v === null || v === undefined || (typeof v === "number" && !isFinite(v))) return ND;
  if (typeof v === "boolean") return v ? "sim" : "não";
  if (typeof v === "string") return esc(v);
  switch (u) {
    case "pct": return nf2.format(v * 100) + "%";
    case "pct_int": return nf2.format(v) + "%";
    case "x": return nf2.format(v);
    case "moeda": return moeda + " " + nf2.format(v);
    case "moeda_brl": return "R$ " + nf2.format(v);
    case "moeda_grande": return moeda + " " + grande(v);
    case "moeda_grande_brl": return "R$ " + grande(v);
    case "dias": return nf0.format(v) + " dias";
    case "anos": case "int": return nf0.format(v);
    case "num": return grande(v);
    case "num_btc": return (Math.abs(v) >= 1 ? nf2.format(v) : new Intl.NumberFormat("pt-BR", { maximumSignificantDigits: 4 }).format(v)) + " BTC";
    default: return nf2.format(v);
  }
}
function fmt(t, k, v) {
  if (v === undefined) v = val(t, k);
  if (k === "piotroski") return pioHtml(v);
  if (k === "preco" || k === "liquidez_21" || k === "liquidez_63") return fmtU(v, meta(k).unidade, moedaPreco(t));
  // stocks: valor de mercado em dólar (o campo guarda reais pela PTAX para comparar com a B3)
  if (k === "valor_mercado_brl" && isStock(t)) { const px = ((D.macro || {}).ptax || {}).valor; return ok(v) && px ? "US$ " + grande(v / px) : ND; }
  return fmtU(v, meta(k).unidade, moedaDe(t));
}
function pioHtml(v) {
  if (!ok(v)) return ND;
  return `<span class="pio" data-tip="Qualidade contábil: ${v} de 9 testes atendidos (Piotroski F-Score)."><span class="pio-dots">${Array.from({ length: 9 }, (_, i) => `<i class="${i < v ? "on" : ""}"></i>`).join("")}</span><b>${v}</b></span>`;
}
function A(t) { return D.univMap[t]; }
function isBDR(t) { return A(t).tipo.startsWith("BDR"); }
// empresas brasileiras listadas via BDR (Nu, Inter, XP...) aparecem junto das ações
function emAcoes(t) { const a = A(t); return a.tipo === "ACAO_BR" || a.grupo_site === "acoes"; }
function isStock(t) { return (A(t) || {}).tipo === "STOCK_US"; }
function isFin(t) { return ["BANCO", "SEGURADORA", "HOLDING_FIN"].includes(A(t).modelo_analise); }
function isRec(t) { return A(t).modelo_analise === "RECUPERACAO"; }
function isCripto(t) { return A(t).modelo_analise === "TESOURARIA_CRIPTO"; }
function semValuation(t) { return isRec(t) || isCripto(t); }
function estado(t) { return (D.fund[t] && D.fund[t].estado) || A(t).estado || null; }
function rotEstado(t) { const e = estado(t); return e ? (e.nivel === "controle" ? "Controle estatal" : "Influência estatal") : ""; }
function quadEstado(t) { const e = estado(t); return e ? `<i class="q-estatal" data-tip="${esc(rotEstado(t) + ": " + e.resumo)}" aria-label="${esc(rotEstado(t))}"></i>` : ""; }
function recNome(t) { const r = A(t).recuperacao || {}; return r.tipo ? `Em recuperação ${r.tipo.toLowerCase()}` : "Em recuperação"; }
function porPapel(t) { return (D.fund[t] && D.fund[t].acoes_por_papel) || A(t).acoes_por_papel || 1; }
function ind(t) { return (D.fund[t] && D.fund[t].ind) || {}; }
function val(t, k) {
  const a = A(t), p = D.prices[t] || {};
  switch (k) {
    case "ticker": return t;
    case "nome": case "empresa": return a.nome;
    case "setor_micro": return a.setor_micro;
    case "setor_macro": return a.setor_macro;
    case "tipo": return TIPO_CURTO[a.tipo];
    case "porte": return ind(t).porte || null;
    case "margem_fcl": { const i = ind(t); if (isFin(t) || !ok(i.fcl) || !ok(i.ev) || !ok(i.ev_receita) || !i.ev_receita) return null; const r = i.ev / i.ev_receita; return r > 0 ? i.fcl / r : null; }
    case "preco": case "var_mes": case "var_ano": case "var_12m": case "var_5a": case "max_52s": case "min_52s": return p[k] ?? null;
    case "nota_saude": return NOTA_SAUDE[t] ?? null;
    case "caixa_liquido": { const dl = ind(t).divida_liquida; return ok(dl) ? -dl : null; }
    case "caixa_liq_vm": { const i = ind(t); if (!ok(i.divida_liquida) || !ok(i.ev)) return null; const vm = i.ev - i.divida_liquida; return vm > 0 ? -i.divida_liquida / vm : null; }
    default: { const v = ind(t)[k]; return v === undefined ? null : v; }
  }
}
function suprimido(t, k) { return semValuation(t) && SUPRIME_REC.has(k); }
function sinal(v) { return ok(v) ? (v > 0 ? "pos" : v < 0 ? "neg" : "") : ""; }
function varHtml(v) { return ok(v) ? `<span class="${sinal(v)}">${v > 0 ? "+" : ""}${nf2.format(v * 100)}%</span>` : ND; }
/* por que cada indicador importa (segundo ícone "?") */
const POR_QUE = {
  // tamanho e mercado
  preco: "É o ponto de partida de todos os múltiplos: o mesmo lucro pode ser barato ou caro dependendo do preço pago.",
  valor_mercado: "Mostra o tamanho da empresa na bolsa. Empresas grandes tendem a ser mais líquidas e estáveis; pequenas, mais voláteis e com mais espaço para crescer.",
  valor_mercado_brl: "Permite comparar o tamanho de empresas brasileiras e estrangeiras na mesma moeda.",
  ev: "Soma o valor das ações com a dívida líquida: é o preço de comprar a empresa inteira, base para comparar empresas com níveis de dívida diferentes.",
  liquidez_21: "Indica se dá para comprar e vender a ação sem mexer no preço. Baixa liquidez dificulta sair da posição.",
  liquidez_63: "Mesma leitura da liquidez de 21 dias, num período maior e mais estável.",
  volatilidade: "Mede o quanto o preço oscila. Mais volatilidade significa mais risco de quedas fortes no curto prazo.",
  beta: "Mostra o quanto a ação acompanha o mercado. Beta acima de 1 amplifica altas e quedas do Ibovespa.",
  drawdown_5a: "A maior queda do pico ao fundo em 5 anos: dá a dimensão do pior momento que o investidor já enfrentou.",
  // governança
  free_float: "Quanto maior a parte negociada em bolsa, mais liquidez e menor o poder isolado do controlador.",
  acoes: "Base dos indicadores por ação. Variações no número de ações mudam o quanto do lucro cabe a cada ação.",
  diluicao_3a: "Emissão de ações reduz a fatia de cada acionista no lucro. Recompra faz o contrário.",
  diluicao_5a: "Mesma leitura da diluição de 3 anos, num horizonte maior.",
  controlador_pct: "Mostra a concentração do poder de decisão. Controle forte pode alinhar ou conflitar com o minoritário.",
  tag_along: "Protege o minoritário: se o controle for vendido, ele recebe parte do prêmio pago ao controlador.",
  recompras_ltm: "Recompra devolve dinheiro ao acionista e aumenta a fatia de cada um no lucro.",
  // valuation
  pl: "Mostra quantos anos de lucro atual o preço paga. Quanto menor, mais barato em relação ao lucro; útil para comparar com o setor e com a própria história.",
  pvp: "Compara o preço com o patrimônio contábil. Importante em bancos e empresas de ativos: abaixo de 1, o mercado paga menos que o valor dos livros.",
  p_ebitda: "Compara o preço com a geração operacional de caixa, sem efeito de juros, impostos e depreciação.",
  p_ebit: "Compara o preço com o lucro operacional, antes de juros e impostos.",
  psr: "Útil para empresas com lucro baixo ou negativo: mostra quanto o mercado paga por cada real de receita.",
  p_ativo: "Indica quanto o mercado paga por cada real de ativos da empresa.",
  p_capital_giro: "Relaciona o preço com os recursos de curto prazo que a empresa tem para operar.",
  p_acl: "Compara o preço com os ativos de curto prazo líquidos; valores baixos indicam margem de segurança patrimonial.",
  ev_ebitda: "Considera a dívida: compara o valor total da empresa com a geração operacional. É o múltiplo mais usado para comparar empresas com estruturas de capital diferentes.",
  ev_ebit: "Como o EV/EBITDA, mas descontando a depreciação, que reflete o desgaste dos ativos.",
  ev_receita: "Compara o valor total da empresa com as vendas; útil para empresas ainda pouco lucrativas.",
  lpa: "É o lucro que cabe a cada ação. Crescimento consistente do LPA sustenta a valorização ao longo do tempo.",
  vpa: "É o patrimônio que cabe a cada ação; referência do valor contábil por papel.",
  peg: "Ajusta o P/L pelo crescimento: um P/L alto pode ser justo se o lucro cresce rápido. Até 1 sugere preço compatível com o crescimento.",
  earnings_yield: "É o inverso do P/L: o retorno do lucro sobre o preço. Permite comparar diretamente com a renda fixa.",
  fcf_yield: "Mostra quanto caixa livre a empresa gera para cada real pago na ação. Caixa, diferente do lucro contábil, não aceita ajustes: é o que paga dividendos e dívida.",
  pl_vs_media5: "Compara o P/L de hoje com a própria média de 5 anos: indica se a ação está mais cara ou mais barata que o normal dela.",
  evebitda_vs_media5: "Compara o EV/EBITDA de hoje com a média de 5 anos da própria empresa.",
  pvp_vs_media5: "Compara o P/VP de hoje com a média de 5 anos, leitura principal para bancos.",
  // TIR e crescimento implícito
  tir_lucro: "Estima o retorno anual que o preço embute pelo lucro. Permite comparar a ação com o retorno da renda fixa.",
  tir_caixa: "Mesma lógica da TIR pelo lucro, usando o caixa livre, que é mais difícil de maquiar.",
  tir_dcf: "Estima o retorno embutido no preço projetando o caixa futuro: é a leitura mais completa de quanto o preço promete.",
  tir_banco: "Para bancos, estima o retorno embutido no preço a partir do ROE e do quanto o lucro é distribuído.",
  tir_implicita: "Resume o retorno anual que o preço de hoje promete se a empresa mantiver o desempenho. Comparar com o juro do título público mostra se o risco compensa.",
  tir_spread_ref: "Mostra quanto a ação promete acima do título público de referência: é o prêmio por correr risco de bolsa.",
  cresc_implicito: "Mostra o crescimento que o preço exige. Se for maior que o histórico, o mercado aposta em algo que a empresa nunca entregou.",
  cresc_historico_ref: "Referência do que a empresa já entregou, para comparar com o crescimento que o preço exige.",
  cresc_gap: "Diferença entre o crescimento exigido pelo preço e o histórico: positivo indica expectativa exigente.",
  taxa_referencia: "Retorno mínimo que um investidor exige da bolsa: título público mais um prêmio de risco.",
  g: "Crescimento de longo prazo usado nas contas de retorno implícito.",
  wacc: "É o custo de todo o capital da empresa. Retorno abaixo dele significa que a empresa destrói valor mesmo dando lucro.",
  // endividamento
  divida_bruta: "Total de empréstimos e financiamentos; ponto de partida para avaliar o risco financeiro.",
  caixa: "Reserva que dá fôlego em crises e permite investir sem depender de crédito.",
  divida_liquida: "Dívida menos caixa: o que a empresa realmente deve. Negativo significa caixa maior que a dívida.",
  divliq_pl: "Mostra o peso da dívida em relação ao capital dos acionistas.",
  divliq_ebitda: "Quantos anos de geração operacional pagariam a dívida. Acima de 3x acende alerta, sobretudo com juros altos.",
  divliq_ebit: "Como a dívida/EBITDA, mas usando o lucro operacional depois da depreciação.",
  pl_ativos: "Mostra quanto dos ativos é financiado com capital próprio. Mais alto significa menos dependência de terceiros.",
  passivos_ativos: "Mostra quanto dos ativos é financiado por terceiros. Mais alto significa mais alavancagem.",
  liquidez_corrente: "Mede se os recursos de curto prazo cobrem as obrigações de curto prazo. Abaixo de 1 indica aperto de caixa.",
  liquidez_seca: "Como a liquidez corrente, sem contar estoques, que podem demorar a virar dinheiro.",
  liquidez_imediata: "Mostra quanto das obrigações de curto prazo o caixa paga hoje.",
  cobertura_juros: "Mostra se o lucro operacional paga os juros com folga. Abaixo de 2x, qualquer piora ameaça a saúde financeira.",
  divida_cp_pct: "Dívida concentrada no curto prazo aumenta o risco de refinanciamento em momentos de crédito caro.",
  // eficiência
  margem_bruta: "Mostra o poder de preço sobre o custo do produto. Margens brutas altas costumam indicar marca forte ou vantagem de custo.",
  margem_ebitda: "Mostra a eficiência operacional: quanto sobra de cada venda antes de juros, impostos e depreciação.",
  margem_ebit: "Eficiência operacional depois da depreciação, que reflete o custo de manter os ativos.",
  margem_liquida: "Mostra quanto de cada real vendido vira lucro para o acionista, depois de todos os custos.",
  giro_ativo: "Mostra quanto a empresa vende para cada real de ativos. Giro alto compensa margens baixas.",
  pmr: "Prazo médio para receber dos clientes. Prazos longos prendem caixa.",
  pme: "Prazo médio dos estoques. Estoques parados consomem caixa e podem perder valor.",
  pmp: "Prazo médio para pagar fornecedores. Prazos maiores financiam a operação.",
  ciclo_financeiro: "Tempo entre pagar fornecedores e receber dos clientes. Quanto menor, menos capital de giro a empresa precisa.",
  estab_margem: "Margens estáveis indicam negócio previsível; oscilações fortes elevam o risco.",
  // rentabilidade
  roe: "Mostra o retorno sobre o dinheiro dos acionistas. ROE alto e sustentável é sinal de negócio de qualidade.",
  roa: "Mostra o retorno sobre todos os ativos, independentemente de como são financiados.",
  roic: "Mostra o retorno sobre todo o capital investido. É o indicador mais direto de criação de valor quando comparado com o custo do capital.",
  roic_spread: "Diferença entre o ROIC e o custo do capital: positiva indica criação de valor.",
  piotroski: "Resume em uma nota de 0 a 9 se a saúde contábil melhorou no último ano: lucro, caixa, dívida, liquidez e eficiência. Notas altas indicam empresa em melhora.",
  nota_criterios: "Resume em uma nota de 0 a 10 quantos critérios fundamentalistas a empresa atende, pesados pela importância de cada um.",
  // crescimento
  cagr_receita_5a: "Mostra se a empresa ganha mercado. Crescimento de receita acima da inflação é a base do crescimento do lucro.",
  cagr_receita_10a: "Crescimento da receita num horizonte longo, que atravessa ciclos econômicos.",
  cagr_ebitda_5a: "Mostra se a geração operacional acompanha o crescimento das vendas.",
  cagr_ebitda_10a: "Crescimento da geração operacional em 10 anos.",
  cagr_lucro_5a: "É o motor da valorização no longo prazo: lucro que cresce sustenta preço e dividendos maiores.",
  cagr_lucro_10a: "Crescimento do lucro em 10 anos, que mostra a consistência ao longo de ciclos.",
  cagr_lpa_5a: "Crescimento do lucro por ação, já descontando emissões de ações.",
  cagr_lpa_10a: "Crescimento do lucro por ação em 10 anos.",
  cagr_dpa_5a: "Mostra se os proventos por ação vêm crescendo, importante para quem busca renda.",
  cagr_dpa_10a: "Crescimento dos proventos por ação em 10 anos.",
  cresc_receita_ltm: "Mostra o ritmo mais recente de vendas, antes de aparecer nas médias de longo prazo.",
  cresc_lucro_ltm: "Mostra o ritmo mais recente do lucro; quedas aqui antecipam problemas.",
  consist_receita: "Crescimento em muitos anos seguidos indica negócio resiliente.",
  consist_lucro: "Lucro que cresce na maioria dos anos é mais confiável que saltos isolados.",
  // caixa
  fco: "É o dinheiro que a operação de fato gera; é mais difícil de maquiar que o lucro.",
  capex: "Investimento em ativos. Necessário para crescer, mas consome caixa que poderia ir para o acionista.",
  fcl: "É o caixa que sobra depois de operar e investir. É ele que paga dividendos, recompras e dívida: a melhor medida da capacidade real de gerar dinheiro.",
  margem_fcl: "Mostra quanto de cada real vendido vira caixa livre. Empresas com margem de caixa alta financiam o próprio crescimento e remuneram o acionista.",
  ebitda: "Aproxima a geração operacional de caixa e é a base dos principais múltiplos de dívida e valuation.",
  capex_depreciacao: "Acima de 1, a empresa investe mais do que o desgaste dos ativos, sinal de expansão; abaixo, pode estar sucateando.",
  conversao_caixa: "Mostra se o lucro vira dinheiro. Abaixo de 0,5 o lucro contábil não está se transformando em caixa.",
  // proventos
  dpa_12m: "É o valor pago por ação nos últimos 12 meses, base do dividend yield.",
  dy: "Mostra o retorno em proventos sobre o preço. Importante para quem busca renda, mas só vale se for sustentável.",
  dy_medio_5a: "A média de 5 anos evita olhar um ano atípico de proventos.",
  payout: "Mostra quanto do lucro é distribuído. Acima de 100%, a empresa paga mais do que lucra, o que não se sustenta.",
  dividendos_sobre_fcl: "Mostra se os proventos cabem no caixa livre. Acima de 1, a empresa paga com caixa acumulado ou dívida.",
  anos_pagando: "Anos seguidos pagando proventos indicam disciplina e previsibilidade de renda.",
  anos_corte: "Cortes frequentes de proventos indicam renda menos confiável.",
  jcp_pct_12m: "JCP tem tributação diferente de dividendos para o investidor; a proporção afeta o retorno líquido.",
  // bancos e seguradoras
  nim: "Margem financeira sobre os ativos: é a principal fonte de lucro de um banco.",
  indice_eficiencia: "Mostra quanto o banco gasta para gerar receita. Quanto menor, mais eficiente.",
  custo_credito_sobre_margem: "Mostra quanto da margem financeira é consumido por calotes. Alto indica risco de crédito.",
  cresc_carteira: "Crescimento da carteira de crédito, motor da receita futura do banco.",
  basileia: "Mede o colchão de capital do banco frente aos riscos. Abaixo do mínimo regulatório limita crescimento e dividendos.",
  inadimplencia_90: "Mostra a qualidade da carteira de crédito: alta inadimplência corrói o lucro.",
  cobertura_pdd: "Mostra quanto das perdas esperadas já está provisionado. Alta cobertura protege resultados futuros.",
  resultado_financeiro_sobre_lucro: "Mostra quanto do lucro da seguradora vem das aplicações financeiras, sensível à taxa de juros.",
  indice_combinado: "Abaixo de 100% a operação de seguros dá lucro antes do resultado financeiro.",
  sinistralidade: "Mostra quanto dos prêmios vira pagamento de sinistros. Quanto menor, mais rentável a carteira.",
  // holding, cripto, BDR
  soma_partes: "Referência do valor das participações a preço de mercado, para medir o desconto da holding.",
  desconto_holding: "Holdings costumam negociar abaixo da soma das partes; desconto acima do histórico pode indicar oportunidade ou problema de governança.",
  btc_em_caixa: "Em empresas de tesouraria em bitcoin, o valor depende diretamente da quantidade de BTC.",
  valor_btc: "Valor de mercado do bitcoin em caixa, base para medir o prêmio pago pela ação.",
  mnav: "Acima de 1, o investidor paga mais pela ação do que valeria comprar o bitcoin diretamente.",
  btc_por_acao: "Mostra quanto bitcoin cada ação representa; emissões de ações diluem esse número.",
  bdr_preco_justo: "Preço do BDR pela cotação lá fora e pelo câmbio: mostra se o BDR está alinhado ao papel original.",
  bdr_agio: "Ágio significa pagar mais do que o papel vale lá fora; deságio, menos.",
  aluguel_valor: "Mostra o tamanho da aposta contra a ação no mercado de aluguel. Posições grandes indicam que muitos investidores esperam queda.",
  aluguel_pct_ff: "Mostra quanto das ações disponíveis no mercado está vendido. Percentuais altos indicam pessimismo concentrado e risco de alta rápida se os vendidos precisarem recomprar.",
  aluguel_dias: "Mostra quantos dias de negociação normal seriam necessários para recomprar toda a posição vendida. Quanto maior, mais difícil e cara a saída dos vendidos.",
  setor_micro: "Empresas do mesmo setor têm margens, dívida e múltiplos parecidos: compare sempre dentro do setor.",
  var_12m: "Mostra o desempenho recente do preço; útil para contexto, não para conclusão sobre o negócio.",
};
function porQue(k) { return POR_QUE[k] || ""; }
function tip(k) {
  const m = meta(k), pq = porQue(k);
  return (m.formula ? `<i class="info" data-tip="${esc(m.nome + ": " + m.formula)}">i</i>` : "") + (pq ? `<i class="info porque" data-tip="${esc("Por que importa: " + pq)}">?</i>` : "");
}
// rola até o elemento descontando o cabeçalho fixo (barra do topo e atalhos do ativo), para o título ficar visível
function irPara(el) {
  if (!el) return;
  // altura que fica presa no topo: para cada elemento fixo, a posição em que ele gruda mais a altura dele
  const fixo = Math.max(0, ...[...document.querySelectorAll(".topo, .ativo-topo")].map((x) => {
    const c = getComputedStyle(x);
    return c.position === "sticky" || c.position === "fixed" ? (parseFloat(c.top) || 0) + x.offsetHeight : 0;
  }));
  const alvo = el.getBoundingClientRect().top + window.scrollY;
  const quanto = Math.max(fixo, 0) + 20;
  window.scrollTo({ top: Math.max(0, alvo - quanto), behavior: "smooth" });
}
function logo(t, cls = "") {
  if (D.logos.has(t)) return `<span class="logo ${cls}"><img src="assets/logos/${t}.svg" alt="" loading="lazy"></span>`;
  return `<span class="logo ini ${cls}">${esc(t.replace(/\d+$/, "").slice(0, 4))}</span>`;
}
function empresa(t, opts = {}) {
  const tag = opts.link === false ? "span" : "a";
  const href = opts.link === false ? "" : ` href="#/ativo/${t}"`;
  return `<${tag} class="empresa"${href}>${logo(t, opts.cls || "")}<span class="nomes"><span class="tk">${t}${quadEstado(t)}${isRec(t) && !opts.semBadge ? '<span class="badge rec">Em recuperação</span>' : ""}</span>${opts.semNome ? "" : `<span class="nm">${esc(A(t).nome)}</span>`}</span></${tag}>`;
}
const mediana = (a) => { const v = a.filter(ok).sort((x, y) => x - y); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
function cor(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
function stripTags(s) { return String(s).replace(/<[^>]+>/g, ""); }
function filtroSeg(lista, seg) {
  if (!seg || seg === "TODOS") return lista;
  if (seg === "STOCK") return (lista === D.tickers ? D.stocks : lista).filter(isStock);
  if (seg === "BDR") return lista.filter((t) => !emAcoes(t));
  if (seg === "ACAO_BR") return lista.filter(emAcoes);
  return lista.filter((t) => A(t).tipo === seg);
}

/* =====================================================================
   CARGA
   ===================================================================== */
async function j(url, opcional) {
  try { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  catch (e) { if (opcional !== undefined) return opcional; throw new Error(`Falha ao carregar ${url}: ${e.message}`); }
}
async function carregar() {
  const [meta_, macro, prices, fund, univ, imeta, notes, config, logos, fiisIdx, mercados] = await Promise.all([
    j("data/meta.json"), j("data/macro.json", {}), j("data/prices.json"), j("data/fundamentals.json"), j("data/universe.json"),
    j("data/indicators_meta.json"), j("data/notes.json", {}), j("data/config.json", {}), j("assets/logos/_index.json", []), j("data/fiis/_index.json", { fiis: [] }), j("data/mercados.json", null)]);
  const etfsIdx = await j("data/etfs/_index.json", { etfs: [] });
  D.etfs = (etfsIdx && etfsIdx.etfs) || [];
  D.etfMap = Object.fromEntries(D.etfs.map((e) => [e.ticker, e]));
  D.vivoEtf = {};
  Object.assign(D, { meta: meta_, macro, prices, fund, imeta, notes, config, cache: {}, logos: new Set(logos) });
  D.univ = univ.filter((a) => fund[a.ticker]);
  D.univMap = Object.fromEntries(univ.map((a) => [a.ticker, a]));
  D.tickers = D.univ.filter((a) => a.tipo !== "STOCK_US").map((a) => a.ticker);   // ações e BDRs da B3
  D.stocks = D.univ.filter((a) => a.tipo === "STOCK_US").map((a) => a.ticker);     // stocks americanas, em dólar
  D.fiis = (fiisIdx && fiisIdx.fiis) || [];
  D.fiiMap = Object.fromEntries(D.fiis.map((f) => [f.ticker, f]));
  D.vivoFii = {};
  D.mercados = mercados;
}
/* ---------------- mercado aberto ou fechado hoje (B3 e bolsa americana) */
const BANDEIRA = {
  brasil: '<svg viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="3" fill="#009b3a"/><path d="M14 3 25 10 14 17 3 10z" fill="#fedf00"/><circle cx="14" cy="10" r="4.2" fill="#002776"/><path d="M10.2 9.3c2.6-.6 5.3-.3 7.6.9" stroke="#fff" stroke-width=".8" fill="none"/></svg>',
  eua: '<svg viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="3" fill="#fff"/><g fill="#b22234">' + [0, 2, 4, 6, 8, 10, 12].map((i) => `<rect y="${i * 20 / 13}" width="28" height="${20 / 13}"/>`).join("") + '</g><rect width="12" height="10.8" fill="#3c3b6e"/><rect width="28" height="20" rx="3" fill="none" stroke="rgba(0,0,0,.15)"/></svg>',
};
function statusMercado(chave) {
  const m = D.mercados && D.mercados[chave];
  const fuso = chave === "brasil" ? "America/Sao_Paulo" : "America/New_York";
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const dia = new Date(hoje + "T12:00:00Z").getUTCDay();
  if (dia === 0 || dia === 6) return { aberto: false, motivo: "final de semana" };
  if (!m) return { aberto: null, motivo: "Calendário indisponível" };
  if (m.feriados && m.feriados[hoje]) return { aberto: false, motivo: m.feriados[hoje] === "Sem pregão" ? "dia sem pregão" : `feriado (${m.feriados[hoje]})` };
  const s = m.sessoes && m.sessoes[hoje];
  if (s) {
    // pregão regular do dia (abertura e fechamento em UTC, com fechamento antecipado quando houver); horas mostradas em Brasília
    const ab = new Date(s[0]), fe = new Date(s[1]), agora = new Date();
    const hBr = (d) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(d).replace(":", "h");
    if (agora < ab) return { aberto: false, motivo: `abre às ${hBr(ab)} (Brasília)` };
    if (agora >= fe) return { aberto: false, motivo: `pregão encerrado às ${hBr(fe)} (Brasília)` };
    return { aberto: true, motivo: `até ${hBr(fe)} (Brasília)` };
  }
  return { aberto: null, motivo: "Calendário desatualizado" };
}
// atualiza os quadros de mercado a cada minuto, para virar aberto/fechado na hora certa sem recarregar a página
setInterval(() => { const el = document.querySelector(".mercados-hoje"); if (el && !document.hidden) el.outerHTML = quadrosMercado(); }, 60000);
function quadrosMercado() {
  return `<div class="mercados-hoje" aria-label="Funcionamento das bolsas hoje">${[["brasil", "Mercado Brasil"], ["eua", "Mercado EUA"]].map(([k, n]) => {
    const st = statusMercado(k), cls = st.aberto === true ? "aberto" : st.aberto === false ? "fechado" : "nd";
    return `<div class="merc-hoje ${cls}" title="${k === "brasil" ? "B3" : "NYSE e Nasdaq"}"><div class="mh-cab">${BANDEIRA[k]}<span>${n}</span></div>
      <div class="mh-st"><i></i>${st.aberto === true ? "Aberto" : st.aberto === false ? "Fechado" : "Sem informação"}</div>${st.motivo ? `<div class="mh-mot">${st.aberto === false && !/^(abre|pregão)/.test(st.motivo) ? "Motivo: " : ""}${esc(st.motivo)}</div>` : ""}</div>`;
  }).join("")}</div>`;
}
const RAMO_VIVO = "https://raw.githubusercontent.com/luizfrb529/analise-fundamentalista/refs/heads/mercado/";
async function jsonVivo(arquivo) {
  try {
    const r = await fetch(`${RAMO_VIVO}${arquivo}?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    return Date.now() - new Date(j.atualizado_em).getTime() < 36 * 3600e3 ? j : null;   // ignora arquivo velho
  } catch (e) { return null; }
}
async function precosAoVivo() {
  const j = await jsonVivo("precos.json");
  if (!j) return;
  D.vivoHora = j.atualizado_em;
  for (const [t, v] of Object.entries(j.precos || {})) {
    const p = D.prices[t];
    if (D.fiiMap && D.fiiMap[t] && ok(v.preco)) { D.vivoFii[t] = { ...v, ao_vivo: j.atualizado_em }; continue; }
    if (D.etfMap && D.etfMap[t] && ok(v.preco)) { D.vivoEtf[t] = { ...v, ao_vivo: j.atualizado_em }; continue; }
    if (!p || !ok(v.preco) || (p.data && v.data < p.data)) continue;
    D.prices[t] = { ...p, preco: v.preco, var_dia: v.var_dia, data: v.data, ao_vivo: j.atualizado_em };
  }
}
async function noticiasAoVivo() {
  if (D.cache.vivoNot === undefined) D.cache.vivoNot = await jsonVivo("noticias.json");
  return D.cache.vivoNot;
}
async function historico(t) {
  if (!D.cache["h" + t]) D.cache["h" + t] = await j(`data/history/${t}.json`, { anual: {}, precos: { semanal: [], diario: [] } });
  return D.cache["h" + t];
}
/* título em inglês? (mesma regra do pipeline, indicators.eh_ingles). Ações da B3 só mostram notícias em português;
   o inglês fica para BDRs e stocks americanas */
const _EN = new Set("the and of to for in on with is are was were its from by at as an this that how why what who will vs after over into new stock stocks shares earnings revenue profit call highlights quarter retirees better buy sell rating price target says said".split(" "));
const _PT = new Set("de da do das dos e em no na nos nas para com que os as um uma por ao aos sobre após ações ação lucro receita dividendos resultado trimestre bolsa veja diz alta queda sobe cai mais seu sua não".split(" "));
function ehIngles(x) {
  if (x.lingua === "en") return true;
  const t = String(x.titulo || "").toLowerCase();
  if (/[ãõçáéíóúâêô]/.test(t)) return false;
  const ws = t.match(/[a-z']+/g) || [];
  return ws.filter((w) => _EN.has(w)).length > ws.filter((w) => _PT.has(w)).length;
}
const aceitaIngles = (t) => !!A(t) && (isStock(t) || String(A(t).tipo || "").startsWith("BDR"));
async function noticias(t) {
  if (!D.cache["n" + t]) {
    const [base, vivo] = await Promise.all([j(`data/news/${t}.json`, { noticias: [], comunicados: [] }), noticiasAoVivo()]);
    const nv = vivo && vivo.por_ticker && vivo.por_ticker[t];
    const r = nv && nv.length ? { ...base, noticias: nv } : base;
    D.cache["n" + t] = aceitaIngles(t) ? r : { ...r, noticias: (r.noticias || []).filter((x) => !ehIngles(x)) };
  }
  return D.cache["n" + t];
}
async function proventos(t) {
  if (!D.cache.div) D.cache.div = await j("data/dividends.json", {});
  return D.cache.div[t] || { lista: [], por_ano: {} };
}

/* =====================================================================
   SELOS DE DESTAQUE
   ===================================================================== */
function pontos(t) {
  const i = ind(t), r = CONFIG.RISCOS, f = CONFIG.FORTALEZAS, sn = i.sinais || {}, out = [];
  const add = (tipo, rotulo, det) => out.push({ tipo, rot: rotulo, det });
  if (!isFin(t)) {
    if (ok(i.divliq_ebitda) && i.divliq_ebitda > r.divliq_ebitda_max) add("neg", "Alavancagem alta", `Dívida líquida de ${nf2.format(i.divliq_ebitda)}x o EBITDA.`);
    if (ok(i.cobertura_juros) && i.cobertura_juros < r.cobertura_juros_min) add("neg", "Juros pesam no resultado", `EBIT cobre ${nf2.format(i.cobertura_juros)}x as despesas financeiras.`);
    if (sn.fcl_negativo_anos >= r.fcl_negativo_anos) add("neg", "Queima de caixa", `Fluxo de caixa livre negativo há ${sn.fcl_negativo_anos} exercícios.`);
  }
  if (ok(i.payout) && i.payout > r.payout_max) add("alerta", "Payout acima do lucro", `Distribui ${nf2.format(i.payout * 100)}% do lucro de 12 meses.`);
  if (ok(i.diluicao_3a) && i.diluicao_3a > r.diluicao_3a_max) add("alerta", "Diluição", `Número de ações subiu ${nf2.format(i.diluicao_3a * 100)}% em 3 anos.`);
  if (sn.margem_queda_3a) add("alerta", "Margem em queda", "Margem líquida caindo há 3 exercícios.");
  if (sn.lucro_caindo) add("alerta", "Lucro em queda", "Lucro de 12 meses abaixo do período anterior.");
  if (ok(i.pl) && i.pl < r.armadilha_pl_max && sn.lucro_caindo && sn.divida_subindo) add("neg", "Possível armadilha de valor", "P/L baixo com lucro caindo e dívida subindo.");
  if (!semValuation(t) && ok(i.cresc_gap) && i.cresc_gap > r.gap_crescimento_max) add("alerta", "Preço exige crescimento alto", `O preço embute ${nf2.format(i.cresc_implicito * 100)}% ao ano, acima do histórico.`);
  if (ok(i.bdr_agio) && i.bdr_agio > r.bdr_agio_max) add("alerta", "BDR com ágio", `BDR ${nf2.format(i.bdr_agio * 100)}% acima do preço justo.`);
  const liq = (D.prices[t] || {}).liquidez_21;
  if (ok(liq) && liq < r.liquidez_min) add("alerta", "Baixa liquidez", `Negocia em média R$ ${grande(liq)} por dia.`);
  if (ok(i.piotroski) && i.piotroski >= f.piotroski_min) add("pos", "Qualidade contábil alta", `Piotroski ${i.piotroski} de 9.`);
  if (ok(i.roe) && i.roe >= f.roe_min && !isRec(t)) add("pos", "ROE elevado", `ROE de ${nf2.format(i.roe * 100)}%.`);
  if (!isFin(t) && ok(i.roic) && i.roic >= f.roic_min) add("pos", "ROIC elevado", `ROIC de ${nf2.format(i.roic * 100)}%.`);
  if (!isFin(t) && ok(i.divliq_ebitda) && i.divliq_ebitda <= f.divliq_ebitda_max && ok(i.ebitda) && i.ebitda > 0) add("pos", i.divliq_ebitda < 0 ? "Caixa líquido" : "Dívida baixa", `Dívida líquida de ${nf2.format(i.divliq_ebitda)}x o EBITDA.`);
  if (ok(i.anos_pagando) && i.anos_pagando >= f.anos_pagando_min) add("pos", "Pagadora consistente", `${i.anos_pagando} anos seguidos pagando proventos.`);
  if (ok(i.bdr_agio) && i.bdr_agio <= -f.bdr_desagio_min) add("pos", "BDR com deságio", `BDR ${nf2.format(-i.bdr_agio * 100)}% abaixo do preço justo.`);
  return out;
}

/* =====================================================================
   ROTEADOR
   ===================================================================== */
function rota() {
  const h = location.hash.replace(/^#\/?/, "");
  const [caminho, qs] = h.split("?");
  const partes = caminho.split("/").filter(Boolean);
  return { r: partes[0] || "", p: partes[1] || "", q: new URLSearchParams(qs || "") };
}
function destruirGraficos() { charts.forEach((c) => { try { c.destroy(); } catch (e) {} }); charts = []; }
async function render() {
  destruirGraficos();
  fecharModal();
  const { r, p, q } = rota();
  let ativoMenu = r;
  if (r === "ativos" || r === "filtros") ativoMenu = q.get("seg") === "BDR" ? "bdrs" : q.get("seg") === "STOCK" ? "stocks" : "acoes";
  if (r === "etf") ativoMenu = "etfs";
  if (r === "ativo" && D.univMap[p.toUpperCase()]) ativoMenu = isStock(p.toUpperCase()) ? "stocks" : emAcoes(p.toUpperCase()) ? "acoes" : "bdrs";
  PAGINA_VIVA.fn = null;
  $$(".menu-item > a, .gaveta > a").forEach((a) => a.classList.toggle("ativo", a.dataset.rota === ativoMenu));
  $("#gaveta-btn").classList.toggle("ativo", $$(".gaveta > a").some((a) => a.dataset.rota === ativoMenu));
  $("#menu").classList.remove("aberto");
  gaveta(false);
  const app = $("#app");
  try {
    if (r === "") pgHome(app);
    else if (r === "ativos") pgAtivos(app, q);
    else if (r === "rankings") pgRankings(app, q);
    else if (r === "ativo") await pgAtivo(app, p.toUpperCase());
    else if (r === "comparar") pgComparar(app, q);
    else if (r === "calendario") pgCalendario(app, q);
    else if (r === "retorno") await pgRetorno(app, q);
    else if (r === "simulador") await pgSimulador(app, q);
    else if (r === "fiis") pgFiis(app, q);
    else if (r === "fii") await pgFii(app, p.toUpperCase());
    else if (r === "etfs") pgEtfs(app, q);
    else if (r === "etf") await pgEtf(app, p.toUpperCase());
    else if (r === "filtros") pgFiltros(app);
    else if (r === "estudar") pgEstudar(app);
    else if (r === "saudaveis") pgSaudaveis(app, q);
    else if (r === "superciclo") pgSuperciclo(app);
    else if (r === "commodities") await pgCommodities(app);
    else if (r === "juros") await pgJuros(app, q);
    else if (r === "bitcoin") await pgBitcoin(app);
    else if (r === "gurus") await pgGurus(app);
    else if (r === "guru") await pgGuru(app, p, q);
    else if (r === "aluguel") await pgAluguel(app, q);
    else if (r === "fluxo") await pgFluxo(app);
    else if (r === "agenda") await pgAgenda(app, q);
    else if (r === "tecnica") await pgTecnica(app, q);
    else app.innerHTML = '<div class="cartao"><h1>Página não encontrada</h1><p><a class="lk" href="#/">Voltar ao início</a></p></div>';
    preencherMM200();
    preencherIndices();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="cartao"><h2>Erro ao montar a página</h2><p class="sub">${esc(e.message)}</p></div>`;
  }
  window.scrollTo(0, 0);
}
function trilha(itens) { return `<nav class="trilha-nav"><a href="#/">Início</a>${itens.map(([n, h]) => ` › ${h ? `<a href="${h}">${esc(n)}</a>` : `<span>${esc(n)}</span>`}`).join("")}</nav>`; }
function pilulasData() {
  return `<div class="datas"><span class="pilula"><i></i>Fechamento de ${dataBR(D.meta.data_fechamento)}</span><span class="pilula">Balanços até o ${esc(D.meta.balancos_ate || "n/d")}</span></div>`;
}

/* =====================================================================
   MENU SUSPENSO
   ===================================================================== */
function itemMenu(t) { return `<a class="item" href="#/ativo/${t}">${logo(t, "p")}<span><b>${t}</b><small>${esc(A(t).nome)}</small></span></a>`; }
function montarMenus() {
  const acoes = D.tickers.filter(emAcoes);
  const setores = [...new Set(acoes.map((t) => A(t).setor_macro))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  $("#mega-acoes").innerHTML = `
    <div class="mega-col"><h5>Setores</h5>${setores.map((s) => `<a class="item" href="#/ativos?seg=ACAO_BR&setor=${encodeURIComponent(s)}">${esc(s)}</a>`).join("")}</div>
    <div class="mega-col"><h5>Listas rápidas</h5>
      <a class="item" href="#/rankings?foco=roe&seg=ACAO_BR">Maior ROE</a>
      <a class="item" href="#/rankings?foco=dy&seg=ACAO_BR">Maior dividend yield</a><a class="item" href="#/rankings?seg=ACAO_BR">Nota por critérios</a><a class="item" href="#/rankings?foco=piotroski&seg=ACAO_BR">Qualidade contábil</a>
      <a class="item" href="#/rankings?foco=pl&seg=ACAO_BR">Menor P/L</a><a class="item" href="#/ativos?seg=ACAO_BR&porte=small">Small caps</a><a class="item" href="#/rankings?foco=vendida&seg=ACAO_BR">Maiores posições vendidas</a>
      <a class="item" href="#/filtros">Filtros avançados</a></div>
    <div class="rodape-mega"><a class="lk" href="#/ativos?seg=ACAO_BR">Ver todas as ações →</a></div>`;
  const bdrs = D.tickers.filter((t) => !emAcoes(t)).sort((a, b) => (ind(b).valor_mercado_brl || 0) - (ind(a).valor_mercado_brl || 0));
  $("#mega-bdrs").innerHTML = `
    <div class="mega-col"><h5>Setores</h5>${[...new Set(D.tickers.filter((t) => !emAcoes(t)).map((t) => A(t).setor_macro))].sort((a, b) => a.localeCompare(b, "pt-BR")).map((x) => `<a class="item" href="#/ativos?seg=BDR&setor=${encodeURIComponent(x)}">${esc(x)}</a>`).join("")}</div>
    <div class="mega-col"><h5>Listas rápidas</h5><a class="item" href="#/rankings?seg=BDR">Nota por critérios</a><a class="item" href="#/rankings?foco=roe&seg=BDR">Maior ROE</a><a class="item" href="#/rankings?foco=margem&seg=BDR">Maior margem líquida</a>
      <a class="item" href="#/rankings?foco=cresc&seg=BDR">Crescimento do lucro</a><a class="item" href="#/rankings?foco=piotroski&seg=BDR">Qualidade contábil</a></div>
    <div class="rodape-mega"><a class="lk" href="#/ativos?seg=BDR">Ver todos os BDRs →</a></div>`;
  const mg = $("#mega-stocks");
  if (mg) mg.innerHTML = `
    <div class="mega-col"><h5>Setores</h5>${[...new Set(D.stocks.map((t) => A(t).setor_macro))].sort((a, b) => a.localeCompare(b, "pt-BR")).map((x) => `<a class="item" href="#/ativos?seg=STOCK&setor=${encodeURIComponent(x)}">${esc(x)}</a>`).join("")}</div>
    <div class="mega-col"><h5>Listas rápidas</h5><a class="item" href="#/rankings?seg=STOCK">Nota por critérios</a><a class="item" href="#/rankings?foco=roe&seg=STOCK">Maior ROE</a><a class="item" href="#/rankings?foco=pl&seg=STOCK">Menor P/L</a>
      <a class="item" href="#/rankings?foco=cresc&seg=STOCK">Crescimento do lucro</a><a class="item" href="#/rankings?foco=piotroski&seg=STOCK">Qualidade contábil</a></div>
    <div class="rodape-mega"><a class="lk" href="#/ativos?seg=STOCK">Ver todas as stocks →</a></div>`;
  $$(".mega a").forEach((a) => a.addEventListener("click", () => { a.blur(); document.activeElement && document.activeElement.blur(); }));
}

/* =====================================================================
   INÍCIO
   ===================================================================== */
const LISTAS_HOME = [
  { id: "dy", nome: "Maiores dividend yield", desc: "Últimos 12 meses, de quem distribui menos do que lucra.", k: "dy", dir: 1, f: (t) => ok(ind(t).payout) && ind(t).payout > 0 && ind(t).payout < 1, link: "#/rankings?foco=dy" },
  { id: "vm", nome: "Maiores por valor de mercado", desc: (seg) => seg === "STOCK" ? "Empresas ordenadas pelo valor de mercado em dólares." : "Empresas ordenadas pelo valor de mercado em reais.", k: "valor_mercado_brl", dir: 1, f: () => true, link: "#/ativos" },
  { id: "roe", nome: "Maior ROE", desc: "Lucro de 12 meses sobre o patrimônio líquido.", k: "roe", dir: 1, f: (t) => !isRec(t), link: "#/rankings?foco=roe" },
  { id: "nota", nome: "Melhor nota por critérios", desc: "Critérios fundamentalistas ponderados por importância, de 0 a 10.", k: "nota_criterios", dir: 1, f: (t) => entraNota(t), link: "#/rankings", desempate: "roe" },
  { id: "pl", nome: "Menor P/L", desc: "Preço sobre lucro, só empresas com lucro positivo.", k: "pl", dir: -1, f: (t) => !semValuation(t) && ind(t).pl > 0, link: "#/rankings?foco=pl" },
  { id: "small", nome: "Small caps com maior ROE", desc: (seg) => seg === "STOCK" ? "Valor de mercado até US$ 2 bilhões." : "Valor de mercado até R$ 10 bilhões.", k: "roe", dir: 1, f: (t) => !isRec(t) && ehSmall(t), link: "#/ativos?porte=small" },
];
/* small cap: até R$ 10 bi na B3; nas stocks americanas, até US$ 2 bi (corte usual do mercado americano) */
function ehSmall(t) {
  if (isStock(t)) { const v = ind(t).valor_mercado_brl, px = ((D.macro || {}).ptax || {}).valor; return ok(v) && !!px && v / px <= CONFIG.SMALL_CAP_MAX_USD; }
  return ok(ind(t).valor_mercado_brl) && ind(t).valor_mercado_brl <= CONFIG.SMALL_CAP_MAX;
}
function topLista(L, base, n = 5) {
  return base.filter(L.f).map((t) => [t, val(t, L.k)]).filter(([, v]) => ok(v))
    .sort((a, b) => (L.dir > 0 ? b[1] - a[1] : a[1] - b[1]) || (L.desempate ? (ind(b[0])[L.desempate] || 0) - (ind(a[0])[L.desempate] || 0) : 0)).slice(0, n);
}
const fiiPvp = (f) => { const p = fiiPreco(f.ticker, f.preco); return ok(p) && ok(f.vp_cota) && f.vp_cota > 0 ? p / f.vp_cota : f.p_vp; };
const fiiDy = (f) => { if (f.dy_parcial_meses) return null; const p = fiiPreco(f.ticker, f.preco); return ok(p) && ok(f.rend_12m) && p > 0 ? f.rend_12m / p : f.dy_12m; };
const FII_METRICAS = {
  dy: { nome: "Maiores dividend yield", curto: "DY 12m", desc: "Rendimentos dos últimos 12 meses sobre o preço da cota.", v: fiiDy, dir: 1, fmt: (v) => fmtU(v, "pct") },
  pl: { nome: "Maior patrimônio líquido", curto: "Patrimônio", desc: "Tamanho do fundo pelo último informe entregue à CVM.", v: (f) => f.pl, dir: 1, fmt: (v) => "R$ " + grande(v) },
  pvp: { nome: "Menor P/VP", curto: "P/VP", desc: "Preço da cota sobre o valor patrimonial por cota.", v: (f) => { const x = fiiPvp(f); return ok(x) && x > 0 ? x : null; }, dir: -1, fmt: (v) => fmtU(v, "x") },
  cresc: { nome: "Rendimentos que mais cresceram", curto: "Rend. 3 anos", desc: "Crescimento anual dos rendimentos por cota em 3 anos, ajustado por desdobramentos.", v: (f) => f.cagr_rend_3a, dir: 1, fmt: (v) => fmtU(v, "pct") },
  liq: { nome: "Maior liquidez diária", curto: "Liquidez diária", desc: "Volume médio negociado nos últimos 21 pregões.", v: (f) => f.liquidez_21, dir: 1, fmt: (v) => "R$ " + grande(v) },
  vp: { nome: "Valor patrimonial que mais cresceu", curto: "VP 3 anos", desc: "Crescimento anual da cota patrimonial em 3 anos, ajustado por desdobramentos.", v: (f) => f.cagr_vp_3a, dir: 1, fmt: (v) => fmtU(v, "pct") },
};
function topFii(k, lista, n = 5) {
  const M = FII_METRICAS[k];
  return lista.map((f) => [f, M.v(f)]).filter(([, v]) => ok(v)).sort((a, b) => M.dir > 0 ? b[1] - a[1] : a[1] - b[1]).slice(0, n);
}
const fundoHtml = (f, link = false) => `<${link ? `a href="#/fii/${f.ticker}"` : "span"} class="empresa">${logo(f.ticker)}<span class="nomes"><span class="tk">${f.ticker}</span><span class="nm">${esc(f.nome || "")}</span></span></${link ? "a" : "span"}>`;
const SETORES_PERENES = ["Energia elétrica", "Saneamento", "Seguros", "Telecom", "Financeiro"];
async function feedNoticias() {
  if (!D.cache.feed) {
    const [base, vivo] = await Promise.all([j("data/news/_feed.json", { noticias: [], comunicados: [] }), noticiasAoVivo()]);
    D.cache.feed = vivo && vivo.feed && vivo.feed.length ? { ...base, noticias: vivo.feed } : base;
  }
  return D.cache.feed;
}
/* página inicial: ativos acima e abaixo da média de 200 dias (data/tecnica/mm200.json) */
async function mm200Home(tks, nomeSeg, link = (t) => `#/ativo/${t}`) {
  const box = $("#mm200-box"); if (!box) return;
  const m = D.cache.mm200 || (D.cache.mm200 = await j("data/tecnica/mm200.json", {}));
  const linhas = tks.map((t) => {
    const x = m[t]; if (!x || !x.mm200 || isRec(t)) return null;
    const p = (D.prices[t] && D.prices[t].preco) || (D.vivoFii && D.vivoFii[t] && D.vivoFii[t].preco) || x.fech;
    return { t, dist: p / x.mm200 - 1, mm: x.mm200 };
  }).filter(Boolean);
  if (!linhas.length) { box.innerHTML = '<p class="vazio">Sem histórico de 200 pregões neste recorte.</p>'; return; }
  const acima = linhas.filter((l) => l.dist >= 0).sort((a, b) => b.dist - a.dist), abaixo = linhas.filter((l) => l.dist < 0).sort((a, b) => a.dist - b.dist);
  EST.mm200Aba = EST.mm200Aba || "abaixo";
  const lista = EST.mm200Aba === "acima" ? acima : abaixo, todos = !!EST.mm200Todos, mostra = todos ? lista : lista.slice(0, 10);
  const mx = Math.max(...lista.map((l) => Math.abs(l.dist)), 0.0001);
  $("#sub-mm200").innerHTML = `${acima.length} de ${linhas.length} ${nomeSeg} estão acima da média de 200 dias. A distância mostra quanto o preço está acima ou abaixo da média. <i class="info" data-tip="${esc(TEC_TIPS.mm200)}">?</i>`;
  box.innerHTML = `<div class="segmentado" id="mm200-abas"><button data-a="acima" class="${EST.mm200Aba === "acima" ? "ativo" : ""}">Acima da média <span class="muted">${acima.length}</span></button><button data-a="abaixo" class="${EST.mm200Aba === "abaixo" ? "ativo" : ""}">Abaixo da média <span class="muted">${abaixo.length}</span></button></div>
    <div class="tabela-wrap"><table class="mm2-tab"><thead><tr><th>#</th><th>Ativo</th><th>Distância da média</th><th class="n">Distância</th></tr></thead><tbody>
    ${mostra.map((l, k) => `<tr class="clicavel" data-ir="${link(l.t)}"><td class="muted">${k + 1}</td><td><a href="${link(l.t)}" class="mm2-tk">${logo(l.t, "mini")}<b>${l.t}</b></a></td>
      <td class="mm2-barra"><span><i class="${l.dist >= 0 ? "pos" : "neg"}" style="width:${(Math.abs(l.dist) / mx) * 100}%"></i></span></td>
      <td class="n"><b class="${l.dist >= 0 ? "pos" : "neg"}">${l.dist >= 0 ? "+" : "−"}${nf2.format(Math.abs(l.dist) * 100)}%</b></td></tr>`).join("") || '<tr><td colspan="4" class="vazio">Nenhum ativo neste lado.</td></tr>'}
    </tbody></table></div>
    ${lista.length > 10 ? `<div class="linha centro" style="margin-top:12px"><button class="btn-contorno" id="mm200-todos">${todos ? "Mostrar só os 10 primeiros" : `Ver todos (${lista.length})`}</button></div>` : ""}`;
  $$("#mm200-abas button").forEach((b) => b.onclick = () => { EST.mm200Aba = b.dataset.a; EST.mm200Todos = false; mm200Home(tks, nomeSeg, link); });
  const bt = $("#mm200-todos"); if (bt) bt.onclick = () => { EST.mm200Todos = !todos; mm200Home(tks, nomeSeg, link); };
  $$("#mm200-box tr[data-ir]").forEach((tr) => tr.onclick = (e) => { if (!e.target.closest("a")) location.hash = tr.dataset.ir; });
}
/* página inicial: mapa de altas e baixas do dia (treemap). Tamanho = volume médio diário negociado (21 pregões);
   cor = variação do dia. Preço de tela do ramo "mercado" (atualizado a cada 5 minutos no pregão). */
const ICONE_ATUALIZAR = '<svg class="ic-atualizar" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function mapaDia(tks, seg, nomeSeg) {
  const box = $("#mapa-dia"); if (!box) return;
  const fii = seg === "FII";
  const dados = tks.map((t) => {
    const p = fii ? D.vivoFii[t] : D.prices[t];
    const liq = fii ? (D.fiiMap[t] || {}).liquidez_21 : p && p.liquidez_21;
    if (!p || !ok(p.var_dia) || !ok(p.preco)) return null;
    return { t, v: p.var_dia, preco: p.preco, data: p.data, liq };
  }).filter(Boolean);
  // só quem negociou no último pregão do recorte (BDR sem negócio no dia carrega a variação de dias atrás)
  const ref = dados.reduce((m, x) => (x.data > m ? x.data : m), "");
  const hoje = dados.filter((x) => x.data === ref && x.v !== 0);
  const hora = D.vivoHora ? new Date(D.vivoHora) : null;
  // pregão em andamento: mostra a hora do preço de tela; pregão encerrado (noite, fim de semana): só o fechamento
  const diaHora = hora ? `${hora.getFullYear()}-${String(hora.getMonth() + 1).padStart(2, "0")}-${String(hora.getDate()).padStart(2, "0")}` : "";
  $("#mapa-hora").textContent = !ref ? "" : hora && diaHora === ref && (hora.getHours() * 100 + hora.getMinutes()) <= 1830
    ? `Pregão de ${dataBR(ref)} · preços às ${hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
    : `Fechamento do pregão de ${dataBR(ref)}`;
  if (!hoje.length) { box.innerHTML = '<p class="vazio">Sem variações do dia para este recorte.</p>'; $("#mapa-nota").textContent = ""; return; }
  const altas = hoje.filter((x) => x.v > 0).sort((a, b) => b.v - a.v), baixas = hoje.filter((x) => x.v < 0).sort((a, b) => a.v - b.v);
  const link = (t) => fii ? `#/fii/${t}` : `#/ativo/${t}`;
  const nomeDe = (t) => (fii ? (D.fiiMap[t] || {}).nome : (A(t) || {}).nome) || "";
  const moeda = (t) => !fii && isStock(t) ? "US$" : "R$";
  const maxA = Math.max(...altas.map((x) => x.v), 0.0001), maxB = Math.max(...baixas.map((x) => -x.v), 0.0001);
  const lista = (itens, tit, cls, mx) => `<div class="hb-lista ${cls}"><div class="hb-cab"><span>${tit}</span><b>${itens.length}</b></div>
    <div class="hb-rol">${itens.length ? itens.map((x) => {
      const pc = `${x.v > 0 ? "+" : "−"}${nf2.format(Math.abs(x.v) * 100)}%`;
      return `<a class="hb-linha" href="${link(x.t)}" style="--b:${(Math.abs(x.v) / mx * 100).toFixed(1)}%">${logo(x.t, "mini")}<span class="hb-id"><b>${x.t}</b><small>${esc(nomeDe(x.t))}</small></span><span class="hb-preco">${moeda(x.t)} ${nf2.format(x.preco)}</span><span class="hb-var">${pc}</span></a>`;
    }).join("") : '<p class="vazio">Nenhum ativo neste lado.</p>'}</div></div>`;
  box.innerHTML = `<div class="hb">${lista(altas, "Altas", "pos", maxA)}${lista(baixas, "Baixas", "neg", maxB)}</div>`;
  $("#mapa-nota").textContent = `${altas.length} ${nomeSeg} subiram e ${baixas.length} caíram no pregão, ordenados da maior para a menor variação. Preços do Yahoo Finance com atraso de até 15 minutos, buscados a cada 5 minutos durante o pregão. Conteúdo informativo, não é recomendação.`;
}
function pgHome(app) {
  const nome = () => EST.homeSeg === "BDR" ? "BDRs" : EST.homeSeg === "FII" ? "FIIs" : EST.homeSeg === "STOCK" ? "stocks" : "ações";
  EST.homeSetores = EST.homeSetores || [];
  EST.homeFeed = EST.homeFeed || { aba: "noticias", n: 15 };
  app.innerHTML = `
  <section class="hero">
    ${quadrosMercado()}
    <h1>Análise fundamentalista</h1>
    <p>Indicadores, qualidade e valuation de ${D.tickers.length} ações e BDRs${(D.fiis || []).length ? `, ${D.fiis.length} fundos imobiliários` : ""}${D.stocks.length ? ` e ${D.stocks.length} stocks americanas` : ""}, calculados a partir das demonstrações e informes oficiais.</p>
    <div class="busca-grande busca"><input type="search" id="busca-home" placeholder="Digite o nome da empresa, o código ou o setor" autocomplete="off" aria-label="Buscar ativo">
      <button class="ir" id="busca-home-ir" aria-label="Buscar">${ICONE_LUPA}</button><div class="busca-lista" id="busca-home-lista" hidden></div></div>
    <div class="linha centro" style="margin-top:26px"><div class="segmentado" id="home-seg"><button data-s="ACAO_BR" class="${EST.homeSeg === "ACAO_BR" ? "ativo" : ""}">Ações</button><button data-s="BDR" class="${EST.homeSeg === "BDR" ? "ativo" : ""}">BDRs</button><button data-s="FII" class="${EST.homeSeg === "FII" ? "ativo" : ""}">FIIs</button><button data-s="STOCK" class="${EST.homeSeg === "STOCK" ? "ativo" : ""}">Stocks</button></div></div>
  </section>
  <div class="filtro-setores">
    <div class="linha">
      <div class="dropdown"><button class="btn peq" id="fs-btn">Setores <span id="fs-qtd"></span> ▾</button><div class="dropdown-painel" id="fs-painel" hidden></div></div>
      <div class="chips" id="fs-chips"></div>
      <button class="btn peq" id="fs-limpar" hidden>Limpar filtro ✕</button>
    </div>
    <div class="perenes" id="perenes">
      <div><b>Setores perenes</b> <span class="sub">Energia elétrica, saneamento, telecom, seguros e bancos. Vendem serviços essenciais, com demanda estável mesmo em crise, contratos regulados e histórico de dividendos. Tendem a cair menos em recessões, mas também crescem menos nos ciclos de alta.</span></div>
      <button class="btn peq" id="fs-perenes">Ver só os perenes</button>
    </div>
  </div>
  <section class="secao${lsGet("mapaFechado", false) ? " fechado" : ""}" id="sec-mapa">
    <div class="secao-cab"><h2 class="titulo-barra" id="tit-mapa"><button class="mapa-dobra" id="mapa-dobra" aria-expanded="${!lsGet("mapaFechado", false)}" title="Expandir ou ocultar">Altas e baixas do dia<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></h2>
      <div class="linha"><span class="sub" id="mapa-hora"></span><button class="btn peq" id="mapa-atualizar" title="Buscar o último preço disponível">${ICONE_ATUALIZAR} Atualizar</button></div></div>
    <div class="mapa-dia" id="mapa-dia"><div class="carregando"><span></span>Carregando</div></div>
    <p class="sub" id="mapa-nota" style="margin-top:8px"></p>
  </section>
  <section class="secao">
    <div class="secao-cab"><h2 class="titulo-barra" id="tit-listas"></h2></div>
    <div class="listas" id="listas"></div>
    <div class="linha centro" style="margin-top:22px"><a class="btn-contorno" id="link-tabela" href="#/ativos">Ver tabela completa ›</a></div>
  </section>
  <section class="secao" id="sec-mm200">
    <div class="secao-cab"><h2 class="titulo-barra" id="tit-mm200">Acima e abaixo da média de 200 dias</h2></div>
    <p class="sub" id="sub-mm200" style="margin:-6px 0 12px"></p>
    <div class="cartao" id="mm200-box"><div class="carregando"><span></span>Carregando</div></div>
  </section>
  <section class="secao">
    <div class="secao-cab"><h2 class="titulo-barra" id="tit-agenda">Próximos resultados</h2><div class="linha" id="home-ag-acoes"><button class="btn peq" id="home-ag-xls">Baixar Excel</button><a class="lk" href="#/calendario">Ver calendário completo →</a></div></div>
    <div class="ag-faixa" id="home-agenda"></div>
  </section>
  <section class="secao">
    <div class="secao-cab"><h2 class="titulo-barra" id="tit-setores"></h2><span class="sub" id="sub-setores">Medianas de P/L, ROE e dividend yield de cada setor</span></div>
    <div class="setores" id="setores"></div>
  </section>
  <section class="secao">
    <div class="secao-cab"><h2 class="titulo-barra" id="tit-feed">Notícias e comunicados</h2>
      <div class="abas" id="feed-abas" style="margin:0"><button data-a="noticias">Imprensa</button><button data-a="comunicados">Relações com investidores</button></div></div>
    <div class="cartao" id="feed"><div class="carregando"><span></span>Carregando</div></div>
  </section>`;
  ligarBusca($("#busca-home"), $("#busca-home-lista"), $("#busca-home-ir"));
  const ehFii = () => EST.homeSeg === "FII";
  const setoresDoSeg = () => ehFii() ? [...new Set((D.fiis || []).map((f) => f.setor || "Outros"))].sort((a, b) => a.localeCompare(b, "pt-BR"))
    : [...new Set(filtroSeg(D.tickers, EST.homeSeg).map((t) => A(t).setor_macro))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const baseFii = () => (D.fiis || []).filter((f) => !EST.homeSetores.length || EST.homeSetores.includes(f.setor || "Outros"));
  const base = () => {
    const l = filtroSeg(D.tickers, EST.homeSeg);
    return EST.homeSetores.length ? l.filter((t) => EST.homeSetores.includes(A(t).setor_macro)) : l;
  };
  const painel = () => {
    const ss = setoresDoSeg();
    $("#fs-painel").innerHTML = `<div><b>Escolha um ou mais setores</b></div>
      ${ss.map((x) => `<label><input type="checkbox" value="${esc(x)}" ${EST.homeSetores.includes(x) ? "checked" : ""}> ${esc(x)}${!ehFii() && SETORES_PERENES.includes(x) ? ' <span class="badge pos">perene</span>' : ""}</label>`).join("")}`;
    $("#fs-painel").onchange = (e) => { const v = e.target.value; EST.homeSetores = e.target.checked ? [...EST.homeSetores, v] : EST.homeSetores.filter((x) => x !== v); desenhar(); };
  };
  $("#fs-btn").onclick = (e) => { e.stopPropagation(); painel(); $("#fs-painel").hidden = !$("#fs-painel").hidden; };
  document.addEventListener("click", (e) => { const p = $("#fs-painel"); if (p && !p.contains(e.target) && e.target.id !== "fs-btn") p.hidden = true; });
  $("#fs-perenes").onclick = () => { EST.homeSetores = SETORES_PERENES.filter((x) => setoresDoSeg().includes(x)); desenhar(); };
  const desenharFeed = async () => {
    if (ehFii()) return desenharFeedFii();
    const f = await feedNoticias(), perm = new Set(base()), aba = EST.homeFeed.aba;
    $$("#feed-abas button").forEach((b) => b.classList.toggle("ativo", b.dataset.a === aba));
    // notícia em inglês só nos recortes de BDRs e stocks; nas ações, só português
    const soPt = aba === "noticias" && EST.homeSeg !== "BDR" && EST.homeSeg !== "STOCK";
    const itens = (f[aba] || []).filter((x) => !(soPt && ehIngles(x)))
      .filter((x) => (x.tickers || []).some((t) => perm.has(t)));
    const mostra = itens.slice(0, EST.homeFeed.n);
    $("#feed").innerHTML = mostra.length ? `<div class="feed">${mostra.map((x) => {
      const ts = (x.tickers || []).filter((t) => perm.has(t)).slice(0, 4);
      const quando = x.data ? (aba === "noticias" ? new Date(x.data).toLocaleDateString("pt-BR") : dataBR(x.data)) : "";
      return `<div class="feed-item"><div class="feed-logos">${ts.map((t) => `<a href="#/ativo/${t}" data-tip="${esc(A(t).nome)}">${logo(t, "p")}</a>`).join("")}</div>
        <div style="min-width:0"><a class="feed-tit" href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.titulo)}</a>
        <div class="meta">${ts.map((t) => `<a href="#/ativo/${t}"><b>${t}</b></a>`).join(" · ")} · ${esc(aba === "noticias" ? (x.veiculo || "") : (x.categoria || ""))} · ${quando}</div></div></div>`; }).join("")}</div>
      ${itens.length > mostra.length ? `<div class="linha centro" style="margin-top:12px"><button class="btn-contorno" id="feed-mais">Ver mais (${itens.length - mostra.length})</button></div>` : ""}
      <p class="sub" style="margin-top:10px">${aba === "noticias" ? "Imprensa: Google News, atualizado diariamente. A imprensa interpreta; o comunicado oficial é a fonte." : "Relações com investidores: fatos relevantes, releases e apresentações de resultados (CVM) e resultados entregues à SEC."}</p>`
      : '<p class="vazio">Sem itens para os setores selecionados.</p>';
    if ($("#feed-mais")) $("#feed-mais").onclick = () => { EST.homeFeed.n += 15; desenharFeed(); };
  };
  $$("#feed-abas button").forEach((b) => b.onclick = () => { EST.homeFeed = { aba: b.dataset.a, n: 15 }; desenharFeed(); });
  let nDocsFii = 15;
  const desenharFeedFii = () => {
    const docs = baseFii().flatMap((f) => (f.docs || []).map((x) => ({ ...x, f }))).sort((a, b) => String(b.entrega || "").localeCompare(String(a.entrega || "")));
    const mostra = docs.slice(0, nDocsFii);
    $("#feed").innerHTML = mostra.length ? `<div class="feed">${mostra.map((x) => `<div class="feed-item"><div class="feed-logos"><a href="#/fii/${x.f.ticker}" data-tip="${esc(x.f.nome)}">${logo(x.f.ticker, "p")}</a></div>
        <div style="min-width:0"><a class="feed-tit" href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.tipo || x.categoria)}</a>
        <div class="meta"><a href="#/fii/${x.f.ticker}"><b>${x.f.ticker}</b></a> · ${esc(x.categoria || "")} · ${dataBR(String(x.entrega || "").slice(0, 10))}</div></div></div>`).join("")}</div>
      ${docs.length > mostra.length ? `<div class="linha centro" style="margin-top:12px"><button class="btn-contorno" id="feed-mais">Ver mais (${docs.length - mostra.length})</button></div>` : ""}
      <p class="sub" style="margin-top:10px">Documentos oficiais mais recentes de cada fundo: FundosNet (B3) para FIIs e Fiagros, CVM para FI-Infra.</p>`
      : '<p class="vazio">Sem documentos para os setores selecionados.</p>';
    if ($("#feed-mais")) $("#feed-mais").onclick = () => { nDocsFii += 15; desenharFeedFii(); };
  };
  const desenharFii = (sufixo) => {
    const lista = baseFii(), um = EST.homeSetores.length === 1 ? EST.homeSetores[0] : "";
    $("#tit-agenda").textContent = "Próximos pagamentos de rendimentos";
    $("#home-ag-acoes").hidden = true;
    $("#tit-feed").textContent = "Comunicados dos fundos";
    $("#feed-abas").hidden = true;
    $("#sub-setores").textContent = "Medianas de P/VP e dividend yield e soma do patrimônio de cada setor";
    $("#link-tabela").href = `#/fiis${um ? "?setor=" + encodeURIComponent(um) : ""}`;
    $("#link-tabela").textContent = "Ver todos os fundos ›";
    const hoje = new Date().toISOString().slice(0, 10);
    const prox = lista.filter((f) => f.prox && f.prox.pagamento && f.prox.pagamento > hoje).sort((a, b) => a.prox.pagamento.localeCompare(b.prox.pagamento));
    $("#home-agenda").innerHTML = prox.slice(0, 8).map((f) => { const dtx = new Date(f.prox.pagamento + "T12:00:00");
      return `<a class="ag-linha" href="#/fii/${f.ticker}" data-tip="${esc(`${f.ticker}: R$ ${nf2.format(f.prox.valor)} por cota, data com ${dataBR(f.prox.data_base)}, pagamento ${dataBR(f.prox.pagamento)}.`)}">
        <div class="ag-data"><b>${String(dtx.getDate()).padStart(2, "0")}</b><span>${MESES[dtx.getMonth()].slice(0, 3)}</span></div>
        <div style="min-width:0">${fundoHtml(f)}</div>
        <div class="ag-info"><span class="badge pos">R$ ${new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(f.prox.valor)}</span><span class="ag-conf muted">data com ${dataBR(f.prox.data_base)}</span><small class="muted">${DIAS[dtx.getDay()]}</small></div></a>`; }).join("")
      || '<p class="vazio">Nenhum pagamento anunciado para os próximos dias. Os avisos costumam sair no fim de cada mês.</p>';
    $("#listas").innerHTML = Object.entries(FII_METRICAS).map(([k, M]) => {
      const top = topFii(k, lista);
      if (!top.length) return "";
      return `<div class="lista"><div class="lista-cab"><h3>${esc(M.nome)}</h3><p class="sub">${esc(M.desc)}</p></div>
        <div class="lista-lins">${top.map(([f, v]) => `<div class="lin"><div>${fundoHtml(f)}<div class="valor">${M.fmt(v)}</div></div><a class="btn-ver" href="#/fii/${f.ticker}">Ver fundo</a></div>`).join("")}</div>
        <a class="btn-contorno" href="#/fiis?ordem=${k}${um ? "&setor=" + encodeURIComponent(um) : ""}">Ver lista ›</a></div>`;
    }).join("") || '<p class="vazio">Sem fundos neste recorte.</p>';
    mm200Home(lista.map((f) => f.ticker), "FIIs", (t) => `#/fii/${t}`);
    const por = {};
    for (const f of lista) (por[f.setor || "Outros"] = por[f.setor || "Outros"] || []).push(f);
    $("#setores").innerHTML = Object.entries(por).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "pt-BR")).map(([s0, l]) => {
      const top = [...l].sort((a, b) => (b.pl || 0) - (a.pl || 0)).slice(0, 5);
      return `<a class="setor" href="#/fiis?setor=${encodeURIComponent(s0)}"><b class="setor-nome" title="${esc(s0)}">${esc(s0)}</b><div class="setor-meta"><span class="qtd">${l.length} fundo${l.length === 1 ? "" : "s"}</span></div>
        <div class="logos-pilha">${top.map((f) => logo(f.ticker, "p")).join("")}</div>
        <div class="setor-nums"><div>P/VP<b>${fmtU(mediana(l.map(fiiPvp).filter((v) => ok(v) && v > 0)), "x")}</b></div><div>DY<b>${fmtU(mediana(l.map(fiiDy)), "pct")}</b></div><div>PL (R$)<b>${grande(l.reduce((a, f) => a + (f.pl || 0), 0))}</b></div></div></a>`;
    }).join("");
    desenharFeedFii();
  };
  const mapa = () => mapaDia(ehFii() ? baseFii().map((f) => f.ticker) : base(), ehFii() ? "FII" : EST.homeSeg, nome());
  $("#mapa-dobra").onclick = () => {
    const sec = $("#sec-mapa"), fechado = !sec.classList.contains("fechado");
    sec.classList.toggle("fechado", fechado); $("#mapa-dobra").setAttribute("aria-expanded", String(!fechado)); lsSet("mapaFechado", fechado);
  };
  $("#mapa-atualizar").onclick = () => atualizarTudo();
  const desenhar = () => {
    HOME_REDESENHAR.fn = () => { if (rota().r === "") desenhar(); };
    const seg = EST.homeSeg;
    EST.homeSetores = EST.homeSetores.filter((x) => setoresDoSeg().includes(x));
    mapa();
    $("#perenes").hidden = ehFii();
    if (ehFii()) {
      const filtradoF = EST.homeSetores.length > 0;
      const sufixoF = filtradoF ? ` · ${EST.homeSetores.length === 1 ? EST.homeSetores[0] : `${EST.homeSetores.length} setores`}` : "";
      $("#fs-qtd").textContent = filtradoF ? `(${EST.homeSetores.length})` : "";
      $("#fs-limpar").hidden = !filtradoF;
      $("#fs-limpar").onclick = () => { EST.homeSetores = []; $("#fs-painel").hidden = true; desenhar(); };
      $("#fs-chips").innerHTML = EST.homeSetores.map((x) => `<button class="chip ativo" data-tira="${esc(x)}">${esc(x)}<span class="x">✕</span></button>`).join("");
      $$("#fs-chips [data-tira]").forEach((b) => b.onclick = () => { EST.homeSetores = EST.homeSetores.filter((x) => x !== b.dataset.tira); desenhar(); });
      $("#tit-listas").textContent = `Rankings de FIIs${sufixoF}`;
      $("#tit-setores").textContent = `Setores de FIIs${sufixoF}`;
      return desenharFii(sufixoF);
    }
    $("#tit-agenda").textContent = "Próximos resultados";
    $("#home-ag-acoes").hidden = false;
    $("#tit-feed").textContent = "Notícias e comunicados";
    $("#feed-abas").hidden = false;
    $("#sub-setores").textContent = "Medianas de P/L, ROE e dividend yield de cada setor";
    $("#link-tabela").textContent = "Ver tabela completa ›";
    const lista = base(), perm = new Set(lista), filtrado = EST.homeSetores.length > 0;
    const sufixo = filtrado ? ` · ${EST.homeSetores.length === 1 ? EST.homeSetores[0] : `${EST.homeSetores.length} setores`}` : "";
    $("#fs-qtd").textContent = filtrado ? `(${EST.homeSetores.length})` : "";
    $("#fs-limpar").hidden = !filtrado;
    $("#fs-limpar").onclick = () => { EST.homeSetores = []; $("#fs-painel").hidden = true; desenhar(); };
    $("#fs-chips").innerHTML = EST.homeSetores.map((x) => `<button class="chip ativo" data-tira="${esc(x)}">${esc(x)}<span class="x">✕</span></button>`).join("");
    $$("#fs-chips [data-tira]").forEach((b) => b.onclick = () => { EST.homeSetores = EST.homeSetores.filter((x) => x !== b.dataset.tira); desenhar(); });
    $("#perenes").classList.toggle("ativo", filtrado && SETORES_PERENES.filter((x) => setoresDoSeg().includes(x)).every((x) => EST.homeSetores.includes(x)));
    $("#tit-listas").textContent = `Rankings de ${nome()}${sufixo}`;
    $("#tit-setores").textContent = `Setores de ${nome()}${sufixo}`;
    $("#link-tabela").href = `#/ativos?seg=${seg}${EST.homeSetores.length === 1 ? "&setor=" + encodeURIComponent(EST.homeSetores[0]) : ""}`;
    $("#home-ag-xls").onclick = () => exportarAgenda(seg, perm);
    $("#home-agenda").innerHTML = agendaLista(seg, perm).prox.slice(0, 8).map(([t, x]) => linhaAgenda(t, x)).join("") || '<p class="vazio">Sem datas futuras para este recorte.</p>';
    $("#listas").innerHTML = LISTAS_HOME.map((L) => {
      const top = topLista(L, lista);
      if (!top.length) return "";
      return `<div class="lista"><div class="lista-cab"><h3>${esc(L.nome)}</h3><p class="sub">${esc(typeof L.desc === "function" ? L.desc(seg) : L.desc)}</p></div>
        <div class="lista-lins">${top.map(([t, v]) => `<div class="lin"><div>${empresa(t, { semBadge: true })}<div class="valor">${fmt(t, L.k, v)}</div></div><a class="btn-ver" href="#/ativo/${t}">Ver ativo</a></div>`).join("")}</div>
        <a class="btn-contorno" href="${L.link}${L.link.includes("?") ? "&" : "?"}seg=${seg}">Ver lista ›</a></div>`;
    }).join("") || '<p class="vazio">Sem empresas neste recorte.</p>';
    mm200Home(lista, nome());
    const por = {};
    for (const t of lista) (por[A(t).setor_macro] = por[A(t).setor_macro] || []).push(t);
    $("#setores").innerHTML = Object.entries(por).sort((a, b) => b[1].length - a[1].length).map(([s, l]) => {
      const vl = l.filter((t) => !semValuation(t));
      const top = [...l].sort((a, b) => (ind(b).valor_mercado_brl || 0) - (ind(a).valor_mercado_brl || 0)).slice(0, 5);
      return `<a class="setor" href="#/ativos?seg=${seg}&setor=${encodeURIComponent(s)}"><b class="setor-nome" title="${esc(s)}">${esc(s)}</b><div class="setor-meta"><span class="qtd">${l.length} empresa${l.length === 1 ? "" : "s"}</span>${SETORES_PERENES.includes(s) ? '<span class="badge pos">perene</span>' : ""}</div>
        <div class="logos-pilha">${top.map((t) => logo(t, "p")).join("")}</div>
        <div class="setor-nums"><div>P/L<b>${fmtU(mediana(vl.map((t) => ind(t).pl).filter((v) => v > 0)), "x")}</b></div><div>ROE<b>${fmtU(mediana(vl.map((t) => ind(t).roe)), "pct")}</b></div><div>DY<b>${fmtU(mediana(vl.map((t) => ind(t).dy)), "pct")}</b></div></div></a>`;
    }).join("");
    desenharFeed();
  };
  $$("#home-seg button").forEach((b) => b.onclick = () => { if (EST.homeSeg !== b.dataset.s) EST.homeSetores = []; EST.homeSeg = b.dataset.s; $$("#home-seg button").forEach((x) => x.classList.toggle("ativo", x === b)); desenhar(); });
  desenhar();
}

/* =====================================================================
   CRITÉRIOS PONDERADOS (tabela de importância do usuário; cálculo em pipeline/indicators.py)
   ===================================================================== */
function entraNota(t) {
  const c = D.fund[t].criterios;
  return !isRec(t) && !isCripto(t) && c && c.avaliados >= CONFIG.CRITERIOS_MIN && ok(ind(t).nota_criterios);
}
function estrelas(n) { return `<span class="estrelas" aria-label="${n} de 5">${"★".repeat(n)}<i>${"★".repeat(5 - n)}</i></span>`; }
function valorCriterio(t, id) {
  const i = ind(t), f = D.fund[t], md = ((f.setor || {}).mediana_grupo) || {}, c = f.criterios || {}, mo = moedaDe(t);
  const p = (v) => fmtU(v, "pct"), x = (v) => fmtU(v, "x");
  switch (id) {
    case "roic": return `${p(i.roic)} <span class="muted">· WACC ${p(i.wacc)}</span>`;
    case "roe": return `${p(i.roe)} <span class="muted">· custo do capital ${p(i.taxa_referencia)}</span>`;
    case "divida": return x(i.divliq_ebitda);
    case "margem_ebitda": return `${p(i.margem_ebitda)} <span class="muted">· setor ${p(md.margem_ebitda)}</span>`;
    case "receita": return `${p(i.cagr_receita_5a)} ao ano <span class="muted">· inflação ${p(c.inflacao)}</span>`;
    case "lucro": return `${p(i.cagr_lucro_5a)} ao ano <span class="muted">· ${ok(i.consist_lucro) ? i.consist_lucro : "n/d"} anos crescendo</span>`;
    case "fcl": return ok(i.fcl) ? `${mo} ${grande(i.fcl)}` : ND;
    case "ev_ebitda": return `${x(i.ev_ebitda)} <span class="muted">· setor ${x(md.ev_ebitda)}</span>`;
    case "pl": return `${x(i.pl)} <span class="muted">· PEG ${x(i.peg)}</span>`;
    case "cobertura": return x(i.cobertura_juros);
    default: return ND;
  }
}
const CRIT_O_QUE = {
  roic: "ROIC é o retorno sobre todo o capital investido (dívida + patrimônio); WACC é o custo desse capital. ROIC acima do WACC significa que cada real investido cria valor; abaixo, destrói valor.",
  roe: "ROE é o lucro sobre o patrimônio dos acionistas. Acima de 15% e acima do custo do capital próprio indica que o dinheiro do acionista rende mais do que renderia em alternativas de risco parecido.",
  divida: "Dívida líquida sobre EBITDA mostra quantos anos de geração operacional de caixa pagariam a dívida. Abaixo de 2x é confortável; negativo significa caixa maior que a dívida.",
  margem_ebitda: "Margem EBITDA é o quanto sobra de cada real vendido depois dos custos operacionais, antes de juros, impostos e depreciação. Acima da mediana do setor sugere vantagem de custo ou de preço sobre os concorrentes.",
  receita: "Crescimento médio anual da receita em 5 anos. Acima da inflação significa crescimento real: a empresa vende mais, não só repassa preço.",
  lucro: "Crescimento médio anual do lucro em 5 anos, com pelo menos 3 anos de alta nos últimos 10. Lucro que cresce com constância sustenta valorização e dividendos.",
  fcl: "Fluxo de caixa livre é o dinheiro que sobra depois dos investimentos. Positivo e recorrente mostra que o lucro vira caixa de verdade.",
  ev_ebitda: "EV/EBITDA compara o valor da empresa (ações + dívida líquida) com a geração operacional. Abaixo da mediana dos pares indica preço relativo menor.",
  pl: "PEG é o P/L dividido pelo crescimento do lucro. Até 1 indica que o preço pago pelo lucro é compatível com o ritmo de crescimento.",
  cobertura: "Cobertura de juros é o lucro operacional (EBIT) dividido pelas despesas financeiras. Acima de 4x indica folga para pagar os juros.",
};
function explicaCriterio(t, id, v) {
  const i = ind(t), f = D.fund[t], md = ((f.setor || {}).mediana_grupo) || {}, c = f.criterios || {};
  const p = (x) => ok(x) ? nf2.format(x * 100) + "%" : "n/d", x = (y) => ok(y) ? nf2.format(y) : "n/d";
  const det = {
    roic: `ROIC de ${p(i.roic)} contra WACC de ${p(i.wacc)}${ok(i.roic) && ok(i.wacc) ? ` (diferença de ${nf2.format((i.roic - i.wacc) * 100)} p.p.; o mínimo é 3 p.p.)` : ""}.`,
    roe: `ROE de ${p(i.roe)}; custo do capital próprio de ${p(i.taxa_referencia)}.`,
    divida: ok(i.ebitda) && i.ebitda <= 0 ? "EBITDA negativo: a operação não gera caixa para pagar a dívida." : `Dívida líquida de ${x(i.divliq_ebitda)} vezes o EBITDA.`,
    margem_ebitda: `Margem de ${p(i.margem_ebitda)} contra mediana do setor de ${p(md.margem_ebitda)}.`,
    receita: `Receita cresceu ${p(i.cagr_receita_5a)} ao ano; inflação de referência de ${p(c.inflacao)}.`,
    lucro: `Lucro cresceu ${p(i.cagr_lucro_5a)} ao ano; ${ok(i.consist_lucro) ? i.consist_lucro : "n/d"} anos de alta nos últimos 10.`,
    fcl: `Fluxo de caixa livre de 12 meses: ${ok(i.fcl) ? moedaDe(t) + " " + grande(i.fcl) : "n/d"}; margem média de 5 anos: ${p(i.margem_fcl_5a)}.`,
    ev_ebitda: `EV/EBITDA de ${x(i.ev_ebitda)} contra mediana dos pares de ${x(md.ev_ebitda)}.`,
    pl: `P/L de ${x(i.pl)} e PEG de ${x(i.peg)}.`,
    cobertura: `EBIT cobre ${x(i.cobertura_juros)} vezes as despesas financeiras.`,
  }[id] || "";
  const ver = v === true ? "Atende. " : v === false ? "Não atende. " : "Não avaliado: falta dado ou o critério não se aplica. ";
  return `${CRIT_O_QUE[id] || ""}\n\n${ver}${v === null ? "" : det}`;
}
function blocoCriterios(t) {
  const c = D.fund[t].criterios, lista = D.imeta.criterios || [];
  if (!c || !lista.length) return "";
  const nota = ind(t).nota_criterios;
  return `<div class="cartao"><div class="cartao-cab"><div><h3>Critérios fundamentalistas</h3><p class="sub">Cada critério pesa conforme a importância. Nota = estrelas atendidas sobre estrelas avaliadas. Passe o mouse em uma linha para ver o que o critério significa e por que a empresa atende ou não.</p></div>
    <div class="placar"><b>${ok(nota) ? nf2.format(nota) : "n/d"}</b><span>de 10</span></div></div>
    <div class="tabela-wrap"><table class="resp"><thead><tr><th>Indicador</th><th>Parâmetro desejável</th><th>Empresa</th><th>Importância</th><th class="n">Atende</th></tr></thead><tbody>
    ${lista.map(([id, nm, par, est]) => { const v = c.testes[id];
      return `<tr data-tip="${esc(explicaCriterio(t, id, v))}" class="linha-crit"><td class="cel-largo" data-label=""><b>${esc(nm)}</b> <i class="info">i</i></td><td data-label="Parâmetro" style="white-space:normal">${esc(par)}</td><td data-label="Empresa">${v === null && isFin(t) && ["roic", "divida", "margem_ebitda", "fcl", "ev_ebitda", "cobertura"].includes(id) ? `<span class="muted">não se aplica a ${A(t).modelo_analise === "HOLDING_FIN" ? "esta holding" : "bancos"}</span>` : valorCriterio(t, id)}</td>
        <td data-label="Importância">${estrelas(est)}</td><td class="n" data-label="Atende"><span class="ic-crit ${v === true ? "s" : v === false ? "n" : "x"}">${v === true ? "✓" : v === false ? "✕" : "n/d"}</span></td></tr>`; }).join("")}
    <tr><td class="cel-largo" data-label=""><b>Interferência estatal</b></td><td data-label="Parâmetro" style="white-space:normal">Sem controle nem poder de veto do governo (alerta, não entra na nota)</td>
      <td data-label="Empresa" style="white-space:normal">${estado(t) ? esc(rotEstado(t) + ": " + estado(t).resumo) : "Sem participação estatal relevante identificada"}</td><td data-label="Importância"><span class="muted">alerta</span></td>
      <td class="n" data-label="Atende">${estado(t) ? '<i class="q-estatal grande"></i>' : '<span class="ic-crit s">✓</span>'}</td></tr>
    </tbody></table></div></div>`;
}
function tabelaCriterios(base) {
  const lista = D.imeta.criterios || [];
  const l = base.filter(entraNota).sort((a, b) => ind(b).nota_criterios - ind(a).nota_criterios || (ind(b).roe || 0) - (ind(a).roe || 0));
  return `<div class="tabela-wrap alta"><table><thead><tr><th>#</th><th>Empresa</th><th class="n">Nota</th><th class="n" data-tip="Quadrado amarelo: controle ou influência estatal (governo com controle, golden share ou fatia relevante). É um alerta e não entra na nota.">Estado</th>${lista.map(([id, nm, par, est]) => `<th class="n" data-tip="${esc(nm + ": " + par + " (" + est + " de 5 estrelas)")}">${esc(nm.replace("Dívida líquida/EBITDA", "Dív./EBITDA").replace("Crescimento da receita", "Receita").replace("Crescimento do lucro", "Lucro").replace("Fluxo de caixa livre", "FCL").replace("Cobertura de juros", "Cobertura"))}</th>`).join("")}</tr></thead><tbody>
  ${l.map((t, i) => { const c = D.fund[t].criterios.testes, n = ind(t).nota_criterios;
    return `<tr class="clicavel" data-t="${t}"><td class="n muted">${i + 1}</td><td>${empresa(t, { semBadge: true })}</td><td class="n"><span class="nota-barra"><i style="width:${n * 10}%"></i></span><b>${nf2.format(n)}</b></td><td class="n">${estado(t) ? `<i class="q-estatal grande" data-tip="${esc(rotEstado(t) + ": " + estado(t).resumo)}"></i>` : ""}</td>
      ${lista.map(([id]) => `<td class="n"><span class="ic-crit ${c[id] === true ? "s" : c[id] === false ? "n" : "x"}">${c[id] === true ? "✓" : c[id] === false ? "✕" : "·"}</span></td>`).join("")}</tr>`; }).join("") || `<tr><td colspan="${lista.length + 4}" class="vazio">Sem empresas neste recorte.</td></tr>`}
  </tbody></table></div>`;
}


/* =====================================================================
   TABELA DE ATIVOS
   ===================================================================== */
const PRESETS = {
  padrao: { nome: "Principais", cols: ["setor_micro", "valor_mercado_brl", "preco", "nota_criterios", "pl", "pvp", "dy", "roe", "roic", "divliq_ebitda", "piotroski"] },
  valuation: { nome: "Valuation e dividendos", cols: ["setor_micro", "valor_mercado_brl", "pl", "pvp", "ev_ebitda", "psr", "dy", "payout", "tir_implicita"] },
  rentab: { nome: "Rentabilidade e eficiência", cols: ["setor_micro", "roe", "roic", "roa", "margem_bruta", "margem_ebitda", "margem_liquida", "giro_ativo", "piotroski"] },
  vendida: { nome: "Posições vendidas", cols: ["setor_micro", "valor_mercado_brl", "aluguel_valor", "aluguel_pct_ff", "aluguel_dias", "free_float"] },
  caixa: { nome: "Geração de caixa", cols: ["setor_micro", "valor_mercado_brl", "fcl", "margem_fcl", "fcf_yield", "conversao_caixa", "divliq_ebitda", "dy"] },
  risco: { nome: "Endividamento e crescimento", cols: ["setor_micro", "divliq_ebitda", "liquidez_corrente", "pl_ativos", "cagr_receita_5a", "cagr_lucro_5a", "cresc_lucro_ltm", "var_12m"] },
  personalizado: { nome: "Personalizado", cols: null },
};
function tabela(lista, colunas, opts = {}) {
  const sort = opts.sort;
  const cols = ["empresa", ...colunas.filter((k) => !["empresa", "ticker", "nome"].includes(k))];
  const ths = cols.map((k) => {
    const m = meta(k), n = m.unidade !== "txt";
    const seta = sort && sort.k === k ? `<span class="seta">${sort.d > 0 ? "▲" : "▼"}</span>` : "";
    return `<th class="${n ? "n" : ""} ${sort ? "ord" : ""}" data-k="${k}" data-tip="${esc(m.nome + (m.formula ? ": " + m.formula : "") + (porQue(k) ? "\n\nPor que importa: " + porQue(k) : ""))}">${esc(rot(k))}${seta}</th>`;
  }).join("");
  const trs = lista.map((t) => `<tr class="clicavel" data-t="${t}">${cols.map((k) => celula(t, k)).join("")}</tr>`).join("");
  return `<div class="tabela-wrap ${opts.alta ? "alta" : ""}"><table class="resp"><thead><tr>${ths}</tr></thead><tbody>${trs || `<tr><td colspan="${cols.length}" class="vazio">Nenhum ativo encontrado.</td></tr>`}</tbody></table></div>`;
}
function celula(t, k) {
  const m = meta(k), r = esc(rot(k)), v = val(t, k);
  if (k === "empresa") return `<td class="cel-empresa">${empresa(t)}</td>`;
  if (k === "setor_micro") return `<td data-label="${r}"><span class="tag-setor">${esc(v)}</span></td>`;
  if (k === "preco") return `<td class="n" data-label="${r}">${ok(v) ? moedaPreco(t) + " " + nf2.format(v) : ND}</td>`;
  if (k.startsWith("var_")) return `<td class="n" data-label="${r}">${varHtml(v)}</td>`;
  if (m.unidade === "txt") return `<td data-label="${r}">${v ? esc(v) : ND}</td>`;
  return `<td class="n" data-label="${r}">${suprimido(t, k) ? ND : fmt(t, k, v)}</td>`;
}
function ligarLinhas(raiz) { $$("tr.clicavel", raiz).forEach((tr) => tr.onclick = (e) => { if (e.target.closest("a")) return; location.hash = `#/ativo/${tr.dataset.t}`; }); }
function ordenar(lista, k, d) {
  const num = meta(k).unidade !== "txt" && k !== "empresa";
  return [...lista].sort((a, b) => {
    const va = k === "empresa" ? a : val(a, k), vb = k === "empresa" ? b : val(b, k);
    if (va === null || va === undefined) return 1;
    if (vb === null || vb === undefined) return -1;
    return num ? d * (va - vb) : d * String(va).localeCompare(String(vb), "pt-BR");
  });
}
function todasColunas() {
  const base = ["setor_micro", "setor_macro", "tipo", "porte", "preco", "var_ano", "var_12m", "var_5a", "valor_mercado_brl", "margem_fcl"];
  return [...base, ...Object.keys(D.imeta.indicadores).filter((k) => !["preco", "valor_mercado"].includes(k))];
}
function pgAtivos(app, q) {
  const T = EST.tab;
  if (q.has("seg")) T.seg = q.get("seg");
  T.setor = q.get("setor") || "";
  T.porte = q.get("porte") || "";
  T.colunas = T.colunas || lsGet("colunas_v3", PRESETS.padrao.cols);
  const titulo = T.seg === "ACAO_BR" ? "Ações" : T.seg === "BDR" ? "BDRs" : T.seg === "STOCK" ? "Stocks (EUA, em US$)" : T.seg === "BDR_EXTERIOR" ? "BDRs de empresas estrangeiras" : T.seg === "BDR_EXPOSICAO_BR" ? "BDRs com risco Brasil" : "Ativos";
  const setores = [...new Set(filtroSeg(D.tickers, T.seg).map((t) => A(t).setor_macro))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  app.innerHTML = `${trilha([[titulo]])}
  <div class="cab-pagina"><div><div class="linha"><h1>${esc(titulo)}</h1>
    <div class="segmentado" id="t-seg">${[["TODOS", "Todos"], ["ACAO_BR", "Ações"], ["BDR", "BDRs"], ["STOCK", "Stocks"]].map(([k, n]) => `<button data-s="${k}" class="${(T.seg === k || (k === "BDR" && T.seg.startsWith("BDR"))) ? "ativo" : ""}">${n}</button>`).join("")}</div></div>
    ${T.setor ? `<p>Setor: <b>${esc(T.setor)}</b> · <a class="lk" href="#/ativos?seg=${T.seg}">ver todos os setores</a></p>` : ""}${T.porte === "small" ? `<p>Small caps: valor de mercado até ${T.seg === "STOCK" ? "US$ 2 bilhões" : "R$ 10 bilhões"} · <a class="lk" href="#/ativos?seg=${T.seg}">ver todas</a></p>` : ""}</div>${pilulasData()}</div>
  <div class="linha entre" style="margin-bottom:14px">
    <div class="chips" id="t-preset">${Object.entries(PRESETS).map(([k, p]) => `<button class="chip ${T.preset === k ? "ativo" : ""}" data-p="${k}">${p.nome}</button>`).join("")}</div>
    <div class="linha">
      <select id="t-setor"><option value="">Todos os setores</option>${setores.map((s) => `<option ${T.setor === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <input type="search" id="t-busca" placeholder="Buscar ativo, ticker ou setor" value="${esc(T.busca)}">
      <div class="dropdown"><button class="btn" id="btn-colunas">Colunas</button><div class="dropdown-painel" id="painel-colunas" hidden></div></div>
      <button class="btn" id="t-csv" title="Baixar a tabela em Excel">Baixar Excel</button>
    </div>
  </div>
  <div class="aviso-verde">Clique em uma empresa para a análise completa. Ordenado pelo maior valor de mercado; clique no cabeçalho para mudar.</div>
  <div id="t-tabela"></div>
  <p class="sub" style="margin-top:10px"><span id="t-qtd"></span> · Passe o mouse sobre o nome da coluna para ver a fórmula · <a class="lk" href="#/filtros">Filtros avançados</a></p>
  ${etfsDoSetor(T.setor, T.seg)}`;
  const colunas = () => T.preset === "personalizado" ? T.colunas : PRESETS[T.preset].cols;
  const lista = () => {
    let l = filtroSeg(D.tickers, T.seg);
    if (T.setor) l = l.filter((t) => A(t).setor_macro === T.setor);
    if (T.porte === "small") l = l.filter(ehSmall);
    const b = T.busca.trim().toLowerCase();
    if (b) l = l.filter((t) => t.toLowerCase().includes(b) || A(t).nome.toLowerCase().includes(b) || A(t).setor_macro.toLowerCase().includes(b) || A(t).setor_micro.toLowerCase().includes(b));
    return ordenar(l, T.sort.k, T.sort.d);
  };
  const desenhar = () => {
    const l = lista();
    $("#t-tabela").innerHTML = tabela(l, colunas(), { sort: T.sort, alta: true });
    $("#t-qtd").textContent = `${l.length} ativo${l.length === 1 ? "" : "s"}`;
    $$("#t-tabela th.ord").forEach((th) => th.onclick = () => { const k = th.dataset.k; T.sort = { k, d: T.sort.k === k ? -T.sort.d : (meta(k).unidade === "txt" || k === "empresa" ? 1 : -1) }; desenhar(); });
    ligarLinhas($("#t-tabela"));
  };
  $$("#t-seg button").forEach((b) => b.onclick = () => { location.hash = `#/ativos?seg=${b.dataset.s}`; });
  $$("#t-preset .chip").forEach((c) => c.onclick = () => { T.preset = c.dataset.p; $$("#t-preset .chip").forEach((x) => x.classList.toggle("ativo", x === c)); if (T.preset === "personalizado") $("#painel-colunas").hidden = false; desenhar(); });
  $("#t-setor").onchange = (e) => { location.hash = `#/ativos?seg=${T.seg}${e.target.value ? "&setor=" + encodeURIComponent(e.target.value) : ""}`; };
  $("#t-busca").oninput = (e) => { T.busca = e.target.value; desenhar(); };
  $("#t-csv").onclick = () => exportarTabela(T.setor ? `ativos_${T.setor}` : "ativos", lista(), colunas());
  painelColunas($("#btn-colunas"), $("#painel-colunas"), () => { T.preset = "personalizado"; $$("#t-preset .chip").forEach((x) => x.classList.toggle("ativo", x.dataset.p === "personalizado")); desenhar(); });
  desenhar();
}
// Mineradoras e ETFs de mineradoras: quanto vem de cada metal e qual é o foco principal.
// m = { principal, base, periodo, itens: [{ nome, peso, obs }], texto, fonte }
const COR_METAL = { "Ouro": "#c9a227", "Prata": "#9ca3af", "Cobre": "#b87333", "Zinco": "#6b8fa3", "Chumbo": "#5f6b76", "Minério de ferro": "#8a5a44", "Carvão": "#3f3f46", "Molibdênio": "#7c8aa0", "Níquel": "#7a8b6f", "Potássio": "#a37b9a" };
function blocoMetais(m) {
  if (!m || !(m.itens || []).length) return "";
  const pc = (x) => ok(x) ? nf0.format(x * 100) + "%" : ND;
  const fim = (x) => /^Caixa/.test(x.nome) ? 1 : 0;
  const itens = [...m.itens].sort((a, b) => fim(a) - fim(b) || (b.peso || 0) - (a.peso || 0));
  const per = /^\d{4}-\d{2}-\d{2}$/.test(m.periodo || "") ? m.periodo.split("-").reverse().join("/") : m.periodo;
  return `<div class="cartao"><div class="cartao-cab"><div><h3>Exposição por metal</h3><p class="sub">${esc(m.base || "Receita")}${per ? ` · ${esc(per)}` : ""}</p></div>${m.principal ? `<span class="badge saude pos">Foco principal: ${esc(m.principal)}</span>` : ""}</div>
    <div class="barra-metais">${itens.filter((x) => x.peso > 0).map((x) => `<i style="width:${Math.min(100, x.peso * 100)}%;background:${COR_METAL[x.nome] || "var(--txt-3)"}" data-tip="${esc(x.nome)}: ${pc(x.peso)}"></i>`).join("")}</div>
    <div class="barras">${itens.map((x) => `<div class="linha-barra"><span>${esc(x.nome)}</span><span class="barra"><i style="left:0;width:${Math.min(100, (x.peso || 0) * 100)}%;background:${COR_METAL[x.nome] || "var(--txt-3)"}"></i></span><span class="num">${pc(x.peso)}</span></div>${x.obs ? `<p class="sub" style="margin:-4px 0 8px">${esc(x.obs)}</p>` : ""}`).join("")}</div>
    ${m.texto ? `<p style="color:var(--txt-2);margin-top:10px">${esc(m.texto)}</p>` : ""}${m.fonte ? `<p class="sub" style="margin-top:6px">Fonte: ${esc(m.fonte)}</p>` : ""}</div>`;
}
// ETFs ligados a um setor (campo "setor" no cadastro de ETFs): aparecem abaixo da tabela de empresas do setor.
function etfsDoSetor(setor, seg) {
  if (!setor) return "";
  const l = (D.etfs || []).filter((e) => e.setor === setor && (seg === "STOCK" ? domEtf(e) === "eua" : seg && seg.startsWith("BDR") ? domEtf(e) === "bdr" : seg === "ACAO_BR" ? false : true))
    .sort((a, b) => (a.bdr_de || a.ticker).localeCompare(b.bdr_de || b.ticker) || (a.bdr_de ? 1 : -1));
  if (!l.length) return "";
  return `<section class="secao" style="margin-top:22px"><div class="secao-cab"><h2 class="titulo-barra">ETFs de ${esc(setor)}</h2><a class="lk" href="#/etfs">Ver todos os ETFs →</a></div>
  <div class="cartao"><div class="tabela-wrap"><table class="resp"><thead><tr><th>ETF</th><th>Domicílio</th><th>Gestora</th><th class="n">Preço</th><th class="n">Dia</th><th class="n" title="Taxa total ao ano cobrada pela gestora">Taxa adm. total</th><th class="n">Dividendos</th><th class="n">Volatilidade</th><th class="n">Rent. ano</th><th class="n">Rent. 12 meses</th></tr></thead><tbody>
  ${l.map((e) => { const m = moedaEtf(e), px = etfPreco(e), vol = etfVol(e.volatilidade);
    return `<tr><td data-label="ETF" class="cel-empresa"><a class="empresa" href="#/etf/${e.ticker}">${logo(e.ticker)}<span class="nomes"><span class="tk">${e.ticker}</span><span class="nm">${esc(e.nome)}</span></span></a></td>
      <td data-label="Domicílio">${tagDom(e)}</td><td data-label="Gestora">${esc(e.gestora || "")}</td>
      <td class="n" data-label="Preço">${ok(px.preco) ? m + " " + nf2.format(px.preco) : ND}</td><td class="n" data-label="Dia">${varHtml(px.var_dia)}</td>
      <td class="n" data-label="Taxa adm. total">${fmtU(e.taxa, "pct")}</td>
      <td class="n" data-label="Dividendos" title="Proventos pagos em 12 meses sobre o preço atual">${e.distribui === false ? '<span class="muted">não distribui</span>' : fmtU(e.dy_12m, "pct")}</td>
      <td class="n" data-label="Volatilidade">${ok(e.volatilidade) ? `${nf2.format(e.volatilidade * 100)}% <span class="liq-tag ${vol.c}">${vol.n}</span>` : ND}</td>
      <td class="n" data-label="Rent. ano">${varHtml(e.var_ano)}</td><td class="n" data-label="Rent. 12 meses">${varHtml(e.var_12m)}</td></tr>`; }).join("")}
  </tbody></table></div></div>
  <p class="sub" style="margin-top:8px">Inclui os BDRs desses ETFs na B3, quando existem. Preço do Yahoo Finance, com atraso de até 15 minutos; taxa da página oficial da gestora, conferida com uma segunda fonte. Rentabilidade sem somar os proventos.</p></section>`;
}
function painelColunas(btn, painel, onChange) {
  const T = EST.tab;
  btn.onclick = (e) => { e.stopPropagation(); painel.hidden = !painel.hidden; };
  document.addEventListener("click", (e) => { if (!painel.contains(e.target) && e.target !== btn && !e.target.closest("#t-preset")) painel.hidden = true; });
  const grupos = {};
  for (const k of todasColunas()) { const g = meta(k).grupo || "Geral"; (grupos[g] = grupos[g] || []).push(k); }
  painel.innerHTML = `<div class="linha entre"><b>Personalize a tabela</b><button class="btn peq" id="col-reset">Limpar</button></div>` +
    Object.entries(grupos).map(([g, ks]) => `<h4>${esc(g)}</h4>${ks.map((k) => `<label><input type="checkbox" value="${k}" ${T.colunas.includes(k) ? "checked" : ""}> ${esc(meta(k).nome)}</label>`).join("")}`).join("");
  painel.onchange = (e) => {
    const k = e.target.value;
    if (e.target.checked) T.colunas.push(k); else T.colunas = T.colunas.filter((x) => x !== k);
    lsSet("colunas_v3", T.colunas); onChange();
  };
  $("#col-reset", painel).onclick = () => { T.colunas = [...PRESETS.padrao.cols]; lsSet("colunas_v3", T.colunas); painelColunas(btn, painel, onChange); painel.hidden = false; onChange(); };
}

/* =====================================================================
   RANKINGS
   ===================================================================== */
const RANKINGS = [
  { id: "piotroski", nome: "Qualidade contábil", desc: "Piotroski F-Score: quantos dos 9 testes de qualidade a empresa atende. Não se aplica a bancos.", k: "piotroski", dir: 1, f: (t) => !isFin(t), desempate: "roe" },
  { id: "roe", nome: "Maior ROE", desc: "Lucro de 12 meses sobre o patrimônio líquido.", k: "roe", dir: 1, f: (t) => !isRec(t) },
  { id: "roic", nome: "Maior ROIC", desc: "Retorno sobre o capital investido (dívida + patrimônio). Não se aplica a bancos.", k: "roic", dir: 1, f: (t) => !isFin(t) && !isRec(t) },
  { id: "margem", nome: "Maior margem líquida", desc: "Lucro líquido sobre a receita, 12 meses. Lucro acima da receita (evento não recorrente) fica de fora.", k: "margem_liquida", dir: 1, f: (t) => !isFin(t) && !isCripto(t) && ind(t).margem_liquida <= 1 },
  { id: "divida", nome: "Balanço mais leve", desc: "Dívida líquida sobre EBITDA. Negativo significa caixa maior que a dívida. Exige margem EBITDA de pelo menos 5%.", k: "divliq_ebitda", dir: -1, f: (t) => !isFin(t) && ind(t).ebitda > 0 && ind(t).margem_ebitda >= 0.05 },
  { id: "cresc", nome: "Crescimento do lucro", desc: "Crescimento médio anual do lucro líquido em 5 anos (CAGR).", k: "cagr_lucro_5a", dir: 1, f: (t) => !isRec(t) },
  { id: "dy", nome: "Dividendos sustentáveis", desc: "Dividend yield de 12 meses de quem distribui menos do que lucra (payout abaixo de 100%).", k: "dy", dir: 1, f: (t) => ok(ind(t).payout) && ind(t).payout > 0 && ind(t).payout < 1 },
  { id: "tir", nome: "Maior TIR implícita", desc: "Retorno anual que o preço de hoje embute, mantida a geração atual de lucro e caixa.", k: "tir_implicita", dir: 1, f: (t) => !semValuation(t) },
  { id: "pl", nome: "Menor P/L", desc: "Preço sobre lucro por ação. Só empresas com lucro.", k: "pl", dir: -1, f: (t) => !semValuation(t) && ind(t).pl > 0 },
  { id: "vendida", nome: "Maiores posições vendidas", desc: "Ações em aberto no aluguel da B3 (posição vendida) sobre as ações em circulação da classe declaradas à CVM, no último pregão. Outras bases de free float dão percentuais maiores; a ordem tende a ser a mesma.", k: "aluguel_pct_ff", dir: 1, f: (t) => ok(val(t, "aluguel_pct_ff")) },
  { id: "cobrir", nome: "Mais dias para cobrir", desc: "Dias de volume médio necessários para recomprar toda a posição vendida (valor alugado / volume financeiro médio de 21 pregões).", k: "aluguel_dias", dir: 1, f: (t) => ok(val(t, "aluguel_dias")) },
  { id: "caixa", nome: "Geração de caixa", desc: "Margem de fluxo de caixa livre: quanto de cada R$ 100 de receita sobra em caixa depois dos investimentos, em 12 meses. Não se aplica a bancos.", k: "margem_fcl", dir: 1, f: (t) => !isFin(t) && !semValuation(t) && ok(val(t, "margem_fcl")) && val(t, "margem_fcl") <= 1 },
  { id: "fcfy", nome: "Caixa livre sobre o preço", desc: "FCF yield: fluxo de caixa livre de 12 meses dividido pelo valor de mercado. Quanto caixa a empresa gera para cada real pago na ação.", k: "fcf_yield", dir: 1, f: (t) => !isFin(t) && !semValuation(t) },
];
function pgRankings(app, q) {
  if (q.has("seg")) EST.rkSeg = q.get("seg");
  const foco = q.get("foco");
  const macros = [...new Set(D.univ.map((a) => a.setor_macro))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  app.innerHTML = `${trilha([["Rankings"]])}<div class="cab-pagina"><div><h1>Rankings</h1><p>Cada ranking ordena por um único indicador, descrito no próprio cartão. Empresas em recuperação ficam fora dos rankings de preço e rentabilidade.</p></div>${pilulasData()}</div>
  <div class="linha entre" style="margin-bottom:16px"><div class="segmentado" id="rk-seg">${[["TODOS", "Todos"], ["ACAO_BR", "Ações"], ["BDR", "BDRs"], ["STOCK", "Stocks"]].map(([k, n]) => `<button data-s="${k}" class="${EST.rkSeg === k ? "ativo" : ""}">${n}</button>`).join("")}</div>
    <select id="rk-setor"><option value="">Todos os setores</option>${macros.map((s) => `<option ${EST.rkSetor === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></div>
  <section><div class="secao-cab"><button class="btn peq prim" id="crit-xls" style="order:2">Baixar Excel</button><div><h2 class="titulo-barra">Classificação por critérios</h2><p class="sub" style="margin-top:6px">Nota de 0 a 10: soma das estrelas dos critérios que a empresa atende sobre as estrelas dos critérios avaliados. Passe o mouse no nome de cada critério para ver o parâmetro e o peso. Empresas em recuperação ficam de fora. <i class="q-estatal"></i> controle ou influência estatal (alerta, não entra na nota).</p></div></div>
    <div id="rk-criterios"></div>
    <details class="legenda-crit"><summary>Ver critérios e pesos</summary><div class="tabela-wrap" style="margin-top:10px"><table><thead><tr><th>Indicador</th><th>Parâmetro desejável</th><th>Importância</th></tr></thead><tbody>
      ${(D.imeta.criterios || []).map(([, nm, par, est]) => `<tr><td><b>${esc(nm)}</b></td><td style="white-space:normal">${esc(par)}</td><td>${estrelas(est)}</td></tr>`).join("")}</tbody></table></div>
      <p class="sub" style="margin-top:8px">WACC: custo do capital próprio (NTN-B longa nominal + 5%; exterior: Treasury 10 anos + 5%) e custo da dívida (Selic ou Treasury + 2%, menos IR), ponderados pelo valor de mercado e pela dívida bruta. Bancos e seguradoras são avaliados só por ROE, receita, lucro e P/L.</p></details>
  </section>
  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Rankings por indicador</h2></div><div class="rank-grade" id="rk-saida"></div></section>`;
  const desenhar = () => {
    let base = filtroSeg(D.tickers, EST.rkSeg);
    if (EST.rkSetor) base = base.filter((t) => A(t).setor_macro === EST.rkSetor);
    $("#rk-criterios").innerHTML = tabelaCriterios(base);
    $("#crit-xls").onclick = () => { const lista = D.imeta.criterios || [];
      const l = base.filter(entraNota).sort((a, b) => ind(b).nota_criterios - ind(a).nota_criterios || (ind(b).roe || 0) - (ind(a).roe || 0));
      const sn = (v) => v === true ? "Sim" : v === false ? "Não" : "n/d";
      baixarExcel("classificacao_criterios", [{ nome: "Classificação", cab: ["Posição", "Ticker", "Empresa", "Setor", "Nota (0 a 10)", "Interferência estatal", ...lista.map(([, nm, , est]) => `${nm} (${est} estrelas)`)],
        linhas: l.map((t, i) => [i + 1, t, A(t).nome, A(t).setor_micro, Math.round(ind(t).nota_criterios * 100) / 100, estado(t) ? rotEstado(t) : "", ...lista.map(([id]) => sn(D.fund[t].criterios.testes[id]))]) }]); };
    ligarLinhas($("#rk-criterios"));
    $("#rk-saida").innerHTML = RANKINGS.map((R) => {
      const l = topLista(R, base, 999);
      const aberto = !!EST.rkAbertos[R.id], mostra = aberto ? l : l.slice(0, 10);
      EST.rkListas[R.id] = l;
      const vs = l.map(([, v]) => v), mn = Math.min(...vs), mx = Math.max(...vs), rg = mx - mn || 1;
      const larg = (v) => 12 + 88 * (R.dir > 0 ? (v - mn) / rg : (mx - v) / rg);
      return `<div class="rank ${foco === R.id ? "foco" : ""}" id="rk-${R.id}"><h3>${esc(R.nome)}</h3><p class="sub">${esc(R.desc)}</p>
        ${mostra.map(([t, v], i) => `<div class="rk"><span class="pos-n">${i + 1}</span><div style="min-width:0">${empresa(t, { cls: "p", semBadge: true })}<div class="barra"><i style="width:${larg(v)}%"></i></div></div><span class="valor">${fmt(t, R.k, v)}</span></div>`).join("") || '<p class="vazio">Sem empresas neste recorte.</p>'}
        ${l.length > 10 || aberto ? `<div class="mais linha">${l.length > 10 ? `<button class="btn peq" data-abre="${R.id}">${aberto ? "Mostrar só o top 10" : `Ver todos (${l.length})`}</button>` : ""}${aberto ? `<button class="btn peq prim" data-xls="${R.id}">Baixar Excel</button>` : ""}</div>` : ""}</div>`;
    }).join("");
    $$("[data-abre]").forEach((b) => b.onclick = () => { EST.rkAbertos[b.dataset.abre] = !EST.rkAbertos[b.dataset.abre]; desenhar(); });
    $$("[data-xls]").forEach((b) => b.onclick = () => { const R = RANKINGS.find((x) => x.id === b.dataset.xls), l = EST.rkListas[R.id] || [];
      baixarExcel(`ranking_${R.id}`, [{ nome: R.nome, cab: ["Posição", "Ticker", "Empresa", "Setor", cabCol(R.k)], linhas: l.map(([t], i) => [i + 1, t, A(t).nome, A(t).setor_micro, valCol(t, R.k)]) }]); });
  };
  $$("#rk-seg button").forEach((b) => b.onclick = () => { EST.rkSeg = b.dataset.s; $$("#rk-seg button").forEach((x) => x.classList.toggle("ativo", x === b)); desenhar(); });
  $("#rk-setor").onchange = (e) => { EST.rkSetor = e.target.value; desenhar(); };
  desenhar();
  if (foco && $(`#rk-${foco}`)) setTimeout(() => irPara($(`#rk-${foco}`)), 60);
}

/* =====================================================================
   PÁGINA DO ATIVO
   ===================================================================== */
const GRUPOS_IND = [
  { nome: "Valuation", ks: ["pl", "pvp", "ev_ebitda", "ev_ebit", "psr", "lpa", "vpa", "earnings_yield"] },
  { nome: "Dividendos", ks: ["dy", "payout", "dy_medio_5a", "dpa_12m", "anos_pagando"] },
  { nome: "Rentabilidade e eficiência", ks: ["roe", "roic", "roa", "margem_bruta", "margem_ebitda", "margem_ebit", "margem_liquida", "giro_ativo"] },
  { nome: "Geração de caixa", ks: ["fcl", "margem_fcl", "fcf_yield", "conversao_caixa"] },
  { nome: "Crescimento", ks: ["cagr_receita_5a", "cagr_lucro_5a", "cresc_receita_ltm", "cresc_lucro_ltm"] },
  { nome: "Endividamento", ks: ["divliq_ebitda", "divliq_pl", "liquidez_corrente", "cobertura_juros", "pl_ativos", "passivos_ativos"] },
];
const PRINCIPAIS = new Set(["pl", "dy", "roe", "margem_liquida", "margem_ebitda", "margem_fcl", "cagr_receita_5a", "cagr_lucro_5a", "divliq_ebitda"]);
function cartaoInd(t, k, h) {
  const m = meta(k), v = val(t, k), st = D.fund[t].setor || {}, md = (st.mediana_grupo || {})[k];
  const sup = suprimido(t, k);
  if (!sup && !ok(v)) return "";
  const serie = Object.keys(h.anual || {}).sort().map((y) => h.anual[y][k]);
  let det = "";
  if (!sup && ok(md)) {
    const melhor = m.direcao ? (m.direcao > 0 ? v > md : v < md) : null;
    det = `${melhor === null ? "" : `<span class="${melhor ? "pos" : "neg"}">${melhor ? "▲" : "▼"}</span> `}Setor: ${fmtU(md, m.unidade, moedaDe(t))}`;
  }
  const princ = PRINCIPAIS.has(k);
  return `<div class="ind${princ ? " principal" : ""}">${princ ? '<span class="tag-principal">Principal</span>' : ""}<div class="rot">${esc(rot(k))}${tip(k)}</div>${serie.filter(ok).length >= 3 ? `<button class="graf" data-k="${k}" aria-label="Histórico de ${esc(rot(k))}">${ICONE_GRAF}</button>` : ""}
    <div class="val">${sup ? ND : fmt(t, k, v)}</div><div class="det">${det || "&nbsp;"}</div></div>`;
}
function ltmContas(t) {
  const i = ind(t);
  const receita = ok(i.ev) && ok(i.ev_receita) && i.ev_receita ? i.ev / i.ev_receita : null;
  const lucro = ok(i.valor_mercado) && ok(i.pl) && i.pl ? i.valor_mercado / i.pl : (ok(receita) && ok(i.margem_liquida) ? receita * i.margem_liquida : null);
  const pl = ok(i.valor_mercado) && ok(i.pvp) && i.pvp ? i.valor_mercado / i.pvp : null;
  return { receita, lucro, pl };
}
function baseResultado(t) {
  const u = ((D.fund[t] || {}).agenda || {}).ultima;
  if (!u) return `Balanço até o ${esc(D.fund[t].trimestre || "n/d")}`;
  return `Último resultado: ${esc(u.rotulo)}, trimestre encerrado em ${dataBR(u.fim)}${u.entrega ? `, divulgado à CVM em ${dataBR(u.entrega)}` : ""}`;
}
function proxResultado(t, comLink = true) {
  const pr = ((D.fund[t] || {}).agenda || {}).proxima;
  if (!pr || !pr.data) return "";
  const conf = pr.criterio && pr.criterio.includes("Yahoo") ? "data informada" : "estimada";
  return `<span class="prox-res" data-tip="${esc(`Próxima divulgação (${pr.rotulo || ""}): ${dataBR(pr.data)}, ${conf}. Critério: ${pr.criterio}.${pr.prazo_legal ? ` Prazo legal: ${dataBR(pr.prazo_legal)}.` : ""}`)}">${comLink ? '<a href="#/calendario">' : ""}Próximo resultado: <b>${esc(pr.rotulo || "")} · ${dataBR(pr.data)}</b> <small>${conf}</small>${comLink ? "</a>" : ""}</span>`;
}
/* liquidez média diária em destaque no quadro de cotação */
function liqLinha(v, moeda = "R$") {
  if (!ok(v) || v <= 0) return "";
  const k = moeda === "US$" ? 5 : 1;   // stocks: escala em dólar (mercado americano é muito mais líquido)
  const [n, c] = v >= 50e6 * k ? ["Liquidez alta", "pos"] : v >= 5e6 * k ? ["Liquidez boa", "pos"] : v >= 1e6 * k ? ["Liquidez moderada", "aten"] : ["Liquidez baixa", "neg"];
  const tip = `Média do volume financeiro negociado por dia nos últimos 21 pregões. Quanto maior, mais fácil comprar e vender sem mexer no preço. Referência usada aqui${moeda === "US$" ? " (em dólar)" : ""}: alta acima de ${moeda} ${grande(50e6 * k)} por dia; boa acima de ${moeda} ${grande(5e6 * k)}; moderada acima de ${moeda} ${grande(1e6 * k)}; abaixo disso, baixa (pode ser difícil sair de uma posição grande).`;
  return `<div class="sub liq-linha">Liquidez média diária: <b>${moeda} ${grande(v)}</b> <span class="liq-tag ${c}">${n}</span> <i class="info" data-tip="${esc(tip)}">?</i></div>`;
}
/* BDR e stock da mesma empresa: atalho de uma página para a outra (pareamento por ticker_exterior, pipeline/bdrs.py) */
function parBdrStock(t) {
  const a = A(t);
  if (isStock(t)) return D.univ.filter((x) => String(x.tipo || "").startsWith("BDR") && x.ticker_exterior === (a.ticker_exterior || t) && D.fund[x.ticker]).map((x) => x.ticker);
  if (isBDR(t) && a.ticker_exterior) return D.univ.filter((x) => x.tipo === "STOCK_US" && (x.ticker_exterior || x.ticker) === a.ticker_exterior && D.fund[x.ticker]).map((x) => x.ticker);
  return [];
}
function atalhosPar(t) {
  return parBdrStock(t).map((x) => {
    const p = D.prices[x] || {}, st = isStock(x);
    const tip = `${st ? "Ver a stock" : "Ver o BDR"} ${x}${st ? " na bolsa americana, em dólar" : " na B3, em reais"}${ok(p.preco) ? ` (${st ? "US$" : "R$"} ${nf2.format(p.preco)}${ok(p.var_dia) ? `, ${p.var_dia > 0 ? "+" : ""}${nf2.format(p.var_dia * 100)}% no dia` : ""})` : ""}`;
    return `<a class="par-link" href="#/ativo/${x}" data-tip="${esc(tip)}" aria-label="${esc(tip)}">${logo(x, "mini")}<span>${x}</span><small>${st ? "stock" : "BDR"}</small><svg class="par-inv" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4 3 8l4 4"/><path d="M3 8h14"/><path d="m17 20 4-4-4-4"/><path d="M21 16H7"/></svg></a>`;
  }).join("");
}
async function pgAtivo(app, t) {
  if (!D.univMap[t] || !D.fund[t]) { app.innerHTML = `<div class="cartao"><h1>${esc(t)}</h1><p>Ativo não encontrado.</p><p><a class="lk" href="#/">Voltar ao início</a></p></div>`; return; }
  const a = A(t), f = D.fund[t], i = f.ind, p = D.prices[t] || {}, n = D.notes[t] || {}, mo = moedaDe(t), st = f.setor || {};
  const h = await historico(t);
  const segTab = isStock(t) ? "STOCK" : emAcoes(t) ? "ACAO_BR" : "BDR", pm = moedaPreco(t), stk = isStock(t);
  const pos52 = ok(p.preco) && ok(p.min_52s) && ok(p.max_52s) && p.max_52s > p.min_52s ? (p.preco - p.min_52s) / (p.max_52s - p.min_52s) * 100 : null;
  const rec = a.recuperacao || {};
  const classes = Object.values(f.classes || a.classes || {}).filter((x) => x && x !== t);
  const grupos = GRUPOS_IND.map((g) => ({ ...g, ks: g.ks.filter((k) => !(isFin(t) && NAO_FIN.has(k))) }));
  if (a.modelo_analise === "BANCO") grupos.push({ nome: "Banco", ks: Object.keys(D.imeta.indicadores).filter((k) => D.imeta.indicadores[k].grupo === "Banco") });
  if (a.modelo_analise === "SEGURADORA") grupos.push({ nome: "Seguradora", ks: Object.keys(D.imeta.indicadores).filter((k) => D.imeta.indicadores[k].grupo === "Seguradora") });
  const L = ltmContas(t), pts = pontos(t);
  const kv = (r, v) => `<div class="kv"><span>${r}</span><b>${v}</b></div>`;
  const din = (v) => ok(v) ? `${mo} ${grande(v)}` : ND;

  app.innerHTML = `${trilha([[stk ? "Stocks" : emAcoes(t) ? "Ações" : "BDRs", `#/ativos?seg=${segTab}`], [a.setor_macro, `#/ativos?seg=${segTab}&setor=${encodeURIComponent(a.setor_macro)}`], [t]])}
  <div class="ativo-topo">
    <div class="ativo-id">${logo(t, "g")}<div><h1>${t}${classes.length ? classes.map((c) => `<span class="badge">${c}</span>`).join("") : ""}${isRec(t) ? `<span class="badge rec">${esc(recNome(t))}</span>` : ""}${estado(t) ? `<span class="badge estatal" data-tip="${esc(estado(t).resumo)}"><i class="q-estatal"></i>${rotEstado(t)}</span>` : ""}${atalhosPar(t)}</h1><div class="nm">${esc(a.nome)}</div>${proxResultado(t)}<div style="margin-top:8px">${btnEstudar(t, "ativo")}</div></div></div>
    <nav class="secoes-nav" id="secoes">${[["sobre", "Sobre a empresa"], ["indicadores", "Indicadores"], ["criterios", "Critérios"], ["resultados", "Resultados"], ["divida", "Dívida"], ["proventos", "Proventos"], ["governanca", "Governança"], ["acionistas", "Acionistas"], ["noticias", "Comunicados"]].filter(([id]) => !(stk && (id === "governanca" || id === "acionistas")) && !(id === "divida" && isFin(t))).map(([id, nm]) => `<a href="#" data-sec="${id}">${nm}</a>`).join("")}</nav>
  </div>

  <div class="cartao" style="margin-top:18px">
    <div class="cotacao-cab"><div title="Cotação com atraso de até 15 minutos. Indicadores calculados com o preço de fechamento de ${dataBR(D.meta.data_fechamento)}."><div class="sub">Cotação</div>
      <div class="preco-grande">${pm} ${ok(p.preco) ? nf2.format(p.preco) : "n/d"}${ok(p.var_dia) ? ` <span class="preco-var">(${varHtml(p.var_dia)})</span>` : ""}</div>
      ${a.fator_cotacao && ok(p.preco) ? `<div class="sub">Preço por ação. Na B3, ${t} é cotado por lote de ${a.fator_cotacao.fator}: R$ ${nf2.format(p.preco * a.fator_cotacao.fator)}.</div>` : ""}
      <div class="sub" style="margin-top:6px">${p.ao_vivo ? `Atualizada às ${new Date(p.ao_vivo).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : `Fechamento de ${dataBR(p.data)}`}</div>
      <div class="sub mm200-linha" data-mm200="${t}"></div>
      ${liqLinha(ok(p.liquidez_21) ? p.liquidez_21 : i.liquidez_21, pm)}
      <div class="sub">No ano ${varHtml(p.var_ano)} · 12 meses ${varHtml(p.var_12m)}</div>
      ${A(t).tipo === "ACAO_BR" ? `<div class="idx-b3" data-idx="${t}"></div>` : ""}
      ${pos52 !== null ? `<div class="faixa52"><div class="trilho"><span class="marc" style="left:${pos52}%"></span></div><div class="ext"><span>Mín. 52 semanas ${pm} ${nf2.format(p.min_52s)}</span><span>Máx. ${pm} ${nf2.format(p.max_52s)}</span></div></div>` : ""}</div>
      <div class="linha" style="gap:8px"><a class="btn peq" href="#/retorno?t=${t}&p=10&m=ambos&b=${stk ? "sp500" : "cdi,ipca6"}">Retorno total com ${stk ? "dividendos" : "proventos"}</a><div class="chips" id="px-per"><button class="chip ativo" data-p="1">1A</button><button class="chip" data-p="5">5A</button><button class="chip" data-p="10">10A</button></div></div></div>
    <div class="grafico" style="margin-top:12px"><canvas id="g-preco"></canvas></div>
    <div class="badges" style="margin-top:12px">${[a.setor_macro, a.setor_micro, i.porte, SEGMENTO_B3[a.segmento_listagem], TIPO_CURTO[a.tipo]].filter(Boolean).map((b) => `<span class="badge">${esc(b)}</span>`).join("")}</div>
  </div>
  ${isRec(t) ? `<div class="aviso-rec"><b>${esc(recNome(t))}</b>${rec.pedido ? ` desde ${esc(dataBR(rec.pedido))}` : ""}. ${esc(rec.situacao || "")}<div class="sub" style="margin-top:4px">Múltiplos de lucro, TIR implícita e preço justo não são exibidos: os fluxos de uma empresa em recuperação não representam a operação normal. Fonte: ${esc(rec.fonte || "comunicados da companhia")}.</div></div>` : ""}
  ${estado(t) ? `<div class="aviso-estatal"><i class="q-estatal"></i><div><b>${rotEstado(t)}</b>. ${esc(estado(t).resumo)}<div class="sub" style="margin-top:4px">Decisões de preço, investimento, dividendos ou gestão podem seguir interesses do governo, não só dos acionistas. Fonte: ${esc(estado(t).fonte)}.</div></div></div>` : ""}
  ${isCripto(t) ? `<div class="aviso-info">Tesouraria em bitcoin: o valor da empresa acompanha o bitcoin em caixa. Os indicadores centrais são mNAV e BTC por ação.</div>` : ""}
  ${stk ? `<div class="aviso-info">Stock da bolsa americana (${esc(a.bolsa_exterior || "EUA")}): preço e dividendos em dólar; comparação com o S&P 500 e com as outras stocks do site.${mo !== "US$" ? ` A empresa reporta o balanço em ${esc(mo)}; os múltiplos convertem o preço pelo câmbio do dia${(f.stock || {}).acoes_por_adr ? ` e consideram ${f.stock.acoes_por_adr} ações por ADR` : ""}.` : ""}</div>` : ""}
  ${isBDR(t) ? `<div class="aviso-info">BDR: fundamentos em ${mo === "US$" ? "dólar" : "reais (a empresa reporta em R$)"}. A tributação de proventos de BDR difere da de ações brasileiras.</div>` : ""}

  <section class="secao" id="sec-sobre"><div class="secao-cab"><h2 class="titulo-barra">Sobre ${esc(a.nome)}</h2></div><div id="sobre"><div class="carregando"><span></span>Carregando</div></div></section>

  <section class="secao" id="sec-indicadores">
    <div class="secao-cab"><h2 class="titulo-barra">Indicadores fundamentalistas</h2><span class="sub">Últimos 12 meses · ${baseResultado(t)} · comparação com a mediana de ${esc(st.grupo_nome || "o setor")}</span></div>
    ${a.nota_indicadores ? `<p class="sub">${esc(a.nota_indicadores)}</p>` : ""}
    ${pts.length ? `<div class="atencao" style="margin-bottom:16px">${pts.map((x) => `<span class="badge ${x.tipo}" data-tip="${esc(x.det)}">${esc(x.rot)}</span>`).join("")}</div>` : ""}
    ${grupos.map((g) => { const cards = g.ks.map((k) => cartaoInd(t, k, h)).join(""); return cards ? `<h4>${esc(g.nome)}</h4><div class="ind-grade">${cards}</div>` : ""; }).join("")}
  </section>
  <section class="secao" id="sec-criterios">${blocoCriterios(t)}</section>
  <section class="secao"><div class="grade g-3-2">${blocoPrecoHoje(t)}${blocoPiotroski(t)}</div></section>
  ${isBDR(t) ? `<section class="secao">${blocoBDR(t)}</section>` : ""}
  ${f.holding ? `<section class="secao">${blocoHolding(t)}</section>` : ""}
  ${isCripto(t) ? `<section class="secao">${blocoCripto(t)}</section>` : ""}

  <section class="secao" id="sec-resultados">
    <div class="secao-cab"><h2 class="titulo-barra">Resultados financeiros</h2><span class="sub">${baseResultado(t)} · ${esc(f.fonte || "")}</span></div>
    <div class="grade g3">
      <div class="cartao"><h3>Múltiplos de valuation</h3><div class="espaco" style="height:8px"></div>${kv("Valor de mercado", din(i.valor_mercado))}${isFin(t) ? "" : kv("Valor da firma (EV)", din(i.ev))}${kv("P/L", suprimido(t, "pl") ? ND : fmt(t, "pl"))}${kv("P/VP", fmt(t, "pvp"))}${isFin(t) ? "" : kv("EV/EBITDA", suprimido(t, "ev_ebitda") ? ND : fmt(t, "ev_ebitda"))}</div>
      <div class="cartao"><h3>Resultado em 12 meses</h3><div class="espaco" style="height:8px"></div>${isFin(t) ? "" : kv("Receita líquida", din(L.receita))}${isFin(t) ? "" : kv("EBITDA", din(i.ebitda))}${kv("Lucro líquido", din(L.lucro))}${isFin(t) ? "" : kv("Fluxo de caixa operacional", din(i.fco))}${isFin(t) ? "" : kv("Fluxo de caixa livre", din(i.fcl))}</div>
      <div class="cartao"><h3>Balanço patrimonial</h3><div class="espaco" style="height:8px"></div>${kv("Patrimônio líquido", din(L.pl))}${isFin(t) ? "" : kv("Dívida bruta", din(i.divida_bruta))}${isFin(t) ? "" : kv("Caixa", din(i.caixa))}${isFin(t) ? "" : kv("Dívida líquida", din(i.divida_liquida))}${isFin(t) ? kv("ROE", fmt(t, "roe")) : kv("Liquidez corrente", fmt(t, "liquidez_corrente"))}</div>
    </div>
    <div class="cartao" style="margin-top:16px" id="tri"></div>
    <div class="cartao" style="margin-top:16px"><div class="cartao-cab"><h3>Histórico anual</h3><div class="abas" id="hist-anos" style="margin:0"><button data-n="5" class="ativo">5A</button><button data-n="10">10A</button></div></div><div id="hist-tabela"></div></div>
    <div class="cartao" style="margin-top:16px"><div class="cartao-cab"><div><h3>Preço sobre lucro (P/L) ano a ano</h3>
      <p class="sub">Quantas vezes o preço da ação equivalia ao lucro por ação de cada ano. P/L 10 = o preço pagava 10 anos daquele lucro. Quanto menor, mais barato em relação ao lucro. A barra "Hoje" usa o preço atual e o lucro dos últimos 12 meses; a linha tracejada é a média de 5 anos. Anos com prejuízo aparecem em vermelho, sem P/L; passe o mouse para ver o valor.</p></div></div>
      <div class="grafico"><canvas id="g-lucro"></canvas></div></div>
  </section>

  ${isFin(t) ? "" : `<section class="secao" id="sec-divida"><div class="secao-cab"><h2 class="titulo-barra">Dívida e capacidade de pagamento</h2></div><div id="divida"><div class="carregando"><span></span>Carregando</div></div></section>`}

  <section class="secao" id="sec-proventos"><div class="secao-cab"><h2 class="titulo-barra">Proventos</h2></div><div id="proventos"></div></section>

  ${stk ? "" : `<section class="secao" id="sec-governanca"><div class="secao-cab"><h2 class="titulo-barra">Governança</h2></div>
    <div class="gov">
      <div class="ind"><div class="rot">Tag along</div><div class="val">${ok(i.tag_along) ? nf0.format(i.tag_along) + "%" : ND}</div><p>Percentual do preço pago ao controlador que o minoritário recebe se o controle for vendido.</p></div>
      <div class="ind"><div class="rot">Free float</div><div class="val">${fmt(t, "free_float")}</div><p>Parte das ações livre para negociação, fora do controlador e da tesouraria.</p></div>
      <div class="ind"><div class="rot">Segmento de listagem</div><div class="val" style="font-size:1.05rem">${esc(SEGMENTO_B3[a.segmento_listagem] || "n/d")}</div><p>Nível de governança na B3. Novo Mercado é o mais exigente: só ações ordinárias e tag along de 100%.</p></div>
      <div class="ind"><div class="rot">Diluição em 3 anos</div><div class="val">${fmt(t, "diluicao_3a")}</div><p>Variação do número de ações. Positivo significa emissão; negativo, recompra.</p></div>
    </div>
  </section>

  <section class="secao" id="sec-acionistas"><div class="secao-cab"><h2 class="titulo-barra">Composição acionária</h2></div>${blocoAcionistas(t)}</section>
  <section class="secao" id="sec-vendida"><div class="secao-cab"><h2 class="titulo-barra">Posição vendida</h2></div>${blocoVendida(t)}</section>`}

  <section class="secao" id="sec-noticias"><div class="secao-cab"><h2 class="titulo-barra">Comunicados e notícias</h2></div><div id="noticias" class="cartao"><div class="carregando"><span></span>Carregando</div></div></section>

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Outras empresas de ${esc(a.setor_macro)}</h2><a class="lk" href="#/comparar?t=${[t, ...pares(t, 4)].join(",")}">Comparar lado a lado →</a></div>
    <div class="pares">${pares(t, 8).map((x) => `<a class="par" href="#/ativo/${x}">${empresa(x, { link: false, semBadge: true })}<div class="nums">${(isFin(x) ? ["pl", "pvp", "roe"] : ["pl", "roe", "dy"]).map((k) => `<div>${esc(rot(k))}<b>${suprimido(x, k) ? "n/d" : stripTags(fmt(x, k))}</b></div>`).join("")}</div></a>`).join("") || '<p class="vazio">Sem empresas comparáveis no universo.</p>'}</div>
  </section>`;

  graficoPreco(t, h, 1);
  $$("#px-per .chip").forEach((c) => c.onclick = () => { $$("#px-per .chip").forEach((x) => x.classList.toggle("ativo", x === c)); graficoPreco(t, h, +c.dataset.p); });
  graficoLucro(t, h);
  $("#tri").innerHTML = blocoTrimestral(t, h);
  graficoTrimestral(t, h);
  const histTab = (nAnos) => { $("#hist-tabela").innerHTML = tabelaHistorica(t, h, nAnos); };
  histTab(5);
  $$("#hist-anos button").forEach((b) => b.onclick = () => { $$("#hist-anos button").forEach((x) => x.classList.toggle("ativo", x === b)); histTab(+b.dataset.n); });
  $$(".ind .graf").forEach((b) => b.onclick = () => modalHistorico(t, b.dataset.k, h));
  $$("#secoes a").forEach((l) => l.onclick = (e) => { e.preventDefault(); irPara($(`#sec-${l.dataset.sec}`)); });
  blocoSobre(t);
  blocoDivida(t);
  $("#proventos").innerHTML = await blocoProventos(t);
  graficoProventos(t);
  $("#noticias").innerHTML = await abaNoticias(t);
}
function alterna0(bt, box, abrir, fechar) { const b = $(bt); if (!b) return; b.onclick = () => { const x = $(box); x.hidden = !x.hidden; b.textContent = x.hidden ? abrir : fechar; }; }
/* ---------------------------------------------------------------- Dívida e capacidade de pagamento */
const DV_TIPS = {
  cp: "Parte da dívida que vence nos próximos 12 meses, pelo balanço (empréstimos, financiamentos e debêntures de curto prazo).",
  cobre: "Caixa e aplicações ÷ dívida que vence em 12 meses. Acima de 1 vez: o dinheiro em caixa já paga tudo o que vence no ano, sem depender de novos empréstimos.",
  anos: "Dívida líquida ÷ fluxo de caixa livre dos últimos 12 meses: quantos anos a empresa levaria para quitar a dívida líquida usando só o caixa que sobra depois dos investimentos, sem pagar dividendos.",
  alav: "Dívida líquida ÷ Ebitda de 12 meses. Até 2 vezes costuma ser confortável; acima de 3,5 vezes, apertado (bancos e credores olham esse número).",
  juros: "Lucro operacional (EBIT) ÷ despesa com juros. Abaixo de 1,5 vez, o resultado da operação mal paga os juros.",
  crono: "Quanto da dívida vence no curto, no médio e no longo prazo. No Brasil: debêntures, notas comerciais, CRI/CRA e bonds que a empresa informa à CVM no Formulário de Referência, pelo vencimento final; empréstimos bancários e do BNDES não têm prazo público estruturado e aparecem à parte. Nos EUA: principal da dívida de longo prazo por ano, do relatório anual (10-K) na SEC.",
};
const DV_PRAZO = { "12 meses": "Curto prazo (até 12 meses)", "2º ano": "Médio prazo (1 a 3 anos)", "3º ano": "Médio prazo (1 a 3 anos)", "4º ano": "Longo prazo (mais de 3 anos)", "5º ano": "Longo prazo (mais de 3 anos)", "Depois do 5º ano": "Longo prazo (mais de 3 anos)" };
const DV_FAIXAS = ["Curto prazo (até 12 meses)", "Médio prazo (1 a 3 anos)", "Longo prazo (mais de 3 anos)"];
async function blocoDivida(t) {
  const box = $("#divida"); if (!box) return;
  const i = ind(t), mo = moedaDe(t), din = (v) => ok(v) ? `${mo} ${grande(v)}` : ND, vz = (v) => ok(v) ? `${nf2.format(v)}x` : ND;
  const d = await j(`data/divida/${t}.json`, null);
  const bruta = i.divida_bruta, caixa = i.caixa, dl = i.divida_liquida, fcl = i.fcl;
  if (!ok(bruta) || bruta <= 0) { box.innerHTML = `<div class="cartao"><p class="muted">A empresa não informa dívida financeira no último balanço.</p></div>`; return; }
  // dívida de 12 meses: cronograma da SEC quando houver; senão, o curto prazo do balanço
  const sec12 = d && d.faixas_sec ? (d.faixas_sec.find((x) => x.faixa === "12 meses") || {}).valor : null;
  const cp = ok(i.divida_cp_pct) ? i.divida_cp_pct * bruta : sec12;
  const cobre = ok(cp) && cp > 0 && ok(caixa) ? caixa / cp : null;
  const anos = ok(dl) && dl > 0 && ok(fcl) && fcl > 0 ? dl / fcl : null;
  const alav = i.divliq_ebitda, juros = i.cobertura_juros;
  // situação
  let sit, cls;
  if (ok(dl) && dl <= 0) { sit = "Confortável: mais caixa do que dívida"; cls = "pos"; }
  else {
    const ruim = (ok(alav) && alav > 3.5) || (ok(juros) && juros < 1.5) || (ok(cobre) && cobre < 0.5 && !(ok(fcl) && fcl > 0)) || (ok(i.ebitda) && i.ebitda <= 0);
    const bom = (!ok(alav) || alav <= 2) && (!ok(cobre) || cobre >= 1) && (!ok(juros) || juros >= 3) && ok(fcl) && fcl > 0;
    if (ruim) { sit = "Apertada"; cls = "neg"; } else if (bom) { sit = "Confortável"; cls = "pos"; } else { sit = "Atenção"; cls = "aten"; }
  }
  // leitura em linguagem simples
  const L = [];
  L.push(ok(dl) && dl <= 0
    ? `A dívida bruta é de ${din(bruta)}, mas a empresa tem ${din(caixa)} em caixa: sobra um caixa líquido de ${din(-dl)}.`
    : `A dívida bruta é de ${din(bruta)} e o caixa, de ${din(caixa)}: a dívida líquida é de ${din(dl)}${ok(alav) ? `, ${nf2.format(alav)} vezes o Ebitda de 12 meses` : ""}.`);
  if (ok(cp)) L.push(cp <= 0 ? "Não há dívida vencendo nos próximos 12 meses." : ok(cobre) && cobre >= 1
    ? `Vencem ${din(cp)} nos próximos 12 meses, e o caixa cobre ${nf2.format(cobre)} vezes esse valor.`
    : `Vencem ${din(cp)} nos próximos 12 meses, e o caixa cobre só ${ok(cobre) ? nf2.format(cobre * 100) + "%" : "parte"} disso: a diferença precisa vir da geração de caixa ou de novos empréstimos.`);
  if (ok(fcl)) L.push(fcl > 0 ? (anos ? `Com o fluxo de caixa livre dos últimos 12 meses (${din(fcl)}), levaria cerca de ${nf2.format(anos)} anos para quitar a dívida líquida.` : `O fluxo de caixa livre dos últimos 12 meses foi de ${din(fcl)}.`)
    : `O fluxo de caixa livre dos últimos 12 meses foi negativo (${din(fcl)}): a empresa consumiu caixa e depende do caixa atual ou de refinanciamento para os vencimentos.`);
  if (ok(juros)) L.push(juros >= 1.5 ? `O lucro operacional cobre ${nf2.format(juros)} vezes a despesa com juros.` : `O lucro operacional cobre só ${nf2.format(juros)} vez a despesa com juros: margem pequena para pagar o custo da dívida.`);
  // cronograma
  let crono = "", tabela = "", fonte = "";
  if (d) {
    const fx = {};
    if (d.faixas_sec) d.faixas_sec.forEach((x) => { const k = DV_PRAZO[x.faixa]; fx[k] = (fx[k] || 0) + x.valor; });
    if (d.titulos) {   // Brasil: curto prazo pelo balanço (todas as dívidas); médio e longo pelos títulos com data; o resto sem prazo informado
      d.titulos.forEach((x) => { const k = DV_PRAZO[x.faixa]; if (x.faixa !== "12 meses") fx[k] = (fx[k] || 0) + x.saldo; });
      if (ok(cp)) fx[DV_FAIXAS[0]] = cp;
      const resto = bruta - DV_FAIXAS.reduce((a, k) => a + (fx[k] || 0), 0);
      if (resto > bruta * 0.02) fx.sem = resto;
    } else if (ok(cp) && !fx[DV_FAIXAS[0]]) fx[DV_FAIXAS[0]] = cp;
    const cores = { [DV_FAIXAS[0]]: "curto", [DV_FAIXAS[1]]: "medio", [DV_FAIXAS[2]]: "longo", sem: "sem" };
    const nomes = { ...Object.fromEntries(DV_FAIXAS.map((k) => [k, k])), sem: "Acima de 12 meses, prazo não informado (bancos, BNDES e outros)" };
    const linhas = [...DV_FAIXAS, "sem"].filter((k) => fx[k] > 0).map((k) => [k, fx[k]]);
    const tot = linhas.reduce((a, l) => a + l[1], 0);
    const mx = Math.max(...linhas.map((l) => l[1]), ok(fcl) && fcl > 0 ? fcl : 0, ok(caixa) ? caixa : 0, ok(i.ebitda) ? i.ebitda : 0);
    const ref = (n, v, c) => ok(v) && v > 0 ? `<div class="dv-ref ${c}"><span>${n}</span><i style="width:${(v / mx) * 100}%"></i><b>${din(v)}</b></div>` : "";
    crono = `<div class="dv-pilha">${linhas.map(([k, v]) => `<i class="${cores[k]}" style="width:${(v / tot) * 100}%" data-tip="${esc(nomes[k])}: ${din(v)}"></i>`).join("")}</div>
      <div class="dv-crono">${linhas.map(([k, v]) => `<div><span><em class="dv-pt ${cores[k]}"></em>${esc(nomes[k])}</span><i class="${cores[k]}" style="width:${(v / mx) * 100}%"></i><b>${din(v)}<small> · ${nf0.format((v / tot) * 100)}%</small></b></div>`).join("")}
      <div class="dv-sep"></div><h4 class="dv-sub">Para pagar</h4>${ref("Caixa hoje", caixa, "caixa")}${ref("Ebitda em 12 meses", i.ebitda, "ebitda")}${ref("Caixa livre gerado em 12 meses", fcl, "fcl")}</div>`;
    fonte = `${esc(d.fonte)}${d.referencia_rotulo ? `, ${esc(d.referencia_rotulo)}` : d.referencia ? `, relatório anual de ${dataBR(d.referencia)}` : ""}.`;

  }
  box.innerHTML = `<div class="grade dv-grade">
    <div class="cartao"><div class="cartao-cab"><h3>Capacidade de pagamento</h3><span class="badge dv-sit ${cls}">${sit}</span></div>
      <div class="dv-kpis">
        <div><span>Dívida que vence em 12 meses <i class="info" data-tip="${esc(DV_TIPS.cp)}">?</i></span><b>${din(cp)}</b><small>${ok(cp) ? nf2.format((cp / bruta) * 100) + "% da dívida bruta" : ""}</small></div>
        <div><span>Caixa cobre os vencimentos de 12 meses <i class="info" data-tip="${esc(DV_TIPS.cobre)}">?</i></span><b class="${ok(cobre) ? (cobre >= 1 ? "pos" : "neg") : ""}">${vz(cobre)}</b><small>caixa de ${din(caixa)}</small></div>
        <div><span>Anos para pagar com o caixa livre <i class="info" data-tip="${esc(DV_TIPS.anos)}">?</i></span><b>${ok(dl) && dl <= 0 ? "Caixa líquido" : anos ? nf2.format(anos) : ok(fcl) && fcl <= 0 ? "Caixa livre negativo" : ND}</b><small>caixa livre de 12 meses: ${din(fcl)}</small></div>
        <div><span>Dívida líquida / Ebitda <i class="info" data-tip="${esc(DV_TIPS.alav)}">?</i></span><b>${ok(dl) && dl <= 0 ? "Caixa líquido" : vz(alav)}</b><small>dívida líquida de ${din(dl)}</small></div>
        <div><span>Ebitda em 12 meses</span><b>${din(i.ebitda)}</b><small>${ok(i.margem_ebitda) ? "margem de " + nf2.format(i.margem_ebitda * 100) + "%" : "geração de caixa operacional"}</small></div>
        <div><span>Cobertura de juros <i class="info" data-tip="${esc(DV_TIPS.juros)}">?</i></span><b class="${ok(juros) ? (juros >= 3 ? "pos" : juros < 1.5 ? "neg" : "") : ""}">${vz(juros)}</b><small>EBIT ÷ juros</small></div>
      </div>
      <ul class="dv-leitura">${L.map((x) => `<li>${x}</li>`).join("")}</ul></div>
    <div class="cartao"><div class="cartao-cab"><h3>Quando a dívida vence <i class="info" data-tip="${esc(DV_TIPS.crono)}">?</i></h3></div>
      ${crono || (ok(cp) ? `<div class="dv-pilha"><i class="curto" style="width:${(cp / bruta) * 100}%"></i><i class="sem" style="width:${100 - (cp / bruta) * 100}%"></i></div><p class="sub">Curto prazo (até 12 meses): ${din(cp)}; acima de 12 meses: ${din(bruta - cp)}. A empresa não informa o prazo detalhado em formato estruturado.</p>` : '<p class="muted">Prazo da dívida não informado em formato estruturado.</p>')}
      ${fonte ? `<p class="sub" style="margin-top:8px">Fonte: ${fonte}</p>` : ""}${tabela}</div>
  </div>
  <p class="sub" style="margin-top:8px">Dados do último balanço (${baseResultado(t)}). Situação descritiva, calculada pelos números da empresa; conteúdo informativo, não é recomendação.</p>`;
}
async function blocoSobre(t) {
  const a = A(t), n = D.notes[t] || {};
  let pf = await j(`data/perfis/${t}.json`, null);
  if (!pf && String(a.tipo || "").startsWith("BDR") && a.ticker_exterior) {   // BDR sem texto próprio: usa o Sobre da stock (mesma empresa)
    pf = await j(`data/perfis/${a.ticker_exterior}.json`, null);
    if (pf) pf._daStock = true;
  }
  const sens = {};
  for (const [c, v] of Object.entries(a.sensibilidade || {})) if (CENARIOS[c]) sens[c] = { nota: v, porque: "" };
  if (pf && pf.sensibilidade) for (const [c, v] of Object.entries(pf.sensibilidade)) if (CENARIOS[c] && v && ok(v.nota)) sens[c] = { nota: v.nota, porque: v.porque || "" };
  const pct = (x) => ok(x) ? nf0.format(x * 100) + "%" : ND;
  const nivel = (x) => x ? `<b>${esc(x[0].toUpperCase() + x.slice(1))}</b>` : ND;
  const destaques = pf ? `<div class="sobre-destaques">
      <div><span>${pf.geografia && pf.geografia.base ? `Exterior (${esc(pf.geografia.base)})` : "Receita no exterior"}</span>${pf.geografia && ok(pf.geografia.exterior_pct) ? `<b>${pct(pf.geografia.exterior_pct)}</b><small>${esc(pf.geografia.periodo || "")}</small>` : '<b class="nd-txt">Não divulgada</b>'}</div>
      <div><span>Receita em dólar</span>${nivel(pf.moeda && pf.moeda.receita_em_dolar)}</div>
      <div><span>Dívida em dólar</span>${nivel(pf.moeda && pf.moeda.divida_em_dolar)}</div></div>` : "";
  const segs = pf && (pf.segmentos || []).filter((x) => ok(x.peso_receita));
  const detalhe = pf ? `<div class="sobre-mais" id="sobre-mais" hidden>
      ${pf.modelo ? `<h4>Modelo de negócio</h4><p>${esc(pf.modelo)}</p>` : ""}
      ${segs && segs.length ? `<h4>${esc(pf.segmentos_base && !/^receita/i.test(pf.segmentos_base) ? pf.segmentos_base + " por segmento" : "Receita por segmento")}${segs[0].periodo ? ` (${esc(segs[0].periodo)})` : ""}</h4><div class="barras">${segs.map((x) => `<div class="linha-barra"><span>${esc(x.nome)}</span><span class="barra"><i style="left:0;width:${Math.min(100, x.peso_receita * 100)}%;background:var(--acento)"></i></span><span class="num">${pct(x.peso_receita)}</span></div>`).join("")}</div>` : ""}
      ${pf.geografia && pf.geografia.texto ? `<h4>Onde atua</h4><p>${esc(pf.geografia.texto)}</p>` : ""}
      ${pf.moeda && pf.moeda.texto ? `<h4>Exposição a moeda</h4><p>${esc(pf.moeda.texto)}</p>` : ""}
      ${pf.momento ? `<h4>Momento atual</h4><p>${esc(pf.momento)}</p>` : ""}
      ${(pf.fontes || []).length ? `<h4>Fontes</h4><ul class="sobre-fontes">${pf.fontes.map((f) => `<li><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)}</a>${f.data ? ` <span class="sub">${esc(dataBR(f.data))}</span>` : ""}</li>`).join("")}</ul>` : ""}
      <p class="sub">Texto revisado em ${esc(dataBR(pf.revisado_em))}${pf.ultimo_resultado ? `, com base no resultado do ${esc(pf.ultimo_resultado)}` : ""}${pf.revisao === "automática" ? " (revisão automática)" : ""}.</p></div>
    <button class="btn peq" id="sobre-ver">Ver mais</button>` : (n.qualitativo ? Object.entries(n.qualitativo).map(([k, v]) => `<p class="sub"><b>${esc(({ regulacao: "Regulação", concessoes: "Concessões", vso: "VSO", banco_terrenos: "Banco de terrenos", caixa: "Caixa" })[k] || k.replace(/_/g, " "))}:</b> ${esc(v)}</p>`).join("") : "");
  const porques = Object.entries(sens).filter(([, v]) => v.porque);
  // resultado mais novo do que o texto: avisa; os números do trimestre já estão na seção Resultados, que se atualiza sozinha
  const ult = ((D.fund[t] || {}).agenda || {}).ultima || {};
  const ordTri = (r) => { const m = /^([1-4])T(\d{2})$/.exec(r || ""); return m ? +m[2] * 10 + +m[1] : 0; };   // "3T26" -> 263
  const defasado = pf && ult.rotulo && ((pf.ultimo_resultado && ordTri(ult.rotulo) > ordTri(pf.ultimo_resultado)) || (ult.entrega && pf.revisado_em && ult.entrega > pf.revisado_em));
  const avisoRev = defasado ? `<p class="aviso-rev">Saiu o resultado do <b>${esc(ult.rotulo)}</b>${ult.entrega ? ` em ${esc(dataBR(ult.entrega))}` : ""}. O texto abaixo é anterior a ele e está na fila de revisão automática; os números do trimestre já estão em <a href="#" data-sec-ir="resultados">Resultados</a>.</p>` : "";
  const dr = pf && pf.destaques_resultado;
  const lista = (itens, cls, titulo) => itens && itens.length ? `<div class="dr-col ${cls}"><h4>${titulo}</h4><ul>${itens.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
  const blocoDr = dr ? `<div class="cartao dr-cartao"><div class="cartao-cab"><div><h3>Último resultado: ${esc(dr.trimestre)}</h3><p class="sub">${dr.divulgado_em ? `Divulgado em ${esc(dataBR(dr.divulgado_em))}. ` : ""}Fatos do trimestre segundo o release e o ITR da empresa; a comparação de cada item vem indicada no texto.</p></div></div>
    <div class="dr-grade">${lista(dr.positivos, "pos", "Pontos positivos")}${lista(dr.negativos, "neg", "Pontos negativos")}${lista(dr.atencao, "aten", "Pontos de atenção")}</div></div>` : "";
  if ((isStock(t) || (pf && pf._daStock)) && pf) {    // stocks americanas (e BDRs que usam o texto da stock): atuação, temas, diferencial, potencial e saúde (pipeline/brief_perfil_stock.md)
    const sd = pf.saude || {}, dif = pf.diferencial || {}, pot = pf.potencial || {};
    const corSaude = { "lucrativa": "pos", "lucro recente": "pos", "prejuízo com caixa": "aten", "prejuízo e queima de caixa": "neg" }[sd.situacao] || "";
    const geo = pf.geografia || {};
    const vant = dif.vantagem || {};
    const corVant = { "forte": "pos", "moderada": "aten", "fraca": "neg", "nenhuma clara": "neg" }[vant.nivel] || "";
    const rotVant = { "forte": "Vantagem competitiva forte", "moderada": "Vantagem competitiva moderada", "fraca": "Vantagem competitiva fraca", "nenhuma clara": "Sem vantagem competitiva clara" }[vant.nivel] || "";
    $("#sobre").innerHTML = `<div class="grade g2 sobre-stock">
      <div class="cartao"><h3>O negócio</h3>${avisoRev}<p style="color:var(--txt-2)">${esc(pf.resumo || "")}</p>
        <div class="sobre-destaques"><div><span>Segmento</span><b>${esc(a.setor_micro)}</b></div><div><span>Sede</span><b>${esc(a.pais || (a.ticker_exterior && (A(a.ticker_exterior) || {}).pais) || "n/d")}</b></div>
          <div><span>Receita fora dos EUA</span>${ok(geo.exterior_pct) ? `<b>${pct(geo.exterior_pct)}</b><small>${esc(geo.periodo || "")}</small>` : '<b class="nd-txt">Não divulgada</b>'}</div></div>
        ${detalhe}</div>
      <div class="cartao"><h3>Saúde financeira</h3>${sd.situacao ? `<span class="badge saude ${corSaude}">${esc(sd.situacao[0].toUpperCase() + sd.situacao.slice(1))}</span>` : ""}
        <p style="color:var(--txt-2);margin-top:10px">${esc(sd.texto || "")}</p>
        <div class="sobre-destaques"><div><span>Caixa</span><b>${esc(sd.caixa || "n/d")}</b>${sd.periodo ? `<small>${esc(sd.periodo)}</small>` : ""}</div>${sd.queima_anual ? `<div><span>Queima de caixa por ano</span><b>${esc(sd.queima_anual)}</b></div>` : ""}</div></div>
      <div class="cartao"><h3>Vantagem competitiva e barreiras de entrada</h3>${vant.nivel ? `<span class="badge saude ${corVant}">${esc(rotVant)}</span>${vant.resumo ? `<p style="margin-top:10px"><b>${esc(vant.resumo)}</b></p>` : ""}` : ""}<p style="color:var(--txt-2);margin-top:10px">${esc(dif.texto || "")}</p>
        ${(dif.concorrentes || []).length ? `<div class="sub" style="margin-top:10px">Principais concorrentes</div><div class="badges" style="margin-top:6px">${dif.concorrentes.map((c) => `<span class="badge">${esc(c)}</span>`).join("")}</div>` : ""}</div>
      <div class="cartao"><h3>De onde vem o potencial</h3><p style="color:var(--txt-2)">${esc(pot.texto || "")}</p>
        ${(pot.metricas || []).length ? `<div class="espaco" style="height:6px"></div>${pot.metricas.map((m) => `<div class="kv"><span>${esc(m.rotulo)}${m.periodo ? ` <small class="sub">(${esc(m.periodo)})</small>` : ""}</span><b>${esc(m.valor)}</b></div>`).join("")}` : ""}
        <p class="sub" style="margin-top:10px">Projeções atribuídas à empresa e ao consenso de analistas; não são garantia de resultado.</p></div>
      <div class="cartao"><h3>Ligação com temas do momento</h3>${(pf.temas || []).map((x) => `<div class="tema-item"><span class="badge">${esc(x.tema)}</span><p>${esc(x.relacao)}</p></div>`).join("")}</div>
      <div class="cartao"><h3>Riscos do negócio</h3><ul class="lista-riscos">${(pf.riscos || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
    </div>${pf.metais ? `<div style="margin-top:16px">${blocoMetais(pf.metais)}</div>` : ""}${blocoDr ? `<div style="margin-top:16px">${blocoDr}</div>` : ""}`;
    alterna0("#sobre-ver", "#sobre-mais", "Ver mais", "Ver menos");
    $$("[data-sec-ir]").forEach((x) => x.onclick = (e) => { e.preventDefault(); irPara($(`#sec-${x.dataset.secIr}`)); });
    return;
  }
  if (isStock(t) && !pf) {   // stocks americanas: sem perfil escrito por enquanto e sem os cenários do Brasil
    const st = (D.fund[t] || {}).stock || {};
    $("#sobre").innerHTML = `<div class="cartao"><h3>O negócio</h3><div class="sobre-destaques">
      <div><span>Setor</span><b>${esc(a.setor_macro)}</b></div><div><span>Segmento</span><b>${esc(a.setor_micro)}</b></div>
      <div><span>Bolsa</span><b>${esc(a.bolsa_exterior || "EUA")}</b></div><div><span>Sede</span><b>${esc(a.pais || st.pais || "n/d")}</b></div></div>
      <p class="sub" style="margin-top:10px">Perfil escrito ainda não preparado para as stocks americanas. Indicadores, resultados e dividendos vêm do balanço entregue à SEC e do Yahoo Finance.</p></div>`;
    return;
  }
  $("#sobre").innerHTML = blocoDr + `<div class="grade g2">
    <div class="cartao"><h3>O negócio</h3>${avisoRev}<p style="color:var(--txt-2)">${esc((pf && pf.resumo) || n.resumo || "Resumo não preenchido.")}</p>${destaques}${detalhe}</div>
    <div class="cartao"><h3>Sensibilidade a cenários</h3><p class="sub">De -2 (perde muito) a +2 (ganha muito).${porques.length ? " Passe o mouse para ver o motivo." : ""}</p>
      <div class="barras" style="margin-top:12px">${Object.entries(sens).map(([c, { nota: v, porque }]) => `<div class="linha-barra"${porque ? ` data-tip="${esc(porque)}"` : ""}><span>${CENARIOS[c]}</span><span class="barra centro"><i style="left:${v < 0 ? 50 + v * 25 : 50}%;width:${Math.abs(v) * 25}%;background:${v >= 0 ? "var(--pos)" : "var(--neg)"}"></i></span><span class="num ${sinal(v)}">${v > 0 ? "+" : ""}${v}</span></div>`).join("")}</div>
      ${porques.length ? `<div class="sobre-mais" id="sens-mais" hidden>${porques.map(([c, v]) => `<p><b>${CENARIOS[c]}:</b> ${esc(v.porque)}</p>`).join("")}</div><button class="btn peq" id="sens-ver">Ver motivos</button>` : ""}</div></div>`;
  const alterna = (bt, box, abrir, fechar) => { const b = $(bt); if (!b) return; b.onclick = () => { const x = $(box); x.hidden = !x.hidden; b.textContent = x.hidden ? abrir : fechar; }; };
  alterna("#sobre-ver", "#sobre-mais", "Ver mais", "Ver menos");
  $$("[data-sec-ir]").forEach((a) => a.onclick = (e) => { e.preventDefault(); irPara($(`#sec-${a.dataset.secIr}`)); });
  alterna("#sens-ver", "#sens-mais", "Ver motivos", "Ocultar motivos");
}
function tabelaHistorica(t, h, nAnos) {
  const anos = Object.keys(h.anual || {}).sort().slice(-nAnos);
  if (!anos.length) return '<p class="vazio">Sem histórico anual.</p>';
  const mo = moedaDe(t);
  const linhas = isFin(t) ? [["lucro_liq", "Lucro líquido", "din"], ["roe", "ROE", "pct"], ["pl", "P/L", "x"], ["pvp", "P/VP", "x"], ["dpa", "Proventos por ação", "moeda"], ["dy", "Dividend yield", "pct"]]
    : [["receita", "Receita líquida", "din"], ["ebitda", "EBITDA", "din"], ["margem_ebitda", "Margem EBITDA", "pct"], ["lucro_liq", "Lucro líquido", "din"], ["margem_liquida", "Margem líquida", "pct"],
      ["roe", "ROE", "pct"], ["fco", "Caixa operacional", "din"], ["fcl", "Fluxo de caixa livre", "din"], ["divida_liquida", "Dívida líquida", "din"], ["divliq_ebitda", "Dív. líq./EBITDA", "x"], ["dpa", "Proventos por ação", "moeda"], ["pl", "P/L", "x"]];
  const f = (v, u) => !ok(v) ? ND : u === "din" ? `${mo} ${grande(v)}` : fmtU(v, u, mo);
  return `<div class="tabela-wrap"><table><thead><tr><th>Exercício</th>${anos.map((y) => `<th class="n">${y}</th>`).join("")}</tr></thead><tbody>
    ${linhas.map(([k, nm, u]) => `<tr><td>${esc(nm)}</td>${anos.map((y) => `<td class="n">${f(h.anual[y][k], u)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function blocoAcionistas(t) {
  const g = D.fund[t].governanca || {}, ac = g.acionistas || [], circ = g.circulacao || {};
  if (!ac.length && !ok(circ.pct_total)) return '<div class="cartao"><p class="sub">Composição acionária não disponível no Formulário de Referência (BDRs e emissores estrangeiros não entregam esse formulário à CVM).</p></div>';
  const p = (v) => ok(v) && v > 0 ? nf2.format(v * 100) + "%" : '<span class="muted">-</span>';
  const ctrl = ac.filter((a) => a.controlador).reduce((s, a) => s + a.pct_total, 0);
  const rel = ac.filter((a) => !a.controlador).reduce((s, a) => s + a.pct_total, 0);
  const ff = ok(circ.pct_total) ? circ.pct_total : g.free_float;
  const tes = g.tesouraria_pct || 0;
  const fatias = [["Controladores", ctrl, "var(--serie-2)"], ["Outros acionistas relevantes", rel, "#a78bfa"], ["Tesouraria", tes, "var(--txt-3)"], ["Free float (em circulação)", ff, "var(--acento)"]].filter(([, v]) => ok(v) && v > 0.0005);
  return `<div class="cartao"><div class="cartao-cab"><div><h3>Quem detém a empresa</h3><p class="sub">Formulário de Referência entregue à CVM (data-base ${dataBR(g.fre_data)}). A CVM exige identificar quem tem 5% ou mais de alguma classe; o restante aparece somado como free float.</p></div></div>
    <div class="barra-acionaria">${fatias.map(([n, v, c]) => `<i style="width:${Math.max(1, v * 100)}%;background:${c}" data-tip="${esc(n)}: ${nf2.format(v * 100)}%"></i>`).join("")}</div>
    <div class="legenda-acionaria">${fatias.map(([n, v, c]) => `<span><i style="background:${c}"></i>${esc(n)} <b>${nf2.format(v * 100)}%</b></span>`).join("")}</div>
    <div class="ind-grade" style="margin-top:14px">
      <div class="ind"><div class="rot">Free float total${tip("free_float")}</div><div class="val">${p(ff)}</div><div class="det">ações em circulação no mercado</div></div>
      ${ok(circ.pct_on) && circ.pct_on > 0 ? `<div class="ind"><div class="rot">Free float das ON</div><div class="val">${p(circ.pct_on)}</div><div class="det">${ok(circ.on) ? grande(circ.on) + " ações" : ""}</div></div>` : ""}
      ${ok(circ.pct_pn) && circ.pct_pn > 0 ? `<div class="ind"><div class="rot">Free float das PN</div><div class="val">${p(circ.pct_pn)}</div><div class="det">${ok(circ.pn) ? grande(circ.pn) + " ações" : ""}</div></div>` : ""}
      ${ok(circ.acionistas_pf) ? `<div class="ind"><div class="rot">Base de acionistas</div><div class="val">${grande((circ.acionistas_pf || 0) + (circ.acionistas_pj || 0))}</div><div class="det">${grande(circ.acionistas_pf || 0)} pessoas físicas · ${grande(circ.institucionais || 0)} institucionais</div></div>` : ""}
    </div>
    ${ac.length ? `<h4>Acionistas identificados</h4><div class="tabela-wrap"><table class="resp"><thead><tr><th>Acionista</th><th>Tipo</th><th class="n">% ON</th><th class="n">% PN</th><th class="n">% do capital</th></tr></thead><tbody>
      ${ac.map((a) => `<tr><td class="cel-largo" data-label=""><b>${esc(a.nome)}</b> ${a.controlador ? '<span class="badge ac">Controlador</span>' : ""}${a.acordo ? '<span class="badge">Acordo de acionistas</span>' : ""}${a.estrangeiro ? '<span class="badge">Exterior</span>' : ""}</td>
        <td data-label="Tipo">${esc(a.tipo)}</td><td class="n" data-label="% ON">${p(a.pct_on)}</td><td class="n" data-label="% PN">${p(a.pct_pn)}</td><td class="n" data-label="% do capital"><b>${p(a.pct_total)}</b></td></tr>`).join("")}
      ${tes > 0 ? `<tr><td class="cel-largo" data-label=""><b>Ações em tesouraria</b></td><td data-label="Tipo">Recompradas pela empresa</td><td></td><td></td><td class="n" data-label="% do capital"><b>${p(tes)}</b></td></tr>` : ""}
    </tbody></table></div><p class="sub" style="margin-top:8px">Tipo "Fundo ou gestora" é identificado pelo nome; o formulário classifica os demais como pessoa física ou jurídica. Atualizado a cada nova versão do Formulário de Referência.</p>` : ""}
  </div>`;
}
function blocoVendida(t) {
  const a = D.fund[t].aluguel;
  if (!a) return '<div class="cartao"><p class="sub">Sem posições em aberto de aluguel registradas na B3 para este papel no último pregão.</p></div>';
  const tag = !ok(a.pct_free_float) ? "" : a.pct_free_float >= 0.15 ? '<span class="badge neg">alta</span>' : a.pct_free_float >= 0.05 ? '<span class="badge alerta">moderada</span>' : '<span class="badge pos">baixa</span>';
  return `<div class="cartao"><div class="cartao-cab"><div><h3>Ações alugadas (posição vendida)</h3><p class="sub">No Brasil, a venda a descoberto exige alugar a ação; o saldo em aberto no aluguel é a medida pública da posição vendida. Fonte: ${esc(a.fonte)}, pregão de ${dataBR(a.data)}.</p></div>${tag}</div>
    <div class="ind-grade">
      <div class="ind principal"><span class="tag-principal">Principal</span><div class="rot">Vendida / free float${tip("aluguel_pct_ff")}</div><div class="val">${fmtU(a.pct_free_float, "pct")}</div><div class="det">${ok(a.pct_classe) ? `${nf2.format(a.pct_classe * 100)}% de todas as ações da classe` : "&nbsp;"}</div></div>
      <div class="ind"><div class="rot">Dias para cobrir${tip("aluguel_dias")}</div><div class="val">${ok(a.dias_para_cobrir) ? nf2.format(a.dias_para_cobrir) : ND}</div><div class="det">pelo volume médio de 21 pregões</div></div>
      <div class="ind"><div class="rot">Posição em R$${tip("aluguel_valor")}</div><div class="val">R$ ${grande(a.valor || 0)}</div><div class="det">${grande(a.qtd || 0)} ações em aberto</div></div>
    </div><p class="sub" style="margin-top:10px">Base do percentual: ações em circulação da classe declaradas no Formulário de Referência (CVM). Relatórios de corretoras que usam outras bases de free float, como a da Economatica, chegam a percentuais maiores; a ordem entre as empresas tende a ser a mesma. Acima de 15% do free float é considerado elevado.</p></div>`;
}
function blocoPrecoHoje(t) {
  const i = ind(t), fin = isFin(t);
  const k = (r, key, extra = "") => `<div class="ind"><div class="rot">${r}${tip(key)}</div><div class="val">${semValuation(t) ? ND : fmt(t, key)}</div><div class="det">${semValuation(t) ? "&nbsp;" : extra}</div></div>`;
  const ci = i.cresc_implicito, ch = i.cresc_historico_ref;
  let frase;
  if (isRec(t)) frase = "Empresa em recuperação: retorno e crescimento implícitos não são calculados.";
  else if (isCripto(t)) frase = "Tesouraria em bitcoin: TIR e crescimento implícito não se aplicam.";
  else if (ok(ci)) frase = `Para justificar o preço de hoje, a empresa precisa crescer <b>${nf2.format(ci * 100)}% ao ano</b> na perpetuidade.${ok(ch) ? ` Nos últimos 5 anos, ${fin ? "o lucro" : "a receita"} cresceu <b>${nf2.format(ch * 100)}% ao ano</b>.` : ""}`;
  else if (i.base_nova) frase = "Retorno e crescimento implícitos não são calculados: usam a média de vários anos, e os exercícios anteriores à fusão não são comparáveis.";
  else frase = "Crescimento implícito não calculado: falta fluxo de caixa livre (ou ROE) positivo para a conta.";
  const ref = A(t).moeda_reporte === "USD" ? "Treasury 10 anos" : "NTN-B longa";
  return `<div class="cartao"><h3>Ao preço de hoje</h3><p class="sub">Retorno anual que o preço embute e o crescimento que ele exige.</p><div class="espaco" style="height:12px"></div>
  <div class="ind-grade ind-grade-3">
    ${k("TIR implícita", "tir_implicita", ok(i.tir_spread_ref) ? `${i.tir_spread_ref >= 0 ? "+" : ""}${nf2.format(i.tir_spread_ref * 100)} p.p. sobre a ${ref}` : "")}
    ${k("Crescimento implícito", "cresc_implicito", ok(ch) ? `histórico de 5 anos: ${fmtU(ch, "pct")}` : "")}
    ${fin ? k("TIR pelo ROE", "tir_banco", `ROE sustentável ${fmtU(i.roe_sustentavel, "pct")}`) : k("TIR pelo caixa", "tir_caixa", "caixa livre médio de 3 anos")}
  </div><p class="frase">${frase}</p></div>`;
}
function blocoPiotroski(t) {
  const pz = D.fund[t].piotroski, testes = (pz && pz.testes) || {}, nomes = D.imeta.piotroski_testes || {};
  if (A(t).modelo_analise === "HOLDING_FIN") return `<div class="cartao"><h3>Qualidade contábil</h3><p class="sub">O Piotroski F-Score usa margem bruta, giro do ativo e liquidez corrente. No balanço consolidado desta holding, esses números são da empresa industrial controlada, por isso o teste não se aplica.</p></div>`;
  if (isFin(t)) return `<div class="cartao"><h3>Qualidade contábil</h3><p class="sub">O Piotroski F-Score usa margem bruta, giro do ativo e liquidez corrente, que não existem no balanço de bancos e seguradoras.</p></div>`;
  if (ind(t).base_nova) return `<div class="cartao"><h3>Qualidade contábil</h3><p class="sub">O Piotroski F-Score compara dois exercícios anuais completos. Os exercícios anteriores à fusão não são comparáveis, por isso o teste volta quando houver dois anos da empresa combinada.</p></div>`;
  if (!pz || !ok(pz.pontos)) return `<div class="cartao"><h3>Qualidade contábil</h3><p class="sub">Piotroski F-Score indisponível: faltam dois exercícios anuais completos.</p></div>`;
  return `<div class="cartao"><div class="cartao-cab"><div><h3>Qualidade contábil</h3><p class="sub">Nota de 0 a 9: quantos testes de saúde contábil a empresa passou em ${pz.anos[1]} contra ${pz.anos[0]} (método Piotroski F-Score).</p></div><div class="placar"><b>${pz.pontos}</b><span>de 9</span></div></div>
  <ul class="checks">${Object.entries(testes).map(([k, v]) => `<li><span class="ic ${v === true ? "s" : v === false ? "n" : "x"}">${v === true ? "✓" : v === false ? "✕" : "?"}</span>${esc(nomes[k] || k)}${v === null ? ' <span class="muted">(sem dado)</span>' : ""}</li>`).join("")}</ul></div>`;
}
function blocoHolding(t) {
  const h = D.fund[t].holding || {};
  return `<div class="cartao"><h3>Desconto de holding</h3><p class="sub">${esc(h.nota || "")}</p><div class="espaco" style="height:10px"></div><div class="ind-grade">
    <div class="ind"><div class="rot">Valor de mercado</div><div class="val">${fmt(t, "valor_mercado")}</div></div>
    <div class="ind"><div class="rot">Soma das partes${tip("soma_partes")}</div><div class="val">${fmt(t, "soma_partes")}</div></div>
    <div class="ind"><div class="rot">Desconto${tip("desconto_holding")}</div><div class="val ${sinal(ind(t).desconto_holding)}">${fmt(t, "desconto_holding")}</div></div></div>
  <div class="espaco" style="height:12px"></div><div class="tabela-wrap"><table class="resp"><thead><tr><th>Participação</th><th class="n">% detido</th><th class="n">Valor de mercado</th><th class="n">Valor da participação</th></tr></thead><tbody>
  ${(h.partes || []).map((p) => `<tr><td class="cel-empresa">${D.univMap[p.ticker] ? empresa(p.ticker) : esc(p.ticker)}</td><td class="n" data-label="% detido">${fmtU(p.pct, "pct")}</td><td class="n" data-label="Valor de mercado">${fmtU(p.valor_mercado, "moeda_grande_brl")}</td><td class="n" data-label="Participação">${fmtU(p.valor_participacao, "moeda_grande_brl")}</td></tr>`).join("") || '<tr><td colspan="4" class="vazio">Sem participações listadas encontradas.</td></tr>'}
  </tbody></table></div></div>`;
}
function blocoCripto(t) {
  const c = D.fund[t].cripto || {};
  return `<div class="cartao"><h3>Bitcoin em caixa</h3><p class="sub">Fonte: ${esc(c.fonte || "n/d")}${c.data ? `, posição de ${dataBR(c.data)}` : ""}.</p><div class="espaco" style="height:10px"></div><div class="ind-grade">
    ${["btc_em_caixa", "valor_btc", "mnav", "btc_por_acao"].map((k) => `<div class="ind"><div class="rot">${esc(meta(k).nome)}${tip(k)}</div><div class="val">${fmt(t, k)}</div></div>`).join("")}</div></div>`;
}
function blocoBDR(t) {
  const b = D.fund[t].bdr || {};
  return `<div class="cartao"><h3>Vínculo com o papel no exterior</h3><div class="espaco" style="height:10px"></div><div class="ind-grade">
    <div class="ind"><div class="rot">Papel no exterior</div><div class="val">${esc(b.ticker_exterior || "n/d")}</div><div class="det">${esc(b.bolsa_exterior || "")}</div></div>
    <div class="ind"><div class="rot">Proporção</div><div class="val">${b.proporcao ? `${b.proporcao}:1` : "n/d"}</div><div class="det">${b.proporcao ? `${b.proporcao} BDR${b.proporcao > 1 ? "s" : ""} = 1 ação` : ""}</div></div>
    <div class="ind"><div class="rot">Preço justo do BDR${tip("bdr_preco_justo")}</div><div class="val">R$ ${ok(b.preco_justo) ? nf2.format(b.preco_justo) : "n/d"}</div><div class="det">US$ ${ok(b.preco_exterior) ? nf2.format(b.preco_exterior) : "n/d"} x PTAX ${ok(b.ptax) ? nf2.format(b.ptax) : "n/d"}</div></div>
    <div class="ind"><div class="rot">Ágio ou deságio${tip("bdr_agio")}</div><div class="val ${sinal(-(b.agio || 0))}">${ok(b.agio) ? (b.agio > 0 ? "+" : "") + nf2.format(b.agio * 100) + "%" : "n/d"}</div></div>
  </div></div>`;
}
async function blocoProventos(t) {
  const pv = await proventos(t), mo = pv.moeda === "USD" ? "US$" : "R$", i = ind(t);
  const lista = (pv.lista || []).slice(0, 20);
  return `<div class="grade g2"><div class="cartao"><div class="cartao-cab"><div><h3>Proventos por ano</h3><p class="sub">Por ${porPapel(t) > 1 ? "unit" : "ação"} · DY 12 meses ${fmtU(i.dy, "pct")} · payout ${fmtU(i.payout, "pct")}</p></div></div><div class="grafico peq"><canvas id="g-prov"></canvas></div></div>
  <div class="cartao"><h3>Últimos proventos</h3><div class="tabela-wrap" style="max-height:270px;margin-top:10px"><table class="resp"><thead><tr><th>Data com</th><th>Pagamento</th><th>Tipo</th><th class="n">Valor</th></tr></thead><tbody>
  ${lista.map((x) => `<tr><td data-label="Data com">${dataBR(x.data_com)}</td><td data-label="Pagamento">${dataBR(x.pagamento)}</td><td data-label="Tipo">${esc(x.tipo)}</td><td class="n" data-label="Valor">${mo} ${new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(x.valor)}</td></tr>`).join("") || '<tr><td colspan="4" class="vazio">Sem proventos.</td></tr>'}
  </tbody></table></div><p class="sub" style="margin-top:8px">Fonte: ${esc(pv.fonte || "")}.</p></div></div>`;
}
async function abaNoticias(t) {
  const n = await noticias(t);
  const limite = Date.now() - CONFIG.NOVO_HORAS * 3600e3;
  const novo = (d) => d && new Date(d).getTime() >= limite ? ' <span class="badge novo">Novo</span>' : "";
  return `<div class="grade g2">
  <div><h3>Relações com investidores</h3><p class="sub">${A(t).tipo === "ACAO_BR" ? "Fatos relevantes, release e apresentação de resultados entregues à CVM." : "Resultados entregues à SEC (10-Q, 10-K, 20-F e 8-K de resultados)."}</p>
  ${n.site_ri && n.site_ri.url ? `<a class="btn peq ri-link" href="${esc(n.site_ri.url)}" target="_blank" rel="noopener" title="${esc(n.site_ri.fonte || "")}">${n.site_ri.tipo === "empresa" ? "Site da empresa" : "Site de RI da empresa"} ↗</a>` : ""}
  ${(n.comunicados || []).slice(0, 8).map((x) => `<div class="noticia"><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.titulo)}</a>${novo(x.data)}<div class="meta">${esc(x.categoria)} · ${dataBR(x.data)}</div></div>`).join("") || '<p class="vazio">Sem fato relevante ou resultado recente.</p>'}</div>
  <div><h3>Imprensa</h3><p class="sub">Google News.</p>
  ${(n.noticias || []).slice(0, 10).map((x) => `<div class="noticia"><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.titulo)}</a>${novo(x.data)}<div class="meta">${esc(x.veiculo)} · ${x.data ? new Date(x.data).toLocaleDateString("pt-BR") : "n/d"}</div></div>`).join("") || '<p class="vazio">Sem notícias.</p>'}</div></div>`;
}
function pares(t, n = 5) {
  const st = D.fund[t].setor || {};
  let ps = (st.pares_micro || []).filter((x) => x !== t && D.fund[x]);
  const macro = (isStock(t) ? D.stocks : D.tickers).filter((x) => x !== t && A(x).setor_macro === A(t).setor_macro);
  ps = [...new Set([...ps, ...(st.grupo_membros || []).filter((x) => x !== t && D.fund[x]), ...macro])];
  return ps.slice(0, n);
}

/* ---------------- gráficos */
function optGraf({ stacked = false, eixo2 = false, moeda = "", legenda = true } = {}) {
  const c = cor("--txt-3"), g = cor("--borda");
  const o = { responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
    plugins: { legend: { display: legenda, labels: { color: cor("--txt-2"), boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { family: "Inter" } } },
      tooltip: { itemSort: (p, q) => (q.parsed.y ?? -Infinity) - (p.parsed.y ?? -Infinity), backgroundColor: cor("--sup-3"), titleColor: cor("--txt"), bodyColor: cor("--txt"), borderColor: cor("--borda-forte"), borderWidth: 1, padding: 10,
        callbacks: { label: (ctx) => `${ctx.dataset.label}: ${moeda}${ok(ctx.parsed.y) ? nf2.format(ctx.parsed.y) : "n/d"}` } } },
    scales: { x: { stacked, ticks: { color: c, maxTicksLimit: 8, autoSkip: true, font: { family: "Inter" } }, grid: { display: false }, border: { color: g } },
      y: { stacked, ticks: { color: c, font: { family: "Inter" }, callback: (v) => nf2.format(v) }, grid: { color: g }, border: { display: false } } } };
  if (eixo2) o.scales.y2 = { position: "right", ticks: { color: c, font: { family: "Inter" }, callback: (v) => nf2.format(v) }, grid: { display: false }, border: { display: false } };
  return o;
}
function graficoPreco(t, h, anos) {
  const el = $("#g-preco");
  if (!el || !window.Chart) { if (el) el.parentNode.innerHTML = '<p class="vazio">Gráfico indisponível.</p>'; return; }
  const corte = new Date(); corte.setFullYear(corte.getFullYear() - anos);
  const serie = (anos === 1 ? h.precos.diario : h.precos.semanal).filter(([d]) => new Date(d) >= corte);
  charts = charts.filter((c) => { if (c.canvas === el) { c.destroy(); return false; } return true; });
  const subiu = serie.length > 1 && serie[serie.length - 1][1] >= serie[0][1];
  const linha = subiu ? cor("--pos") : cor("--neg");
  const ctx = el.getContext("2d"), grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, linha + "40"); grad.addColorStop(1, linha + "00");
  const ch = new Chart(el, { type: "line", data: { labels: serie.map(([d]) => dataBR(d)), datasets: [{ label: t, data: serie.map(([, v]) => v), borderColor: linha, backgroundColor: grad, borderWidth: 1.6, pointRadius: 0, fill: true, tension: 0.1 }] }, options: optGraf({ moeda: moedaPreco(t) + " ", legenda: false }), plugins: [PLUGIN_MEDIR] });
  charts.push(ch);
  ativarMedicao(ch, el, moedaPreco(t));
}
// Segurar o botão do mouse sobre o gráfico e arrastar mostra quanto o preço subiu ou caiu entre os dois pontos.
const PLUGIN_MEDIR = {
  id: "medir",
  afterDraw(ch) {
    const m = ch.$medir;
    if (!m || m.a == null || m.b == null || m.a === m.b) return;
    const { ctx, chartArea: { top, bottom, left, right } } = ch, xs = ch.scales.x, d = ch.data.datasets[0].data;
    const [i, j] = m.a < m.b ? [m.a, m.b] : [m.b, m.a];
    const xy = d[i] !== null && typeof d[i] === "object";
    const x1 = xs.getPixelForValue(xy ? d[i].x : i), x2 = xs.getPixelForValue(xy ? d[j].x : j), v1 = xy ? d[i].y : d[i], v2 = xy ? d[j].y : d[j];
    if (!ok(v1) || !ok(v2) || v1 === 0) return;
    const pct = v2 / v1 - 1, corV = pct >= 0 ? cor("--pos") : cor("--neg");
    ctx.save();
    ctx.fillStyle = corV + "26"; ctx.fillRect(x1, top, x2 - x1, bottom - top);
    ctx.strokeStyle = corV; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
    for (const x of [x1, x2]) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); }
    ctx.setLineDash([]);
    for (const [x, v] of [[x1, v1], [x2, v2]]) { ctx.beginPath(); ctx.arc(x, ch.scales.y.getPixelForValue(v), 3.5, 0, 2 * Math.PI); ctx.fillStyle = corV; ctx.fill(); }
    const l1 = `${pct >= 0 ? "+" : ""}${nf2.format(pct * 100)}%`;
    const rot_ = (k) => xy ? new Date(d[k].x).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : ch.data.labels[k];
    const l2 = `${rot_(i)} a ${rot_(j)} · ${m.mo} ${nf2.format(v1)} para ${m.mo} ${nf2.format(v2)}`;
    ctx.font = "700 14px Inter, sans-serif"; const w1 = ctx.measureText(l1).width;
    ctx.font = "500 11px Inter, sans-serif"; const w2 = ctx.measureText(l2).width;
    const w = Math.max(w1, w2) + 20, hgt = 44;
    let bx = (x1 + x2) / 2 - w / 2; bx = Math.max(left, Math.min(bx, right - w));
    const by = top + 6;
    ctx.fillStyle = cor("--sup"); ctx.strokeStyle = cor("--borda-forte");
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, hgt, 8) : ctx.rect(bx, by, w, hgt); ctx.fill(); ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillStyle = corV; ctx.font = "700 14px Inter, sans-serif"; ctx.fillText(l1, bx + w / 2, by + 6);
    ctx.fillStyle = cor("--txt-2"); ctx.font = "500 11px Inter, sans-serif"; ctx.fillText(l2, bx + w / 2, by + 25);
    ctx.restore();
  },
};
function ativarMedicao(ch, el, mo) {
  // Índice do ponto mais próximo na horizontal. Fora do gráfico, prende na borda (primeiro ou último ponto).
  const indice = (e) => {
    const d = ch.data.datasets[0].data, n = d.length; if (!n) return null;
    const { left, right } = ch.chartArea, r = el.getBoundingClientRect();
    const x = Math.max(left, Math.min(right, (e.clientX - r.left) * (ch.width / r.width)));
    const xy = d[0] !== null && typeof d[0] === "object", xs = ch.scales.x;
    let melhor = null, dist = Infinity;
    for (let k = 0; k < n; k++) { const dk = Math.abs(xs.getPixelForValue(xy ? d[k].x : k) - x); if (dk < dist) { dist = dk; melhor = k; } }
    return melhor;
  };
  const limpar = () => { if (!ch.$medir) return; ch.$medir = null; ch.options.plugins.tooltip.enabled = true; el.style.cursor = ""; ch.update("none"); };
  el.style.userSelect = "none";
  el.title = "Segure o botão do mouse e arraste para medir a variação entre dois pontos";
  el.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const i = indice(e); if (i == null) return;
    e.preventDefault();
    ch.$medir = { a: i, b: i, mo };
    ch.options.plugins.tooltip.enabled = false; el.style.cursor = "ew-resize";
    ch.update("none");
  });
  // Enquanto o botão estiver pressionado a medição continua, mesmo com o mouse fora do gráfico; só some ao soltar.
  const mover = (e) => { if (!el.isConnected) { window.removeEventListener("mousemove", mover); window.removeEventListener("mouseup", limpar); return; } if (!ch.$medir) return; if (!(e.buttons & 1)) { limpar(); return; } const i = indice(e); if (i != null && i !== ch.$medir.b) { ch.$medir.b = i; ch.draw(); } };
  window.addEventListener("mousemove", mover);
  window.addEventListener("mouseup", limpar);
}
function graficoLucro(t, h) {
  const el = $("#g-lucro");
  if (!el || !window.Chart) return;
  const anos = Object.keys(h.anual || {}).sort().slice(-10), mo = moedaDe(t);
  const pl = anos.map((y) => { const v = h.anual[y].pl; return ok(v) && v > 0 ? v : null; });
  const hoje = !suprimido(t, "pl") && ok(ind(t).pl) && ind(t).pl > 0 ? ind(t).pl : null;
  const ult5 = pl.slice(-5).filter(ok), media = ult5.length ? ult5.reduce((a, b) => a + b, 0) / ult5.length : null;
  const rotulos = [...anos, "Hoje"], dados = [...pl, hoje];
  const det = (i) => {
    if (i === anos.length) return [`Preço atual: R$ ${ok(D.prices[t]?.preco) ? nf2.format(D.prices[t].preco) : "n/d"}`, `Lucro por ação 12m: ${fmtU(ind(t).lpa, "moeda", mo)}`.replace(/<[^>]+>/g, "")];
    const a = h.anual[anos[i]];
    return [`Preço no fim do ano: ${ok(a.preco_fim) ? mo + " " + nf2.format(a.preco_fim) : "n/d"}`, `Lucro por ação: ${ok(a.lpa) ? mo + " " + nf2.format(a.lpa) : "prejuízo ou n/d"}`];
  };
  const prej = anos.map((y) => { const a = h.anual[y]; return (ok(a.lucro_liq) && a.lucro_liq < 0) || (ok(a.lpa) && a.lpa < 0) ? a : null; });
  const hojePrej = !hoje && ok(ind(t).lpa) && ind(t).lpa < 0;
  const altura = Math.max(...dados.filter(ok), 4) * 0.12;
  const o = optGraf({ legenda: false });
  o.plugins.tooltip.callbacks = {
    label: (ctx) => {
      if (ctx.dataset.prejuizo) {
        const i = ctx.dataIndex, a = i < anos.length ? prej[i] : null;
        if (i === anos.length) return "A empresa está com prejuízo nos últimos 12 meses: sem P/L.";
        return ok(a && a.lucro_liq) ? `Neste ano a empresa teve prejuízo líquido de ${mo} ${grande(Math.abs(a.lucro_liq))}.` : "Neste ano a empresa teve prejuízo líquido.";
      }
      return `P/L: ${ok(ctx.parsed.y) ? nf2.format(ctx.parsed.y) : "n/d"}`;
    },
    afterLabel: (ctx) => ctx.dataset.prejuizo ? "Sem P/L: com prejuízo o múltiplo não tem sentido." : det(ctx.dataIndex),
  };
  const ds = [{ type: "bar", label: "P/L", data: dados, backgroundColor: rotulos.map((r) => r === "Hoje" ? cor("--acento-forte") : cor("--serie-2")), borderRadius: 4, stack: "a" },
    { type: "bar", label: "Prejuízo", prejuizo: true, data: [...prej.map((a) => a ? altura : null), hojePrej ? altura : null], backgroundColor: cor("--neg"), borderRadius: 4, stack: "a" }];
  if (ok(media)) ds.push({ type: "line", label: "Média 5 anos", data: rotulos.map(() => media), borderColor: cor("--txt-3"), borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0 });
  charts.push(new Chart(el, { data: { labels: rotulos, datasets: ds }, options: o }));
}
function triAnterior(tri, x) {
  const alvo = `${+x.fim.slice(0, 4) - 1}${x.fim.slice(4, 7)}`;
  return tri.find((y) => y.fim.slice(0, 7) === alvo) || null;
}
function blocoTrimestral(t, h) {
  const tri = h.trimestral || [], mo = moedaDe(t);
  if (tri.length < 2) return `<h3>Resultados trimestrais</h3><p class="sub">Sem demonstrações trimestrais suficientes para a comparação.</p>`;
  const ult = tri[tri.length - 1], ant = triAnterior(tri, ult);
  const desde = A(t).base_comparavel_desde, velha = (x) => !!(desde && x && x.fim < desde);   // trimestre anterior à fusão: valor aparece, variação não
  const semBase = '<span class="muted">base não comparável</span>';
  const receitaK = ok(ult.receita) ? "receita" : "rec_interm";
  const itens = [[receitaK, receitaK === "receita" ? "Receita líquida" : "Receita de intermediação", "din"], ["ebitda", "EBITDA", "din"], ["lucro_liq", "Lucro líquido", "din"], ["margem_liquida", "Margem líquida", "pct"]]
    .filter(([k]) => ok(ult[k]));
  const vf = (v, u) => !ok(v) ? ND : u === "pct" ? fmtU(v, "pct") : `${mo} ${grande(v)}`;
  const variacao = (a, b, u) => {
    if (!ok(a) || !ok(b)) return '<span class="muted">sem base</span>';
    if (u === "pct") { const d = (a - b) * 100; return `<span class="${sinal(d)}">${d > 0 ? "+" : ""}${nf2.format(d)} p.p.</span>`; }
    if (b <= 0) return a > b ? '<span class="pos">melhora</span>' : '<span class="neg">piora</span>';
    return varHtml(a / b - 1);
  };
  // acumulado do ano: trimestres do ano corrente contra os mesmos do ano anterior
  const ano = ult.fim.slice(0, 4), noAno = tri.filter((x) => x.fim.slice(0, 4) === ano);
  const antAno = noAno.map((x) => triAnterior(tri, x));
  const soma = (l, k) => l.every((x) => x && ok(x[k])) ? l.reduce((a, x) => a + x[k], 0) : null;
  const acc = noAno.length > 1 && antAno.every(Boolean) ? [[receitaK, "Receita"], ["lucro_liq", "Lucro líquido"]].map(([k, nm]) => [nm, soma(noAno, k), soma(antAno, k)]) : [];
  const rot9 = `${noAno.length * 3}M${ano.slice(2)}`, rot9a = `${noAno.length * 3}M${String(+ano - 1).slice(2)}`;
  // pares: cada trimestre mais recente (1T a 4T) contra o mesmo trimestre do ano anterior
  const porNum = {};
  for (const x of tri) porNum[x.rotulo[0]] = x;
  const pares = Object.values(porNum).map((x) => [triAnterior(tri, x), x]).filter(([a]) => a).sort((a, b) => a[1].fim.localeCompare(b[1].fim));
  const agu = ((D.fund[t] || {}).agenda || {}).ultima;
  const colunas = [[receitaK, receitaK === "receita" ? "Receita" : "Rec. intermediação", "din"], ["ebitda", "EBITDA", "din"], ["lucro_liq", "Lucro líquido", "din"], ["margem_liquida", "Margem líquida", "pct"]]
    .filter(([k]) => pares.some(([a, b]) => ok(a[k]) || ok(b[k])));
  return `<div class="cartao-cab"><div><h3>Resultados trimestrais</h3><p class="sub">Os números consideram o último resultado trimestral divulgado: <b>${ult.rotulo}</b>, trimestre encerrado em ${dataBR(ult.fim)}${agu && agu.entrega && agu.fim === ult.fim ? `, entregue à CVM em ${dataBR(agu.entrega)}` : ""}. Comparação com o mesmo trimestre do ano anterior${ant ? ` (${ant.rotulo})` : ""}.${velha(ant) && A(t).nota_resultados ? ` ${esc(A(t).nota_resultados)}` : ""}</p></div></div>
  <div class="ind-grade">${itens.map(([k, nm, u]) => `<div class="ind"><div class="rot">${nm} ${ult.rotulo}</div><div class="val">${vf(ult[k], u)}</div>
    <div class="det">${ant ? `${ant.rotulo}: ${vf(ant[k], u)} · ${velha(ant) ? semBase : variacao(ult[k], ant[k], u)}` : "sem trimestre comparável"}</div></div>`).join("")}</div>
  ${acc.length ? `<h4>Acumulado do ano (${rot9} contra ${rot9a})</h4><div class="ind-grade">${acc.filter(([, a, b]) => ok(a) || ok(b)).map(([nm, a, b]) => `<div class="ind"><div class="rot">${nm} ${rot9}</div><div class="val">${vf(a, "din")}</div><div class="det">${rot9a}: ${vf(b, "din")} · ${antAno.some(velha) ? semBase : variacao(a, b, "din")}</div></div>`).join("")}</div>` : ""}
  ${pares.length ? `<h4>Trimestre contra o mesmo trimestre do ano anterior</h4>
  <div class="linha entre" style="margin-bottom:8px"><span class="sub">Barra cinza: trimestre do ano anterior. Barra verde: trimestre mais recente.</span>
    <div class="abas" id="tri-met" style="margin:0">${colunas.map(([k, nm], i) => `<button data-k="${k}" class="${i === 0 ? "ativo" : ""}">${nm}</button>`).join("")}</div></div>
  <div class="grafico peq"><canvas id="g-tri"></canvas></div>
  <div class="tabela-wrap" style="margin-top:14px"><table class="tab-pares"><thead><tr><th>Trimestre</th>${colunas.map(([, nm]) => `<th class="n" colspan="3">${nm}</th>`).join("")}</tr>
    <tr class="sub-cab"><th></th>${colunas.map(() => '<th class="n">Ano anterior</th><th class="n">Atual</th><th class="n">Variação</th>').join("")}</tr></thead><tbody>
    ${pares.map(([a, b]) => `<tr><td><span class="muted">${a.rotulo}</span> x <b>${b.rotulo}</b></td>${colunas.map(([k, , u]) => `<td class="n muted">${vf(a[k], u)}</td><td class="n"><b>${vf(b[k], u)}</b></td><td class="n">${velha(a) && !velha(b) ? semBase : variacao(b[k], a[k], u)}</td>`).join("")}</tr>`).join("")}
  </tbody></table></div>` : ""}`;
}
function graficoTrimestral(t, h, chave) {
  const el = $("#g-tri"), tri = h.trimestral || [];
  if (!el || !window.Chart || !tri.length) return;
  const porNum = {};
  for (const x of tri) porNum[x.rotulo[0]] = x;
  const pares = Object.values(porNum).map((x) => [triAnterior(tri, x), x]).filter(([a]) => a).sort((a, b) => a[1].fim.localeCompare(b[1].fim));
  const k = chave || (tri.some((x) => ok(x.receita)) ? "receita" : "rec_interm"), mo = moedaDe(t), pct = k.startsWith("margem");
  const conv = (v) => ok(v) ? (pct ? v * 100 : v / 1e9) : null;
  charts = charts.filter((c) => { if (c.canvas === el) { c.destroy(); return false; } return true; });
  const o = optGraf({});
  o.plugins.tooltip.callbacks.label = (ctx) => { const par = pares[ctx.dataIndex]; return `${par[ctx.datasetIndex].rotulo}: ${ok(ctx.parsed.y) ? nf2.format(ctx.parsed.y) + (pct ? "%" : ` ${mo === "US$" ? "US$" : "R$"} bi`) : "n/d"}`; };
  o.plugins.tooltip.callbacks.title = (it) => { const [a, b] = pares[it[0].dataIndex]; return `${a.rotulo} x ${b.rotulo}`; };
  charts.push(new Chart(el, { type: "bar", data: { labels: pares.map(([a, b]) => `${a.rotulo} x ${b.rotulo}`), datasets: [
    { label: "Ano anterior", data: pares.map(([a]) => conv(a[k])), backgroundColor: cor("--borda-forte"), borderRadius: 3 },
    { label: "Ano mais recente", data: pares.map(([, b]) => conv(b[k])), backgroundColor: pares.map(([, b]) => (b[k] || 0) >= 0 ? cor("--serie") : cor("--neg")), borderRadius: 3 },
  ] }, options: o }));
  $$("#tri-met button").forEach((bt) => bt.onclick = () => { $$("#tri-met button").forEach((x) => x.classList.toggle("ativo", x === bt)); graficoTrimestral(t, h, bt.dataset.k); });
}
async function graficoProventos(t) {
  const pv = await proventos(t), el = $("#g-prov");
  if (!el || !window.Chart) return;
  const anoAtual = new Date().getFullYear();
  const anos = Object.keys(pv.por_ano || {}).map(Number).filter((a) => a >= anoAtual - 10).sort();
  const tipo = pv.por_ano_tipo || {};
  const ds = [];
  if (anos.some((a) => tipo[a])) {
    ds.push({ label: "Dividendos", data: anos.map((a) => tipo[a] ? tipo[a].DIVIDENDO : null), backgroundColor: cor("--serie"), borderRadius: 3 });
    ds.push({ label: "JCP", data: anos.map((a) => tipo[a] ? tipo[a].JCP : null), backgroundColor: cor("--serie-2"), borderRadius: 3 });
    ds.push({ label: "Sem separação", data: anos.map((a) => tipo[a] ? null : pv.por_ano[a]), backgroundColor: cor("--txt-3"), borderRadius: 3 });
  } else ds.push({ label: "Proventos", data: anos.map((a) => pv.por_ano[a]), backgroundColor: cor("--serie"), borderRadius: 3 });
  charts.push(new Chart(el, { type: "bar", data: { labels: anos, datasets: ds }, options: optGraf({ stacked: true }) }));
}
let graficoModal = null;
function fecharModal() { if (graficoModal) { try { graficoModal.destroy(); } catch (e) {} graficoModal = null; } const m = $("#modal"); if (m) m.remove(); }
function modalHistorico(t, k, h) {
  fecharModal();
  const anos = Object.keys(h.anual || {}).sort();
  const m = meta(k), pct = m.unidade === "pct", fator = pct ? 100 : 1;
  const dados = anos.map((y) => ok(h.anual[y][k]) ? h.anual[y][k] * fator : null);
  const atual = val(t, k);
  const div = document.createElement("div");
  div.id = "modal"; div.className = "modal-fundo";
  div.innerHTML = `<div class="modal" role="dialog" aria-label="Histórico de ${esc(rot(k))}"><div class="cartao-cab"><div><h3>${esc(rot(k))} de ${t}</h3><p class="sub">${esc(m.formula || "")}</p></div><button class="btn peq" id="modal-x">Fechar</button></div>
    <div class="grafico"><canvas id="g-modal"></canvas></div><p class="sub" style="margin-top:8px">Valor anual de cada exercício. Últimos 12 meses: <b>${stripTags(fmt(t, k, atual))}</b>.</p></div>`;
  document.body.appendChild(div);
  div.onclick = (e) => { if (e.target === div) fecharModal(); };
  $("#modal-x").onclick = fecharModal;
  if (window.Chart) {
    const o = optGraf({ legenda: false });
    o.plugins.tooltip.callbacks.label = (ctx) => `${rot(k)}: ${ok(ctx.parsed.y) ? nf2.format(ctx.parsed.y) + (pct ? "%" : "") : "n/d"}`;
    graficoModal = new Chart($("#g-modal"), { type: "bar", data: { labels: anos, datasets: [{ label: rot(k), data: dados, backgroundColor: dados.map((v) => (v ?? 0) >= 0 ? cor("--serie") : cor("--neg")), borderRadius: 4 }] }, options: o });
  }
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharModal(); });

/* ---------------- histórico de um item da faixa de cotações (abre ao clicar) */
// índices da B3 que podem ser comparados com CDI e IPCA + X% na janela de histórico
const MERC_COMP_IDX = { ibovespa: "Ibovespa", idiv: "IDIV", smll: "SMLL", ifix: "IFIX" };
const MERC_COMP = [["cdi", "CDI", 0, "#9aa3ad"], ["ipca4", "IPCA + 4%", 0.04, "#b08968"], ["ipca5", "IPCA + 5%", 0.05, "#d4a373"], ["ipca6", "IPCA + 6%", 0.06, "#e9c46a"]];
// CDI e IPCA mensais: mensal.json (desde jun/1994) completado pelos meses mais novos de _benchmarks.json; o mês corrente, ainda incompleto, fica de fora
async function mercBenchMensal() {
  if (D.cache.mercBench) return D.cache.mercBench;
  const [m, b] = await Promise.all([D.cache.mensal || j(`data/mercado/mensal.json?v=${encodeURIComponent(D.meta.gerado_em || "")}`, null), D.cache.rtBench || j("data/retorno/_benchmarks.json", null)]);
  if (m && !D.cache.mensal) D.cache.mensal = m;
  if (b && !D.cache.rtBench) D.cache.rtBench = b;
  const mesAtual = new Date().toISOString().slice(0, 7);
  const junta = (campo) => {
    const mp = {};
    if (m && m.meses) m.meses.forEach((x, i) => { if (ok((m[campo] || [])[i])) mp[x] = m[campo][i]; });
    if (b) (b[campo] || []).forEach(([x, v]) => { if (!(x in mp) && ok(v)) mp[x] = v; });
    return Object.entries(mp).filter(([x]) => x < mesAtual).sort((p, q) => (p[0] < q[0] ? -1 : 1));
  };
  const r = { cdi: junta("cdi"), ipca: junta("ipca") };
  return (D.cache.mercBench = r.cdi.length && r.ipca.length ? r : null);
}
// fator acumulado entre duas datas a partir de taxas mensais (proporcional aos dias do mês); meses sem dado repetem a última taxa publicada
function fatorMensalEntre(lista, extra, d0, d1) {
  const mapa = lista._mapa || (lista._mapa = Object.fromEntries(lista)), ultimaTaxa = lista[lista.length - 1][1];
  let f = 1, a = new Date(d0 + "T12:00:00"); const b = new Date(d1 + "T12:00:00");
  while (a < b) {
    const y = a.getFullYear(), mm = a.getMonth(), fimMes = new Date(y, mm + 1, 1, 12), ate = fimMes < b ? fimMes : b;
    const dias = new Date(y, mm + 1, 0).getDate(), frac = (ate - a) / 864e5 / dias;
    const r = mapa[`${y}-${String(mm + 1).padStart(2, "0")}`] ?? ultimaTaxa;
    f *= Math.pow((1 + r) * Math.pow(1 + extra, 1 / 12), frac);
    a = ate;
  }
  return f;
}
const MERC_PERIODOS = [["1M", 1 / 12], ["6M", 0.5], ["1A", 1], ["5A", 5], ["10A", 10], ["Máx.", 0]];
async function modalMercado(k) {
  fecharModal();
  const div = document.createElement("div");
  div.id = "modal"; div.className = "modal-fundo";
  div.innerHTML = `<div class="modal modal-merc" role="dialog" aria-label="Histórico"><p class="vazio">Carregando histórico...</p></div>`;
  document.body.appendChild(div);
  div.onclick = (e) => { if (e.target === div) fecharModal(); };
  if (!D.cache["merc_" + k]) D.cache["merc_" + k] = await j(`data/mercado/${k}.json?v=${encodeURIComponent(D.meta.gerado_em || "")}`, null);
  const h = D.cache["merc_" + k];
  const comparavel = !!MERC_COMP_IDX[k];
  const bench = comparavel ? await mercBenchMensal() : null;
  if (document.getElementById("modal") !== div) return;
  const caixa = div.querySelector(".modal");
  if (!h || !h.serie || !h.serie.length) {
    caixa.innerHTML = `<div class="cartao-cab"><h3>Histórico</h3><button class="btn peq" id="modal-x">Fechar</button></div><p class="vazio">Histórico indisponível.</p>`;
    $("#modal-x").onclick = fecharModal; return;
  }
  const taxa = h.unidade === "pct", pre = h.unidade === "R$" ? "R$ " : h.unidade === "US$" ? "US$ " : "";
  const fv = (v) => ok(v) ? (taxa ? nf2.format(v * 100) + "%" : pre + nf2.format(v)) : "n/d";
  const ult = h.serie[h.serie.length - 1];
  const proj = h.projecao && h.projecao.pontos && h.projecao.pontos.length ? h.projecao : null;
  const anosHist = (Date.parse(ult[0]) - Date.parse(h.serie[0][0])) / 3.156e10;
  const periodos = MERC_PERIODOS.filter(([, a]) => !a || a < anosHist + 0.5);
  let per = EST.mercPer && periodos.some(([n]) => n === EST.mercPer) ? EST.mercPer : (taxa ? "5A" : "1A");
  caixa.innerHTML = `<div class="cartao-cab"><div><h3>${esc(h.nome)}</h3><p class="sub">Último fechamento: <b>${fv(ult[1])}${h.unidade === "pts" ? " pts" : ""}</b> em ${dataBR(ult[0])}</p></div><button class="btn peq" id="modal-x">Fechar</button></div>
    <div class="segmentado" id="merc-per" style="margin:4px 0 12px">${periodos.map(([n]) => `<button data-p="${n}">${n}</button>`).join("")}</div>
    ${comparavel ? `<div class="merc-comp" id="merc-comp"><span class="merc-comp-t">Mostrar no gráfico</span>
      <label><input type="checkbox" data-c="idx"><i style="background:${cor("--serie")}"></i>Com reinvestimento de dividendos</label>
      <label class="desab" data-tip="${esc(`A B3 calcula o ${MERC_COMP_IDX[k]} como índice de retorno total, com os proventos reinvestidos. A versão sem reinvestimento não tem série histórica nas estatísticas públicas da B3; sem fonte oficial, a opção fica desativada.`)}"><input type="checkbox" disabled>Sem reinvestimento <small>(sem fonte oficial)</small></label>
      ${bench ? MERC_COMP.map(([c, n, , cc]) => `<label><input type="checkbox" data-c="${c}"><i style="background:${cc}"></i>${n}</label>`).join("") : '<span class="sub">CDI e IPCA indisponíveis no momento.</span>'}</div>` : ""}
    <p class="sub merc-datas" id="merc-datas"></p>
    <div class="merc-nums" id="merc-nums"></div>
    <div class="grafico"><canvas id="g-modal"></canvas></div>
    ${proj ? `<div class="merc-proj"><div class="merc-proj-t">Projeção do mercado (Boletim Focus de ${dataBR(proj.data)})</div><div class="merc-proj-l">${proj.pontos.map(([d, v]) => `<div>Fim de ${d.slice(0, 4)}<b>${fv(v)}</b></div>`).join("")}</div></div>` : ""}
    <p class="sub" style="margin-top:10px">Fonte: ${esc(h.fonte)}.${comparavel ? ` O ${MERC_COMP_IDX[k]} é um índice de retorno total: já considera os proventos reinvestidos. CDI e IPCA mensais do Banco Central (SGS 12, 4391 e 433); o mês ainda sem dado repete a última taxa mensal publicada. IPCA + X% soma X% ao ano à inflação. Com alguma comparação marcada, o gráfico mostra o retorno acumulado desde o início do período.` : ""}${proj ? " Projeção: mediana das estimativas de instituições financeiras coletadas pelo Banco Central; não é previsão do site." : ""}${taxa ? "" : " Segure o botão do mouse e arraste no gráfico para medir a variação entre dois pontos."}${anosHist > 5 ? " Antes dos últimos 5 anos, o gráfico usa um ponto por semana." : ""}</p>`;
  $("#modal-x").onclick = fecharModal;
  const sel = new Set(comparavel ? lsGet("merc_comp", ["idx"]) : ["idx"]);
  if (!bench) MERC_COMP.forEach(([c]) => sel.delete(c));
  if (!sel.size) sel.add("idx");
  $$("#merc-comp input[data-c]").forEach((x) => {
    x.checked = sel.has(x.dataset.c);
    x.onchange = () => {
      if (x.checked) sel.add(x.dataset.c); else sel.delete(x.dataset.c);
      if (!sel.size) { sel.add("idx"); $('#merc-comp input[data-c="idx"]').checked = true; }
      lsSet("merc_comp", [...sel]); desenhar();
    };
  });
  const desenhar = () => {
    EST.mercPer = per;
    $$("#merc-per button").forEach((b) => b.classList.toggle("ativo", b.dataset.p === per));
    const anos = MERC_PERIODOS.find(([n]) => n === per)[1];
    const corte = anos ? new Date(Date.parse(ult[0]) - anos * 3.156e10).toISOString().slice(0, 10) : "";
    const s = h.serie.filter(([d]) => d >= corte);
    const vs = s.map((x) => x[1]), v0 = vs[0], v1 = vs[vs.length - 1];
    const dv = taxa ? v1 - v0 : v1 / v0 - 1;
    const varTxt = `${dv >= 0 ? "+" : ""}${nf2.format(dv * 100)}${taxa ? " p.p." : "%"}`;
    const anosS = (Date.parse(s[s.length - 1][0]) - Date.parse(s[0][0])) / 3.156e10;
    const anual = !taxa && anosS >= 2 ? `<div>Média por ano<b>${nf2.format((Math.pow(v1 / v0, 1 / anosS) - 1) * 100)}%</b></div>` : "";
    // comparações (CDI e IPCA + X%): fator acumulado em cada data do gráfico, desde o início do período
    const comps = bench ? MERC_COMP.filter(([c]) => sel.has(c)).map(([c, n, x, cc]) => {
      const lista = x || c !== "cdi" ? bench.ipca : bench.cdi;
      let f = 1; const fat = s.map(([d], i) => (i ? (f *= fatorMensalEntre(lista, x, s[i - 1][0], d)) : 1));
      return { c, n, cc, fat };
    }) : [];
    const modoComp = comps.length > 0;
    const verIdx = sel.has("idx");
    const pctTxt = (x) => `${x >= 0 ? "+" : ""}${nf2.format(x * 100)}%`;
    const aaTxt = (fim) => (anosS >= 2 ? `<small class="aa">${nf2.format((Math.pow(fim, 1 / anosS) - 1) * 100)}% a.a.</small>` : "");
    $("#merc-datas").textContent = `Período: ${dataBR(s[0][0])} a ${dataBR(s[s.length - 1][0])}`;
    $("#merc-nums").innerHTML = (verIdx || !modoComp ? `<div>${modoComp ? esc(MERC_COMP_IDX[k]) : "Variação no período"}<b class="${sinal(dv)}">${varTxt}</b></div><div>Mínima<b>${fv(Math.min(...vs))}</b></div><div>Máxima<b>${fv(Math.max(...vs))}</b></div>${anual}` : "")
      + comps.map((x) => { const fim = x.fat[x.fat.length - 1]; return `<div>${esc(x.n)}<b class="${sinal(fim - 1)}">${pctTxt(fim - 1)}</b>${aaTxt(fim)}</div>`; }).join("");
    if (graficoModal) { try { graficoModal.destroy(); } catch (e) {} graficoModal = null; }
    if (!window.Chart) return;
    const el = $("#g-modal"), f = taxa ? 100 : 1;
    const pontos = s.map(([d, v]) => ({ x: Date.parse(d), y: v * f }));
    const linha = taxa ? cor("--serie") : dv >= 0 ? cor("--pos") : cor("--neg");
    const g = el.getContext("2d").createLinearGradient(0, 0, 0, 300); g.addColorStop(0, linha + "40"); g.addColorStop(1, linha + "00");
    const fimPt = (c) => (c.dataIndex === s.length - 1 ? 3.5 : 0);
    let ds = [{ label: h.nome, data: pontos, borderColor: linha, backgroundColor: g, borderWidth: 1.6, pointRadius: fimPt, pointBackgroundColor: linha, fill: true, tension: 0.1 }];
    if (modoComp) {   // retorno acumulado em % desde o início do período, para o índice e cada comparação marcada
      ds = verIdx ? [{ label: `${MERC_COMP_IDX[k]} (com reinvestimento)`, data: s.map(([d, v]) => ({ x: Date.parse(d), y: (v / v0 - 1) * 100 })), borderColor: cor("--serie"), backgroundColor: cor("--serie"), borderWidth: 1.8, pointRadius: fimPt, fill: false, tension: 0.1 }] : [];
      comps.forEach((x) => ds.push({ label: x.n, data: s.map(([d], i) => ({ x: Date.parse(d), y: (x.fat[i] - 1) * 100 })), borderColor: x.cc, backgroundColor: x.cc, borderWidth: 1.6, borderDash: [5, 3], pointRadius: fimPt, fill: false, tension: 0.1 }));
    }
    if (!modoComp && proj && (!anos || anos >= 1)) ds.push({ label: "Projeção Focus", data: [pontos[pontos.length - 1], ...proj.pontos.map(([d, v]) => ({ x: Date.parse(d), y: v * f }))],
      borderColor: cor("--txt-2"), borderDash: [5, 4], borderWidth: 1.6, pointRadius: 3, pointBackgroundColor: cor("--txt-2"), fill: false, tension: 0 });
    const o = optGraf({ legenda: ds.length > 1 });
    const curto = anos && anos <= 1 && ds.length === 1;
    const ultX = ds[ds.length - 1].data[ds[ds.length - 1].data.length - 1].x;
    o.scales.x = { ...o.scales.x, type: "linear", min: pontos[0].x, max: ultX, ticks: { ...o.scales.x.ticks, callback: (v) => new Date(v).toLocaleDateString("pt-BR", curto ? { day: "2-digit", month: "2-digit", timeZone: "UTC" } : { month: "2-digit", year: "numeric", timeZone: "UTC" }) } };
    o.scales.y.ticks.callback = (v) => nf2.format(v) + (taxa || modoComp ? "%" : "");
    o.interaction = { mode: "nearest", axis: "x", intersect: false };
    o.plugins.tooltip.callbacks.title = (it) => it.length ? new Date(it[0].parsed.x).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "";
    o.plugins.tooltip.callbacks.label = (ctx) => `${ctx.dataset.label}: ${modoComp ? pctTxt(ctx.parsed.y / 100) : fv(ctx.parsed.y / f)}`;
    if (modoComp) o.plugins.legend = { ...(o.plugins.legend || {}), display: false };   // as cores já estão nas caixas de seleção
    graficoModal = new Chart(el, { type: "line", data: { datasets: ds }, options: o, plugins: taxa || modoComp ? [] : [PLUGIN_MEDIR] });
    if (!taxa && !modoComp) ativarMedicao(graficoModal, el, pre.trim());
  };
  $$("#merc-per button").forEach((b) => b.onclick = () => { per = b.dataset.p; desenhar(); });
  desenhar();
}


/* =====================================================================
   SIMULADOR DE CARTEIRA: renda estimada pelos últimos proventos
   ===================================================================== */
const SIM_CHAVE = "simulador_carteira_v1";
const SIM_IR = { jcp: 0.175, div: 0.10, div_limite_mes: 50000 };   // JCP: LC 224/2025; dividendos acima de R$ 50 mil/mês da mesma empresa: Lei 15.270/2025
const SIM_MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function simEstado() {
  const s = lsGet(SIM_CHAVE, null) || {};
  let itens = Array.isArray(s.itens) ? s.itens.filter((x) => x && x.t) : [];
  let total = ok(s.total) && s.total > 0 ? s.total : 0;
  // versão anterior guardava quantidades: converte em porcentagem pelo preço atual
  if (itens.some((x) => !ok(x.pct)) && itens.length) {
    const vals = itens.map((x) => (ok(x.q) && ok(simPreco(x.t)) ? x.q * simPreco(x.t) : 0)), soma = vals.reduce((a, v) => a + v, 0);
    if (!total) total = Math.round(soma);
    itens = itens.map((x, i) => ({ t: x.t, pct: soma ? Math.round(vals[i] / soma * 10000) / 100 : 0, div: x.div, jcp: x.jcp }));
  }
  return { total, itens, fiiBase: s.fiiBase === "12m" ? "12m" : "ultimo", liquido: !!s.liquido, salvas: s.salvas && typeof s.salvas === "object" ? s.salvas : {} };
}
function simSalvar(S) { lsSet(SIM_CHAVE, S); }
function simClasse(t) {
  const f = D.fiiMap && D.fiiMap[t];
  if (f) return f.tipo === "infra" ? "FI-Infra" : f.tipo === "fiagro" ? "Fiagro" : "FII";
  if (D.univMap[t]) return emAcoes(t) ? "Ação" : "BDR";
  return null;
}
function simPreco(t) {
  const f = D.fiiMap && D.fiiMap[t];
  if (f) return fiiPreco(t, f.preco);
  return (D.prices[t] || {}).preco;
}
function simNome(t) { const f = D.fiiMap && D.fiiMap[t]; return f ? f.nome : (D.univMap[t] || {}).nome || ""; }
// Proventos considerados por cota/ação, cada um com o mês de pagamento (0 a 11) e a natureza para o IR.
async function simProventos(t, it, S) {
  const cl = simClasse(t), f = D.fiiMap && D.fiiMap[t];
  if (f) {
    const mensal = S.fiiBase === "12m" && ok(f.rend_12m) && !f.dy_parcial_meses ? f.rend_12m / 12 : f.ultimo_rendimento;
    if (!ok(mensal)) return { itens: [], base: "sem rendimento informado" };
    const base = S.fiiBase === "12m" && ok(f.rend_12m) && !f.dy_parcial_meses ? `média de 12 meses: R$ ${NF(4).format(mensal)} por mês` : `último rendimento: R$ ${NF(4).format(mensal)} por mês`;
    return { itens: SIM_MESES.map((_, m) => ({ mes: m, valor: mensal, nat: "isento" })), base };
  }
  if (cl === "BDR") {
    // BDR: rendimento de 12 meses em reais pelo dividend yield do site (já considera a proporção e o câmbio)
    const dy = ind(t).dy, p = simPreco(t);
    if (!ok(dy) || !ok(p) || dy <= 0) return { itens: [], base: "sem proventos em 12 meses" };
    const pv = await proventos(t), corte = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
    const meses = (pv.lista || []).filter((x) => x.data_com >= corte).map((x) => new Date((x.pagamento || x.data_com) + "T12:00").getMonth());
    const ms = meses.length ? meses : [11], total = dy * p;
    return { itens: ms.map((m) => ({ mes: m, valor: total / ms.length, nat: "bdr" })), base: `proventos de 12 meses: R$ ${NF(4).format(total)} por BDR` };
  }
  const pv = await proventos(t), corte = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const doze = (pv.lista || []).filter((x) => x.data_com >= corte && x.tipo !== "Rest Cap Din");
  const usar = doze.filter((x) => x.tipo === "JCP" ? it.jcp !== false : it.div !== false);
  const soma = (l) => l.reduce((a, x) => a + x.valor, 0);
  const jcp = soma(doze.filter((x) => x.tipo === "JCP")), div = soma(doze.filter((x) => x.tipo !== "JCP"));
  return {
    itens: usar.map((x) => ({ mes: new Date((x.pagamento || x.data_com) + "T12:00").getMonth(), valor: x.valor, nat: x.tipo === "JCP" ? "jcp" : "div" })),
    base: `12 meses: dividendos R$ ${NF(4).format(div)} e JCP R$ ${NF(4).format(jcp)} por ${porPapel(t) > 1 ? "unit" : "ação"}`,
    temJcp: jcp > 0, temDiv: div > 0,
  };
}
async function pgSimCarteira(app, q) {
  const S = simEstado();
  // carteira recebida por link: v=100000&c=PETR4:20,HGLG11:30
  if (q.get("c")) {
    const novos = q.get("c").split(",").map((x) => x.split(":")).map(([t, n]) => ({ t: (t || "").toUpperCase(), pct: Math.max(0, +n || 0) })).filter((x) => simClasse(x.t));
    if (novos.length) { S.itens = novos; if (+q.get("v") > 0) S.total = +q.get("v"); simSalvar(S); }
    history.replaceState(null, "", "#/simulador");
  }
  const todos = [...D.tickers.map((t) => [t, simClasse(t), simNome(t)]), ...D.fiis.map((f) => [f.ticker, simClasse(f.ticker), f.nome])];
  const nfPct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  const somaPct = () => S.itens.reduce((a, x) => a + (ok(x.pct) ? x.pct : 0), 0);
  app.innerHTML = `<p class="sub sim-intro">Informe quanto quer investir, escolha os ativos e a porcentagem de cada um. A quantidade de cada ativo e a renda estimada se ajustam sozinhas, pelo preço atual e pelos últimos proventos.</p>
  <div class="cartao sim-topo">
    <label class="sim-total"><span>Valor para investir</span><div class="sim-reais"><i>R$</i><input type="text" inputmode="decimal" id="sim-total" value="${S.total ? nf2.format(S.total) : ""}" placeholder="100.000,00" aria-label="Valor para investir em reais"></div></label>
    <div class="sim-add">
      <div class="sim-busca"><input type="search" id="sim-t" placeholder="Adicionar ativo: ticker ou nome (ex.: BBDC4, HGLG11)" autocomplete="off" aria-label="Ativo"><div class="busca-lista" id="sim-lista" hidden></div></div>
      <div class="sim-pct-in"><input type="text" inputmode="decimal" id="sim-p" placeholder="%" aria-label="Porcentagem da carteira"><i>%</i></div>
      <button class="btn prim" id="sim-ok">Adicionar</button>
    </div>
    <p class="sub" id="sim-msg" style="margin:0"></p>
  </div>
  <div class="sim-opcoes"><div class="sim-grupo">
    <label>Renda dos fundos <select id="sim-fii"><option value="ultimo" ${S.fiiBase === "ultimo" ? "selected" : ""}>Último rendimento anunciado</option><option value="12m" ${S.fiiBase === "12m" ? "selected" : ""}>Média dos últimos 12 meses</option></select></label>
    <label>Valores <select id="sim-liq"><option value="0" ${!S.liquido ? "selected" : ""}>Brutos</option><option value="1" ${S.liquido ? "selected" : ""}>Líquidos do IR retido na fonte</option></select></label>
    </div><div class="sim-grupo">
    <button class="btn peq" id="sim-igual" title="Mesma porcentagem para todos os ativos">Dividir igualmente</button>
    <select id="sim-carregar"><option value="">Carteiras salvas</option>${Object.keys(S.salvas).sort().map((n) => `<option>${esc(n)}</option>`).join("")}</select>
    <button class="btn peq" id="sim-salvar">Salvar carteira</button>
    <button class="btn peq" id="sim-link">Copiar link</button>
    <button class="btn peq" id="sim-xls">Baixar Excel</button>
    <button class="btn peq" id="sim-limpar">Limpar</button>
  </div></div>
  <div id="sim-corpo"></div>`;
  const lerNum = (s) => { const v = parseFloat(String(s || "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return isFinite(v) ? v : NaN; };
  const inp = $("#sim-t"), lst = $("#sim-lista"), pin = $("#sim-p"), msg = $("#sim-msg"), tot = $("#sim-total");
  let escolhido = null;
  const dicaPct = () => { const r = 100 - somaPct(); pin.placeholder = r > 0.004 ? nfPct.format(r) : "0"; };
  dicaPct();
  // ---- valor total
  tot.onchange = () => { const v = lerNum(tot.value); S.total = v > 0 ? v : 0; tot.value = S.total ? nf2.format(S.total) : ""; simSalvar(S); desenhar(); };
  tot.onkeydown = (e) => { if (e.key === "Enter") tot.blur(); };
  // ---- busca de ativos
  const mostrar = () => {
    const v = inp.value.trim().toUpperCase(); escolhido = null;
    if (!v) { lst.hidden = true; return; }
    const sem = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
    const r = todos.filter(([t, , n]) => t.startsWith(v) || sem(n || "").includes(sem(v))).sort((a, b) => (b[0].startsWith(v)) - (a[0].startsWith(v)) || a[0].localeCompare(b[0])).slice(0, 8);
    lst.innerHTML = r.map(([t, c, n]) => `<button type="button" data-t="${t}">${logo(t)}<span><b>${t}</b> <span class="muted">${esc(c)}</span><br><small>${esc(n)}</small></span></button>`).join("") || '<p class="vazio" style="padding:10px">Nenhum ativo encontrado.</p>';
    lst.hidden = false;
    $$("button", lst).forEach((b) => b.onclick = () => { escolhido = b.dataset.t; inp.value = b.dataset.t; lst.hidden = true; pin.focus(); });
  };
  inp.oninput = mostrar;
  inp.onkeydown = (e) => { if (e.key === "Enter") { const p = $("button", lst); if (!lst.hidden && p) p.click(); else pin.focus(); } };
  document.addEventListener("click", (e) => { if (!e.target.closest(".sim-busca")) lst.hidden = true; });
  const adicionar = () => {
    const t = (escolhido || inp.value.trim().toUpperCase());
    if (!simClasse(t)) { msg.textContent = "Escolha um ativo da lista."; return; }
    let p = lerNum(pin.value);
    if (!(p >= 0)) p = Math.max(0, Math.round((100 - somaPct()) * 100) / 100);   // vazio: usa o que falta para 100%
    const ex = S.itens.find((x) => x.t === t);
    if (ex) ex.pct = Math.round((ex.pct + p) * 100) / 100; else S.itens.push({ t, pct: p });
    msg.textContent = p === 0 ? `${t} entrou com 0%; ajuste a porcentagem na tabela.` : "";
    inp.value = ""; pin.value = ""; escolhido = null;
    simSalvar(S); dicaPct(); desenhar(); inp.focus();
  };
  $("#sim-ok").onclick = adicionar;
  pin.onkeydown = (e) => { if (e.key === "Enter") adicionar(); };
  $("#sim-fii").onchange = (e) => { S.fiiBase = e.target.value; simSalvar(S); desenhar(); };
  $("#sim-liq").onchange = (e) => { S.liquido = e.target.value === "1"; simSalvar(S); desenhar(); };
  $("#sim-igual").onclick = () => {
    if (!S.itens.length) return;
    const n = S.itens.length, base = Math.floor(10000 / n) / 100;
    S.itens.forEach((x, i) => { x.pct = i === n - 1 ? Math.round((100 - base * (n - 1)) * 100) / 100 : base; });
    simSalvar(S); dicaPct(); desenhar();
  };
  $("#sim-salvar").onclick = () => {
    if (!S.itens.length) { msg.textContent = "A carteira está vazia."; return; }
    const nome = prompt("Nome da carteira:"); if (!nome) return;
    S.salvas[nome] = { total: S.total, itens: S.itens.map((x) => ({ ...x })) }; simSalvar(S); pgSimCarteira(app, new URLSearchParams());
  };
  $("#sim-carregar").onchange = (e) => {
    const n = e.target.value, c = S.salvas[n]; if (!n || !c) return;
    if (confirm(`Abrir a carteira "${n}"? A carteira atual será substituída (salve antes se quiser mantê-la).\n\nPara apagar a carteira salva, clique em Cancelar e depois em OK na próxima pergunta.`)) {
      if (Array.isArray(c)) { S.itens = c.map((x) => ({ ...x })); } else { S.itens = c.itens.map((x) => ({ ...x })); S.total = c.total || S.total; }
      simSalvar(S); pgSimCarteira(app, new URLSearchParams()); return;
    } else if (confirm(`Apagar a carteira salva "${n}"?`)) { delete S.salvas[n]; simSalvar(S); pgSimCarteira(app, new URLSearchParams()); return; }
    e.target.value = "";
  };
  $("#sim-limpar").onclick = () => { if (S.itens.length && confirm("Remover todos os ativos da carteira?")) { S.itens = []; simSalvar(S); dicaPct(); desenhar(); } };
  $("#sim-link").onclick = async () => {
    const url = `${location.origin}${location.pathname}#/simulador?v=${Math.round(S.total)}&c=${S.itens.map((x) => `${x.t}:${x.pct}`).join(",")}`;
    try { await navigator.clipboard.writeText(url); msg.textContent = "Link copiado. Quem abrir verá esta mesma carteira."; } catch (e) { prompt("Copie o link:", url); }
  };
  let linhasXls = [];
  $("#sim-xls").onclick = () => { if (linhasXls.length) baixarExcel("simulador_carteira", [{ nome: "Carteira", cab: ["Ticker", "Classe", "Nome", "Porcentagem", "Quantidade", "Preço (R$)", "Valor investido (R$)", "Renda 12 meses (R$)", "Renda média mensal (R$)", "Yield", "Base"], linhas: linhasXls }]); };

  async function desenhar() {
    const corpo = $("#sim-corpo");
    if (!S.itens.length) { corpo.innerHTML = `<div class="cartao"><p class="vazio">Informe o valor para investir e adicione os ativos com a porcentagem de cada um. Se deixar a porcentagem em branco, o ativo recebe o que falta para 100%. Depois dá para ajustar tudo na tabela ou usar "Dividir igualmente".</p></div>`; linhasXls = []; return; }
    if (!D.cache.div) corpo.innerHTML = '<div class="cartao"><p class="vazio">Carregando proventos...</p></div>';
    const linhas = [];
    for (const it of S.itens) {
      const t = it.t, cl = simClasse(t), p = simPreco(t);
      if (!cl) continue;
      const pv = await simProventos(t, it, S);
      const alvo = S.total * (it.pct || 0) / 100;
      it.q = ok(p) && p > 0 ? Math.floor(alvo / p + 1e-9) : 0;
      linhas.push({ it, t, cl, p, pv, alvo, valor: ok(p) ? p * it.q : 0 });
    }
    // IR: dividendos por empresa e mês, para a regra dos R$ 50 mil
    const emissor = (t) => (D.univMap[t] && D.univMap[t].emissor_b3) || t;
    const divMes = {};
    for (const l of linhas) for (const x of l.pv.itens) if (x.nat === "div") { const k = emissor(l.t) + "|" + x.mes; divMes[k] = (divMes[k] || 0) + x.valor * l.it.q; }
    const liquido = (l, x) => {
      const bruto = x.valor * l.it.q;
      if (!S.liquido) return bruto;
      if (x.nat === "jcp") return bruto * (1 - SIM_IR.jcp);
      if (x.nat === "div" && (divMes[emissor(l.t) + "|" + x.mes] || 0) > SIM_IR.div_limite_mes) return bruto * (1 - SIM_IR.div);
      return bruto;
    };
    const investido = linhas.reduce((a, l) => a + (l.valor || 0), 0), soma = somaPct();
    const naoAloc = S.total * Math.max(0, 100 - soma) / 100, arred = Math.max(0, linhas.reduce((a, l) => a + (l.alvo - l.valor), 0));
    const porMes = SIM_MESES.map(() => ({}));
    for (const l of linhas) {
      l.renda = 0;
      for (const x of l.pv.itens) { const v = liquido(l, x); l.renda += v; porMes[x.mes][l.cl] = (porMes[x.mes][l.cl] || 0) + v; }
    }
    const renda = linhas.reduce((a, l) => a + l.renda, 0);
    const temDiv50 = S.liquido && Object.values(divMes).some((v) => v > SIM_IR.div_limite_mes);
    const hoje = new Date(), ordem = Array.from({ length: 12 }, (_, i) => (hoje.getMonth() + 1 + i) % 12);
    const anoDe = (i) => hoje.getFullYear() + (hoje.getMonth() + 1 + i >= 12 ? 1 : 0);
    const classes = ["FII", "Fiagro", "FI-Infra", "Ação", "BDR"].filter((c) => linhas.some((l) => l.cl === c));
    const corC = { FII: cor("--serie"), "Ação": cor("--serie-2"), Fiagro: "#c9a227", "FI-Infra": "#9b7be0", BDR: "#e07b5b" };
    const nomeC = (c) => (c === "Ação" ? "Ações" : c === "BDR" ? "BDRs" : c === "FII" ? "FIIs" : c);
    const porClasse = classes.map((c) => [c, linhas.filter((l) => l.cl === c).reduce((a, l) => a + (l.valor || 0), 0), linhas.filter((l) => l.cl === c).reduce((a, l) => a + l.renda, 0), linhas.filter((l) => l.cl === c).reduce((a, l) => a + (l.it.pct || 0), 0)]);
    const pct = (v) => ok(v) ? nf2.format(v * 100) + "%" : ND;
    const R = (v) => ok(v) ? "R$ " + nf2.format(v) : ND;
    const un = (l) => (l.cl === "Ação" || l.cl === "BDR" ? (l.it.q === 1 ? (l.cl === "BDR" ? "BDR" : "ação") : (l.cl === "BDR" ? "BDRs" : "ações")) : (l.it.q === 1 ? "cota" : "cotas"));
    linhasXls = linhas.map((l) => [l.t, l.cl, simNome(l.t), (l.it.pct || 0) / 100, l.it.q, l.p, l.valor, l.renda, l.renda / 12, l.valor ? l.renda / l.valor : null, l.pv.base]);
    const avisoPct = Math.abs(soma - 100) < 0.005 ? `<span class="sim-ok-pct">100% distribuído</span>`
      : soma < 100 ? `<span class="sim-falta">Faltam ${nfPct.format(100 - soma)}% (${R(naoAloc)}) para distribuir</span>`
      : `<span class="sim-passou">A soma passou de 100% em ${nfPct.format(soma - 100)} pontos; o valor investido fica acima do total</span>`;
    corpo.innerHTML = `
    ${!S.total ? `<div class="cartao sim-alerta"><p>Informe o <b>valor para investir</b> no alto da página para calcular as quantidades e a renda.</p></div>` : ""}
    <div class="sim-kpis">
      <div class="cartao mapa-kpi"><span>Valor investido</span><b>${R(investido)}</b><small>de ${R(S.total)}${S.total ? ` · sobra ${R(Math.max(0, S.total - investido))}` : ""}</small></div>
      <div class="cartao mapa-kpi"><span>Renda estimada em 12 meses</span><b>${R(renda)}</b><small>${S.liquido ? "líquida do IR retido na fonte" : "bruta"}</small></div>
      <div class="cartao mapa-kpi"><span>Média por mês</span><b>${R(renda / 12)}</b><small>renda de 12 meses dividida por 12</small></div>
      <div class="cartao mapa-kpi"><span>Yield da carteira</span><b>${investido ? pct(renda / investido) : ND}</b><small>renda de 12 meses / valor investido</small></div>
    </div>
    <div class="cartao" style="margin-top:16px">
      <div class="linha entre sim-status">${avisoPct}<span class="sub">${arred > 0.5 ? `Sobra de ${R(arred)} porque as quantidades são arredondadas para baixo (não dá para comprar fração de ${linhas.some((l) => l.cl === "Ação" || l.cl === "BDR") ? "ação ou cota" : "cota"}).` : ""}</span></div>
      <div class="tabela-wrap"><table class="resp sim-tab"><thead><tr><th>Ativo</th><th>Classe</th><th class="n">% da carteira</th><th class="n">Quantidade</th><th class="n">Preço</th><th class="n">Valor investido</th><th>Proventos considerados</th><th class="n">Renda 12m</th><th class="n">Média mensal</th><th class="n">Yield</th><th></th></tr></thead><tbody>
    ${linhas.map((l, i) => `<tr>
      <td class="cel-empresa" data-label="Ativo">${D.fiiMap[l.t] ? fundoHtml(D.fiiMap[l.t], true) : empresa(l.t)}</td>
      <td data-label="Classe">${esc(l.cl)}</td>
      <td class="n" data-label="% da carteira"><div class="sim-pct-in peq"><input type="text" inputmode="decimal" class="sim-pct" data-i="${i}" value="${nfPct.format(l.it.pct || 0)}" aria-label="Porcentagem de ${l.t}"><i>%</i></div></td>
      <td class="n" data-label="Quantidade"><span>${nf0.format(l.it.q)} <small class="muted">${un(l)}</small></span></td>
      <td class="n" data-label="Preço">${R(l.p)}</td>
      <td class="n" data-label="Valor investido">${R(l.valor)}</td>
      <td class="cel-largo sim-base" data-label="Proventos considerados"><small class="muted">${esc(l.pv.base)}</small>${l.cl === "Ação" ? `<div class="sim-chk"><label><input type="checkbox" data-i="${i}" data-k="div" ${l.it.div !== false ? "checked" : ""} ${l.pv.temDiv ? "" : "disabled"}> Dividendos</label><label><input type="checkbox" data-i="${i}" data-k="jcp" ${l.it.jcp !== false ? "checked" : ""} ${l.pv.temJcp ? "" : "disabled"}> JCP</label></div>` : ""}</td>
      <td class="n" data-label="Renda 12m">${R(l.renda)}</td>
      <td class="n" data-label="Média mensal">${R(l.renda / 12)}</td>
      <td class="n" data-label="Yield">${l.valor ? pct(l.renda / l.valor) : ND}</td>
      <td class="sim-rm-cel"><button class="btn peq sim-rm" data-i="${i}" title="Remover ${l.t}" aria-label="Remover ${l.t}">✕</button></td></tr>`).join("")}
    </tbody><tfoot><tr class="sim-tot"><td class="cel-empresa" data-label="Total"><b>Total</b></td><td class="vazia"></td><td class="n" data-label="% da carteira"><b>${nfPct.format(soma)}%</b></td><td class="vazia"></td><td class="vazia"></td><td class="n" data-label="Valor investido"><b>${R(investido)}</b></td><td class="vazia"></td><td class="n" data-label="Renda 12m"><b>${R(renda)}</b></td><td class="n" data-label="Média mensal"><b>${R(renda / 12)}</b></td><td class="n" data-label="Yield"><b>${investido ? pct(renda / investido) : ND}</b></td><td class="vazia"></td></tr></tfoot></table></div></div>
    <div class="grade g2" style="margin-top:16px">
      <div class="cartao"><div class="cartao-cab"><div><h3>Renda estimada por mês</h3><p class="sub">Próximos 12 meses, repetindo os meses em que cada ativo pagou nos últimos 12.</p></div></div><div class="grafico"><canvas id="g-sim-mes"></canvas></div></div>
      <div class="cartao"><div class="cartao-cab"><div><h3>Composição</h3><p class="sub">Peso de cada classe no valor e na renda.</p></div></div>
        <div class="grafico peq"><canvas id="g-sim-comp"></canvas></div>
        <div class="tabela-wrap" style="margin-top:12px"><table><thead><tr><th>Classe</th><th class="n">%</th><th class="n">Valor</th><th class="n">Renda 12m</th><th class="n">Peso na renda</th></tr></thead><tbody>
        ${porClasse.map(([c, v, r, p]) => `<tr><td>${esc(nomeC(c))}</td><td class="n">${nfPct.format(p)}%</td><td class="n">${R(v)}</td><td class="n">${R(r)}</td><td class="n">${renda ? pct(r / renda) : ND}</td></tr>`).join("")}
        </tbody></table></div></div>
    </div>
    <div class="cartao sim-notas" style="margin-top:16px"><h3>Como a renda é calculada</h3><ul>
      <li><b>Quantidades:</b> valor para investir vezes a porcentagem de cada ativo, dividido pelo preço atual e arredondado para baixo. O que não compra uma ação ou cota inteira fica como sobra.</li>
      <li><b>Fundos (FII, Fiagro e FI-Infra):</b> ${S.fiiBase === "12m" ? "média mensal dos rendimentos dos últimos 12 meses" : "último rendimento anunciado"}, repetido nos 12 meses. Fundo com menos de 12 meses de rendimentos na bolsa usa sempre o último.</li>
      <li><b>Ações:</b> soma dos dividendos e JCP com data com nos últimos 12 meses, publicados pela B3. Dá para tirar dividendos ou JCP de cada ação nas caixas da tabela. Restituição de capital não entra.</li>
      <li><b>BDRs:</b> proventos de 12 meses em reais pelo dividend yield do site, que já considera a proporção do BDR e o câmbio. O imposto do BDR é pago pelo investidor (carnê-leão ou declaração) e não é descontado aqui.</li>
      <li><b>Valores líquidos:</b> JCP com ${nf2.format(SIM_IR.jcp * 100)}% de IR retido na fonte (Lei Complementar 224/2025); dividendos com ${nf0.format(SIM_IR.div * 100)}% retidos só quando a mesma empresa paga mais de R$ 50 mil no mês à mesma pessoa física (Lei 15.270/2025)${temDiv50 ? ", o que acontece nesta carteira" : ""}. Rendimentos de fundos considerados isentos para pessoa física, o que depende das condições da lei (cotista com menos de 10% das cotas, fundo com pelo menos 100 cotistas e cotas negociadas em bolsa). A tributação mínima anual sobre altas rendas não está incluída.</li>
      <li><b>Preços:</b> último preço disponível no site. A carteira fica salva só neste navegador.</li>
    </ul><p class="sub">Simulação com base em proventos já pagos ou anunciados. Proventos futuros podem ser maiores, menores ou não acontecer; não é promessa de renda nem recomendação de investimento.</p></div>`;
    $$(".sim-pct").forEach((x) => {
      x.onchange = () => { const v = lerNum(x.value); S.itens[+x.dataset.i].pct = v >= 0 ? Math.round(v * 100) / 100 : 0; simSalvar(S); dicaPct(); desenhar(); };
      x.onkeydown = (e) => { if (e.key === "Enter") x.blur(); };
    });
    $$(".sim-rm").forEach((b) => b.onclick = () => { S.itens.splice(+b.dataset.i, 1); simSalvar(S); dicaPct(); desenhar(); });
    $$(".sim-chk input").forEach((c) => c.onchange = () => { S.itens[+c.dataset.i][c.dataset.k] = c.checked; simSalvar(S); desenhar(); });
    destruirGraficos();
    if (!window.Chart) return;
    const o = optGraf({ stacked: true, moeda: "R$ " });
    o.plugins.tooltip.callbacks.footer = (it) => `Total: R$ ${nf2.format(it.reduce((a, x) => a + (x.parsed.y || 0), 0))}`;
    charts.push(new Chart($("#g-sim-mes"), { type: "bar", data: { labels: ordem.map((m, i) => `${SIM_MESES[m]}/${String(anoDe(i)).slice(2)}`),
      datasets: classes.map((c) => ({ label: nomeC(c), data: ordem.map((m) => porMes[m][c] || 0), backgroundColor: corC[c], borderRadius: 3 })) }, options: o }));
    const oc = optGraf({ legenda: true });
    delete oc.scales;
    oc.plugins.tooltip.callbacks.label = (ctx) => `${ctx.label}: R$ ${nf2.format(ctx.parsed)} (${investido ? nf2.format(ctx.parsed / investido * 100) : 0}%)`;
    charts.push(new Chart($("#g-sim-comp"), { type: "doughnut", data: { labels: porClasse.map(([c]) => nomeC(c)), datasets: [{ data: porClasse.map(([, v]) => v), backgroundColor: porClasse.map(([c]) => corC[c]), borderColor: cor("--sup"), borderWidth: 2 }] }, options: { ...oc, cutout: "62%" } }));
  }
  desenhar();
}
/* ---------------- Simulador: abas (carteira e retorno real e em dólar) */
async function pgSimulador(app, q) {
  const aba = q.get("aba") === "retorno" ? "retorno" : "carteira";
  app.innerHTML = `${trilha([["Simulador"]])}<div class="cab-pagina"><div><h1>Simulador</h1></div></div>
    <div class="segmentado sim-abas" id="sim-abas"><button data-a="carteira" class="${aba === "carteira" ? "ativo" : ""}">Carteira e renda</button><button data-a="retorno" class="${aba === "retorno" ? "ativo" : ""}">Retorno real e em dólar</button></div>
    <div id="sim-pagina"></div>`;
  $$("#sim-abas button").forEach((b) => b.onclick = () => { location.hash = b.dataset.a === "retorno" ? "#/simulador?aba=retorno" : "#/simulador"; });
  const alvo = $("#sim-pagina");
  if (aba === "retorno") await pgRetornoReal(alvo, q);
  else await pgSimCarteira(alvo, q);
}
const RR_ATIVOS = {
  cdi: { nome: "CDI", moeda: "BRL", fonte: "cdi", obs: "CDI acumulado mês a mês (Banco Central)." },
  ibovespa: { nome: "Ibovespa", moeda: "BRL", fonte: "ibovespa", obs: "O Ibovespa é um índice de retorno total: considera os proventos reinvestidos." },
  ifix: { nome: "IFIX", moeda: "BRL", fonte: "ifix", obs: "O IFIX é um índice de retorno total: considera os rendimentos reinvestidos. Começa em dez/2010." },
  sp500: { nome: "S&P 500", moeda: "USD", fonte: "sp500", obs: "S&P 500 só pelo preço, sem dividendos; em reais pela PTAX de fim de mês." },
  ouro: { nome: "Ouro", moeda: "USD", fonte: "ouro", obs: "Ouro pelo contrato futuro em dólares por onça; em reais pela PTAX de fim de mês." },
};
// linhas de comparação, todas em reais (para comparar com a linha nominal do ativo)
const RR_COMP = {
  dolar4: { nome: "Dólar + 4% ao ano", cor: "#c678dd", taxa: 0.04 },
  dolar5: { nome: "Dólar + 5% ao ano", cor: "#e06c9f", taxa: 0.05 },
  sp500: { nome: "S&P 500 em R$", cor: "#4fbf7a", sp: true },
};
const RR_PERIODOS = [["1A", 1], ["3A", 3], ["5A", 5], ["10A", 10], ["15A", 15], ["20A", 20], ["30A", 30], ["Plano Real", 0]];
async function pgRetornoReal(app, q) {
  if (!D.cache.mensal) D.cache.mensal = await j(`data/mercado/mensal.json?v=${encodeURIComponent(D.meta.gerado_em || "")}`, null);
  const M = D.cache.mensal;
  if (!M || !M.meses) { app.innerHTML = '<div class="cartao"><p class="vazio">Séries mensais indisponíveis.</p></div>'; return; }
  const st = lsGet("retorno_real_v1", {}) || {};
  let ativo = RR_ATIVOS[st.ativo] ? st.ativo : "cdi", per = RR_PERIODOS.some(([n]) => n === st.per) ? st.per : "10A";
  const vis = "ano";
  let comp = new Set(Array.isArray(st.comp) ? st.comp.filter((k) => RR_COMP[k]) : []);
  const salvar = () => lsSet("retorno_real_v1", { ativo, per, comp: [...comp] });
  const mesBR = (m) => { const [a, b] = m.split("-"); return `${SIM_MESES[+b - 1]}/${a}`; };
  app.innerHTML = `<p class="sub sim-intro">Quanto um investimento rendeu de verdade: o retorno em reais (nominal), o retorno descontada a inflação (real, pelo IPCA) e o retorno em dólares (pela variação do câmbio). Atualiza sozinho a cada fechamento de mês; último mês fechado: <b>${mesBR(M.ultimo_mes)}</b>.</p>
  <div class="rr-ctrl">
    <div class="segmentado" id="rr-ativo">${Object.entries(RR_ATIVOS).map(([k, a]) => `<button data-v="${k}">${esc(a.nome)}</button>`).join("")}</div>
    <div class="segmentado" id="rr-per">${RR_PERIODOS.map(([n]) => `<button data-v="${n}">${n}</button>`).join("")}</div>
  </div>
  <div id="rr-corpo"></div>`;
  const desenhar = () => {
    salvar();
    $$("#rr-ativo button").forEach((b) => b.classList.toggle("ativo", b.dataset.v === ativo));
    $$("#rr-per button").forEach((b) => b.classList.toggle("ativo", b.dataset.v === per));
    const A = RR_ATIVOS[ativo], serie = M[A.fonte], n = M.meses.length;
    // primeiro mês com dado do ativo (o retorno do mês i usa o valor do mês i-1 como base)
    let primeiro = 1;
    if (A.fonte !== "cdi") while (primeiro < n && !(ok(serie[primeiro]) && ok(serie[primeiro - 1]))) primeiro++;
    const anos = RR_PERIODOS.find(([x]) => x === per)[1];
    const anoUlt = +M.ultimo_mes.slice(0, 4), dezIni = M.meses.indexOf(`${anoUlt - anos}-12`);
    // "Plano Real": desde o fechamento de junho de 1994 (o real começou em 1º de julho), ou desde o primeiro mês com dado do ativo
    const ini = Math.max(primeiro, anos && dezIni >= 0 ? dezIni + 1 : primeiro);
    const r = [];   // retornos mensais: nominal em reais, IPCA, câmbio, em dólar (ativo)
    for (let i = ini; i < n; i++) {
      const fx = M.dolar[i] / M.dolar[i - 1] - 1;
      let nomBRL, usd;
      if (A.fonte === "cdi") { nomBRL = M.cdi[i]; usd = (1 + nomBRL) / (1 + fx) - 1; }
      else {
        const p = serie[i] / serie[i - 1] - 1;
        if (A.moeda === "USD") { usd = p; nomBRL = (1 + p) * (1 + fx) - 1; } else { nomBRL = p; usd = (1 + p) / (1 + fx) - 1; }
      }
      const sp = ok(M.sp500[i]) && ok(M.sp500[i - 1]) ? M.sp500[i] / M.sp500[i - 1] - 1 : 0;
      r.push({ mes: M.meses[i], nom: ok(nomBRL) ? nomBRL : 0, ipca: M.ipca[i], fx, usd: ok(usd) ? usd : 0, sp });
    }
    const acum = (campo, lst = r) => lst.reduce((f, x) => f * (1 + x[campo]), 1) - 1;
    const nom = acum("nom"), ipca = acum("ipca"), fx = acum("fx"), usd = acum("usd"), real = (1 + nom) / (1 + ipca) - 1;
    const anosP = r.length / 12, aa = (v) => (anosP >= 1 ? Math.pow(1 + v, 1 / anosP) - 1 : null);
    const pct = (v, s = true) => ok(v) ? `${s && v > 0 ? "+" : ""}${nf2.format(v * 100)}%` : ND;
    const desdeReal = M.meses[ini - 1] === "1994-06";
    const inicioTxt = mesBR(M.meses[ini - 1]), fimTxt = mesBR(M.ultimo_mes);
    const corp = $("#rr-corpo");
    corp.innerHTML = `
      <p class="rr-frase">${desdeReal ? `Desde o Plano Real (julho de 1994) até ${fimTxt}` : `De ${inicioTxt} a ${fimTxt}`}, ${esc(A.nome)} rendeu <b>${pct(nom)}</b> em reais. Descontada a inflação, foram <b>${pct(real)}</b>. Em dólares, <b>${pct(usd)}</b>.</p>
      <div class="rr-kpis">
        <div class="cartao mapa-kpi rr-k nom"><span>Retorno nominal (R$)</span><b>${pct(nom)}</b><small>${ok(aa(nom)) ? `${pct(aa(nom), false)} ao ano` : "período menor que 1 ano"}</small></div>
        <div class="cartao mapa-kpi rr-k real"><span>Retorno real (descontado o IPCA)</span><b>${pct(real)}</b><small>${ok(aa(real)) ? `${pct(aa(real), false)} ao ano` : ""}</small></div>
        <div class="cartao mapa-kpi rr-k usd"><span>Retorno em dólar</span><b>${pct(usd)}</b><small>${ok(aa(usd)) ? `${pct(aa(usd), false)} ao ano` : ""}</small></div>
        <div class="cartao mapa-kpi"><span>IPCA acumulado</span><b>${pct(ipca)}</b><small>${ok(aa(ipca)) ? `${pct(aa(ipca), false)} ao ano` : ""}</small></div>
        <div class="cartao mapa-kpi"><span>Variação do dólar</span><b>${pct(fx)}</b><small>PTAX de R$ ${nf2.format(M.dolar[ini - 1])} para R$ ${nf2.format(M.dolar[n - 1])}</small></div>
      </div>
      <div class="cartao" style="margin-top:16px"><h3>Retorno acumulado</h3><p class="sub">Posição no fechamento de cada ano. O ano corrente vai até o último mês fechado (${mesBR(M.ultimo_mes)}). A tabela abaixo traz o retorno de cada ano.</p>
      <div class="rr-comp" id="rr-comp"><span>Comparar com (em reais):</span>${Object.entries(RR_COMP).filter(([k]) => !(k === "sp500" && ativo === "sp500")).map(([k, c]) => `<label><input type="checkbox" value="${k}"><i style="border-color:${c.cor}"></i>${esc(c.nome)}</label>`).join("")}</div><div class="grafico rr-graf"><canvas id="g-rr"></canvas></div></div>
      ${vis === "ano" ? `<div class="cartao" style="margin-top:16px"><div class="tabela-wrap"><table class="resp"><thead><tr><th>Ano</th><th class="n">Nominal (R$)</th><th class="n">Real</th><th class="n">Em dólar</th><th class="n">IPCA</th><th class="n">Dólar</th></tr></thead><tbody id="rr-tab"></tbody></table></div></div>` : ""}
      <div class="cartao sim-notas" style="margin-top:16px"><h3>Como é calculado</h3><ul>
        <li><b>Nominal:</b> ${esc(A.obs)}</li>
        <li><b>Real:</b> (1 + retorno nominal) / (1 + IPCA do período) - 1. IPCA do IBGE, mês a mês.</li>
        <li><b>Em dólar:</b> (1 + retorno nominal em reais) / (1 + variação da PTAX de fim de mês) - 1${A.moeda === "USD" ? "; para ativo cotado em dólar, é a própria variação em dólares" : ""}.</li>
        <li><b>Comparações (linhas tracejadas, em reais):</b> "Dólar + 4%" e "Dólar + 5%" somam ao câmbio um rendimento de 4% ou 5% ao ano em dólares (por exemplo, um título americano); "S&P 500 em R$" é o índice em dólares convertido pela PTAX, só pelo preço, sem dividendos. Servem para comparar com a linha nominal.</li>
        <li><b>Período:</b> do fechamento de ${inicioTxt} ao de ${fimTxt}; só meses fechados entram. ${vis === "ano" ? "No ano corrente, o retorno vai até o último mês fechado." : ""}</li>
      </ul><p class="sub">Fontes: Banco Central (CDI, IPCA e PTAX), B3 (Ibovespa e IFIX) e Yahoo Finance (S&P 500 e ouro). Retorno passado não garante retorno futuro.</p></div>`;
    destruirGraficos();
    if (!window.Chart) return;
    const cN = cor("--serie-2"), cR = "#3fb8c4", cU = "#e8862e";
    // acumulado mês a mês; no "ano a ano" a linha usa só o fim de cada ano (e o último mês fechado)
    let a = 1, b = 1, c = 1;
    const ac = Object.fromEntries(Object.keys(RR_COMP).map((k) => [k, 1]));
    const pts = [{ rot: desdeReal ? "Plano Real" : M.meses[ini - 1].endsWith("-12") ? M.meses[ini - 1].slice(0, 4) : inicioTxt, nom: 0, real: 0, usd: 0, comp: Object.fromEntries(Object.keys(RR_COMP).map((k) => [k, 0])) }];
    r.forEach((x, k) => {
      a *= 1 + x.nom; b *= 1 + x.ipca; c *= 1 + x.usd;
      for (const [kk, cfg] of Object.entries(RR_COMP)) ac[kk] *= cfg.sp ? (1 + x.sp) * (1 + x.fx) : (1 + x.fx) * Math.pow(1 + cfg.taxa, 1 / 12);
      const fimAno = k === r.length - 1 || r[k + 1].mes.slice(0, 4) !== x.mes.slice(0, 4);
      if (vis === "mes" || fimAno) pts.push({ rot: vis === "mes" ? mesBR(x.mes) : (x.mes.endsWith("-12") ? x.mes.slice(0, 4) : mesBR(x.mes)), nom: (a - 1) * 100, real: (a / b - 1) * 100, usd: (c - 1) * 100, comp: Object.fromEntries(Object.keys(RR_COMP).map((kk) => [kk, (ac[kk] - 1) * 100])) });
    });
    const ds = [
      { label: `${A.nome} Nominal (R$)`, data: pts.map((x) => x.nom), borderColor: cN, backgroundColor: cN },
      { label: `${A.nome} Real (descontado IPCA)`, data: pts.map((x) => x.real), borderColor: cR, backgroundColor: cR },
      { label: `${A.nome} em Dólar`, data: pts.map((x) => x.usd), borderColor: cU, backgroundColor: cU },
    ].map((d) => ({ ...d, borderWidth: 2.2, pointRadius: vis === "ano" ? 3 : 0, pointHoverRadius: 4, tension: vis === "ano" ? 0.25 : 0.15, fill: false }));
    for (const k of comp) {
      if (k === "sp500" && ativo === "sp500") continue;
      const cfg = RR_COMP[k];
      ds.push({ label: cfg.nome, data: pts.map((x) => x.comp[k]), borderColor: cfg.cor, backgroundColor: cfg.cor, borderWidth: 1.8, borderDash: [6, 4], pointRadius: 2, pointHoverRadius: 4, tension: 0.25, fill: false });
    }
    $$("#rr-comp input").forEach((i) => { i.checked = comp.has(i.value); i.onchange = () => { if (i.checked) comp.add(i.value); else comp.delete(i.value); desenhar(); }; });
    const o = optGraf({});
    o.scales.y.ticks.callback = (v) => nf0.format(v) + "%";
    o.plugins.tooltip.callbacks.label = (ctx) => `${ctx.dataset.label}: ${nf2.format(ctx.parsed.y)}%`;
    o.layout = { padding: { right: 44 } };
    const ROT = { id: "rrRot", afterDatasetsDraw(ch) {
      const { ctx } = ch; ctx.save(); ctx.font = "700 12px Inter, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      // rótulos no fim das linhas, afastados para não encavalar
      const fins = ch.data.datasets.map((d, i) => { const m = ch.getDatasetMeta(i); const p = m.data[m.data.length - 1]; return { y: p.y, x: p.x, v: d.data[d.data.length - 1], cor: d.borderColor, oculto: m.hidden }; }).filter((f) => !f.oculto).sort((p, q) => p.y - q.y);
      for (let k = 1; k < fins.length; k++) if (fins[k].y - fins[k - 1].y < 15) fins[k].y = fins[k - 1].y + 15;
      fins.forEach((f) => { ctx.fillStyle = f.cor; ctx.fillText(`${nf0.format(f.v)}%`, f.x + 6, f.y); });
      ctx.restore();
    } };
    charts.push(new Chart($("#g-rr"), { type: "line", data: { labels: pts.map((x) => x.rot), datasets: ds }, options: o, plugins: [ROT] }));
    if (vis === "ano") {
      const porAno = {};
      for (const x of r) (porAno[x.mes.slice(0, 4)] ||= []).push(x);
      const linhas = Object.keys(porAno).sort().map((ano) => { const l = porAno[ano], nn = acum("nom", l), ii = acum("ipca", l); return { a: ano, nom: nn, real: (1 + nn) / (1 + ii) - 1, usd: acum("usd", l), ipca: ii, fx: acum("fx", l), parcial: l.length < 12, meses: l.length }; });
      $("#rr-tab").innerHTML = linhas.slice().reverse().map((x) => `<tr><td data-label="Ano">${x.a}${x.parcial ? ` <small class="muted">(${x.meses} ${x.meses === 1 ? "mês" : "meses"}: ${mesBR(porAno[x.a][0].mes)} a ${mesBR(porAno[x.a][porAno[x.a].length - 1].mes)})</small>` : ""}</td><td class="n ${sinal(x.nom)}" data-label="Nominal (R$)">${pct(x.nom)}${x.parcial ? `<br><small class="muted">equivale a ${pct(Math.pow(1 + x.nom, 12 / x.meses) - 1, false)} ao ano</small>` : ""}</td><td class="n ${sinal(x.real)}" data-label="Real">${pct(x.real)}</td><td class="n ${sinal(x.usd)}" data-label="Em dólar">${pct(x.usd)}</td><td class="n" data-label="IPCA">${pct(x.ipca, false)}</td><td class="n" data-label="Dólar">${pct(x.fx)}</td></tr>`).join("");
    }
  };
  $$("#rr-ativo button").forEach((b) => b.onclick = () => { ativo = b.dataset.v; desenhar(); });
  $$("#rr-per button").forEach((b) => b.onclick = () => { per = b.dataset.v; desenhar(); });
  desenhar();
}

/* =====================================================================
   CALENDÁRIO DE RESULTADOS
   ===================================================================== */
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
function agendaLista(seg, permitidos) {
  const hoje = new Date().toISOString().slice(0, 10);
  const prox = [], recentes = [];
  for (const t of filtroSeg(D.tickers, seg)) {
    if (permitidos && !permitidos.has(t)) continue;
    const ag = D.fund[t].agenda || {};
    if (ag.proxima && ag.proxima.data && ag.proxima.data >= hoje) prox.push([t, ag.proxima]);
    if (ag.ultima && ag.ultima.entrega) recentes.push([t, ag.ultima]);
  }
  prox.sort((a, b) => a[1].data.localeCompare(b[1].data));
  recentes.sort((a, b) => b[1].entrega.localeCompare(a[1].entrega));
  return { prox, recentes };
}
function linhaAgenda(t, x, recente) {
  const dtx = new Date((recente ? x.entrega : x.data) + "T12:00:00");
  const conf = recente ? "divulgado" : x.criterio && x.criterio.includes("Yahoo") ? "data informada" : "estimada";
  return `<a class="ag-linha" href="#/ativo/${t}" data-tip="${esc(recente ? `${x.rotulo} divulgado à CVM em ${dataBR(x.entrega)}.` : `${x.rotulo}: ${dataBR(x.data)} (${conf}). Critério: ${x.criterio}.${x.prazo_legal ? ` Prazo legal: ${dataBR(x.prazo_legal)}.` : ""}`)}">
    <div class="ag-data"><b>${String(dtx.getDate()).padStart(2, "0")}</b><span>${MESES[dtx.getMonth()].slice(0, 3)}</span></div>
    <div style="min-width:0">${empresa(t, { link: false, semBadge: true })}</div>
    <div class="ag-info"><span class="badge">${esc(x.rotulo || "")}</span><span class="ag-conf ${recente ? "pos" : conf === "estimada" ? "muted" : ""}">${conf}</span><small class="muted">${DIAS[dtx.getDay()]}</small></div></a>`;
}
function pgCalendario(app, q) {
  const seg = q.get("seg") || "TODOS";
  const { prox, recentes } = agendaLista(seg);
  const porMes = {};
  for (const [t, x] of prox) { const k = x.data.slice(0, 7); (porMes[k] = porMes[k] || []).push([t, x]); }
  app.innerHTML = `${trilha([["Calendário"]])}<div class="cab-pagina"><div><h1>Calendário de resultados</h1>
    <p>Próximas divulgações de resultados trimestrais e anuais. Para ações brasileiras, a data é estimada pela entrega do mesmo período no ano anterior, sem passar do prazo legal da CVM; para BDRs, vem do calendário informado ao Yahoo Finance ou do prazo da SEC. Passe o mouse para ver o critério de cada data.</p></div></div>
  <div class="linha entre" style="margin-bottom:18px"><div class="segmentado" id="cal-seg">${[["TODOS", "Todos"], ["ACAO_BR", "Ações"], ["BDR", "BDRs"], ["STOCK", "Stocks"]].map(([k, n]) => `<button data-s="${k}" class="${seg === k ? "ativo" : ""}">${n}</button>`).join("")}</div><button class="btn prim" id="cal-xls">Baixar Excel</button></div>
  <div class="grade g-3-2">
    <div>${Object.entries(porMes).map(([m, l]) => `<div class="cartao" style="margin-bottom:16px"><h3>${MESES[+m.slice(5) - 1].replace(/^./, (c) => c.toUpperCase())} de ${m.slice(0, 4)} <span class="muted" style="font-weight:500">· ${l.length} empresa${l.length === 1 ? "" : "s"}</span></h3>
      <div class="ag-lista">${l.map(([t, x]) => linhaAgenda(t, x)).join("")}</div></div>`).join("") || '<div class="cartao"><p class="vazio">Sem datas futuras neste recorte.</p></div>'}</div>
    <div><div class="cartao"><h3>Divulgados recentemente</h3><p class="sub">Entregas à CVM mais recentes.</p><div class="ag-lista">${recentes.slice(0, 15).map(([t, x]) => linhaAgenda(t, x, true)).join("") || '<p class="vazio">Sem registros.</p>'}</div></div></div>
  </div>`;
  ligarLinhas(app);
  $$("#cal-seg button").forEach((b) => b.onclick = () => { location.hash = `#/calendario?seg=${b.dataset.s}`; });
  $("#cal-xls").onclick = () => exportarAgenda(seg);
}

/* =====================================================================
   COMPARADOR
   ===================================================================== */
const LIDERES = [
  { k: "roe", nome: "Maior ROE", dir: 1 }, { k: "piotroski", nome: "Melhor qualidade contábil", dir: 1 }, { k: "margem_fcl", nome: "Maior geração de caixa", dir: 1 }, { k: "divliq_ebitda", nome: "Menor dívida", dir: -1 },
  { k: "dy", nome: "Maior dividend yield", dir: 1 }, { k: "tir_implicita", nome: "Maior TIR implícita", dir: 1 },
];
const MINIS = ["pl", "pvp", "roe", "margem_liquida", "margem_fcl", "fcf_yield", "dy", "tir_implicita", "nota_criterios"];
/* =====================================================================
   RETORNO TOTAL: ações com e sem reinvestimento de proventos contra CDI, IPCA + X% e Ibovespa
   ===================================================================== */
const RT_CORES = ["#33c47a", "#5b8def", "#e8a33d", "#c678dd", "#e06c75", "#56b6c2"];
const RT_BENCH = { ifix: ["IFIX", "#c9a227"], cdi: ["CDI", "#9aa3ad"], ipca4: ["IPCA + 4%", "#b08968"], ipca5: ["IPCA + 5%", "#d4a373"], ipca6: ["IPCA + 6%", "#e9c46a"], ibov: ["Ibovespa", "#7f8c99"], sp500: ["S&P 500", "#4fbf7a"] };
const RT_BENCH_BR = ["ifix", "cdi", "ipca4", "ipca5", "ipca6", "ibov"];
async function pgRetorno(app, q) {
  const sel = [...new Set((q.get("t") || "").split(",").map((x) => x.trim().toUpperCase()).filter((x) => D.univMap[x] || (D.fiiMap && D.fiiMap[x])))].slice(0, 6);
  const anos = q.get("p") || "5", modo = q.get("m") || "ambos";
  const VI = Math.max(1, +(q.get("v") || 1000)) || 1000;            // valor investido escolhido pelo usuário
  const eua = sel.length > 0 && sel.every(isStock);   // só stocks: tudo em dólar, contra o S&P 500
  const misto = sel.some(isStock) && !eua;
  const mo = eua ? "US$" : "R$";
  const bench = (q.get("b") ?? (eua ? "sp500" : "cdi,ipca6")).split(",").filter((x) => RT_BENCH[x] && (eua ? x === "sp500" : x !== "sp500"));
  const ir = (o) => {
    const st = { t: sel.join(","), p: anos, m: modo, b: bench.join(","), v: VI, ...o };
    location.hash = `#/retorno?t=${st.t}&p=${st.p}&m=${st.m}&b=${st.b}&v=${st.v}`;
  };
  app.innerHTML = `${trilha([["Retorno total"]])}<div class="cab-pagina"><div><h1>Retorno total</h1>
    <p>${eua ? "Quanto o valor investido virou em dólares, somando a variação do preço e os dividendos. Compare com o S&P 500 com dividendos reinvestidos." : "Quanto o valor investido virou, somando a variação do preço e os proventos. Compare com CDI, IPCA + juro real e Ibovespa."}</p></div></div>
  ${misto ? '<div class="aviso-info">Stocks americanas estão em dólar e ações da B3 em reais: para comparar, escolha só stocks (contra o S&P 500) ou só ativos da B3.</div>' : ""}
  <div class="aviso-rt"><b>Estimativa.</b> Cálculo próprio com preços e proventos brutos (JCP antes do IR de 15%), sem custos e impostos. Calculadoras que descontam IR ou usam outras datas chegam a números diferentes; use como referência de ordem de grandeza, não como extrato.</div>
  <div class="cartao rt-ctrl">
    <div class="linha"><div class="chips">${sel.map((t, i) => `<button class="chip ativo" data-rm="${t}"><i class="rt-cor" style="background:${RT_CORES[i]}"></i>${logo(t)}${t}<span class="x">✕</span></button>`).join("") || '<span class="muted">Escolha até 6 ações.</span>'}</div>
      <select id="rt-add"><option value="">Adicionar ação ou FII</option><optgroup label="Ações e BDRs">${D.univ.filter((a) => !sel.includes(a.ticker) && a.tipo !== "STOCK_US").map((a) => `<option value="${a.ticker}">${a.ticker} · ${esc(a.nome)}</option>`).join("")}</optgroup><optgroup label="Stocks (EUA, em US$)">${D.stocks.filter((x) => !sel.includes(x)).map((x) => `<option value="${x}">${x} · ${esc(A(x).nome)}</option>`).join("")}</optgroup><optgroup label="Fundos imobiliários">${(D.fiis || []).filter((f) => !sel.includes(f.ticker)).map((f) => `<option value="${f.ticker}">${f.ticker} · ${esc(f.nome)}</option>`).join("")}</optgroup></select></div>
    <div class="linha rt-opcoes">
      <label class="rt-valor">Valor investido <span class="rt-valor-campo">${mo} <input id="rt-valor" inputmode="decimal" value="${nf2.format(VI)}" aria-label="Valor investido"></span></label>
      <div class="abas" id="rt-per" style="margin:0">${[["1", "1 ano"], ["3", "3 anos"], ["5", "5 anos"], ["10", "10 anos"], ["15", "15 anos"], ["max", "Desde o início"]].map(([v, n]) => `<button data-v="${v}" class="${v === anos ? "ativo" : ""}">${n}</button>`).join("")}</div>
      <div class="abas" id="rt-modo" style="margin:0">${[["com", "Com reinvestimento"], ["sem", "Sem reinvestimento"], ["ambos", "Os dois"]].map(([v, n]) => `<button data-v="${v}" class="${v === modo ? "ativo" : ""}">${n}</button>`).join("")}</div>
      <div class="rt-bench">${Object.entries(RT_BENCH).filter(([k]) => eua ? k === "sp500" : k !== "sp500").map(([k, [n, c]]) => `<label><input type="checkbox" value="${k}" ${bench.includes(k) ? "checked" : ""}><i class="rt-cor" style="background:${c}"></i>${n}</label>`).join("")}</div>
    </div></div>
  <div id="rt-saida"><div class="carregando"><span></span>Carregando</div></div>`;
  $$("[data-rm]").forEach((b) => b.onclick = () => ir({ t: sel.filter((x) => x !== b.dataset.rm).join(",") }));
  $("#rt-add").onchange = (e) => { if (e.target.value && sel.length < 6) ir({ t: [...sel, e.target.value].join(",") }); };
  $$("#rt-per button").forEach((b) => b.onclick = () => ir({ p: b.dataset.v }));
  const lerValor = () => { const v = parseFloat($("#rt-valor").value.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".")); if (ok(v) && v > 0 && v !== VI) ir({ v: Math.round(v * 100) / 100 }); else $("#rt-valor").value = nf2.format(VI); };
  $("#rt-valor").onchange = lerValor;
  $("#rt-valor").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); lerValor(); } };
  $("#rt-valor").onfocus = (e) => e.target.select();
  $$("#rt-modo button").forEach((b) => b.onclick = () => ir({ m: b.dataset.v }));
  $$(".rt-bench input").forEach((c) => c.onchange = () => ir({ b: $$(".rt-bench input").filter((x) => x.checked).map((x) => x.value).join(",") }));
  if (!sel.length && !bench.length) { $("#rt-saida").innerHTML = '<div class="cartao"><p class="vazio">Escolha uma ação ou uma referência.</p></div>'; return; }

  const bm = D.cache.rtBench || (D.cache.rtBench = await j("data/retorno/_benchmarks.json", null));
  const series = await Promise.all(sel.map((t) => D.cache["rt" + t] ? D.cache["rt" + t] : j(`data/retorno/${t}.json`, null).then((x) => (D.cache["rt" + t] = x))));
  if (!bm) { $("#rt-saida").innerHTML = '<div class="cartao"><p class="vazio">Dados de retorno total indisponíveis no momento.</p></div>'; return; }
  const inicio = new Date(); inicio.setFullYear(inicio.getFullYear() - (anos === "max" ? 40 : +anos));
  let ini = inicio.toISOString().slice(0, 10);
  if (anos === "max") {   // desde o início: a partir do primeiro pregão do ativo mais novo escolhido, para comparar no mesmo período
    const ini0 = series.filter((x) => x && x.semanal && x.semanal.length).map((x) => x.semanal[0][0]).sort().pop();
    if (ini0) ini = ini0;
  }
  // FIIs: os rendimentos só são conhecidos a partir de "proventos_desde"; o período começa ali para todos compararem igual
  const limites = series.map((x, i) => x && x.inicio_limitado && x.semanal.length && x.semanal[0][0] >= ini ? [sel[i], x.semanal[0][0], x.proventos_desde] : null).filter(Boolean);
  let avisoIni = "";
  if (limites.length) {
    const mx = limites.reduce((m, l) => (l[1] > m[1] ? l : m));
    ini = mx[1];
    avisoIni = ` O período começa em ${dataBR(ini)}: o histórico de rendimentos de ${limites.map((l) => l[0] + " (desde " + l[2].split("-").reverse().join("/") + ")").join(", ")} não foi encontrado em fonte confiável para os anos anteriores.`;
  }
  // calendário semanal: sextas do Ibovespa no período
  const cal = ((eua ? bm.sp500 : bm.ibov) || []).map(([d]) => d).filter((d) => d >= ini);
  if (cal.length < 2) { $("#rt-saida").innerHTML = '<div class="cartao"><p class="vazio">Sem dados para o período.</p></div>'; return; }
  const ultimo = (lista, d, k) => { let lo = 0, hi = lista.length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (lista[m][0] <= d) { r = lista[m]; lo = m + 1; } else hi = m - 1; } return r; };
  // taxa mensal com composição por fração do mês; meses sem dado usam a última taxa publicada
  const indiceMensal = (lista, extra = 0) => {
    const mapa = Object.fromEntries(lista), ultimaTaxa = lista[lista.length - 1][1];
    return (d0, d1) => {
      let f = 1, a = new Date(d0 + "T12:00:00"); const b = new Date(d1 + "T12:00:00");
      while (a < b) {
        const y = a.getFullYear(), m = a.getMonth(), fimMes = new Date(y, m + 1, 1, 12), ate = fimMes < b ? fimMes : b;
        const dias = new Date(y, m + 1, 0).getDate(), frac = (ate - a) / 864e5 / dias;
        const r = mapa[`${y}-${String(m + 1).padStart(2, "0")}`] ?? ultimaTaxa;
        f *= Math.pow((1 + r) * Math.pow(1 + extra, 1 / 12), frac);
        a = ate;
      }
      return f;
    };
  };
  const dsets = [], linhasTab = [];
  const anual = (v, d0, d1) => { const anosP = (new Date(d1) - new Date(d0)) / (365.25 * 864e5); return anosP > 0.9 ? Math.pow(v / VI, 1 / anosP) - 1 : null; };
  const addLinha = (nome, corL, vals, extra = {}) => {
    const idx = vals.findIndex(ok); if (idx < 0) return;
    const fim = vals[vals.length - 1];
    dsets.push({ label: nome, data: vals, borderColor: corL, backgroundColor: corL, borderWidth: extra.borderWidth || 2, borderDash: extra.borderDash || [], pointRadius: 0, tension: 0.1, spanGaps: true });
    linhasTab.push({ nome, cor: corL, fim, desde: cal[idx], total: fim / VI - 1, aa: anual(fim, cal[idx], cal[cal.length - 1]), tracej: !!extra.borderDash });
  };
  sel.forEach((t, i) => {
    const s = series[i] && series[i].semanal;
    if (!s || !s.length) return;
    const pos = s.filter((x) => x[0] >= ini);
    if (!pos.length) return;
    const p0 = pos[0];
    let acum = 0, k = s.indexOf(p0);
    const com = [], sem = [];
    for (const d of cal) {
      if (d < p0[0]) { com.push(null); sem.push(null); continue; }
      while (k + 1 < s.length && s[k + 1][0] <= d) { k++; acum += s[k][3] || 0; }
      const x = s[k];
      com.push(VI * x[2] / p0[2]);
      sem.push(VI * (x[1] + acum) / p0[1]);
    }
    if (modo !== "sem") addLinha(modo === "ambos" ? `${t} com reinvestimento` : t, RT_CORES[i], com);
    if (modo !== "com") addLinha(modo === "ambos" ? `${t} sem reinvestimento` : t, RT_CORES[i], sem, { borderDash: modo === "ambos" ? [6, 4] : [], borderWidth: modo === "ambos" ? 1.6 : 2 });
  });
  const d0 = cal[0];
  if (bench.includes("cdi")) { const f = indiceMensal(bm.cdi); addLinha("CDI", RT_BENCH.cdi[1], cal.map((d) => VI * f(d0, d)), { borderWidth: 1.6 }); }
  for (const [k, x] of [["ipca4", 0.04], ["ipca5", 0.05], ["ipca6", 0.06]]) if (bench.includes(k)) { const f = indiceMensal(bm.ipca, x); addLinha(RT_BENCH[k][0], RT_BENCH[k][1], cal.map((d) => VI * f(d0, d)), { borderWidth: 1.6 }); }
  if (bench.includes("ifix") && (bm.ifix || []).length) { const b0 = ultimo(bm.ifix, d0); if (b0) addLinha("IFIX (com rendimentos)", RT_BENCH.ifix[1], cal.map((d) => { const x = ultimo(bm.ifix, d); return x ? VI * x[1] / b0[1] : null; }), { borderWidth: 1.6 }); }
  if (bench.includes("sp500") && (bm.sp500 || []).length) { const b0 = ultimo(bm.sp500, d0); if (b0) addLinha("S&P 500 (com dividendos)", RT_BENCH.sp500[1], cal.map((d) => { const x = ultimo(bm.sp500, d); return x ? VI * x[1] / b0[1] : null; }), { borderWidth: 1.6 }); }
  if (bench.includes("ibov")) { const b0 = ultimo(bm.ibov, d0)[1]; addLinha("Ibovespa (só pontos)", RT_BENCH.ibov[1], cal.map((d) => VI * ultimo(bm.ibov, d)[1] / b0), { borderWidth: 1.6 }); }

  const o = optGraf({ legenda: true });
  o.plugins.tooltip.callbacks.label = (ctx) => `${ctx.dataset.label}: ${mo} ${ok(ctx.parsed.y) ? nf2.format(ctx.parsed.y) : "n/d"}`;
  o.plugins.tooltip.itemSort = (a, b) => (b.parsed.y || 0) - (a.parsed.y || 0);
  linhasTab.sort((a, b) => b.fim - a.fim);
  $("#rt-saida").innerHTML = `<div class="cartao"><div class="grafico alto"><canvas id="g-rt"></canvas></div>
    <p class="sub" style="margin-top:8px">Valor de ${mo} ${nf2.format(VI)} investidos em ${dataBR(d0)}, semana a semana. ${modo === "ambos" ? "Linha cheia: proventos reinvestidos na própria ação. Linha tracejada: proventos guardados em dinheiro, sem render." : modo === "com" ? "Proventos reinvestidos na própria ação na data ex." : "Proventos guardados em dinheiro, sem render."}${avisoIni}</p></div>
  <div class="cartao" style="margin-top:16px"><div class="cartao-cab"><h3>Resultado no período</h3><button class="btn peq" id="rt-xls">Baixar Excel</button></div>
    <div class="tabela-wrap"><table class="resp"><thead><tr><th>Investimento</th><th class="n">Valor final</th><th class="n">Retorno no período</th><th class="n">Retorno ao ano</th></tr></thead><tbody>
    ${linhasTab.map((l) => `<tr><td data-label="Investimento"><i class="rt-cor${l.tracej ? " tracej" : ""}" style="background:${l.cor}"></i>${esc(l.nome)}${l.desde !== d0 ? ` <span class="muted">desde ${dataBR(l.desde)}</span>` : ""}</td><td class="n" data-label="Valor final"><b>${mo} ${nf2.format(l.fim)}</b></td><td class="n" data-label="Retorno no período">${varHtml(l.total)}</td><td class="n" data-label="Retorno ao ano">${ok(l.aa) ? varHtml(l.aa) : '<span class="muted">menos de 1 ano</span>'}</td></tr>`).join("")}
    </tbody></table></div>
    ${eua ? `<p class="sub" style="margin-top:10px">Fontes: preços e dividendos das stocks pelo Yahoo Finance (bolsa americana, em US$), pela data ex, com dividendos brutos (antes do imposto retido nos EUA); S&P 500 com dividendos reinvestidos (S&P 500 Total Return). Sem custos, impostos e câmbio. Rentabilidade passada não garante rentabilidade futura.</p>` : `<p class="sub" style="margin-top:10px">Fontes: preços e proventos da B3 via Yahoo Finance, pela data ex, com proventos brutos (JCP antes do IR de 15%); calculadoras que descontam IR ou usam outras datas de início e fim chegam a números diferentes; CDI e IPCA mensais do Banco Central (séries 4391 e 433); IFIX diário oficial da B3 (índice de retorno total, já considera os rendimentos), com o último mês publicado repetido até sair o próximo. FIIs: cotações da série histórica oficial da B3 (COTAHIST) e do Yahoo, ajustadas por desdobramentos; rendimentos cruzados mês a mês entre os avisos oficiais (FundosNet), as tabelas de rentabilidade dos administradores (FundosNet), o Investidor10 e o informe mensal da CVM, porque o Yahoo não tem os rendimentos dos fundos antes de 2022. Não inclui o valor de direitos de subscrição em novas emissões de cotas. Sem custos, impostos e taxas. Rentabilidade passada não garante rentabilidade futura.</p>`}</div>`;
  charts.push(new Chart($("#g-rt"), { type: "line", data: { labels: cal.map(dataBR), datasets: dsets }, options: o }));
  $("#rt-xls").onclick = () => baixarExcel(`retorno_total_${anos}_anos`, [{ nome: "Retorno total", cab: ["Investimento", "Desde", `Valor final de ${mo} ${nf2.format(VI)} (${mo})`, "Retorno no período (%)", "Retorno ao ano (%)"], linhas: linhasTab.map((l) => [l.nome, dataBR(l.desde), +l.fim.toFixed(2), +(l.total * 100).toFixed(2), ok(l.aa) ? +(l.aa * 100).toFixed(2) : null]) }]);
}
/* =====================================================================
   FUNDOS IMOBILIÁRIOS
   ===================================================================== */
const TIPO_FUNDO = { fii: "FII", fiagro: "Fiagro", infra: "FI-Infra" };
/* ---------------- Empresas saudáveis: caixa líquido (mais caixa que dívida), com filtros opcionais de lucro, retorno e qualidade */
/* nota da aba Saudáveis: posição relativa (0 a 1) em três indicadores dentro da lista mostrada, média x 10 */
const NOTA_SAUDE = {};
function notaSaude(l) {
  const pos = (vals, maior) => {
    const ok_ = l.filter((t) => vals(t) !== null);
    const ord = ok_.map((t) => vals(t)).sort((a, b) => maior ? a - b : b - a);
    const r = {};
    ok_.forEach((t) => { const v = vals(t); const n = ord.length; r[t] = n > 1 ? (ord.indexOf(v) + ord.lastIndexOf(v)) / 2 / (n - 1) : 1; });
    return r;
  };
  const cx = pos((t) => ok(val(t, "caixa_liq_vm")) ? val(t, "caixa_liq_vm") : null, true);
  const roe = pos((t) => ok(val(t, "roe")) ? val(t, "roe") : null, true);
  const pl = pos((t) => ok(val(t, "pl")) && val(t, "pl") > 0 ? val(t, "pl") : null, false);
  const fcf = pos((t) => ok(val(t, "fcf_yield")) && val(t, "fcf_yield") > 0 ? val(t, "fcf_yield") : null, true);
  l.forEach((t) => { NOTA_SAUDE[t] = Math.round(((cx[t] || 0) + (roe[t] || 0) + (pl[t] || 0) + (fcf[t] || 0)) / 4 * 100) / 10; });
}
const FILTROS_SAUDE = [
  ["lucro", "Lucro nos últimos 12 meses", (t) => ok(val(t, "margem_liquida")) && val(t, "margem_liquida") > 0],
  ["roic", "ROIC acima de 10%", (t) => ok(val(t, "roic")) && val(t, "roic") > 0.10],
  ["qualidade", "Qualidade contábil 6 ou mais", (t) => ok(val(t, "piotroski")) && val(t, "piotroski") >= 6],
  ["fcf", "Fluxo de caixa livre positivo", (t) => ok(val(t, "fcl")) && val(t, "fcl") > 0],
  ["dividendos", "Paga dividendos", (t) => ok(val(t, "dy")) && val(t, "dy") > 0],
  ["liquidez", "Liquidez corrente acima de 1,5", (t) => ok(val(t, "liquidez_corrente")) && val(t, "liquidez_corrente") > 1.5],
];
function pgSaudaveis(app, q) {
  const seg = ["ACAO_BR", "BDR", "STOCK"].includes(q.get("seg")) ? q.get("seg") : "ACAO_BR";
  const ativos = new Set((q.has("f") ? q.get("f") : "lucro").split(",").filter((k) => FILTROS_SAUDE.some(([x]) => x === k)));
  const universo = seg === "STOCK" ? D.stocks : seg === "BDR" ? D.tickers.filter((t) => !emAcoes(t)) : D.tickers.filter(emAcoes);
  const base = universo.filter((t) => !isFin(t) && !semValuation(t) && ok(val(t, "caixa_liquido")) && val(t, "caixa_liquido") > 0);
  const l = base.filter((t) => FILTROS_SAUDE.every(([k, , f]) => !ativos.has(k) || f(t)));
  notaSaude(l);
  l.sort((a, b) => NOTA_SAUDE[b] - NOTA_SAUDE[a] || (val(b, "caixa_liq_vm") ?? -9) - (val(a, "caixa_liq_vm") ?? -9));
  const url = (o) => { const x = { seg, f: [...ativos].join(","), ...o }; return `#/saudaveis?seg=${x.seg}&f=${x.f}`; };
  const cols = ["nota_saude", "setor_micro", "valor_mercado_brl", "caixa_liquido", "caixa_liq_vm", "roe", "pl", "fcl", "fcf_yield", "margem_liquida", "dy", "liquidez_corrente"];
  app.innerHTML = `${trilha([["Empresas saudáveis"]])}<div class="cab-pagina"><div><h1>Empresas saudáveis</h1>
    <p>Empresas com <b>caixa líquido</b>: têm mais dinheiro em caixa do que dívida. São as que menos dependem de crédito e tendem a atravessar melhor períodos de juros altos e crise. Bancos e seguradoras ficam de fora, porque dívida tem outro significado para eles.</p></div>${pilulasData()}</div>
    <div class="chips" style="margin-bottom:14px">${[["ACAO_BR", "Ações"], ["BDR", "BDRs"], ["STOCK", "Stocks"]].map(([k, n]) => `<a class="chip${seg === k ? " ativo" : ""}" href="${url({ seg: k })}">${n}</a>`).join("")}</div>
    <div class="linha fii-classe" style="gap:12px;margin-bottom:14px">${FILTROS_SAUDE.map(([k, n]) => `<label class="chk"><input type="checkbox" data-fs="${k}"${ativos.has(k) ? " checked" : ""}> ${n}</label>`).join("")}</div>
    <div class="cartao"><div class="linha" style="justify-content:space-between;margin-bottom:10px"><b>${l.length} empresa${l.length === 1 ? "" : "s"}</b><span class="sub">de ${base.length} com caixa líquido. Clique no cabeçalho para ordenar.</span></div>
    ${tabela(l, cols)}
    <p class="sub" style="margin-top:10px">Lista por critérios objetivos dos últimos balanços; não é recomendação de compra. Caixa líquido = caixa e aplicações menos dívida bruta. Ordem inicial pela nota de 0 a 10, que compara as empresas da lista em quatro indicadores: caixa líquido em relação ao valor de mercado, ROE e FCF yield (fluxo de caixa livre de 12 meses sobre o valor de mercado), em que maior é melhor, e P/L, em que menor é melhor. Prejuízo ou caixa livre negativo ficam com zero no item.</p></div>`;
  ligarLinhas(app);
  $$("[data-fs]").forEach((c) => c.onchange = () => { location.hash = url({ f: $$("[data-fs]").filter((x) => x.checked).map((x) => x.dataset.fs).join(",") }); });
}
/* ---------------- Próximo superciclo: temas de uma lista publicada por um investidor no X (dez/2026) */
/* Ondas de tecnologia: temas de uma lista publicada por um investidor no X (dez/2026), enviada pelo usuário em 03/12/2026 */
const SUPERCICLO = [
  ["Robôs humanoides", "Robôs com forma humana movidos por IA", "#4a6fa5", ["TSLA", "SYM", "SERV", "FIG", "RBLX", "OUST", "MOG-A", "MP"],
    "Robôs com forma humana para fábricas, armazéns e casas, comandados por modelos de IA, além de empresas de automação, de simulação e de componentes ligadas ao tema, como sensores de visão 3D, controle de movimento e ímãs de terras raras para motores. O setor ainda está em testes e primeiros pilotos.", "Ouster (OUST), Moog (MOG-A) e MP Materials (MP) foram incluídas pelo site e não constam da lista original. São fornecedoras de componentes e materiais ligados ao tema; a presença aqui não indica receita relevante com robôs humanoides."],
  ["Baterias de estado sólido", "A próxima geração de baterias", "#2c7f8a", ["QS", "SLDP", "ENVX", "MVST", "TE"],
    "Baterias com eletrólito sólido no lugar do líquido, que prometem mais autonomia, recarga mais rápida e mais segurança para carros elétricos. A maioria dessas empresas ainda não produz em escala comercial.", "A lista original cita FREY (FREYR Battery), que hoje se chama T1 Energy (TE)."],
  ["Renascimento nuclear", "Reatores novos e usinas existentes", "#7a5bb5", ["SMR", "OKLO", "CEG", "VST", "BWXT"],
    "Reatores pequenos e modulares em desenvolvimento, donas de usinas nucleares e fornecedoras de componentes e combustível. A demanda de energia dos data centers reabriu o interesse pela nuclear.", ""],
  ["Computação quântica na prática", "Computadores quânticos", "#5a5fc0", ["IONQ", "RGTI", "QBTS", "QUBT", "ARQQ"],
    "Computadores que usam efeitos da física quântica para resolver certos problemas muito mais rápido que os computadores comuns, e empresas de criptografia preparadas para eles. A receita do setor ainda é pequena e os prejuízos são grandes.", ""],
  ["eVTOL de baixa altitude", "Táxis aéreos elétricos", "#b07a2a", ["JOBY", "ACHR", "EH", "EVTL"],
    "Aeronaves elétricas de pouso e decolagem vertical, pensadas como táxis aéreos em cidades. Dependem da certificação das autoridades de aviação para começar a operar comercialmente.", "A lista original cita também LILM (Lilium), que não consta mais no cadastro de empresas da SEC e por isso não está no site."],
  ["Internet espacial", "Satélites e lançamentos", "#3b6fb6", ["ASTS", "RKLB", "LUNR", "PL", "BKSY"],
    "Satélites de órbita baixa para internet e celular, observação da Terra por imagens e empresas de foguetes e missões à Lua.", ""],
  ["Edição genética", "Terapias que corrigem genes", "#a8455e", ["CRSP", "NTLA", "BEAM", "EDIT", "SANA"],
    "Tratamentos que alteram ou corrigem genes com técnicas como CRISPR, para doenças hereditárias e câncer. A maior parte dos tratamentos ainda está em testes clínicos.", ""],
  ["Estágio final da aplicação de IA", "Software de IA para empresas", "#2f8f63", ["PLTR", "SOUN", "AI", "PATH", "UPST"],
    "Empresas de software que vendem aplicações de IA prontas para empresas e governos: análise de dados, assistentes de voz, automação de tarefas e concessão de crédito.", ""],
];
const ENERGIA_IA = [
  ["Geração de energia e concessionárias", "Fornecimento de eletricidade", "#3b6fb6", ["VST", "CEG", "TLN", "NRG", "NEE", "ETR"],
    "Quem produz e entrega a eletricidade da rede: donas de usinas (gás, nuclear, carvão e renováveis) e concessionárias reguladas. Data centers de IA consomem tanto quanto cidades, e essas empresas fecham contratos longos de fornecimento com as grandes de tecnologia."],
  ["Energia no local e células a combustível", "Energia gerada no próprio data center", "#2f8f63", ["BE", "GEV", "CAT", "CMI"],
    "Equipamentos para gerar energia dentro ou ao lado do data center, sem esperar a ligação com a rede: turbinas a gás, geradores a diesel e a gás e células a combustível. Servem como fonte principal ou como reserva."],
  ["Gás natural e gasodutos", "Combustível e transporte", "#b07a2a", ["WMB", "KMI", "ET", "EQT"],
    "Produtoras de gás natural e donas de gasodutos. O gás é a principal fonte das novas usinas que atendem data centers nos EUA; gasodutos ganham tarifas em contratos longos, pouco dependentes do preço do gás."],
  ["Nuclear e urânio", "Energia firme e combustível", "#7a5bb5", ["OKLO", "SMR", "CCJ", "LEU", "UEC"],
    "Reatores nucleares pequenos e modulares em desenvolvimento, mineradoras de urânio e fornecedoras de combustível enriquecido. A nuclear gera energia constante e sem carbono, mas os reatores novos ainda dependem de licenças e de provar a tecnologia."],
  ["Solar e armazenamento de energia", "Renováveis e baterias", "#2c7f8a", ["TE", "FSLR", "FLNC", "EOSE"],
    "Fabricantes de painéis solares e de sistemas de baterias. A solar é a fonte mais rápida de instalar; as baterias guardam a energia para quando o sol não brilha e estabilizam a rede diante dos picos de consumo."],
  ["Infraestrutura elétrica e resfriamento", "Distribuição de energia e controle de calor", "#a8455e", ["FPS", "ETN", "VRT", "PWR", "HUBB", "MOD"],
    "Transformadores, painéis, cabos e obras de rede que levam a energia até os servidores, além dos sistemas que retiram o calor dos chips. Chips de IA esquentam mais e exigem resfriamento mais potente, inclusive com líquido."],
  ["Data centers e nuvem de IA", "Capacidade de computação com energia garantida", "#2d6b52", ["IREN", "CIFR", "WULF", "APLD", "CORZ", "NBIS", "CRWV", "HUT", "GLXY"],
    "Empresas que constroem ou alugam data centers para IA. Muitas eram mineradoras de bitcoin e aproveitam a energia que já tinham contratada; o recurso escasso hoje é energia disponível, não terreno."],
];
const SUPER_GRUPOS = [
  ["energia", "Energia para IA", "A infraestrutura de energia por trás da inteligência artificial, em sete camadas, da geração de eletricidade até o data center. Segue uma lista de estudo publicada no X em dezembro de 2026; as empresas são exemplos de cada classe, não fornecedoras confirmadas de projetos de IA.", "Camada", () => ENERGIA_IA.map(([a, b, c, d, e]) => [a, b, c, d, e, ""])],
  ["tecnologia", "Ondas de tecnologia", "Oito temas de tecnologia que um investidor apontou, numa publicação no X em dezembro de 2026, como candidatos ao próximo grande ciclo de alta, com exemplos de empresas em cada um. Inclusões feitas pelo site estão indicadas em nota.", "Onda", () => SUPERCICLO],
];
function pgSuperciclo(app) {
  const cols = ["setor_micro", "valor_mercado_brl", "preco", "var_ano", "var_12m", "pl", "psr", "margem_bruta", "margem_liquida", "divliq_ebitda"];
  const bdrDe = {};
  Object.values(D.univMap).forEach((a) => { if (a.tipo && a.tipo.startsWith("BDR") && a.ticker_exterior) bdrDe[a.ticker_exterior] = a.ticker; });
  const pilula = (t) => { const v = val(t, "var_12m"); return `<a class="sc-pil" href="#/ativo/${t}" data-t="${t}" aria-label="${esc(A(t).nome)}${bdrDe[t] ? ", BDR " + bdrDe[t] : ""}">${logo(t)}<b>${t}</b>${ok(v) ? `<small class="${sinal(v)}">${v > 0 ? "+" : ""}${nf0.format(v * 100)}%</small>` : ""}${bdrDe[t] ? `<i class="sc-pil-bdr">BDR</i>` : ""}</a>`; };
  const bloco = (g, [tit, sub, corC, l, txt, nota], i) => {
    const ts = l.filter((t) => D.univMap[t]);
    return `<section class="sc-camada" style="--sc:${corC}" data-g="${g}">
      <div class="sc-linha">
        <div class="sc-esq"><span class="sc-num">${i + 1}</span><div><h3>${esc(tit)}</h3><span class="sc-sub">${esc(sub)}</span></div></div>
        <div class="sc-pils">${ts.map(pilula).join("")}</div>
      </div>
      <div class="sc-rodape"><p class="sc-txt">${esc(txt)}</p><button class="sc-exp" aria-expanded="false"><span>Expandir</span><i class="seta"></i></button></div>
      <div class="sc-det" hidden>${tabela([...ts].sort((x, y) => (ok(val(y, "valor_mercado_brl")) ? val(y, "valor_mercado_brl") : -1) - (ok(val(x, "valor_mercado_brl")) ? val(x, "valor_mercado_brl") : -1)), cols)}${nota ? `<p class="sub" style="margin-top:8px">${esc(nota)}</p>` : ""}</div>
    </section>`;
  };
  app.innerHTML = `${trilha([["Próximos superciclos"]])}<div class="cab-pagina"><div><h1>Próximos superciclos</h1>
    <p>Temas que podem puxar um ciclo longo de investimento, com as empresas de cada classe. Clique em Expandir para ver os números de cada empresa.</p></div>${pilulasData()}</div>
    ${SUPER_GRUPOS.map(([g, tit, intro, rot, itens]) => `<div class="sc-grupo">
      <div class="sc-grupo-cab"><div><h2>${esc(tit)}</h2><p class="sub">${esc(intro)}</p></div><button class="btn-contorno sc-todas" data-g="${g}">Expandir todas</button></div>
      ${itens().map((x, i) => bloco(g, x, i)).join("")}</div>`).join("")}
    <p class="sub">Listas de terceiros, reproduzidas como tema de estudo. Não é recomendação de compra ou venda. Muitas dessas empresas ainda dão prejuízo e dependem de captar dinheiro; os preços costumam oscilar muito. A variação nas etiquetas é a dos últimos 12 meses.</p>`;
  ligarLinhas(app);
  const abrir = (sec, sim) => { const b = $(".sc-exp", sec); $(".sc-det", sec).hidden = !sim; sec.classList.toggle("aberta", sim); b.setAttribute("aria-expanded", sim); $("span", b).textContent = sim ? "Ocultar" : "Expandir"; };
  $$(".sc-camada", app).forEach((sec) => { $(".sc-exp", sec).onclick = () => abrir(sec, $(".sc-det", sec).hidden); });
  $$(".sc-todas", app).forEach((b) => b.onclick = () => {
    const secs = $$(`.sc-camada[data-g="${b.dataset.g}"]`, app), sim = secs.some((x) => $(".sc-det", x).hidden);
    secs.forEach((x) => abrir(x, sim)); b.textContent = sim ? "Ocultar todas" : "Expandir todas";
  });
  // quadro ao passar o mouse na etiqueta: o Sobre resumido e a vantagem competitiva (só em telas com mouse)
  if (!matchMedia("(hover: hover)").matches) return;
  const pop = document.createElement("div");
  pop.className = "sc-pop"; pop.hidden = true; app.appendChild(pop);
  let atual = null, timer = 0;
  const posicionar = (el) => {
    const b = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(b.left + b.width / 2 - w / 2, innerWidth - w - 8)) + "px";
    pop.style.top = (b.bottom + 10 + h > innerHeight && b.top - h - 10 > 0 ? b.top - h - 10 : b.bottom + 10) + "px";
  };
  const montar = (t, pf) => {
    const a = A(t), dif = (pf && pf.diferencial) || {}, vant = dif.vantagem || {}, sd = (pf && pf.saude) || {};
    const corVant = { "forte": "pos", "moderada": "aten", "fraca": "neg", "nenhuma clara": "neg" }[vant.nivel] || "";
    const rotVant = { "forte": "Vantagem competitiva forte", "moderada": "Vantagem competitiva moderada", "fraca": "Vantagem competitiva fraca", "nenhuma clara": "Sem vantagem competitiva clara" }[vant.nivel] || "";
    const corSaude = { "lucrativa": "pos", "lucro recente": "pos", "prejuízo com caixa": "aten", "prejuízo e queima de caixa": "neg" }[sd.situacao] || "";
    return `<div class="sc-pop-cab">${logo(t)}<div><b>${t}</b>${bdrDe[t] ? ` <span class="sub">· BDR ${bdrDe[t]}</span>` : ""}<small>${esc(a.nome)}${a.setor_micro ? ` · ${esc(a.setor_micro)}` : ""}</small></div></div>
      ${pf ? `<h5>Sobre</h5><p>${esc(pf.resumo || "")}</p>
      ${vant.nivel ? `<h5>Vantagem competitiva</h5><span class="badge saude ${corVant}">${esc(rotVant)}</span>${vant.resumo ? `<p>${esc(vant.resumo)}</p>` : ""}` : ""}
      ${sd.situacao ? `<h5>Saúde financeira</h5><span class="badge saude ${corSaude}">${esc(sd.situacao[0].toUpperCase() + sd.situacao.slice(1))}</span>` : ""}` : `<p class="sub">Texto Sobre ainda não preparado para esta empresa.</p>`}
      <p class="sc-pop-rod">Clique para abrir a página completa</p>`;
  };
  const cache = {};
  const perfil = (t) => cache[t] || (cache[t] = j(`data/perfis/${t}.json`, null));
  [...$$(".sc-pil", app), ...$$(".sc-det tr[data-t] > td:first-child", app)].forEach((el) => {   // etiquetas e a coluna Empresa da tabela expandida
    el.addEventListener("mouseenter", () => {
      clearTimeout(timer); atual = el;
      timer = setTimeout(async () => {
        const t = el.closest("[data-t]").dataset.t, pf = await perfil(t);
        if (atual !== el) return;
        pop.style.setProperty("--sc", getComputedStyle(el).getPropertyValue("--sc"));
        pop.innerHTML = montar(t, pf); pop.hidden = false; posicionar(el);
      }, 120);
    });
    el.addEventListener("mouseleave", () => { clearTimeout(timer); atual = null; pop.hidden = true; });
  });
  addEventListener("scroll", () => { pop.hidden = true; atual = null; }, { passive: true });
}
/* ---------------- Para estudar: lista pessoal de teses (ações, BDRs, FIIs e stocks), guardada no navegador */
const estudarLer = () => lsGet("para_estudar", []);
const estudarGravar = (l) => { lsSet("para_estudar", l); contarEstudar(); };
const naLista = (t) => estudarLer().some((x) => x.t === t);
function contarEstudar() { const el = document.getElementById("n-estudar"); if (el) { const n = estudarLer().length; el.textContent = n ? n : ""; el.style.display = n ? "" : "none"; } }
function btnEstudar(t, k) {
  const tem = naLista(t);
  return `<button type="button" class="btn peq btn-estudar${tem ? " na-lista" : ""}" data-estudar="${t}" data-k="${k}" title="${tem ? "Tirar da lista Para estudar" : "Guardar na lista Para estudar"}">${tem ? "✓ Na lista Para estudar" : "☆ Para estudar"}</button>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-estudar]");
  if (!b) return;
  e.preventDefault();
  const t = b.dataset.estudar, l = estudarLer();
  const i = l.findIndex((x) => x.t === t);
  if (i >= 0) l.splice(i, 1); else l.push({ t, k: b.dataset.k, em: new Date().toISOString().slice(0, 10), nota: "" });
  estudarGravar(l);
  if (rota().r === "estudar") { pgEstudar($("#app")); return; }
  b.outerHTML = btnEstudar(t, b.dataset.k);
});
function grupoEstudar(x) {
  if (x.k === "fii") return "fiis";
  if (!D.univMap[x.t]) return null;
  return isStock(x.t) ? "stocks" : emAcoes(x.t) ? "acoes" : "bdrs";
}
function pgEstudar(app) {
  const l = estudarLer();
  const GR = [["acoes", "Ações"], ["bdrs", "BDRs"], ["fiis", "Fundos imobiliários"], ["stocks", "Stocks"]];
  const linha = (x) => {
    const fii = x.k === "fii", f = fii ? D.fiiMap[x.t] || {} : null, a = fii ? null : A(x.t);
    const nome = fii ? f.nome || "" : a.nome;
    const pm = fii ? "R$" : moedaPreco(x.t);
    const p = fii ? fiiPreco(x.t, f.preco) : (D.prices[x.t] || {}).preco;
    const v12 = fii ? f.var_12m : (D.prices[x.t] || {}).var_12m;
    const link = fii ? `#/fii/${x.t}` : `#/ativo/${x.t}`;
    return `<div class="est-item" data-t="${x.t}">
      <div class="est-id"><a href="${link}">${logo(x.t, "p")}</a><div><a href="${link}"><b>${x.t}</b></a><small>${esc(nome)}</small></div></div>
      <div class="est-px"><b>${ok(p) ? `${pm} ${nf2.format(p)}` : ND}</b><small>12 meses ${varHtml(v12)}</small></div>
      <textarea class="est-nota" data-nota="${x.t}" rows="2" placeholder="Sua tese, dúvidas, o que falta conferir...">${esc(x.nota || "")}</textarea>
      <div class="est-acoes"><small>desde ${dataBR(x.em)}</small><button type="button" class="btn peq" data-estudar="${x.t}" data-k="${x.k}">Tirar da lista</button></div>
    </div>`;
  };
  const blocos = GR.map(([g, n]) => {
    const it = l.filter((x) => grupoEstudar(x) === g);
    return it.length ? `<div class="cartao est-grupo"><h2>${n} <span class="badge">${it.length}</span></h2>${it.map(linha).join("")}</div>` : "";
  }).join("");
  app.innerHTML = `${trilha([["Para estudar"]])}<div class="cab-pagina"><div><h1>Para estudar</h1>
    <p>Sua lista de teses em estudo, separada do resto da plataforma. Para incluir um ativo, abra a página dele e clique em <b>☆ Para estudar</b>. As anotações ficam salvas neste navegador.</p></div></div>
    ${l.length ? blocos : `<div class="cartao"><p>A lista está vazia. Abra uma ação, BDR, FII ou stock e clique em <b>☆ Para estudar</b> ao lado do nome.</p></div>`}
    <div class="cartao"><h3>Levar a lista para outro aparelho</h3><p class="sub">A lista fica guardada só neste navegador. Para usar no celular ou em outro computador, copie aqui e cole lá.</p>
      <div class="linha" style="gap:8px;margin-top:8px"><button type="button" class="btn peq" id="est-copiar">Copiar lista</button><button type="button" class="btn peq" id="est-colar">Colar lista copiada</button></div></div>`;
  $$("[data-nota]").forEach((ta) => ta.oninput = () => { const l2 = estudarLer(); const x = l2.find((y) => y.t === ta.dataset.nota); if (x) { x.nota = ta.value; lsSet("para_estudar", l2); } });
  $("#est-copiar").onclick = async () => { const txt = JSON.stringify(estudarLer()); try { await navigator.clipboard.writeText(txt); alert("Lista copiada. Cole no outro aparelho em Para estudar > Colar lista copiada."); } catch (e) { prompt("Copie o texto abaixo:", txt); } };
  $("#est-colar").onclick = () => {
    const txt = prompt("Cole aqui a lista copiada do outro aparelho:");
    if (!txt) return;
    try {
      const novo = JSON.parse(txt);
      if (!Array.isArray(novo)) throw new Error();
      const l2 = estudarLer();
      novo.filter((x) => x && x.t).forEach((x) => { const y = l2.find((z) => z.t === x.t); if (y) { if (x.nota && !y.nota) y.nota = x.nota; } else l2.push({ t: x.t, k: x.k === "fii" ? "fii" : "ativo", em: x.em || new Date().toISOString().slice(0, 10), nota: x.nota || "" }); });
      estudarGravar(l2); pgEstudar(app);
    } catch (e) { alert("Não reconheci o texto colado. Copie de novo no outro aparelho."); }
  };
}
// tijolo: fundos donos de imóveis ou ativos reais; papel: fundos de crédito (CRI, CRA, debêntures). Híbridos e fundos de fundos ficam fora das duas classes.
const SETORES_TIJOLO = new Set(["Logística", "Lajes corporativas", "Shoppings", "Renda urbana", "Tijolo multissetorial", "Agro", "Energia", "Desenvolvimento"]);
function classeFii(f) {
  const tp = f.tipo || "fii";
  if (tp === "fiagro" || tp === "infra" || /receb/i.test(f.setor || "")) return "papel";
  if (SETORES_TIJOLO.has(f.setor)) return "tijolo";
  return null;
}
function pgFiis(app, q) {
  const tipo = (q && q.get && q.get("tipo")) || "todos", setor = (q && q.get && q.get("setor")) || "", ordem = FII_METRICAS[(q && q.get && q.get("ordem")) || ""] ? q.get("ordem") : "pl";
  const classes = new Set(((q && q.get && q.get("classe")) || "").split(",").filter((c) => c === "tijolo" || c === "papel"));
  const todos = D.fiis || [];
  const M = FII_METRICAS[ordem];
  const l = todos.filter((f) => (tipo === "todos" || (f.tipo || "fii") === tipo) && (!setor || f.setor === setor) && (!classes.size || classes.has(classeFii(f))))
    .sort((a, b) => { const va = M.v(a), vb = M.v(b); if (!ok(va)) return 1; if (!ok(vb)) return -1; return M.dir > 0 ? vb - va : va - vb; });
  const url = (o) => { const p = new URLSearchParams(); const x = { tipo, setor, ordem, classe: [...classes].join(","), ...o }; if (x.tipo && x.tipo !== "todos") p.set("tipo", x.tipo); if (x.setor) p.set("setor", x.setor); if (x.classe) p.set("classe", x.classe); if (x.ordem && x.ordem !== "pl") p.set("ordem", x.ordem); const s0 = p.toString(); return "#/fiis" + (s0 ? "?" + s0 : ""); };
  const qtdClasse = (c) => todos.filter((f) => (tipo === "todos" || (f.tipo || "fii") === tipo) && classeFii(f) === c).length;
  const setores = [...new Set(todos.map((f) => f.setor).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const qtd = (k) => todos.filter((f) => (f.tipo || "fii") === k).length;
  app.innerHTML = `${trilha([["Fundos imobiliários"]])}<div class="cab-pagina"><div><h1>Fundos imobiliários</h1>
    <p>FIIs, Fiagros e FI-Infra listados na B3: rendimentos, patrimônio e carteira, com dados oficiais da CVM e da B3.</p></div></div>
  <div class="chips" id="fii-tipo" style="margin-bottom:14px">${[["todos", "Todos", todos.length], ["fii", "FII", qtd("fii")], ["fiagro", "Fiagro", qtd("fiagro")], ["infra", "FI-Infra", qtd("infra")]].filter(([k, , n]) => k === "todos" || n).map(([k, n, c]) => `<a class="chip${tipo === k ? " ativo" : ""}" href="${url({ tipo: k })}">${n} <span class="muted">${c}</span></a>`).join("")}</div>
  <div class="linha fii-classe" style="gap:18px;margin-bottom:12px">${[["tijolo", "Fundos de tijolo", "Donos de imóveis e outros ativos reais: logística, lajes, shoppings, renda urbana, agro, energia e desenvolvimento."], ["papel", "Fundos de papel", "Fundos de crédito: CRI, CRA (Fiagros) e debêntures (FI-Infra)."]].map(([k, n, d]) => `<label class="chk" title="${esc(d)}"><input type="checkbox" data-classe="${k}"${classes.has(k) ? " checked" : ""}> ${n} <span class="muted">${qtdClasse(k)}</span></label>`).join("")}<span class="sub">Híbridos e fundos de fundos aparecem só sem filtro marcado.</span></div>
  <div class="linha" style="gap:10px;margin-bottom:14px"><label class="sub">Setor <select id="fii-setor"><option value="">Todos os setores</option>${setores.map((x) => `<option${x === setor ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
    <label class="sub">Ordenar por <select id="fii-ordem">${Object.entries(FII_METRICAS).map(([k, x]) => `<option value="${k}"${k === ordem ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></label></div>
  <div class="cartao"><div class="tabela-wrap"><table class="resp"><thead><tr><th>Fundo</th><th>Setor</th><th class="n">Preço</th><th class="n">P/VP</th><th class="n">DY 12m</th><th class="n" title="Último rendimento anunciado dividido pelo preço atual da cota">Último rend.</th><th class="n">Patrimônio</th><th class="n">Liquidez diária</th><th class="n">Rend. 3 anos</th><th class="n">VP 3 anos</th><th class="n">12 meses</th></tr></thead><tbody>
  ${l.map((f) => { const pv = fiiPreco(f.ticker, f.preco); return `<tr><td data-label="Fundo" class="cel-empresa"><a class="empresa" href="#/fii/${f.ticker}">${logo(f.ticker)}<span class="nomes"><span class="tk">${f.ticker}</span><span class="nm">${esc(f.nome)}</span></span></a></td><td data-label="Setor">${esc(f.setor || f.segmento || "n/d")}</td>
    <td class="n" data-label="Preço">${ok(pv) ? "R$ " + nf2.format(pv) : ND}</td><td class="n" data-label="P/VP">${fmtU(fiiPvp(f), "x")}</td><td class="n" data-label="DY 12m">${fmtU(fiiDy(f), "pct")}</td>
    <td class="n" data-label="Último rend."${ok(f.ultimo_rendimento) ? ` title="R$ ${nf2.format(f.ultimo_rendimento)} por cota"` : ""}>${ok(f.ultimo_rendimento) && ok(pv) && pv > 0 ? fmtU(f.ultimo_rendimento / pv, "pct") : ND}</td><td class="n" data-label="Patrimônio">${ok(f.pl) ? "R$ " + grande(f.pl) : ND}</td>
    <td class="n" data-label="Liquidez diária">${ok(f.liquidez_21) ? "R$ " + grande(f.liquidez_21) : ND}</td><td class="n" data-label="Rend. 3 anos">${fmtU(f.cagr_rend_3a, "pct")}</td><td class="n" data-label="VP 3 anos">${fmtU(f.cagr_vp_3a, "pct")}</td><td class="n" data-label="12 meses">${varHtml(f.var_12m)}</td></tr>`; }).join("") || '<tr><td colspan="11" class="vazio">Nenhum fundo neste recorte.</td></tr>'}
  </tbody></table></div><p class="sub" style="margin-top:10px">Preço da B3 (Yahoo Finance, atraso de até 15 minutos). Patrimônio e valor patrimonial: Informe Mensal da CVM (FII e Fiagro) e Informe Diário (FI-Infra). Rendimentos: avisos aos cotistas no FundosNet (FII e Fiagro) e proventos da B3 (FI-Infra). Último rendimento: valor anunciado por cota dividido pelo preço atual. Crescimento de 3 anos ajustado por desdobramentos de cotas.</p></div>`;
  $("#fii-setor").onchange = (e) => { location.hash = url({ setor: e.target.value }); };
  $$("[data-classe]").forEach((c) => c.onchange = () => { location.hash = url({ classe: $$("[data-classe]").filter((x) => x.checked).map((x) => x.dataset.classe).join(",") }); });
  $("#fii-ordem").onchange = (e) => { location.hash = url({ ordem: e.target.value }); };
}
/* ---------------- ETFs: o que é, taxa total, proventos, volatilidade, yield e duration (renda fixa) e maiores posições */
const GRUPO_ETF = { rf_br: "Renda fixa Brasil", acoes_br: "Ações Brasil", acoes_ext: "Ações exterior", rf_ext: "Renda fixa exterior", alternativos: "Alternativos", alavancados: "ETFs alavancados" };
const moedaEtf = (e) => (e && e.moeda === "BRL" ? "R$" : e && e.moeda === "GBP" ? "£" : e && e.moeda === "EUR" ? "€" : "US$");
function etfPreco(e) { const v = D.vivoEtf && D.vivoEtf[e.ticker]; return v && ok(v.preco) ? { preco: v.preco, var_dia: v.var_dia, vivo: v } : { preco: e.preco, var_dia: e.var_dia, vivo: null }; }
function etfVol(v) {
  if (!ok(v)) return { n: "n/d", c: "" };
  return v < 0.08 ? { n: "Baixa", c: "pos" } : v < 0.18 ? { n: "Média", c: "aten" } : { n: "Alta", c: "neg" };
}
const TIP_VOL = "Volatilidade: desvio padrão dos retornos diários dos últimos 12 meses, anualizado. Referência usada aqui: baixa abaixo de 8% ao ano (renda fixa curta e títulos públicos), média até 18% (bolsa ampla e diversificada), alta acima disso (setores, países emergentes, small caps, bitcoin).";
/* domicílio: onde o fundo é constituído e qual regra vale para ele */
const DOM_ETF = {
  bdr: { n: "BDR", c: "", tip: "BDR de ETF: recibo negociado na B3, em reais, que representa cotas de um ETF americano. O preço acompanha o ETF de origem convertido pelo dólar. Os proventos do ETF chegam ao investidor já com a retenção de imposto feita nos Estados Unidos." },
  br: { n: "Brasil", c: "", tip: "ETF brasileiro: fundo de índice constituído no Brasil, regulado pela CVM e negociado na B3, em reais." },
  eua: { n: "EUA", c: "dom-eua", tip: "ETF americano: fundo constituído nos Estados Unidos, regulado pela SEC e negociado em bolsa americana, em dólar. Para investidor que não mora nos EUA, os dividendos sofrem retenção de 30% de imposto na fonte, e ativos americanos entram na regra do imposto sobre herança dos EUA (estate tax) acima de US$ 60 mil." },
  etp: { n: "ETP", c: "dom-etp", tip: "ETP (exchange traded product): título de dívida emitido por uma empresa da Irlanda e negociado em bolsa europeia, como um ETF. Fica fora das regras dos fundos UCITS. A emissora compra as ações com o dinheiro dos investidores e as dá em garantia, mas quem compra fica exposto também à emissora. Os alavancados rebalanceiam todo dia e, por mais de um dia, o resultado se afasta do múltiplo da alavancagem." },
  ucits: { n: "UCITS", c: "dom-ucits", tip: "ETF UCITS: fundo no padrão regulatório europeu UCITS, constituído na Irlanda e negociado na Bolsa de Londres. Pelo tratado entre Irlanda e EUA, os dividendos de ações americanas pagam 15% de imposto dentro do fundo (e não 30%), e o fundo não é ativo americano para fins do imposto sobre herança dos EUA. Muitos são de acumulação: reinvestem os proventos em vez de distribuir." },
};
function domEtf(e) { return e.bdr_de ? "bdr" : e.bolsa === "B3" ? "br" : e.etp ? "etp" : e.ucits ? "ucits" : "eua"; }
const TIP_ALAV = "Um ETF alavancado busca um múltiplo (2 ou 3 vezes) da variação de UM dia do ativo-base. Ele refaz a exposição todo dia: depois de uma alta compra mais, depois de uma queda vende. Por isso, em mais de um dia o resultado não é o múltiplo da variação do período. Com o ativo oscilando sem direção, a cota perde valor mesmo que o ativo termine onde começou; em tendência firme, ganha ou perde mais que o múltiplo. Uma queda de 33% do ativo num só dia zera a cota de um 3x (50% num 2x).";
function ativoBase(e) { return e.subjacente ? (D.univMap && D.univMap[e.subjacente] ? `<a class="lk" href="#/ativo/${e.subjacente}">${esc(e.subjacente)}</a>` : esc(e.subjacente_nome ? e.subjacente_nome.charAt(0).toUpperCase() + e.subjacente_nome.slice(1) : e.subjacente)) : ND; }
function tagDom(e) { const k = domEtf(e), x = DOM_ETF[k]; return `<span class="tag-dom ${x.c}" data-tip="${esc(x.tip)}">${x.n}</span>`; }
function posEtf(x) {
  const lk = x.tk && (D.univMap[x.tk] ? `#/ativo/${x.tk}` : D.fiiMap[x.tk] ? `#/fii/${x.tk}` : null);
  const nome = lk && x.nome === x.tk ? `<a class="lk" href="${lk}">${esc(x.nome)}</a> <span class="muted">${esc((D.univMap[x.tk] || D.fiiMap[x.tk] || {}).nome || "")}</span>` : esc(x.nome);
  return `${nome}${x.det ? `<div class="sub">${esc(x.det)}</div>` : ""}`;
}
function etfYield(e) { return e.classe === "renda_fixa" ? e.yield : e.dy_12m; }
function pgEtfs(app, q) {
  const g = (q && q.get && q.get("g")) || "todos", dm = (q && q.get && q.get("d")) || "";
  const todos = D.etfs || [];
  const ordemG = Object.keys(GRUPO_ETF);
  const url = (o) => { const p = new URLSearchParams(); const x = { g, d: dm, ...o }; if (x.g && x.g !== "todos") p.set("g", x.g); if (x.d) p.set("d", x.d); const s0 = p.toString(); return "#/etfs" + (s0 ? "?" + s0 : ""); };
  const l = todos.filter((e) => (g === "todos" || e.grupo === g) && (!dm || domEtf(e) === dm)).sort((a, b) => ordemG.indexOf(a.grupo) - ordemG.indexOf(b.grupo) || a.ticker.localeCompare(b.ticker));
  const alav = g === "alavancados";
  const linhaAlav = (e) => {
    const m = moedaEtf(e), px = etfPreco(e), vol = etfVol(e.volatilidade);
    return `<tr><td data-label="ETF" class="cel-empresa"><a class="empresa" href="#/etf/${e.ticker}">${logo(e.ticker)}<span class="nomes"><span class="tk">${e.ticker}</span><span class="nm">${esc(e.nome)}</span></span></a></td>
      <td data-label="Domicílio">${tagDom(e)}</td><td data-label="Ativo-base">${ativoBase(e)}</td><td class="n" data-label="Alavancagem">${e.alavancagem ? e.alavancagem + "x ao dia" : ND}</td><td data-label="Gestora">${esc(e.gestora || "")}</td>
      <td class="n" data-label="Preço">${ok(px.preco) ? m + " " + nf2.format(px.preco) : ND}</td><td class="n" data-label="Dia">${varHtml(px.var_dia)}</td>
      <td class="n" data-label="Taxa adm. total">${fmtU(e.taxa, "pct")}</td>
      <td class="n" data-label="Dividendos" title="Proventos pagos em 12 meses sobre o preço atual">${e.distribui === false ? '<span class="muted">não distribui</span>' : fmtU(e.dy_12m, "pct")}</td>
      <td class="n" data-label="Volatilidade">${ok(e.volatilidade) ? `${nf2.format(e.volatilidade * 100)}% <span class="liq-tag ${vol.c}">${vol.n}</span>` : ND}</td>
      <td class="n" data-label="Rent. ano">${varHtml(e.var_ano)}</td>
      <td class="n" data-label="Rent. 12 meses">${varHtml(e.var_12m)}</td></tr>`;
  };
  const linha = (e) => {
    const m = moedaEtf(e), px = etfPreco(e), vol = etfVol(e.volatilidade), rf = e.classe === "renda_fixa";
    return `<tr><td data-label="ETF" class="cel-empresa"><a class="empresa" href="#/etf/${e.ticker}">${logo(e.ticker)}<span class="nomes"><span class="tk">${e.ticker}</span><span class="nm">${esc(e.nome)}</span></span></a></td>
      <td data-label="Domicílio">${tagDom(e)}</td><td data-label="Tipo">${esc(GRUPO_ETF[e.grupo] || "")}</td><td data-label="Gestora">${esc(e.gestora || "")}</td>
      <td class="n" data-label="Preço">${ok(px.preco) ? m + " " + nf2.format(px.preco) : ND}</td><td class="n" data-label="Dia">${varHtml(px.var_dia)}</td>
      <td class="n" data-label="Taxa adm. total">${fmtU(e.taxa, "pct")}</td>
      <td class="n" data-label="Yield" title="Renda fixa: taxa da carteira (yield até o vencimento ou yield equivalente no preço de tela)">${rf ? fmtU(e.yield, "pct") : '<span class="muted">não se aplica</span>'}</td>
      <td class="n" data-label="Dividendos" title="Proventos pagos em 12 meses sobre o preço atual">${e.distribui === false ? '<span class="muted">não distribui</span>' : fmtU(e.dy_12m, "pct")}</td>
      <td class="n" data-label="Duration">${ok(e.duration) ? nf2.format(e.duration) + " anos" : rf ? ND : '<span class="muted">não se aplica</span>'}</td>
      <td class="n" data-label="Volatilidade">${ok(e.volatilidade) ? `${nf2.format(e.volatilidade * 100)}% <span class="liq-tag ${vol.c}">${vol.n}</span>` : ND}</td>
      <td class="n" data-label="Rent. ano">${varHtml(e.var_ano)}</td>
      <td class="n" data-label="Rent. 12 meses">${varHtml(e.var_12m)}</td></tr>`;
  };
  app.innerHTML = `${trilha([["ETFs"]])}<div class="cab-pagina"><div><h1>ETFs</h1>
    <p>Fundos de índice da B3 e do exterior: o que cada um faz, quanto cobra, se distribui proventos, quanto oscila e, na renda fixa, o yield e a duration. Nas carteiras de ações, as 10 maiores posições.</p></div></div>
  <div class="chips" style="margin-bottom:14px">${[["todos", "Todos", todos.length], ...ordemG.map((k) => [k, GRUPO_ETF[k], todos.filter((e) => e.grupo === k).length])].filter(([, , n]) => n).map(([k, n, c]) => `<a class="chip${g === k ? " ativo" : ""}" href="${url({ g: k })}">${n} <span class="muted">${c}</span></a>`).join("")}</div>
  <div class="chips" style="margin-bottom:10px"><span class="sub" style="align-self:center;margin-right:4px">Domicílio</span>${[["", "Todos"], ["br", "Brasil"], ["bdr", "BDR"], ["eua", "EUA"], ["ucits", "UCITS (Irlanda)"], ["etp", "ETP (Irlanda)"]].filter(([k]) => !k || todos.some((e) => domEtf(e) === k)).map(([k, n]) => `<a class="chip${dm === k ? " ativo" : ""}" href="${url({ d: k })}">${n} <span class="muted">${todos.filter((e) => !k || domEtf(e) === k).length}</span></a>`).join("")}</div>
  <div class="dom-legenda"><div><b class="tag-dom dom-eua">EUA</b> Fundo constituído nos Estados Unidos, regulado pela SEC, negociado em bolsa americana em dólar. Dividendos com retenção de 30% na fonte para quem não mora nos EUA; entra na regra do imposto sobre herança americano (estate tax) acima de US$ 60 mil.</div>
    <div><b class="tag-dom dom-ucits">UCITS</b> Fundo no padrão europeu UCITS, constituído na Irlanda e negociado em Londres. Dividendos de ações americanas pagam 15% dentro do fundo pelo tratado Irlanda e EUA; não é ativo americano para o estate tax. Muitos acumulam (reinvestem os proventos).</div>${todos.some((e) => e.etp) ? `
    <div><b class="tag-dom dom-etp">ETP</b> Título de dívida de emissora irlandesa negociado em bolsa europeia como um ETF, fora das regras UCITS. As ações compradas ficam em garantia, mas há exposição à emissora.</div>` : ""}</div>
  ${alav ? `<div class="cartao alerta-alav"><b>Como funciona a alavancagem diária</b><p>${esc(TIP_ALAV)}</p></div>` : ""}
  <div class="cartao"><div class="tabela-wrap"><table class="resp"><thead>${alav ? `<tr><th>ETF</th><th>Domicílio</th><th>Ativo-base</th><th class="n">Alavancagem</th><th>Gestora</th><th class="n">Preço</th><th class="n">Dia</th><th class="n" title="Taxa total ao ano cobrada pela gestora ou emissora">Taxa adm. total</th><th class="n">Dividendos</th><th class="n">Volatilidade <i class="info" data-tip="${esc(TIP_VOL)}">?</i></th><th class="n">Rent. ano</th><th class="n">Rent. 12 meses</th></tr></thead><tbody>
  ${l.map(linhaAlav).join("")}</tbody></table></div>
  <p class="sub" style="margin-top:10px">Preço: Yahoo Finance, com atraso de até 15 minutos, na moeda da cota. Taxa: página oficial da gestora ou emissora, conferida com uma segunda fonte. Dividendos: proventos pagos nos últimos 12 meses sobre o preço atual. Rent. ano e 12 meses: variação do preço, sem somar os proventos; vazio quando há menos tempo de histórico confiável. Conteúdo informativo, não é recomendação.</p></div>` : `<tr><th>ETF</th><th>Domicílio</th><th>Tipo</th><th>Gestora</th><th class="n">Preço</th><th class="n">Dia</th><th class="n" title="Taxa total ao ano (taxa global ou expense ratio), já com administração, gestão e custódia">Taxa adm. total</th><th class="n">Yield</th><th class="n">Dividendos</th><th class="n">Duration</th><th class="n">Volatilidade <i class="info" data-tip="${esc(TIP_VOL)}">?</i></th><th class="n">Rent. ano</th><th class="n">Rent. 12 meses</th></tr></thead><tbody>
  ${l.map(linha).join("") || '<tr><td colspan="13" class="vazio">Nenhum ETF neste recorte.</td></tr>'}</tbody></table></div>
  <p class="sub" style="margin-top:10px">Preço: Yahoo Finance, com atraso de até 15 minutos (ETFs americanos em dólar; os de Londres na moeda da cota). Taxa adm. total: taxa total ao ano (administração, gestão e custódia), pelo site oficial de cada gestora, conferida com uma segunda fonte. Yield (só renda fixa) e duration: dados oficiais das gestoras (na Grão, o yield equivalente é recalculado no preço de tela). Dividendos: proventos pagos nos últimos 12 meses sobre o preço atual; "não distribui" quando o ETF reinveste os rendimentos na cota ou não tem rendimentos (ouro, bitcoin). Rent. ano (desde o início do ano) e Rent. 12 meses: variação do preço, sem somar os proventos.</p></div>`}`;
}
async function pgEtf(app, t) {
  const d = D.cache["etf" + t] || (D.cache["etf" + t] = await j(`data/etfs/${t}.json`, null));
  if (!d) { app.innerHTML = `<div class="cartao"><h1>${esc(t)}</h1><p>ETF não encontrado.</p><p><a class="lk" href="#/etfs">Ver ETFs</a></p></div>`; return; }
  await precosAoVivo();
  const m = moedaEtf(d), px = etfPreco(d), preco = px.preco, rf = d.renda_fixa || {}, ehRf = d.classe === "renda_fixa";
  const din = (v, dec = 2) => ok(v) ? m + " " + new Intl.NumberFormat("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v) : ND;
  const vol = etfVol(d.volatilidade);
  const fonte = (f, link) => f ? (link ? `<a class="lk" href="${esc(link)}" target="_blank" rel="noopener">${esc(f)} ↗</a>` : esc(f)) : "";
  const ind = (rot, val, det = "", dest = false) => `<div class="ind${dest ? " principal" : ""}"><div class="rot">${rot}</div><div class="val">${val}</div><div class="det">${det || "&nbsp;"}</div></div>`;
  const prov = (d.proventos || []).slice().reverse();
  const dy = ok(d.rend_12m) && ok(preco) && preco > 0 ? d.rend_12m / preco : d.dy_12m;
  const tc = d.taxa_conferencia;
  // yield principal da renda fixa
  let yRot = "", yVal = null, yDet = "";
  if (ehRf) {
    if (ok(rf.yield_tela)) { yRot = `Yield no preço de tela${rf.indexador === "IPCA+" ? " (IPCA+)" : ""}`; yVal = rf.yield_tela; yDet = `${rf.indexador === "IPCA+" ? "IPCA mais " : "taxa prefixada de "}${nf2.format(rf.yield_tela * 100)}% ao ano comprando a ${din(preco)}; na cota de ${din(rf.cota_ref)} era ${fmtU(rf.yield_cota, "pct")}`; }
    else if (ok(rf.ytm)) { yRot = "Yield até o vencimento"; yVal = rf.ytm; yDet = "taxa média da carteira, antes da taxa do ETF"; }
    else if (ok(rf.yield_sec)) { yRot = "Yield SEC 30 dias"; yVal = rf.yield_sec; yDet = "padrão da SEC, já descontada a taxa"; }
  }
  const cart = d.carteira;
  app.innerHTML = `${trilha([["ETFs", "#/etfs"], [t]])}
  <div class="ativo-cab"><div class="ativo-id">${logo(t, "g")}<div><h1>${t} <span class="badge">ETF</span> ${tagDom(d)}</h1><div class="nm">${esc(d.nome || "")}</div>
    <div class="badges"><span class="badge">${esc(GRUPO_ETF[d.grupo] || "")}</span><span class="badge">${esc(d.gestora || "")}</span>${d.bolsa ? `<span class="badge">${esc(d.bolsa)}</span>` : ""}${d.alavancagem ? `<span class="badge alerta" data-tip="${esc(TIP_ALAV)}">Alavancado ${d.alavancagem}x ao dia</span>` : ""}<span class="badge ${d.distribui === false ? "" : "pos"}">${d.distribui === false ? "Não distribui proventos" : "Distribui proventos"}</span></div></div></div></div>
  ${d.alavancagem ? `<div class="cartao alerta-alav" style="margin-top:14px"><b>Alavancagem diária</b><p>${esc(TIP_ALAV)}</p></div>` : ""}

  <div class="cartao" style="margin-top:18px"><div class="cotacao-cab"><div title="Cotação com atraso de até 15 minutos."><div class="sub">Cotação</div>
    <div class="preco-grande">${din(preco)}${ok(px.var_dia) ? ` <span class="preco-var">(${varHtml(px.var_dia)})</span>` : ""}</div>
    <div class="sub" style="margin-top:6px">${px.vivo ? `Atualizada às ${new Date(px.vivo.ao_vivo).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : `Fechamento de ${dataBR(d.data_preco)}`}</div>
    ${liqLinha(d.liquidez_21, m === "R$" ? "R$" : m === "£" ? "£" : "US$")}
    <div class="sub">No ano ${varHtml(d.var_ano)} · 12 meses ${varHtml(d.var_12m)}</div>
    ${ok(d.min_52s) && ok(d.max_52s) && d.max_52s > d.min_52s ? `<div class="faixa52"><div class="trilho"><span class="marc" style="left:${Math.max(0, Math.min(100, (preco - d.min_52s) / (d.max_52s - d.min_52s) * 100))}%"></span></div><div class="ext"><span>Mín. 52 semanas ${din(d.min_52s)}</span><span>Máx. ${din(d.max_52s)}</span></div></div>` : ""}</div>
    <div class="chips" id="etf-per"><button class="chip ativo" data-p="1">1A</button><button class="chip" data-p="3">3A</button><button class="chip" data-p="5">5A</button></div></div>
    <div class="grafico" style="margin-top:12px"><canvas id="g-etf-preco"></canvas></div></div>

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">O que é</h2></div>
    <div class="grade g2" style="align-items:start">
      <div class="cartao"><h3>O que o ETF faz</h3><p style="color:var(--txt-2);line-height:1.6">${esc(d.descricao || "")}</p>${d.bdr_de ? `<a class="btn peq" href="#/etf/${d.bdr_de}" style="margin-right:6px">Ver o ETF de origem (${esc(d.bdr_de)})</a>` : ""}${d.subjacente && D.univMap && D.univMap[d.subjacente] ? `<a class="btn peq" href="#/ativo/${d.subjacente}">Ver a ação ${esc(d.subjacente)}</a> ` : ""}${d.pagina ? `<a class="btn peq" href="${esc(d.pagina)}" target="_blank" rel="noopener">Página da ${d.etp ? "emissora" : "gestora"} ↗</a>` : ""}</div>
      <div class="cartao"><h3>Ficha</h3><div class="ficha">
        ${[["Domicílio", { bdr: `BDR na B3 do ETF americano ${d.bdr_de}`, br: "Brasil (CVM)", eua: "Estados Unidos (SEC)", ucits: "Irlanda, padrão europeu UCITS", etp: "Irlanda, ETP (título de dívida, fora do UCITS)" }[domEtf(d)]], ["Ativo-base", d.subjacente ? `${d.subjacente}${d.subjacente_nome ? " (" + d.subjacente_nome + ")" : ""}` : null], ["Alavancagem", d.alavancagem ? `${d.alavancagem} vezes a variação de um dia` : null], ["Índice de referência", d.indice], [d.etp ? "Emissora" : "Gestora", d.emissor || d.gestora], ["ISIN", d.isin], ["Início de negociação", d.listagem ? dataBR(d.listagem) : null], ["Bolsa", d.bolsa], ["Moeda da cota", { BRL: "Real", USD: "Dólar americano", GBP: "Libra esterlina", EUR: "Euro" }[d.moeda] || d.moeda], ["Taxa total ao ano", ok(d.taxa) ? nf2.format(d.taxa * 100) + "%" : null], ["Proventos", d.distribui === false ? (d.grupo === "alternativos" ? "Não distribui" : "Não distribui, reinveste na cota") : d.frequencia ? "Distribui (" + esc(String(d.frequencia).toLowerCase()) + ")" : "Distribui"]].filter(([, v]) => v).map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("")}
      </div>${domEtf(d) !== "br" ? `<p class="sub dom-nota"><b class="tag-dom ${DOM_ETF[domEtf(d)].c}">${DOM_ETF[domEtf(d)].n}</b> ${esc(DOM_ETF[domEtf(d)].tip)}</p>` : ""}</div>
    </div>${d.metais ? `<div style="margin-top:16px">${blocoMetais(d.metais)}</div>` : ""}</section>

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Indicadores</h2></div><div class="ind-grade">
    ${ind("Taxa total", fmtU(d.taxa, "pct"), "ao ano, com administração, gestão e custódia", true)}
    ${ehRf && yRot ? ind(yRot, fmtU(yVal, "pct"), yDet, true) : ""}
    ${ehRf ? ind("Duration", ok(rf.duration) ? nf2.format(rf.duration) + " anos" : ND, rf.pmc_dias ? `prazo médio de ${nf0.format(rf.pmc_dias)} dias corridos` : rf.duration_texto ? esc(rf.duration_texto) : "sensibilidade do preço a mudanças de juros", true) : ""}
    ${ehRf && rf.indexador ? ind("Indexador", esc(rf.indexador), rf.indexador === "Selic" ? "títulos pós-fixados, rendem perto da Selic" : rf.indexador === "CDI" ? "debêntures que pagam CDI mais um spread" : "") : ""}
    ${ehRf && ok(rf.yield_sec) && yRot !== "Yield SEC 30 dias" ? ind("Yield SEC 30 dias", fmtU(rf.yield_sec, "pct"), "padrão da SEC, já descontada a taxa") : ""}
    ${ind(d.distribui === false ? "Proventos" : "Dividendos 12 meses", d.distribui === false ? "Não distribui" : fmtU(dy, "pct"), d.distribui === false ? (d.grupo === "alternativos" ? "o ativo não paga rendimentos" : "rendimentos reinvestidos na própria cota") : ok(d.rend_12m) ? `${din(d.rend_12m, 4)} por cota em 12 meses` : "sem pagamentos em 12 meses", !ehRf)}
    ${ind("Volatilidade 12 meses", ok(d.volatilidade) ? `${nf2.format(d.volatilidade * 100)}% <span class="liq-tag ${vol.c}">${vol.n}</span>` : ND, d.vol_desde_lancamento ? "desde o lançamento, menos de um ano de pregões" : "desvio padrão anualizado dos retornos diários", !ehRf)}
    ${ind("Liquidez média diária", ok(d.liquidez_21) ? m + " " + grande(d.liquidez_21) : ND, "21 pregões")}
  </div>
  <p class="sub" style="margin-top:10px">Taxa: ${fonte(d.taxa_fonte)}${tc ? `; Yahoo Finance mostra ${nf2.format(tc.yahoo * 100)}%${tc.bate ? ", igual" : ", diferente da gestora (vale a da gestora)"}` : ""}${d.gestora_dados && d.gestora_dados.taxa_partes ? ` (${esc(d.gestora_dados.taxa_partes)})` : ""}.
    ${ehRf && rf.fonte ? ` Yield e duration: ${fonte(rf.fonte, rf.link)}${rf.data ? `, posição de ${dataBR(rf.data)}` : ""}${rf.metodo ? "; " + esc(rf.metodo) : ""}.` : ""} Volatilidade e proventos: Yahoo Finance. <i class="info" data-tip="${esc(TIP_VOL)}">?</i></p></section>

  ${d.distribui !== false ? `<section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Proventos</h2><p class="sub" style="margin:0">${d.proventos_conferencia ? `Conferidos com a ${esc(d.proventos_conferencia.fonte)}: ${d.proventos_conferencia.divergentes.length ? "diferença em " + d.proventos_conferencia.divergentes.map(dataBR).join(", ") : `os ${d.proventos_conferencia.comparados} últimos batem`}.` : "Fonte: Yahoo Finance (data com e valor por cota)."}</p></div>
    <div class="cartao">${prov.length ? `<div class="tabela-wrap"><table class="resp"><thead><tr><th>Data com</th><th class="n">Valor por cota</th><th class="n">Sobre o preço de hoje</th></tr></thead><tbody>
      ${prov.slice(0, 12).map((x) => `<tr><td data-label="Data com">${dataBR(x.data_com)}</td><td class="n" data-label="Valor">${din(x.valor, 4)}</td><td class="n" data-label="Sobre o preço">${ok(preco) && preco > 0 ? fmtU(x.valor / preco, "pct") : ND}</td></tr>`).join("")}</tbody></table></div>` : '<p class="vazio">Nenhum provento pago ainda.</p>'}</div></section>` : ""}

  ${cart && (cart.top || []).length ? `<section class="secao"><div class="secao-cab"><h2 class="titulo-barra">${cart.tipo === "setor" ? "Composição por setor" : cart.top.length >= 10 ? "Carteira" : "Composição"}</h2><p class="sub" style="margin:0">${fonte(cart.fonte, cart.link)}${cart.ref ? `, posição de ${/^\d{4}-\d{2}$/.test(cart.ref) ? esc(fMes(cart.ref)) : dataBR(String(cart.ref).slice(0, 10))}` : ""}${cart.n_posicoes ? ` · ${nf0.format(cart.n_posicoes)} posições no total` : ""}.</p></div>
    <div class="grade g2" style="align-items:start">
      <div class="cartao"><h3>${cart.top.length >= 10 && cart.tipo !== "setor" ? "10 maiores posições" : "Posições"}</h3><div class="tabela-wrap"><table class="resp"><thead><tr><th>#</th><th>Posição</th><th class="n">% da carteira</th></tr></thead><tbody>
        ${cart.top.map((x, i) => `<tr><td data-label="#">${i + 1}</td><td data-label="Posição">${posEtf(x)}</td><td class="n" data-label="%">${fmtU(x.peso, "pct")}</td></tr>`).join("")}
        ${cart.outros > 0.0005 ? `<tr><td></td><td data-label="Posição" class="muted">Outros</td><td class="n" data-label="%">${fmtU(cart.outros, "pct")}</td></tr>` : ""}</tbody></table></div></div>
      <div class="cartao"><div class="grafico rosca"><canvas id="g-etf-cart"></canvas></div></div>
    </div>
    ${(cart.completa || []).length ? `<div class="cartao" style="margin-top:16px"><div class="cartao-cab"><div><h3>Carteira completa <span class="muted">${nf0.format(cart.n_posicoes || cart.completa.length)}</span></h3>
      <p class="sub">Última posição pública entregue ${/CVM/.test(cart.fonte || "") ? "à CVM" : /SEC/.test(cart.fonte || "") ? "à SEC" : "pela gestora"}${cart.completa.length < (cart.n_posicoes || 0) ? `; mostrando as ${nf0.format(cart.completa.length)} maiores` : ""}.${cart.completa.some((x) => x.tk && (D.univMap[x.tk] || D.fiiMap[x.tk])) ? " Clique no código para abrir a página do ativo." : ""}</p></div>
      <input type="search" id="etf-cart-busca" class="campo" placeholder="Buscar na carteira" style="max-width:240px"></div>
      <div class="tabela-wrap etf-completa"><table class="resp"><thead><tr><th>#</th><th>Posição</th><th class="n">% da carteira</th></tr></thead><tbody id="etf-cart-linhas"></tbody></table></div></div>`
    : cart.tipo === "setor" || /Yahoo/.test(cart.fonte || "") ? `<p class="sub" style="margin-top:10px">A gestora não publica a carteira completa deste ETF em formato aberto (só no site, com JavaScript, ou no relatório em PDF). ${d.pagina ? `<a class="lk" href="${esc(d.pagina)}" target="_blank" rel="noopener">Ver a carteira no site da gestora ↗</a>` : ""}</p>` : ""}
  </section>` : ""}

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Documentos e relatórios</h2><p class="sub" style="margin:0">${domEtf(d) === "br" ? "Documentos oficiais enviados à CVM. A lâmina e o relatório mensal ficam no site da gestora." : domEtf(d) === "eua" ? "Relatórios oficiais entregues à SEC: anual e semestral aos cotistas (com a carteira completa e as demonstrações), resumo do prospecto e carteira trimestral." : d.etp ? "ETP europeu: o prospecto base, os termos finais, o KID e os relatórios da emissora ficam no site da Leverage Shares." : "ETF europeu: os relatórios (fact sheet, relatório anual e semestral, prospecto e KID) ficam no site da gestora."}</p></div>
    <div class="cartao">${(d.documentos || []).map((x) => `<div class="noticia"><div class="doc-data">Entregue em ${dataBR(x.entrega)}</div><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.tipo)} ↗</a><div class="meta">${esc(x.fonte)}${x.referencia ? ` · referente a ${esc(x.referencia)}` : ""}</div></div>`).join("")}
      ${cart && cart.link && /SEC/.test(cart.fonte || "") ? `<div class="noticia"><div class="doc-data">Entregue em ${esc((cart.fonte.match(/\d{2}\/\d{2}\/\d{4}/) || [""])[0])}</div><a href="${esc(cart.link)}" target="_blank" rel="noopener">Carteira trimestral completa (N-PORT) ↗</a><div class="meta">SEC · posição de ${dataBR(String(cart.ref || "").slice(0, 10))}</div></div>` : ""}
      ${d.pagina ? `<div class="noticia"><a href="${esc(d.pagina)}" target="_blank" rel="noopener">Página oficial do ${d.etp ? "ETP" : "ETF"} na ${esc(d.gestora)} ↗</a><div class="meta">${d.etp ? "Prospecto, termos finais, KID e valor da cota do dia" : "Lâmina ou fact sheet, relatório da gestora e regulamento ou prospecto"}</div></div>` : ""}
      ${!(d.documentos || []).length && !d.pagina ? '<p class="vazio">Nenhum documento encontrado.</p>' : ""}</div></section>`;

  if (cart && (cart.completa || []).length) {
    const desenharCart = () => {
      const q = ($("#etf-cart-busca").value || "").trim().toLowerCase();
      const l = cart.completa.map((x, i) => [x, i]).filter(([x]) => !q || `${x.nome} ${x.tk || ""} ${x.det || ""}`.toLowerCase().includes(q));
      $("#etf-cart-linhas").innerHTML = l.slice(0, 2000).map(([x, i]) => `<tr><td data-label="#">${i + 1}</td><td data-label="Posição">${posEtf(x)}</td><td class="n" data-label="%">${x.peso >= 0.0001 ? fmtU(x.peso, "pct") : "&lt; 0,01%"}</td></tr>`).join("") || '<tr><td colspan="3" class="vazio">Nada encontrado.</td></tr>';
    };
    desenharCart();
    $("#etf-cart-busca").oninput = desenharCart;
  }
  const graf = (anos) => {
    const el = $("#g-etf-preco"); if (!el || !(d.semanal || []).length) return;
    const corte = new Date(); corte.setFullYear(corte.getFullYear() - anos);
    const serie = d.semanal.filter(([dd]) => new Date(dd) >= corte);
    charts = charts.filter((ch) => { if (ch.canvas === el) { ch.destroy(); return false; } return true; });
    const subiu = serie.length > 1 && serie[serie.length - 1][1] >= serie[0][1], linha = subiu ? cor("--pos") : cor("--neg");
    const g = el.getContext("2d").createLinearGradient(0, 0, 0, 300); g.addColorStop(0, linha + "40"); g.addColorStop(1, linha + "00");
    const ch = new Chart(el, { type: "line", data: { labels: serie.map(([dd]) => dataBR(dd)), datasets: [{ label: t, data: serie.map((x) => x[1]), borderColor: linha, backgroundColor: g, borderWidth: 1.6, pointRadius: 0, fill: true, tension: 0.1 }] }, options: optGraf({ moeda: m + " ", legenda: false }), plugins: [PLUGIN_MEDIR] });
    charts.push(ch); ativarMedicao(ch, el, m);
  };
  graf(1);
  $$("#etf-per button").forEach((b) => b.onclick = () => { $$("#etf-per button").forEach((x) => x.classList.toggle("ativo", x === b)); graf(+b.dataset.p); });
  if (cart && (cart.top || []).length) {
    const rot = cart.top.map((x) => x.nome), val = cart.top.map((x) => x.peso * 100);
    if (cart.outros > 0.0005) { rot.push("Outros"); val.push(cart.outros * 100); }
    rosca($("#g-etf-cart"), rot, val);
  }
  PAGINA_VIVA.fn = null;
}
function fiiPreco(t, padrao) { const v = D.vivoFii && D.vivoFii[t]; return v && ok(v.preco) ? v.preco : padrao; }
const CORES_FII = ["#33c47a", "#5b8def", "#e8a33d", "#c678dd", "#e06c75", "#56b6c2", "#d19a66", "#98c379", "#be5046", "#7f8c99", "#b8bb26", "#ff79c6"];
function rosca(el, rotulos, valores, sufixo = "%") {
  if (!el || !window.Chart) return;
  const tot = valores.reduce((a, b) => a + b, 0) || 1;
  charts.push(new Chart(el, { type: "doughnut", data: { labels: rotulos, datasets: [{ data: valores, backgroundColor: rotulos.map((_, i) => CORES_FII[i % CORES_FII.length]), borderColor: cor("--sup"), borderWidth: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: "62%", plugins: { legend: { position: rotulos.length > 9 ? "bottom" : "right", labels: { color: cor("--txt-2"), boxWidth: 10, boxHeight: 10, padding: rotulos.length > 9 ? 8 : 10, font: { family: "Inter", size: 11 } } },
      tooltip: { callbacks: { label: (c) => `${c.label}: ${nf2.format(c.parsed / tot * 100)}%` } } } } }));
}
async function pgFii(app, t) {
  const d = D.cache["fii" + t] || (D.cache["fii" + t] = await j(`data/fiis/${t}.json`, null));
  if (!d) { app.innerHTML = `<div class="cartao"><h1>${esc(t)}</h1><p>Fundo não encontrado.</p><p><a class="lk" href="#/fiis">Ver fundos imobiliários</a></p></div>`; return; }
  await precosAoVivo();
  const i = d.indicadores || {}, c = d.cadastro || {}, comp = d.composicao || {}, sb = d.sobre || {};
  const vivo = D.vivoFii[t];
  const preco = fiiPreco(t, i.preco), pvp = ok(preco) && ok(i.vp_cota) ? preco / i.vp_cota : i.p_vp, dy = ok(preco) && ok(i.rend_12m) ? i.rend_12m / preco : i.dy_12m;
  const reais = (v, dec = 2) => ok(v) ? "R$ " + new Intl.NumberFormat("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v) : ND;
  const prov = (d.proventos || []).filter((x) => x.tipo === "Rendimento");
  const ult = prov[prov.length - 1];
  const hoje = new Date().toISOString().slice(0, 10);
  const prox = (d.proventos || []).find((x) => x.pagamento && x.pagamento > hoje);
  const conf = d.conferencia_proventos || {};
  const GRUPOS_DOC = [["todos", "Todos"], ["gerencial", "Relatórios gerenciais"], ["rendimentos", "Rendimentos"], ["fato", "Fatos relevantes"], ["comunicado", "Comunicados"], ["assembleia", "Assembleias"], ["informe", "Informes da CVM"], ["outros", "Outros"]];
  const grupoDoc = (x) => { const k = `${x.categoria} ${x.tipo}`.toLowerCase(); return /gerencial/.test(k) ? "gerencial" : /rendimento|amortiza/.test(k) ? "rendimentos" : /fato relevante/.test(k) ? "fato" : /comunicado|aviso aos cotistas/.test(k) ? "comunicado" : /assembl|edital|ata\b/.test(k) ? "assembleia" : /informes periódicos|informe|demonstra/.test(k) ? "informe" : "outros"; };
  const docs = [...(d.documentos || [])].sort((x, y) => String(y.entrega || y.mes || "").localeCompare(String(x.entrega || x.mes || "")));
  const quando = (e) => e ? `${dataBR(e.slice(0, 10))}${e.length > 10 ? " às " + e.slice(11, 16) : ""}` : "n/d";
  const rel = d.relatorio_gerencial;
  const ind = (rot, val, det = "", dest = false) => `<div class="ind${dest ? " principal" : ""}"><div class="rot">${rot}</div><div class="val">${val}</div><div class="det">${det || "&nbsp;"}</div></div>`;
  const tipo = d.tipo || "fii", ehInfra = tipo === "infra", ehAgro = tipo === "fiagro";
  const pctTot = (lst, k = "valor") => { const tot = lst.reduce((a, x) => a + (x[k] || 0), 0) || 1; return lst.map((x) => [x.nome || x.faixa || x.indexador, (x[k] || 0) / tot]); };
  app.innerHTML = `${trilha([["Fundos imobiliários", "#/fiis"], [t]])}
  <div class="ativo-cab"><div class="ativo-id">${logo(t, "g")}<div><h1>${t} <span class="badge">${TIPO_FUNDO[tipo] || "FII"}</span></h1><div class="nm">${esc(c.nome || "")}</div>
    <div class="badges"><span class="badge">${esc(c.segmento || "Segmento n/d")}</span>${c.gestao ? `<span class="badge">Gestão ${esc(c.gestao.toLowerCase())}</span>` : ""}<span class="badge ${/qualific|profiss/i.test(sb.publico || "") ? "alerta" : "pos"}">${esc((sb.publico || "").replace(/^qualquer investidor \(público em geral\)$/, "Público em geral"))}</span><span class="badge">Perfil: ${esc(sb.perfil || "n/d")}</span></div><div style="margin-top:8px">${btnEstudar(t, "fii")}</div></div></div></div>

  <div class="cartao" style="margin-top:18px"><div class="cotacao-cab"><div title="Cotação com atraso de até 15 minutos."><div class="sub">Cotação</div>
    <div class="preco-grande">${reais(preco)}${ok(vivo ? vivo.var_dia : i.var_dia) ? ` <span class="preco-var">(${varHtml(vivo ? vivo.var_dia : i.var_dia)})</span>` : ""}</div>
    <div class="sub" style="margin-top:6px">${vivo ? `Atualizada às ${new Date(vivo.ao_vivo).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : `Fechamento de ${dataBR(i.data_preco)}`}</div>
    <div class="sub mm200-linha" data-mm200="${t}"></div>
    ${liqLinha(i.liquidez_21, "R$")}
    <div class="sub">No ano ${varHtml(i.var_ano)} · 12 meses ${varHtml(i.var_12m)}</div>
    ${ok(i.min_52s) && ok(i.max_52s) && i.max_52s > i.min_52s ? `<div class="faixa52"><div class="trilho"><span class="marc" style="left:${Math.max(0, Math.min(100, (preco - i.min_52s) / (i.max_52s - i.min_52s) * 100))}%"></span></div><div class="ext"><span>Mín. 52 semanas ${reais(i.min_52s)}</span><span>Máx. ${reais(i.max_52s)}</span></div></div>` : ""}</div>
    <div class="linha" style="gap:8px"><a class="btn peq" href="#/retorno?t=${t}&p=3&m=ambos&b=${ehInfra ? "cdi,ipca5" : "ifix,cdi"}">Retorno total x ${ehInfra ? "CDI e IPCA+5%" : "IFIX e CDI"}</a><div class="chips" id="fii-per"><button class="chip ativo" data-p="1">1A</button><button class="chip" data-p="3">3A</button><button class="chip" data-p="10">Máx.</button></div></div></div>
    <div class="grafico" style="margin-top:12px"><canvas id="g-fii-preco"></canvas></div></div>

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Sobre o fundo</h2></div>
    <div class="grade g2" style="align-items:start">
      <div class="cartao"><h3>Perfil e carteira hoje</h3>
        ${sb.objetivo ? `<div class="fii-objetivo"><span class="rot">${sb.objetivo.tipo === "descricao" ? "Descrição do fundo" : "Objetivo do fundo"}</span><p>${esc(sb.objetivo.texto)}</p><span class="sub">Fonte: ${sb.objetivo.link ? `<a class="lk" href="${esc(sb.objetivo.link)}" target="_blank" rel="noopener">${esc(sb.objetivo.fonte)} ↗</a>` : esc(sb.objetivo.fonte)}</span></div>` : ""}
        <p style="color:var(--txt-2);line-height:1.55">${esc(sb.texto || "")}</p>
        <div class="sobre-destaques q4">${(ehInfra ? [["papel", "Debêntures"], ["publicos", "Títulos públicos"], ["caixa", "Caixa"], ["outros", "Outros"]] : ehAgro ? [["papel", "Papel do agro"], ["fiis", "Cotas de fundos"], ["caixa", "Caixa"], ["tijolo", "Imóveis rurais"]] : [["papel", "Papel (CRI e CRA)"], ["tijolo", /^agro/.test(sb.perfil || "") ? "Terras agrícolas" : /^energia/.test(sb.perfil || "") ? "Imóveis" : "Tijolo"], ["fiis", "Cotas de FII"], ["caixa", "Caixa"]]).map(([k, n]) => `<div><span>${n}</span><b>${fmtU((sb.grupos || {})[k] || 0, "pct")}</b></div>`).join("")}</div>
        ${rel ? `<a class="btn peq" href="${esc(rel.link)}" target="_blank" rel="noopener">${ehInfra ? "Último relatório mensal" : "Último relatório gerencial"} (${esc(rel.referencia)}) ↗</a>` : ""}</div>
      <div class="cartao"><h3>Ficha</h3><div class="ficha">
        ${[["Público-alvo", sb.publico ? sb.publico[0].toUpperCase() + sb.publico.slice(1) : null], [ehInfra ? "Tipo" : "Segmento (CVM)", c.segmento], ["Mandato", c.mandato], ["Gestão", c.gestao], ["Administrador", c.administrador], ["Gestor", c.gestor], ["Início", c.inicio ? dataBR(c.inicio) : null], ["Prazo", c.prazo], ["CNPJ", (d.cnpj || "").replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")]].filter(([, v]) => v).map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("")}
      </div></div>
    </div></section>

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Indicadores</h2></div><div class="ind-grade">
    ${i.dy_parcial_meses ? ind("Dividend yield", fmtU(dy, "pct"), `${reais(i.rend_12m)} por cota; só ${i.dy_parcial_meses} meses de rendimentos na bolsa, não é um ano completo`, true) : ind("Dividend yield 12m", fmtU(dy, "pct"), `${reais(i.rend_12m)} por cota em 12 meses`, true)}
    ${ind("P/VP", fmtU(pvp, "x"), `valor patrimonial ${reais(i.vp_cota)} por cota`, true)}
    ${ind("Último rendimento", reais(i.ultimo_rendimento), ok(i.ultimo_yield) ? `${nf2.format(i.ultimo_yield * 100)}% sobre a cota de ${reais(i.cota_base)}` : "", true)}
    ${ind("Rendimento médio 12m", reais(i.rend_medio_12m), "média mensal por cota")}
    ${ind("Patrimônio líquido", ok(i.pl) ? "R$ " + grande(i.pl) : ND, `${ok(i.cotas) ? nf0.format(i.cotas) : "n/d"} cotas`)}
    ${ind("Valor de mercado", ok(preco) && ok(i.cotas) ? "R$ " + grande(preco * i.cotas) : ND, "preço x número de cotas")}
    ${ind("Cotistas", ok(i.cotistas) ? nf0.format(i.cotistas) : ND, ehInfra ? "informe diário da CVM" : "último informe mensal")}
    ${ind("Liquidez média diária", ok(i.liquidez_21) ? "R$ " + grande(i.liquidez_21) : ND, "21 pregões")}
    ${ind(ehInfra ? "Caixa" : "Caixa e renda fixa", ok(i.caixa) ? "R$ " + grande(i.caixa) : fmtU(i.caixa_pct, "pct"), `${fmtU(i.caixa_pct, "pct")} do ativo${ok(i.caixa) && ok(preco) && ok(i.cotas) ? ` · ${nf2.format(i.caixa / (preco * i.cotas) * 100)}% do valor de mercado` : ""}`)}
    ${ok(i.taxa_adm_12m) ? ind("Taxa de administração", fmtU(i.taxa_adm_12m, "pct"), "despesa dos últimos 12 meses sobre o patrimônio") : ""}
    ${ind("Valor patrimonial 3 anos", fmtU(i.cagr_vp_3a, "pct"), "crescimento anual da cota patrimonial")}
  </div></section>

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Rendimentos e patrimônio</h2></div>
    ${ok(preco) && preco > 0 && (ult || prox) ? (() => {
      const pc = (v) => ok(v) ? `<b>${nf2.format(v / preco * 100)}%</b> <span class="muted">(${nf2.format(v / preco * 1200)}% em 12 meses se repetido)</span>` : '<span class="muted">ainda não anunciado</span>';
      return `<p class="rend-hoje">Pela cota de hoje, ${reais(preco)}${D.vivoFii[t] ? "" : ` (fechamento de ${dataBR(i.data_preco)})`}: último rendimento ${pc(ult && ult.valor)} · próximo rendimento ${pc(prox && prox.valor)}</p>`;
    })() : ""}
    <div class="grade g2 fii-rend">
      <div class="cartao rend-cartao ult"><h3>Último rendimento</h3>${ult ? `<div class="rend-valor">${reais(ult.valor, 4)}</div><div class="rend-grade"><div><span>Rendimento</span><b>${fmtU(i.ultimo_yield, "pct")}</b></div><div><span>Cotação base</span><b>${reais(i.cota_base)}</b></div><div><span>Data base</span><b>${dataBR(ult.data_base)}</b></div><div><span>Pagamento</span><b>${dataBR(ult.pagamento)}</b></div></div>` : '<p class="vazio">Sem rendimentos.</p>'}</div>
      <div class="cartao rend-cartao prox"><h3>Próximo rendimento</h3>${prox ? `<div class="rend-valor">${reais(prox.valor, 4)}</div><div class="rend-grade"><div><span>Data base</span><b>${dataBR(prox.data_base)}</b></div><div><span>Pagamento</span><b>${dataBR(prox.pagamento)}</b></div><div><span>Referência</span><b>${esc(prox.referencia || "")}</b></div></div>` : '<p class="sub" style="margin-top:8px">Ainda não anunciado. O aviso costuma sair no último dia útil do mês.</p>'}</div>
    </div>
    <div class="cartao" style="margin-top:16px"><div class="cartao-cab"><div><h3>Rendimento, valor patrimonial e patrimônio</h3>
      <p class="sub">Barras: rendimento por cota. Linha cheia: valor patrimonial por cota. Tracejado: patrimônio líquido (valor no balão). Por ano: rendimento somado no ano e posição do último mês.</p></div>
      <div class="abas" id="fii-evol-ab" style="margin:0"><button data-v="mes" class="ativo">Por mês</button><button data-v="ano">Por ano</button></div></div>
      <div class="grafico alto"><canvas id="g-fii-evol"></canvas></div>
      <p class="sub" style="margin-top:8px">Fontes: rendimentos ${ehInfra ? "nos proventos do fundo publicados pela B3 (anos antigos pelo Yahoo Finance)" : "nos avisos aos cotistas do FundosNet (B3)"}${conf.meses_comparados ? `, conferidos com o Yahoo Finance: ${conf.divergentes && conf.divergentes.length ? `diferença em ${conf.divergentes.join(", ")}` : `os ${conf.meses_comparados} últimos batem`}` : ""}; patrimônio e valor patrimonial no ${ehInfra ? "Informe Diário" : ehAgro ? "Informe Mensal de Fiagro (antes de 2025, no de FII)" : "Informe Mensal"} da CVM.</p></div>
  </section>

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Carteira</h2><p class="sub" style="margin:0">${ehInfra ? `Carteira (CDA) entregue à CVM, posição de ${esc(fMes(comp.ref_mensal))}, olhando através dos fundos master.` : ehAgro ? `Informe Mensal de Fiagro da CVM, posição de ${esc(fMes(comp.ref_mensal))}.` : `Informe Trimestral da CVM de ${dataBR(comp.ref_trimestral)} e Informe Mensal de ${esc(fMes(comp.ref_mensal))}.`}</p></div>
    <div class="grade g2 fii-carteira">
      ${(comp.por_segmento || []).length ? `<div class="cartao"><h3>Por segmento</h3><div class="grafico rosca"><canvas id="g-fii-seg"></canvas></div></div>` : ""}
      <div class="cartao"><h3>Por tipo de ativo</h3><div class="grafico rosca"><canvas id="g-fii-tipo"></canvas></div></div>
      ${(comp.vencimento_contratos || []).length ? `<div class="cartao"><h3>Vencimento dos contratos</h3><div class="grafico rosca"><canvas id="g-fii-venc"></canvas></div></div>` : ""}
      ${(comp.indexador_contratos || []).length ? `<div class="cartao"><h3>Indexador dos contratos</h3><div class="grafico rosca"><canvas id="g-fii-idx"></canvas></div></div>` : ""}
      ${(comp.vencimento_ativos || []).length ? `<div class="cartao"><h3>Prazo dos ativos até o vencimento</h3><div class="grafico rosca"><canvas id="g-fii-prazo"></canvas></div></div>` : ""}
    </div>
    <p class="sub" style="margin-top:10px">${ehInfra ? `Debêntures e títulos dos fundos master entram na proporção das cotas que o fundo tem em cada um; derivativos de proteção e valores a pagar ou receber ficam de fora.${comp.sigilo > 0 ? ` A CVM permite manter a lista de ativos sob sigilo por alguns meses: ${fmtU(comp.sigilo / ((comp.por_tipo || []).reduce((a, x) => a + x.valor, 0) || 1), "pct")} da carteira aparece só pelo total do tipo, e as maiores posições abaixo mostram apenas o que já é público.` : ""}` : ehAgro ? "Por tipo de ativo: valores do Informe Mensal de Fiagro. Prazo: percentual dos ativos com vencimento em cada faixa." : "Por segmento: cotas de outros FIIs entram pelo segmento declarado à CVM por cada fundo, e os imóveis são repartidos pela receita de cada um. Vencimento: percentual da receita contratada por prazo até o vencimento."}</p>
    ${(d.imoveis || []).length ? `<details class="cartao recolhe" style="margin-top:16px"><summary><h3>Imóveis <span class="muted">${d.imoveis.length}</span></h3></summary><div class="tabela-wrap"><table class="resp"><thead><tr><th>Imóvel</th><th>Segmento</th><th>Local</th><th class="n">Área (m²)</th><th class="n">Vacância</th><th class="n">% da receita</th></tr></thead><tbody>
      ${d.imoveis.map((m) => `<tr><td data-label="Imóvel"><b>${esc(m.nome)}</b><br><span class="muted">${esc(m.classe)}</span></td><td data-label="Segmento">${esc(m.segmento)}</td><td data-label="Local">${esc(m.endereco)}</td><td class="n" data-label="Área">${ok(m.area) ? nf2.format(m.area) : ND}</td><td class="n" data-label="Vacância">${fmtU(m.vacancia, "pct")}</td><td class="n" data-label="% da receita">${fmtU(m.pct_receitas, "pct")}</td></tr>`).join("")}
    </tbody></table></div></details>` : ""}
    ${(comp.carteira_top || []).length ? `<details class="cartao recolhe" style="margin-top:16px"><summary><h3>Maiores posições <span class="muted">${comp.carteira_top.length}</span></h3></summary><div class="tabela-wrap"><table class="resp"><thead><tr><th>Ativo</th><th>Tipo</th><th>Segmento</th><th class="n">Valor</th></tr></thead><tbody>
      ${comp.carteira_top.map((x) => `<tr><td data-label="Ativo">${esc(x.nome || "n/d")}</td><td data-label="Tipo">${esc(x.tipo)}</td><td data-label="Segmento">${esc(x.segmento)}</td><td class="n" data-label="Valor">R$ ${grande(x.valor)}</td></tr>`).join("")}
    </tbody></table></div></details>` : ""}
  </section>

  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Relatórios e comunicados</h2><p class="sub" style="margin:0">${ehInfra ? `Relatório mensal do gestor ${/XP/.test((rel || {}).categoria || "") ? "publicado pela gestora" : "entregue à B3"} e documentos enviados à CVM (regulamento, demonstrações, fatos relevantes e assembleias). Notícias de jornal não entram.` : "Documentos oficiais do fundo no FundosNet (B3); notícias de jornal não entram."}</p></div>
    ${ehInfra && rel ? (() => {
      const rs = docs.filter((x) => grupoDoc(x) === "gerencial" && x.mes).sort((x, y) => y.mes.localeCompare(x.mes)), cap = (s) => s[0].toUpperCase() + s.slice(1);
      return `<div class="cartao" style="margin-bottom:14px"><div class="rel-mensal"><div><h3>Relatório mensal do gestor</h3><p class="sub" style="margin:4px 0 0">${esc(cap(rel.referencia))}${rel.entrega ? ` · entregue em ${dataBR(rel.entrega.slice(0, 10))}` : ""} · PDF oficial</p></div><a class="btn" href="${esc(rel.link)}" target="_blank" rel="noopener">Abrir relatório ↗</a></div>${rs.length > 1 ? `<div class="sub" style="margin:14px 0 8px">Meses anteriores</div><div class="chips">${rs.slice(1, 13).map((x) => `<a class="chip" href="${esc(x.link)}" target="_blank" rel="noopener">${esc(cap(x.referencia))}</a>`).join("")}</div>` : ""}</div>`;
    })() : ""}
    <div class="cartao"><div class="chips" id="fii-doc-filtro" style="margin-bottom:10px">${GRUPOS_DOC.filter(([k]) => k === "todos" || docs.some((x) => grupoDoc(x) === k)).map(([k, n], i) => `<button class="chip${i === 0 ? " ativo" : ""}" data-g="${k}">${n} <span class="muted">${k === "todos" ? docs.length : docs.filter((x) => grupoDoc(x) === k).length}</span></button>`).join("")}</div>
      <div id="fii-docs"></div><button class="btn peq" id="fii-docs-mais" hidden>Ver mais</button></div></section>`;

  // documentos com filtro
  let filtroDoc = "todos", limiteDoc = 15;
  const desenharDocs = () => {
    const l = docs.filter((x) => filtroDoc === "todos" || grupoDoc(x) === filtroDoc);
    $("#fii-docs").innerHTML = l.slice(0, limiteDoc).map((x) => `<div class="noticia"><div class="doc-data">${x.entrega || !x.mes ? `Entregue em ${quando(x.entrega)}` : `Mês de ${esc(x.referencia)}`}</div><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.tipo || x.categoria)}${x.especie ? ` · ${esc(x.especie)}` : ""}</a>${grupoDoc(x) === "gerencial" ? ' <span class="badge pos">Relatório</span>' : grupoDoc(x) === "fato" ? ' <span class="badge alerta">Fato relevante</span>' : ""}<div class="meta">${esc(x.categoria)}${x.referencia ? ` · ${/assembl/i.test(x.categoria) ? "assembleia em" : "referente a"} ${esc(x.referencia)}` : ""}</div></div>`).join("") || '<p class="vazio">Nenhum documento deste tipo.</p>';
    $("#fii-docs-mais").hidden = l.length <= limiteDoc;
  };
  desenharDocs();
  $$("#fii-doc-filtro button").forEach((b) => b.onclick = () => { $$("#fii-doc-filtro button").forEach((x) => x.classList.toggle("ativo", x === b)); filtroDoc = b.dataset.g; limiteDoc = 15; desenharDocs(); });
  $("#fii-docs-mais").onclick = () => { limiteDoc += 15; desenharDocs(); };
  // gráficos
  const graficoPrecoFii = async (anos) => {
    const r = D.cache["rt" + t] || (D.cache["rt" + t] = await j(`data/retorno/${t}.json`, null));
    const el = $("#g-fii-preco"); if (!el || !r) return;
    const corte = new Date(); corte.setFullYear(corte.getFullYear() - anos);
    const serie = r.semanal.filter(([dd]) => new Date(dd) >= corte);
    charts = charts.filter((ch) => { if (ch.canvas === el) { ch.destroy(); return false; } return true; });
    const subiu = serie.length > 1 && serie[serie.length - 1][1] >= serie[0][1], linha = subiu ? cor("--pos") : cor("--neg");
    const g = el.getContext("2d").createLinearGradient(0, 0, 0, 300); g.addColorStop(0, linha + "40"); g.addColorStop(1, linha + "00");
    const ch = new Chart(el, { type: "line", data: { labels: serie.map(([dd]) => dataBR(dd)), datasets: [{ label: t, data: serie.map((x) => x[1]), borderColor: linha, backgroundColor: g, borderWidth: 1.6, pointRadius: 0, fill: true, tension: 0.1 }] }, options: optGraf({ moeda: "R$ ", legenda: false }), plugins: [PLUGIN_MEDIR] });
    charts.push(ch); ativarMedicao(ch, el, "R$");
  };
  graficoPrecoFii(1);
  $$("#fii-per button").forEach((b) => b.onclick = () => { $$("#fii-per button").forEach((x) => x.classList.toggle("ativo", x === b)); graficoPrecoFii(+b.dataset.p); });
  const ms = d.mensal || [];
  const graficoEvol = (modo) => {
    const el = $("#g-fii-evol"); if (!el) return;
    charts = charts.filter((ch) => { if (ch.canvas === el) { ch.destroy(); return false; } return true; });
    const rendMes = {};
    prov.forEach((x) => { const k = x.data_base.slice(0, 7); rendMes[k] = (rendMes[k] || 0) + x.valor; });
    const posMes = Object.fromEntries(ms.map((m) => [m.ref, m]));
    let chaves = [...new Set([...Object.keys(rendMes), ...Object.keys(posMes)])].sort();
    let rot, rend, vp, pl;
    if (modo === "ano") {
      const anos = [...new Set(chaves.map((k) => k.slice(0, 4)))].sort();
      const ultimoDoAno = (y) => { const l = ms.filter((m) => m.ref.startsWith(y)); return l[l.length - 1] || {}; };
      rot = anos;
      rend = anos.map((y) => Object.entries(rendMes).filter(([k]) => k.startsWith(y)).reduce((acc, [, v]) => acc + v, 0) || null);
      vp = anos.map((y) => ultimoDoAno(y).vp_cota ?? null);
      pl = anos.map((y) => ok(ultimoDoAno(y).pl) ? ultimoDoAno(y).pl / 1e6 : null);
    } else {
      rot = chaves.map((k) => k.slice(5) + "/" + k.slice(2, 4));
      rend = chaves.map((k) => rendMes[k] ?? null);
      vp = chaves.map((k) => (posMes[k] || {}).vp_cota ?? null);
      pl = chaves.map((k) => ok((posMes[k] || {}).pl) ? posMes[k].pl / 1e6 : null);
    }
    const o = optGraf({ eixo2: true, legenda: true });
    o.scales.y.title = { display: true, text: "Rendimento por cota (R$)", color: cor("--txt-3") };
    o.scales.y2.title = { display: true, text: "VP por cota (R$)", color: cor("--txt-3") };
    o.scales.y3 = { display: false, position: "right", grid: { display: false } };
    o.plugins.tooltip.callbacks.label = (cx) => {
      const v = cx.parsed.y; if (!ok(v)) return `${cx.dataset.label}: n/d`;
      if (cx.dataset.yAxisID === "y3") return `Patrimônio líquido: R$ ${nf2.format(v)} mi`;
      if (cx.dataset.yAxisID === "y2") return `VP por cota: R$ ${nf2.format(v)}`;
      return `Rendimento por cota: R$ ${nf2.format(v)}`;
    };
    charts.push(new Chart(el, { data: { labels: rot, datasets: [
      { type: "bar", label: "Rendimento por cota", data: rend, backgroundColor: cor("--serie"), borderRadius: 3, yAxisID: "y", order: 3 },
      { type: "line", label: "VP por cota", data: vp, borderColor: cor("--serie-2"), backgroundColor: cor("--serie-2"), borderWidth: 2, pointRadius: modo === "ano" ? 3 : 0, spanGaps: true, yAxisID: "y2", order: 1 },
      { type: "line", label: "Patrimônio líquido", data: pl, borderColor: "#e8a33d", backgroundColor: "#e8a33d", borderDash: [6, 4], borderWidth: 2, pointRadius: modo === "ano" ? 3 : 0, spanGaps: true, yAxisID: "y3", order: 2 }] }, options: o }));
  };
  graficoEvol("mes");
  $$("#fii-evol-ab button").forEach((b) => b.onclick = () => { $$("#fii-evol-ab button").forEach((x) => x.classList.toggle("ativo", x === b)); graficoEvol(b.dataset.v); });
  const seg = pctTot(comp.por_segmento || []), tp = pctTot(comp.por_tipo || []);
  rosca($("#g-fii-seg"), seg.map((x) => x[0]), seg.map((x) => x[1]));
  rosca($("#g-fii-tipo"), tp.map((x) => x[0]), tp.map((x) => x[1]));
  const resto = (l) => { const s0 = l.reduce((a, x) => a + x[1], 0); return s0 > 0 && s0 < 0.995 ? [...l, ["Outros ou não informado", 1 - s0]] : l; };
  const vc = resto((comp.vencimento_contratos || []).map((x) => [x.faixa, x.pct])), ix = resto((comp.indexador_contratos || []).map((x) => [x.indexador, x.pct]));
  rosca($("#g-fii-venc"), vc.map((x) => x[0]), vc.map((x) => x[1]));
  rosca($("#g-fii-idx"), ix.map((x) => x[0]), ix.map((x) => x[1]));
  const pz = resto((comp.vencimento_ativos || []).map((x) => [x.faixa, x.pct]));
  rosca($("#g-fii-prazo"), pz.map((x) => x[0]), pz.map((x) => x[1]));
}
function fMes(ref) { const M = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]; return ref && /^\d{4}-\d{2}/.test(ref) ? `${M[+ref.slice(5, 7) - 1]} de ${ref.slice(0, 4)}` : (ref || "n/d"); }
function pgComparar(app, q) {
  let sel = (q.get("t") || "").split(",").map((x) => x.trim().toUpperCase()).filter((x) => D.fund[x]);
  const setor = q.get("setor");
  if (setor) sel = D.univ.filter((a) => a.setor_micro === setor || a.setor_macro === setor).map((a) => a.ticker);
  sel = [...new Set(sel)].slice(0, 8);
  const setoresMacro = [...new Set(D.univ.map((a) => a.setor_macro))].sort(), setoresMicro = [...new Set(D.univ.map((a) => a.setor_micro))].sort();
  const atualizar = (lista, s) => { location.hash = s ? `#/comparar?setor=${encodeURIComponent(s)}` : `#/comparar?t=${lista.join(",")}`; };
  app.innerHTML = `${trilha([["Comparador"]])}<div class="cab-pagina"><div><h1>Comparador</h1><p>Escolha de 2 a 8 empresas ou carregue um setor inteiro. O endereço da página guarda a seleção.</p></div></div>
  <div class="cartao"><div class="linha">
    <div class="chips">${sel.map((t) => `<button class="chip ativo" data-rm="${t}">${logo(t)}${t}<span class="x">✕</span></button>`).join("") || '<span class="muted">Nenhuma empresa selecionada.</span>'}</div>
    <select id="cmp-add"><option value="">Adicionar empresa</option>${D.univ.filter((a) => !sel.includes(a.ticker)).map((a) => `<option value="${a.ticker}">${a.ticker} · ${esc(a.nome)}</option>`).join("")}</select>
    <select id="cmp-setor"><option value="">Carregar setor</option><optgroup label="Setor">${setoresMacro.map((s) => `<option>${esc(s)}</option>`).join("")}</optgroup><optgroup label="Subsetor">${setoresMicro.map((s) => `<option>${esc(s)}</option>`).join("")}</optgroup></select>
    ${sel.length ? '<button class="btn peq" id="cmp-limpar">Limpar</button>' : ""}</div></div><div id="cmp-saida"></div>`;
  $$("[data-rm]").forEach((b) => b.onclick = () => atualizar(sel.filter((x) => x !== b.dataset.rm)));
  $("#cmp-add").onchange = (e) => { if (e.target.value && sel.length < 8) atualizar([...sel, e.target.value]); };
  $("#cmp-setor").onchange = (e) => e.target.value && atualizar(null, e.target.value);
  if ($("#cmp-limpar")) $("#cmp-limpar").onclick = () => atualizar([]);
  if (sel.length < 2) { $("#cmp-saida").innerHTML = '<div class="cartao"><p class="vazio">Selecione pelo menos 2 empresas.</p></div>'; return; }
  const usa = (t, k) => !suprimido(t, k);
  const lider = (L) => sel.filter((t) => usa(t, L.k) && ok(val(t, L.k))).sort((a, b) => L.dir * (val(b, L.k) - val(a, L.k)))[0];
  const mini = (k) => {
    const m = meta(k), vs = sel.map((t) => [t, usa(t, k) ? val(t, k) : null]).filter(([, v]) => ok(v));
    if (!vs.length) return "";
    const mx = Math.max(...vs.map(([, v]) => Math.abs(v))) || 1;
    return `<div class="mini"><h4>${esc(rot(k))} ${tip(k)}</h4><div class="barras">${vs.sort((a, b) => (m.direcao || 1) * (b[1] - a[1])).map(([t, v]) => `<div class="linha-barra"><span><b>${t}</b></span><span class="barra"><i style="left:0;width:${Math.max(3, Math.abs(v) / mx * 100)}%;background:${v >= 0 ? "var(--acento)" : "var(--neg)"}"></i></span><span class="num">${stripTags(fmt(t, k, v))}</span></div>`).join("")}</div></div>`;
  };
  const grupos = ["TIR", "Valuation", "Rentabilidade", "Eficiência", "Endividamento", "Crescimento", "Caixa", "Proventos", "Governança", "Tamanho", "Banco", "Seguradora", "Holding", "Cripto", "BDR"];
  const im = D.imeta.indicadores;
  let corpo = `<tr class="grupo-linha"><td colspan="${sel.length + 1}">Resumo</td></tr>` + ["setor_micro", "porte", "preco", "var_12m", "valor_mercado_brl", "nota_criterios", "fcl", "margem_fcl"].map((k) => linhaCmp(k, sel)).join("");
  for (const g of grupos) {
    const ks = Object.keys(im).filter((k) => im[k].grupo === g && !["preco", "valor_mercado"].includes(k)).filter((k) => sel.some((t) => ok(val(t, k))));
    if (ks.length) corpo += `<tr class="grupo-linha"><td colspan="${sel.length + 1}">${esc(g)}</td></tr>` + ks.map((k) => linhaCmp(k, sel)).join("");
  }
  $("#cmp-saida").innerHTML = `<section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Destaques da seleção</h2></div><div class="lideres">${LIDERES.map((L) => [L, lider(L)]).filter(([, t]) => t).map(([L, t]) =>
    `<div class="lider"><div class="r">${esc(L.nome)}</div>${empresa(t, { cls: "p" })}<div class="v">${fmt(t, L.k)}</div></div>`).join("")}</div></section>
  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Indicadores-chave</h2></div><div class="mini-grade">${MINIS.map(mini).join("")}</div></section>
  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra">Todos os indicadores</h2><div class="linha"><span class="sub">Verde marca o melhor e vermelho o pior de cada linha.</span><button class="btn peq prim" id="cmp-xls">Baixar Excel</button></div></div>
  <div class="tabela-wrap alta"><table><thead><tr><th>Indicador</th>${sel.map((t) => `<th class="n"><a href="#/ativo/${t}" class="empresa" style="justify-content:flex-end">${logo(t, "p")}<span class="tk">${t}</span></a></th>`).join("")}</tr></thead><tbody>${corpo}</tbody></table></div></section>`;
  $("#cmp-xls").onclick = () => exportarComparador(sel);
}
function exportarComparador(sel) {
  const im = D.imeta.indicadores;
  const ks = ["setor_micro", "porte", "preco", "var_12m", "valor_mercado_brl", "nota_criterios", "margem_fcl", ...Object.keys(im).filter((k) => !["preco", "valor_mercado", "nota_criterios"].includes(k) && sel.some((t) => ok(val(t, k))))];
  baixarExcel("comparador", [{ nome: "Comparador", cab: ["Indicador", ...sel.map((t) => `${t} (${A(t).nome})`)], linhas: ks.map((k) => [cabCol(k), ...sel.map((t) => valCol(t, k))]) }]);
}
function linhaCmp(k, sel) {
  const m = meta(k), dir = m.direcao || 0;
  const vs = sel.map((t) => suprimido(t, k) ? null : val(t, k));
  const nums = vs.filter(ok);
  let best = null, worst = null;
  if (dir && nums.length >= 2 && m.unidade !== "txt") {
    best = dir > 0 ? Math.max(...nums) : Math.min(...nums);
    worst = dir > 0 ? Math.min(...nums) : Math.max(...nums);
    if (best === worst) best = worst = null;
  }
  return `<tr><td>${esc(m.nome)} ${tip(k)}</td>${sel.map((t, i) => {
    const v = vs[i];
    const cls = ok(v) && v === best ? "melhor" : ok(v) && v === worst ? "pior" : "";
    const txt = k === "preco" ? (ok(v) ? moedaPreco(t) + " " + nf2.format(v) : ND) : k.startsWith("var_") ? varHtml(v) : m.unidade === "txt" ? esc(v || "n/d") : fmt(t, k, v);
    return `<td class="n ${cls}">${txt}</td>`;
  }).join("")}</tr>`;
}

/* =====================================================================
   FILTROS AVANÇADOS
   ===================================================================== */
function pgFiltros(app) {
  const s = EST.scr;
  const macros = [...new Set(D.univ.map((a) => a.setor_macro))].sort(), micros = [...new Set(D.univ.map((a) => a.setor_micro))].sort();
  const indicadoresNum = Object.keys(D.imeta.indicadores).filter((k) => meta(k).unidade !== "txt");
  const favs = lsGet("filtros_favoritos", {});
  app.innerHTML = `${trilha([["Ações", "#/ativos?seg=ACAO_BR"], ["Filtros avançados"]])}<div class="cab-pagina"><div><h1>Filtros avançados</h1><p>Combine critérios. O resultado atualiza na hora e pode ser exportado.</p></div></div>
  <div class="cartao">
    <div class="segmentado" id="scr-seg">${[["TODOS", "Todos"], ["ACAO_BR", "Ações"], ["BDR", "BDRs"], ["STOCK", "Stocks"]].map(([k, n]) => `<button data-s="${k}" class="${s.seg === k ? "ativo" : ""}">${n}</button>`).join("")}</div><div class="espaco"></div>
    <div class="grade g4">
      <label class="campo">Setor<select id="f-macro"><option value="">Todos</option>${macros.map((x) => `<option ${s.macro === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
      <label class="campo">Subsetor<select id="f-micro"><option value="">Todos</option>${micros.map((x) => `<option ${s.micro === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
      <label class="campo">Porte<select id="f-porte"><option value="">Todos</option>${["Large cap", "Mid cap", "Small cap", "Micro cap"].map((x) => `<option ${s.porte === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      <label class="campo">Qualidade contábil mínima (0 a 9)<select id="f-pio"><option value="">Qualquer</option>${[5, 6, 7, 8].map((v) => `<option ${+s.pioMin === v ? "selected" : ""} value="${v}">${v} ou mais</option>`).join("")}</select></label>
      <label class="campo">Nota por critérios mínima<select id="f-nota"><option value="">Qualquer</option>${[5, 6, 7, 8].map((v) => `<option ${+s.notaMin === v ? "selected" : ""} value="${v}">${v} ou mais</option>`).join("")}</select></label>
      <label class="campo">TIR implícita mínima (%)<input type="number" id="f-tir" step="0.5" value="${esc(s.tirMin)}"></label>
      <label class="campo">Liquidez diária mínima (R$ milhões)<input type="number" id="f-liq" step="1" value="${esc(s.liqMin)}"></label>
      <label class="campo">Cenário macro favorável<select id="f-cen"><option value="">Nenhum</option>${Object.entries(CENARIOS).map(([k, c]) => `<option value="${k}" ${s.cenario === k ? "selected" : ""}>${c}</option>`).join("")}</select></label>
      <label class="campo">&nbsp;<span class="linha" style="min-height:38px"><input type="checkbox" id="f-rec" ${s.semRec ? "checked" : ""}> Ocultar empresas em recuperação</span></label>
      <label class="campo">&nbsp;<span class="linha" style="min-height:38px"><input type="checkbox" id="f-estado" ${s.semEstado ? "checked" : ""}> Ocultar empresas com interferência estatal</span></label>
    </div>
    <h4>Faixas de indicadores</h4><div id="f-faixas"></div>
    <div class="linha" style="margin-top:10px"><select id="f-novo"><option value="">Adicionar faixa de indicador</option>${indicadoresNum.map((k) => `<option value="${k}">${esc(meta(k).nome)}</option>`).join("")}</select></div>
    <div class="espaco"></div>
    <div class="linha entre"><div class="linha">
      <select id="f-favs"><option value="">Filtros salvos</option>${Object.keys(favs).map((n) => `<option>${esc(n)}</option>`).join("")}</select>
      <button class="btn peq" id="f-salvar">Salvar filtro</button><button class="btn peq" id="f-apagar">Apagar salvo</button><button class="btn peq" id="f-limpar">Limpar</button></div>
      <button class="btn prim" id="f-csv">Baixar Excel</button></div>
  </div>
  <section class="secao"><div class="secao-cab"><h2 class="titulo-barra" id="f-qtd"></h2></div><div id="f-res"></div></section>`;
  const faixas = () => {
    $("#f-faixas").innerHTML = EST.scrFiltros.map((f, i) => {
      const vs = D.tickers.map((t) => val(t, f.k)).filter(ok);
      const mn = vs.length ? Math.min(...vs) : 0, mx = vs.length ? Math.max(...vs) : 1, passo = (mx - mn) / 100 || 0.01;
      if (f.min === null || f.min === undefined) f.min = mn;
      if (f.max === null || f.max === undefined) f.max = mx;
      return `<div class="filtro-linha"><div><b>${esc(meta(f.k).nome)}</b><div class="sub">${stripTags(fmtU(f.min, meta(f.k).unidade))} a ${stripTags(fmtU(f.max, meta(f.k).unidade))}</div></div>
      <label class="campo">mínimo<input type="range" min="${mn}" max="${mx}" step="${passo}" value="${f.min}" data-i="${i}" data-l="min"></label>
      <label class="campo">máximo<input type="range" min="${mn}" max="${mx}" step="${passo}" value="${f.max}" data-i="${i}" data-l="max"></label>
      <button class="btn peq" data-del="${i}">Remover</button></div>`;
    }).join("");
    $$("#f-faixas input[type=range]").forEach((r) => r.oninput = (e) => { EST.scrFiltros[+e.target.dataset.i][e.target.dataset.l] = +e.target.value; faixas(); aplicar(); });
    $$("#f-faixas [data-del]").forEach((b) => b.onclick = () => { EST.scrFiltros.splice(+b.dataset.del, 1); faixas(); aplicar(); });
  };
  const resultado = () => {
    let l = filtroSeg(D.tickers, s.seg);
    if (s.macro) l = l.filter((t) => A(t).setor_macro === s.macro);
    if (s.micro) l = l.filter((t) => A(t).setor_micro === s.micro);
    if (s.porte) l = l.filter((t) => val(t, "porte") === s.porte);
    if (s.pioMin) l = l.filter((t) => ok(ind(t).piotroski) && ind(t).piotroski >= +s.pioMin);
    if (s.notaMin) l = l.filter((t) => entraNota(t) && ind(t).nota_criterios >= +s.notaMin);
    if (s.tirMin !== "" && s.tirMin !== null) l = l.filter((t) => !semValuation(t) && ok(ind(t).tir_implicita) && ind(t).tir_implicita * 100 >= +s.tirMin);
    if (s.liqMin !== "" && s.liqMin !== null) l = l.filter((t) => ok((D.prices[t] || {}).liquidez_21) && D.prices[t].liquidez_21 >= +s.liqMin * 1e6);
    if (s.semRec) l = l.filter((t) => !isRec(t));
    if (s.semEstado) l = l.filter((t) => !estado(t));
    if (s.cenario) l = l.filter((t) => ((A(t).sensibilidade || {})[s.cenario] ?? 0) >= 1);
    for (const f of EST.scrFiltros) l = l.filter((t) => { const v = val(t, f.k); return ok(v) && v >= f.min - 1e-12 && v <= f.max + 1e-12; });
    return ordenar(l, "valor_mercado_brl", -1);
  };
  const colunas = () => [...new Set(["setor_micro", "preco", ...EST.scrFiltros.map((f) => f.k), "nota_criterios", "pl", "roe", "dy", "tir_implicita", "piotroski"])];
  const aplicar = () => {
    const l = resultado();
    $("#f-qtd").textContent = `${l.length} empresa${l.length === 1 ? "" : "s"}`;
    $("#f-res").innerHTML = tabela(l, colunas(), { alta: true });
    ligarLinhas($("#f-res"));
  };
  const ler = () => { Object.assign(s, { macro: $("#f-macro").value, micro: $("#f-micro").value, porte: $("#f-porte").value, pioMin: $("#f-pio").value, notaMin: $("#f-nota").value, tirMin: $("#f-tir").value,
    liqMin: $("#f-liq").value, cenario: $("#f-cen").value, semRec: $("#f-rec").checked, semEstado: $("#f-estado").checked }); aplicar(); };
  $$("#scr-seg button").forEach((c) => c.onclick = () => { s.seg = c.dataset.s; $$("#scr-seg button").forEach((x) => x.classList.toggle("ativo", x === c)); aplicar(); });
  ["#f-macro", "#f-micro", "#f-porte", "#f-pio", "#f-nota", "#f-tir", "#f-liq", "#f-cen", "#f-rec", "#f-estado"].forEach((id) => { $(id).onchange = ler; $(id).oninput = ler; });
  $("#f-novo").onchange = (e) => { if (e.target.value) { EST.scrFiltros.push({ k: e.target.value, min: null, max: null }); e.target.value = ""; faixas(); aplicar(); } };
  $("#f-salvar").onclick = () => { const nome = prompt("Nome do filtro:"); if (!nome) return; const fv = lsGet("filtros_favoritos", {}); fv[nome] = { scr: { ...s }, faixas: EST.scrFiltros }; lsSet("filtros_favoritos", fv); pgFiltros(app); };
  $("#f-favs").onchange = (e) => { const fv = lsGet("filtros_favoritos", {})[e.target.value]; if (fv) { Object.assign(EST.scr, fv.scr); EST.scrFiltros = fv.faixas || []; pgFiltros(app); } };
  $("#f-apagar").onclick = () => { const n = $("#f-favs").value; if (!n) return; const fv = lsGet("filtros_favoritos", {}); delete fv[n]; lsSet("filtros_favoritos", fv); pgFiltros(app); };
  $("#f-limpar").onclick = () => { EST.scr = { seg: "TODOS", macro: "", micro: "", porte: "", tirMin: "", liqMin: "", pioMin: "", semRec: true, cenario: "" }; EST.scrFiltros = []; pgFiltros(app); };
  $("#f-csv").onclick = () => exportarTabela("filtro", resultado(), colunas());
  faixas(); aplicar();
}
/* ---------------- exportação para Excel (.xlsx, gerado no navegador com SheetJS) */
const XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
function carregarXLSX() {
  if (window.XLSX) return Promise.resolve();
  return new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = XLSX_URL; sc.onload = res; sc.onerror = () => rej(new Error("Não foi possível carregar o gerador de Excel. Verifique a conexão.")); document.head.appendChild(sc); });
}
async function baixarExcel(arquivo, abas) {
  try { await carregarXLSX(); } catch (e) { alert(e.message); return; }
  const wb = XLSX.utils.book_new();
  for (const a of abas) {
    const ws = XLSX.utils.aoa_to_sheet([a.cab, ...a.linhas]);
    ws["!cols"] = a.cab.map((c, i) => ({ wch: Math.min(48, Math.max(8, String(c).length + 2, ...a.linhas.slice(0, 300).map((l) => String(l[i] ?? "").length + 2))) }));
    XLSX.utils.book_append_sheet(wb, ws, a.nome.slice(0, 31));
  }
  XLSX.writeFile(wb, `${arquivo}_${D.meta.data_fechamento || "dados"}.xlsx`);
}
function cabCol(k) { const u = meta(k).unidade; return rot(k) + (u === "pct" ? " (%)" : ""); }
function valCol(t, k) {
  const v = val(t, k);
  if (k === "setor_micro" || k === "setor_macro" || meta(k).unidade === "txt") return v ?? "";
  if (!ok(v) || suprimido(t, k)) return "";
  return meta(k).unidade === "pct" ? Math.round(v * 10000) / 100 : Math.round(v * 100) / 100;
}
function exportarTabela(arquivo, lista, colunas) {
  const cols = colunas.filter((k) => !["ticker", "nome", "empresa"].includes(k));
  baixarExcel(arquivo, [{ nome: "Ativos", cab: ["Ticker", "Empresa", "Moeda dos fundamentos", ...cols.map(cabCol)], linhas: lista.map((t) => [t, A(t).nome, moedaDe(t), ...cols.map((k) => valCol(t, k))]) }]);
}
function exportarAgenda(seg, permitidos) {
  const { prox, recentes } = agendaLista(seg, permitidos);
  baixarExcel("calendario_resultados", [
    { nome: "Próximos resultados", cab: ["Data", "Ticker", "Empresa", "Período", "Situação", "Critério da data", "Prazo legal"],
      linhas: prox.map(([t, x]) => [dataBR(x.data), t, A(t).nome, x.rotulo || "", x.criterio && x.criterio.includes("Yahoo") ? "data informada" : "estimada", x.criterio || "", x.prazo_legal ? dataBR(x.prazo_legal) : ""]) },
    { nome: "Divulgados recentemente", cab: ["Data de entrega à CVM", "Ticker", "Empresa", "Período", "Documento", "Link"],
      linhas: recentes.map(([t, x]) => [dataBR(x.entrega), t, A(t).nome, x.rotulo || "", x.doc || "", x.link || ""]) },
  ]);
}

/* =====================================================================
   FAIXA DE MERCADO, RODAPÉ, BUSCA, TEMA, TOOLTIP
   ===================================================================== */
/* ---------------- faixa de cotações: dados ao vivo e arraste com o mouse */
const AO_VIVO = { url: "https://raw.githubusercontent.com/luizfrb529/analise-fundamentalista/refs/heads/mercado/mercado.json",
  cambio: "https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL,BTC-USD", intervaloMs: 60000 };
const FAIXA = { x: 0, pausado: false, arrastando: false, ultX: 0, moveu: 0, ultimo: 0, hora: null };
async function cotacoesAoVivo() {
  const m = D.macro;
  let hora = null;
  try {
    const r = await fetch(`${AO_VIVO.url}?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      const quando = new Date(j.atualizado_em);
      if (Date.now() - quando.getTime() < 36 * 3600e3) {   // ignora arquivo velho (fim de semana, robô parado)
        for (const [k, v] of Object.entries(j.itens || {})) if (ok(v.valor)) m[k] = { ...(m[k] || {}), valor: v.valor, var_dia: v.var_dia };
        hora = quando;
      }
    }
  } catch (e) { /* sem cotação ao vivo: fica o fechamento */ }
  try {
    const r = await fetch(AO_VIVO.cambio, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      const usa = (par, chave) => { const x = j[par]; if (x && isFinite(+x.bid)) m[chave] = { ...(m[chave] || {}), valor: +x.bid, var_dia: +x.pctChange / 100 }; };
      usa("USDBRL", "dolar"); usa("EURBRL", "euro"); usa("BTCBRL", "bitcoin_brl"); usa("BTCUSD", "bitcoin_usd");
      for (const par of ["USDBRL", "EURBRL", "BTCUSD"]) if (j[par] && +j[par].timestamp) { const q = new Date(+j[par].timestamp * 1000); if (!hora || q > hora) hora = q; }   // o Bitcoin negocia 24h: o relógio mostra a cotação mais recente
    }
  } catch (e) { /* idem */ }
  FAIXA.hora = hora;
  faixaMercado();
  if (PAGINA_VIVA.fn) PAGINA_VIVA.fn();      // páginas com preço de tela (commodities, bitcoin) se redesenham
}
/* Atualizar: um clique (no selo Tempo real ou no botão da página inicial) busca de novo as cotações da faixa
   e os preços de todos os ativos, e redesenha a página aberta mantendo a posição de rolagem */
let ATUALIZANDO = null;
function atualizarTudo() {
  if (ATUALIZANDO) return ATUALIZANDO;
  const marca = (on) => { $$("#faixa-status, #mapa-atualizar").forEach((el) => { el.classList.toggle("girando", on); if (el.tagName === "BUTTON") el.disabled = on; }); };
  marca(true);
  ATUALIZANDO = (async () => {
    const vivaAntes = PAGINA_VIVA.fn;
    await Promise.all([precosAoVivo(), cotacoesAoVivo()]);   // cotacoesAoVivo já redesenha a faixa e as páginas de preço de tela
    if (!vivaAntes) {
      const y = window.scrollY;
      if (rota().r === "" && HOME_REDESENHAR.fn) HOME_REDESENHAR.fn();
      else { await render(); }
      window.scrollTo(0, y);
    }
  })().catch(() => {}).finally(() => { ATUALIZANDO = null; marca(false); });
  return ATUALIZANDO;
}
function faixaMercado() {
  const m = D.macro || {};
  const pts = (x, pre = "") => x && ok(x.valor) ? { v: pre + nf2.format(x.valor), d: x.var_dia } : null;
  const taxa = (x, campo = "valor") => x && ok(x[campo]) ? { v: nf2.format(x[campo] * 100) + "%" } : null;
  const venc = m.ntnb_longa && m.ntnb_longa.vencimento ? m.ntnb_longa.vencimento.slice(0, 4) : "";
  const itens = [
    ["Ibovespa", pts(m.ibovespa), "pts", "ibovespa"], ["IDIV", pts(m.idiv), "pts", "idiv"], ["SMLL", pts(m.smll), "pts", "smll"], ["IFIX", pts(m.ifix), "pts", "ifix"], ["S&P 500", pts(m.sp500), "pts", "sp500"], ["Nasdaq", pts(m.nasdaq), "pts", "nasdaq"], ["EWZ", pts(m.ewz, "US$ "), "", "ewz"],
    ["Dólar", pts(m.dolar, "R$ "), "", "dolar"], ["Euro", pts(m.euro, "R$ "), "", "euro"], ["Bitcoin", pts(m.bitcoin_usd, "US$ "), "", "bitcoin_usd"],
    ["Brent", pts(m.brent, "US$ "), "", "brent"], ["Ouro", pts(m.ouro, "US$ "), "onça", "ouro"],
    ["Selic", taxa(m.selic), "a.a.", "selic"], ["CDI", taxa(m.cdi), "a.a.", "cdi"], ["IPCA 12m", taxa(m.ipca_12m), "", "ipca_12m"],
    [`NTN-B ${venc}`, m.ntnb_longa && ok(m.ntnb_longa.taxa) ? { v: "IPCA + " + nf2.format(m.ntnb_longa.taxa * 100) + "%" } : null, "", "ntnb_longa"],
    ["Treasury 10a", taxa(m.treasury_10y, "taxa"), "", "treasury_10y"], ["Treasury 20a", taxa(m.treasury_20y, "taxa"), "", "treasury_20y"],
  ].filter(([, x]) => x);
  const hora = FAIXA.hora
    ? `<i class="ponto-vivo"></i><span class="tempo-real">Tempo real</span><span class="v">${FAIXA.hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>`
    : `<span>Fechamento</span><span class="v">${dataBR(D.meta.data_fechamento)}</span>`;
  $("#faixa-status").innerHTML = hora;
  $("#faixa-status").title = `${FAIXA.hora ? `Última atualização das cotações às ${FAIXA.hora.toLocaleTimeString("pt-BR")}` : "Dados de fechamento"}. Clique para atualizar todos os preços da página.`;
  const html = itens.map(([r, x, u, k]) => `<span class="fx clicavel" data-k="${k}" title="Clique para ver o histórico"><span class="r">${esc(r)}</span><span class="v">${x.v}</span>${u ? `<span class="u">${u}</span>` : ""}${ok(x.d) ? `<span class="d ${sinal(x.d)}">${x.d > 0 ? "▲" : x.d < 0 ? "▼" : ""} ${nf2.format(Math.abs(x.d) * 100)}%</span>` : ""}</span>`).join("");
  $("#faixa-trilho").innerHTML = html + html;
  $("#faixa").title = FAIXA.hora
    ? `Cotações atualizadas às ${FAIXA.hora.toLocaleTimeString("pt-BR")}: câmbio e bitcoin em tempo real (AwesomeAPI); índices e commodities com atraso de até 15 minutos (Yahoo Finance). Arraste para rolar.`
    : `Fechamento de ${dataBR(D.meta.data_fechamento)}. Arraste para rolar.`;
}
function animarFaixa() {
  const faixa = $("#faixa"), trilho = $("#faixa-trilho");
  // mesma velocidade sempre, independente das configurações de movimento do aparelho
  const velocidade = 0.045;
  const avancar = (ts) => {
    const dt = FAIXA.ultimo ? Math.min(64, ts - FAIXA.ultimo) : 0;
    FAIXA.ultimo = ts;
    if (!FAIXA.pausado && !FAIXA.arrastando) FAIXA.x -= dt * velocidade;
    const meio = trilho.scrollWidth / 2;
    if (meio > 0) { while (FAIXA.x <= -meio) FAIXA.x += meio; while (FAIXA.x > 0) FAIXA.x -= meio; }
    trilho.style.transform = `translate3d(${FAIXA.x}px,0,0)`;
  };
  const passo = (ts) => { FAIXA.quadro = performance.now(); avancar(performance.now()); requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
  // plano B: se o aparelho suspender a animação (economia de bateria, app em segundo plano que volta), um relógio mantém a faixa andando
  setInterval(() => { if (!document.hidden && performance.now() - (FAIXA.quadro || 0) > 250) avancar(performance.now()); }, 40);
  // só o mouse pausa ao passar por cima; no celular o toque não deixa a faixa parada
  faixa.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") FAIXA.pausado = true; });
  faixa.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") FAIXA.pausado = false; });
  document.addEventListener("visibilitychange", () => { FAIXA.ultimo = 0; if (!matchMedia("(hover: hover)").matches) FAIXA.pausado = false; });
  faixa.addEventListener("pointerdown", (e) => { FAIXA.arrastando = true; FAIXA.ultX = e.clientX; FAIXA.moveu = 0; faixa.setPointerCapture(e.pointerId); faixa.classList.add("arrastando"); });
  faixa.addEventListener("pointermove", (e) => { if (!FAIXA.arrastando) return; const d = e.clientX - FAIXA.ultX; FAIXA.x += d; FAIXA.moveu += Math.abs(d); FAIXA.ultX = e.clientX; });
  const soltar = (e) => {
    const clique = FAIXA.arrastando && FAIXA.moveu < 6 && e.type === "pointerup";
    FAIXA.arrastando = false; faixa.classList.remove("arrastando"); if (e.pointerType !== "mouse") FAIXA.pausado = false;
    if (clique) { const alvo = document.elementFromPoint(e.clientX, e.clientY); const fx = alvo && alvo.closest(".fx[data-k]"); if (fx) modalMercado(fx.dataset.k); }
  };
  faixa.addEventListener("pointerup", soltar);
  faixa.addEventListener("pointercancel", soltar);
}
function rodape() {
  $("#rodape").innerHTML = `<p>Dados atualizados em ${D.meta.gerado_em ? new Date(D.meta.gerado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "n/d"} · preços de fechamento de ${dataBR(D.meta.data_fechamento)} · balanços até o ${esc(D.meta.balancos_ate || "n/d")}.</p>
  <p>Fontes: CVM, B3, SEC, Banco Central, Tesouro Direto, FRED e Yahoo Finance. Logos: brapi.dev. A fórmula de cada indicador está no ícone ⓘ ao lado do nome.</p>`;
}
function ligarBusca(inp, lista, botao) {
  let sel = 0;
  const achar = () => {
    const q = inp.value.trim().toLowerCase();
    if (!q || !D.univ) return [];
    const fiis = (D.fiis || []).map((f) => ({ ticker: f.ticker, nome: f.nome, setor_macro: "Fundo imobiliário", setor_micro: "FII " + (f.segmento || ""), fii: true }));
    const etfs = (D.etfs || []).map((e) => ({ ticker: e.ticker, nome: e.nome, setor_macro: "ETF", setor_micro: "ETF " + (GRUPO_ETF[e.grupo] || ""), rota: "etf" }));
    return [...D.univ, ...fiis, ...etfs].filter((a) => a.ticker.toLowerCase().includes(q) || a.nome.toLowerCase().includes(q) || a.setor_macro.toLowerCase().includes(q) || a.setor_micro.toLowerCase().includes(q))
      .sort((a, b) => (b.ticker.toLowerCase().startsWith(q) - a.ticker.toLowerCase().startsWith(q))).slice(0, 8);
  };
  const desenhar = () => { const r = achar(); lista.hidden = !r.length; lista.innerHTML = r.map((a, i) => `<a href="#/${a.rota || (a.fii ? "fii" : "ativo")}/${a.ticker}" class="${i === sel ? "sel" : ""}">${logo(a.ticker)}<span><b>${a.ticker}</b><span class="sub">${esc(a.nome)} · ${esc(a.setor_micro)}</span></span></a>`).join(""); };
  const ir = () => { const r = achar(); if (r[sel]) location.hash = `#/${r[sel].rota || (r[sel].fii ? "fii" : "ativo")}/${r[sel].ticker}`; else if (inp.value.trim()) { EST.tab.busca = inp.value.trim(); location.hash = "#/ativos?seg=TODOS"; } inp.value = ""; lista.hidden = true; inp.blur(); };
  inp.oninput = () => { sel = 0; desenhar(); };
  inp.onkeydown = (e) => {
    const r = achar();
    if (e.key === "ArrowDown") { sel = Math.min(sel + 1, r.length - 1); desenhar(); e.preventDefault(); }
    if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); desenhar(); e.preventDefault(); }
    if (e.key === "Enter") ir();
    if (e.key === "Escape") { lista.hidden = true; inp.blur(); }
  };
  if (botao) botao.onclick = ir;
  lista.onclick = () => { inp.value = ""; lista.hidden = true; };
  document.addEventListener("click", (e) => { if (!lista.contains(e.target) && e.target !== inp) lista.hidden = true; });
}
function tema() {
  $("#tema").onclick = () => {
    const novo = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", novo);
    const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.setAttribute("content", novo === "light" ? "#f6f7f9" : "#0b0c0e");
    try { localStorage.setItem("tema", novo); } catch (e) {}
    render();
  };
  $("#menu-btn").onclick = () => $("#menu").classList.toggle("aberto");
  $("#gaveta-btn").onclick = () => gaveta($("#gaveta").hidden);
  $("#gaveta-fechar").onclick = () => gaveta(false);
  $("#gaveta-fundo").onclick = () => gaveta(false);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#gaveta").hidden) gaveta(false); });
}
/* painel lateral com as ferramentas que não cabem no menu de cima */
function gaveta(abrir) {
  const g = $("#gaveta"), f = $("#gaveta-fundo"), b = $("#gaveta-btn");
  if (!g) return;
  g.hidden = !abrir; f.hidden = !abrir;
  b.setAttribute("aria-expanded", abrir ? "true" : "false");
  document.body.classList.toggle("gaveta-aberta", !!abrir);
  if (abrir) { const x = g.querySelector("a.ativo") || g.querySelector("a"); x && x.focus(); }
}
function tooltips() {
  const tt = $("#tooltip");
  // data-tiph: dica com formatação (HTML montado pelo próprio site, com textos já escapados)
  const mostrar = (el) => {
    if (el.dataset.tiph) { tt.innerHTML = el.dataset.tiph; tt.classList.add("rica"); }
    else { tt.textContent = el.dataset.tip; tt.classList.remove("rica"); }
    tt.hidden = false;
  };
  document.addEventListener("mouseover", (e) => {
    const el = e.target.closest("[data-tip],[data-tiph]");
    if (!el || !(el.dataset.tip || el.dataset.tiph)) { tt.hidden = true; return; }
    mostrar(el);
  });
  document.addEventListener("mousemove", (e) => {
    if (tt.hidden) return;
    const w = tt.offsetWidth, h = tt.offsetHeight;
    tt.style.left = Math.max(8, Math.min(e.clientX + 12, innerWidth - w - 8)) + "px";
    tt.style.top = (e.clientY + 16 + h > innerHeight ? e.clientY - h - 10 : e.clientY + 16) + "px";
  });
  // toque (celular): abre a dica embaixo do ícone; tocar fora fecha
  document.addEventListener("click", (e) => {
    if (!matchMedia("(hover: none)").matches) return;
    const el = e.target.closest("[data-tip],[data-tiph]");
    if (!el || !(el.dataset.tip || el.dataset.tiph)) { tt.hidden = true; return; }
    e.preventDefault(); e.stopPropagation();
    mostrar(el);
    const b = el.getBoundingClientRect(), w = tt.offsetWidth, h = tt.offsetHeight;
    tt.style.left = Math.max(8, Math.min(b.left + b.width / 2 - w / 2, innerWidth - w - 8)) + "px";
    tt.style.top = (b.bottom + 8 + h > innerHeight ? b.top - h - 8 : b.bottom + 8) + "px";
  }, true);
  addEventListener("scroll", () => { if (matchMedia("(hover: none)").matches) tt.hidden = true; }, { passive: true });
}
async function sha256(txt) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
}
function pedirSenha() {
  return new Promise((res) => {
    try { if (sessionStorage.getItem("liberado") === "1") return res(); } catch (e) {}
    const b = $("#bloqueio"); b.hidden = false; $("#senha").focus();
    $("#form-senha").onsubmit = async (e) => {
      e.preventDefault();
      if ((await sha256($("#senha").value)) === CONFIG.SENHA_SHA256) { try { sessionStorage.setItem("liberado", "1"); } catch (er) {} b.hidden = true; res(); }
      else $("#senha-erro").hidden = false;
    };
  });
}

/* =====================================================================
   INÍCIO
   ===================================================================== */
(async function iniciar() {
  if (CONFIG.MODO_PRIVADO) { document.querySelector(".topo").hidden = true; await pedirSenha(); document.querySelector(".topo").hidden = false; }
  tema(); tooltips();
  try { await carregar(); }
  catch (e) {
    $("#app").innerHTML = `<div class="cartao"><h2>Não foi possível carregar os dados</h2><p>${esc(e.message)}</p><p class="sub">Rode o pipeline (rodar_local.bat) e abra o site por um servidor local (http://localhost:8000).</p></div>`;
    return;
  }
  ligarBusca($("#busca"), $("#busca-lista"));
  { const st = $("#faixa-status"); st.setAttribute("role", "button"); st.tabIndex = 0; st.onclick = () => atualizarTudo(); st.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); atualizarTudo(); } }; }
  montarMenus();
  contarEstudar();
  await Promise.race([precosAoVivo(), new Promise((r) => setTimeout(r, 3000))]);
  faixaMercado();
  animarFaixa();
  // a cada minuto busca o preço de tela; se o robô publicou preços novos, a página inicial se redesenha sozinha
  // (antes só os dados mudavam e o mapa ficava parado até o clique em Atualizar, descolando do relógio da faixa)
  setInterval(async () => {
    const antes = D.vivoHora;
    await precosAoVivo();
    if (D.vivoHora !== antes && !document.hidden && rota().r === "" && HOME_REDESENHAR.fn && !ATUALIZANDO) {
      const y = window.scrollY; HOME_REDESENHAR.fn(); window.scrollTo(0, y);
    }
  }, AO_VIVO.intervaloMs);
  cotacoesAoVivo();
  setInterval(cotacoesAoVivo, AO_VIVO.intervaloMs);
  rodape();
  window.addEventListener("hashchange", render);
  render();
})();

/* ---------------- ordenar qualquer tabela clicando no cabeçalho (1º clique: maior para menor; 2º: menor para maior).
   Vale para todas as tabelas do site (ações, BDRs, FIIs, stocks, rankings, comparador...). Texto ordena de A a Z. */
function valorCelula(td) {
  if (!td) return null;
  const bruto = (td.dataset.v !== undefined ? td.dataset.v : td.innerText || "").trim();
  if (!bruto || /^(n\/d|nd|—|-|–)$/i.test(bruto)) return null;
  const data = bruto.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (data) return { n: Number(data[3] + data[2] + data[1]) };
  const limpo = bruto.replace(/R\$|US\$|€|%|▲|▼|\bpts?\b|\bpp\b|\bx\b|\b(bi|mi|mil|tri)\b|[\s()+]/gi, "");
  if (/[a-zà-ú]/i.test(limpo)) return { t: bruto.toLocaleLowerCase("pt-BR") };
  const m = bruto.match(/[-−]?\d[\d.]*(,\d+)?/);
  if (!m) return { t: bruto.toLocaleLowerCase("pt-BR") };
  let n = Number(m[0].replace("−", "-").replace(/\./g, "").replace(",", "."));
  if (/\btri\b/i.test(bruto)) n *= 1e12; else if (/\bbi\b/i.test(bruto)) n *= 1e9; else if (/\bmi\b/i.test(bruto)) n *= 1e6; else if (/\bmil\b/i.test(bruto)) n *= 1e3;
  return isFinite(n) ? { n } : null;
}
document.addEventListener("click", (e) => {
  const th = e.target.closest("table thead th");
  if (!th || th.classList.contains("ord") || e.target.closest("a, button, input, select")) return;   // th.ord: tabela que já ordena sozinha (lista de ações, BDRs e stocks)
  const tabela = th.closest("table"), corpo = tabela.tBodies[0];
  if (!corpo || tabela.classList.contains("sem-ordem")) return;
  const idx = [...th.parentNode.children].indexOf(th);
  const linhas = [...corpo.rows].filter((r) => r.cells.length > idx && !r.querySelector("td[colspan]"));
  if (linhas.length < 2) return;
  const vals = linhas.map((r) => valorCelula(r.cells[idx]));
  const numerica = vals.filter((v) => v && v.n !== undefined).length >= vals.filter(Boolean).length / 2;
  const atual = th.dataset.ordem, nova = atual ? (atual === "desc" ? "asc" : "desc") : (numerica ? "desc" : "asc");
  $$("th[data-ordem]", tabela).forEach((x) => { delete x.dataset.ordem; });
  th.dataset.ordem = nova;
  const pares = linhas.map((r, i) => [r, vals[i]]);
  pares.sort((a, b) => {
    const va = a[1], vb = b[1];
    if (!va) return 1; if (!vb) return -1;
    const c = numerica ? (va.n ?? -Infinity) - (vb.n ?? -Infinity) : String(va.t ?? va.n).localeCompare(String(vb.t ?? vb.n), "pt-BR", { numeric: true });
    return nova === "asc" ? c : -c;
  });
  pares.forEach(([r]) => corpo.appendChild(r));
});

/* =====================================================================
   COMMODITIES: petróleo, metais e agro (pipeline/commodities.py; preço de tela pela faixa ao vivo)
   ===================================================================== */
function sparkSvg(serie, cls = "") {
  const v = (serie || []).map((x) => x[1]).filter(ok);
  if (v.length < 2) return '<div class="spark-vazio">Histórico ainda curto</div>';
  const W = 320, H = 64, mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
  const pts = v.map((y, i) => [(i / (v.length - 1)) * W, H - 4 - ((y - mn) / r) * (H - 8)]);
  const linha = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  return `<svg class="spark ${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${linha}L${W},${H}L0,${H}Z"/><path class="linha" d="${linha}"/></svg>`;
}
function fmtPrecoCm(x) {
  const v = x.preco, moeda = x.unidade.startsWith("R$") ? "R$" : "US$";
  return `${moeda} ${v >= 10 ? nf2.format(v) : new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(v)}`;
}
async function pgCommodities(app) {
  app.innerHTML = '<div class="carregando"><span></span>Carregando cotações</div>';
  const d = D.cache.cm || (D.cache.cm = await j("data/mercado/commodities.json", null));
  if (!d || !(d.itens || []).length) { app.innerHTML = '<div class="cartao"><p class="vazio">Cotações de commodities indisponíveis no momento.</p></div>'; return; }
  const desenhar = () => {
    const m = D.macro || {};
    const itens = d.itens.map((x) => {
      const v = x.ao_vivo && m[x.ao_vivo] && ok(m[x.ao_vivo].valor) && FAIXA.hora ? m[x.ao_vivo] : null;   // preço de tela (Yahoo, atraso de até 15 min)
      return v ? { ...x, preco: v.valor, var_dia: v.var_dia, vivo: true } : x;
    });
    const grupos = [...new Set(itens.map((x) => x.grupo))];
    const pil = (n, v) => `<span class="cm-pil">${n} ${varHtml(v)}</span>`;
    const card = (x) => `<div class="cartao cm-card">
      <div class="cm-topo"><span class="cm-nome">${esc(x.nome)} <i class="info" data-tip="${esc(x.explicacao + " Fonte: " + x.fonte + (x.conferencia ? ". Conferência: " + x.conferencia : "") + ".")}">?</i></span>
        <span class="cm-hora">${x.vivo ? "hoje " + FAIXA.hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : (Date.now() - Date.parse(x.data) > 6 * 864e5 ? "última cotação: " : "") + dataBR(x.data)}</span></div>
      <div class="cm-preco"><b>${fmtPrecoCm(x)}</b> ${ok(x.var_dia) ? `<span class="cm-dia ${sinal(x.var_dia)}">${x.var_dia > 0 ? "▲" : x.var_dia < 0 ? "▼" : ""} ${nf2.format(Math.abs(x.var_dia) * 100)}%</span> <span class="muted">no dia</span>` : ""}</div>
      <div class="cm-sub">1 semana ${varHtml(x.var_sem)}</div>
      <div class="cm-sub muted">${esc(x.unidade)} · ${esc(x.praca)}</div>
      ${sparkSvg(x.serie, (x.var_12m ?? x.var_mes ?? 0) >= 0 ? "alta" : "baixa")}
      <div class="cm-pils">${pil("1 mês", x.var_mes)}${ok(x.var_12m) ? pil("12 meses", x.var_12m) : `<span class="cm-pil muted">12 meses: sem dado</span>`}${ok(x.var_ano) ? pil("No ano", x.var_ano) : `<span class="cm-pil muted">No ano: sem dado</span>`}</div>
    </div>`;
    app.innerHTML = `${trilha([["Commodities"]])}<div class="cab-pagina"><div><h1>Commodities</h1>
      <p>Petróleo, metais, celulose e agro: cotação, variação e gráfico de 12 meses. Petróleo, metais e celulose em dólar; agro em reais. Passe o mouse no <i class="info">?</i> para saber o que é cada uma e de onde vem o preço.</p></div></div>
      ${grupos.map((g) => `<h2 class="cm-grupo">${esc(g)}</h2><div class="cm-grade">${itens.filter((x) => x.grupo === g).map(card).join("")}</div>`).join("")}
      <p class="sub" style="margin-top:14px">Fontes: Yahoo Finance (contratos futuros mais próximos, com atraso de até 15 minutos), LME pelo preço oficial à vista publicado pela Westmetall (alumínio, níquel e zinco), SHFE, a bolsa de futuros de Xangai (celulose, em yuan convertido para dólar), Boletim Diário da B3 (boi gordo e milho, indicadores CEPEA/B3 em reais) e bolsa de Chicago pelo Yahoo Finance (soja, convertida para reais por saca). Gráficos com fechamentos diários de 1 ano. Conteúdo informativo, não é recomendação.</p>`;
  };
  desenhar();
  PAGINA_VIVA.fn = () => { if (rota().r === "commodities") desenhar(); };
}

/* =====================================================================
   JUROS FUTUROS (DI): curva da B3 ao vivo (cotações com atraso de até 15 min, buscadas pelo navegador
   no botão Atualizar) e histórico oficial (data/mercado/juros_futuros.json, pipeline/juros_futuros.py)
   ===================================================================== */
const DI_API = "https://cotacao.b3.com.br/mds/api/v1/DerivativeQuotation/DI1";
const DI_MES = { F: "jan", G: "fev", H: "mar", J: "abr", K: "mai", M: "jun", N: "jul", Q: "ago", U: "set", V: "out", X: "nov", Z: "dez" };
const diNome = (c) => `DI ${DI_MES[c[3]]}/${c.slice(4, 6)}`;
const DI_TIPS = {
  oque: "O DI futuro é um contrato negociado na B3 que mostra quanto o mercado espera que o CDI renda, em média, do dia de hoje até o vencimento. A taxa é em % ao ano, base 252 dias úteis. Taxa subindo indica que o mercado passou a esperar juros mais altos naquele prazo.",
  pp: "Variação da taxa: diferença entre a taxa de agora e a taxa da data de referência. Exemplo: de 13,50% para 13,60% é +0,10%.",
  curva: "Cada ponto é um vencimento de DI futuro. A linha de hoje usa a última taxa negociada na B3 (atraso de até 15 minutos); as outras usam a taxa oficial de ajuste do fechamento daquela data. Prazo em anos a partir de cada data, para comparar a curva de um dia com a de outro.",
  vert: "Prazos fixos da curva DI x pré oficial da B3 (Taxas Referenciais), em dias úteis: 6 meses = 126, 1 ano = 252, 2 anos = 504, 3 anos = 756, 5 anos = 1.260 e 10 anos = 2.520. Entre dois vencimentos, a B3 e o site usam juros exponenciais.",
  conf: "Conferência com a curva prefixada da ANBIMA, feita com títulos públicos (LTN e NTN-F). Não é o mesmo instrumento do DI, por isso diferenças de alguns décimos são normais.",
  inc: "Diferença entre a taxa de 10 anos e a de 1 ano. Positiva: o mercado cobra mais para emprestar por mais tempo. Negativa (curva invertida): espera de juros menores à frente.",
};
const DI_VIVO = { hora: null, itens: {}, erro: false };
async function diBuscarVivo() {
  try {
    const r = await fetch(`${DI_API}?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(), itens = {};
    for (const x of j.Scty || []) {
      const q = x.SctyQtn || {}, a = (x.asset || {}).AsstSummry || {};
      if (!/^DI1[FGHJKMNQUVXZ]\d\d$/.test(x.symb || "")) continue;
      itens[x.symb] = { venc: a.mtrtyCode, taxa: ok(q.curPrc) ? q.curPrc : null, anterior: ok(q.prvsDayAdjstmntPric) ? q.prvsDayAdjstmntPric : null,
        negocios: a.traddCtrctsQty || 0, compra: (x.buyOffer || {}).price, venda: (x.sellOffer || {}).price };
    }
    const m = String((j.Msg || {}).dtTm || "").match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    Object.assign(DI_VIVO, { itens, hora: m ? { dia: `${m[1]}-${m[2]}-${m[3]}`, hm: `${m[4]}:${m[5]}` } : null, erro: !Object.keys(itens).length });
  } catch (e) { DI_VIVO.erro = true; }
}
function diValorEm(serie, alvo) {   // taxa no último pregão até a data alvo
  let v = null;
  for (const [d, x] of serie || []) { if (d <= alvo) v = x; else break; }
  return v;
}
// prazo em anos (fração) escrito como "2 anos e 11 meses"
const prazoAnosMeses = (x) => {
  const m = Math.round(x * 12), a = Math.floor(m / 12), r = m % 12;
  if (!m) return "menos de 1 mês";
  const ta = a ? `${a} ${a === 1 ? "ano" : "anos"}` : "", tm = r ? `${r} ${r === 1 ? "mês" : "meses"}` : "";
  return ta && tm ? `${ta} e ${tm}` : ta || tm;
};
const diPP = (v) => ok(v) ? `<span class="${sinal(v)}">${v > 0 ? "+" : ""}${nf2.format(v)}%</span>` : ND;
const diTaxa = (v) => ok(v) ? `${nf2.format(v)}%` : ND;
async function pgJuros(app, q = {}) {
  app.innerHTML = '<div class="carregando"><span></span>Carregando a curva de juros</div>';
  const [d] = await Promise.all([D.cache.di || j("data/mercado/juros_futuros.json", null), diBuscarVivo()]);
  if (!d || !(d.contratos || []).length) { app.innerHTML = '<div class="cartao"><p class="vazio">Curva de juros indisponível no momento.</p></div>'; return; }
  D.cache.di = d;
  const periodo = ["1", "2", "5"].includes(q.p) ? q.p : "1";
  const hojeISO = new Date().toISOString().slice(0, 10);
  const desenhar = () => {
    destruirGraficos();
    const hc = d.historico_contratos || {}, hv = d.historico_vertices || {};
    const hoje = new Date();
    // taxa atual de cada contrato: última negociada hoje na B3; sem negócio, o ajuste oficial mais recente
    const lista = d.contratos.map((c) => {
      const v = DI_VIVO.itens[c.codigo] || {};
      const vivo = ok(v.taxa) && DI_VIVO.hora && DI_VIVO.hora.dia > d.data;
      const ref = vivo ? (ok(v.anterior) ? v.anterior : c.taxa) : c.taxa;
      const atual = vivo ? v.taxa : c.taxa;
      const anos = (new Date(c.vencimento) - hoje) / (365.25 * 864e5);
      const serie = hc[c.codigo] || [];
      const base = (dias) => { const x = new Date(vivo ? hoje : d.data); x.setDate(x.getDate() - dias); return diValorEm(serie, x.toISOString().slice(0, 10)); };
      const dif = (b) => ok(atual) && ok(b) ? atual - b : null;
      return { ...c, atual, vivo, anos, dia: vivo ? dif(ref) : dif(serie.length > 1 ? serie[serie.length - 2][1] : null),
        sem: dif(base(7)), mes: dif(base(30)), ano: dif(base(365)), serie, negocios: vivo ? v.negocios : c.contratos };
    }).filter((c) => c.anos > 0);
    const algumVivo = lista.some((c) => c.vivo);
    const jan = lista.filter((c) => c.codigo[3] === "F" && c.anos > 0.2 && c.anos <= 11);
    const grupos = [["Curto prazo (até 2 anos)", jan.filter((c) => c.anos <= 2.2)], ["Médio prazo (de 2 a 5 anos)", jan.filter((c) => c.anos > 2.2 && c.anos <= 5.2)], ["Longo prazo (acima de 5 anos)", jan.filter((c) => c.anos > 5.2)]];
    const horaTxt = algumVivo ? `Cotação da B3 hoje às ${DI_VIVO.hora.hm}, com atraso de até 15 minutos` : `Taxa de ajuste do fechamento de ${dataBR(d.data)}${DI_VIVO.erro ? " (cotação ao vivo da B3 indisponível agora)" : ""}`;
    const card = (c) => {
      const s12 = c.serie.filter(([x]) => x >= new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10));
      const pts = c.vivo ? [...s12, [hojeISO, c.atual]] : s12;
      return `<div class="cartao cm-card">
        <div class="cm-topo"><span class="cm-nome">${diNome(c.codigo)} <i class="info" data-tip="${esc(`Contrato ${c.codigo}, vence em ${dataBR(c.vencimento)} (daqui a ${nf2.format(c.anos)} anos). ${DI_TIPS.oque}`)}">?</i></span>
          <span class="cm-hora">${c.vivo ? "hoje " + DI_VIVO.hora.hm : dataBR(d.data)}</span></div>
        <div class="cm-preco"><b>${diTaxa(c.atual)}</b> <span class="cm-dia">${diPP(c.dia)}</span> <span class="muted">no dia</span></div>
        <div class="cm-sub muted">ao ano · vence em ${dataBR(c.vencimento)}</div>
        ${sparkSvg(pts)}
        <div class="cm-pils"><span class="cm-pil">1 semana ${diPP(c.sem)}</span><span class="cm-pil">1 mês ${diPP(c.mes)}</span><span class="cm-pil">12 meses ${diPP(c.ano)}</span></div>
      </div>`;
    };
    const ult = (k) => { const s = hv[k] || []; return s.length ? s[s.length - 1][1] : null; };
    const inc = ok(ult("10a")) && ok(ult("1a")) ? ult("10a") - ult("1a") : null;
    const conf = d.conferencia || {}, cv = conf.vertices || {};
    const tabVert = (d.vertices || []).map((v) => {
      const s = hv[v.id] || [], a = ult(v.id), b = (dias) => { const x = new Date(d.data); x.setDate(x.getDate() - dias); return diValorEm(s, x.toISOString().slice(0, 10)); };
      const df = (x) => ok(a) && ok(x) ? a - x : null;
      return `<tr><td><b>${esc(v.nome)}</b></td><td class="n">${diTaxa(a)}</td><td class="n">${diPP(df(b(7)))}</td><td class="n">${diPP(df(b(30)))}</td><td class="n">${diPP(df(b(365)))}</td><td class="n">${cv[v.id] ? diTaxa(cv[v.id].anbima) : ND}</td></tr>`;
    }).join("");
    app.innerHTML = `${trilha([["Juros Futuros"]])}<div class="cab-pagina"><div><h1>Juros Futuros</h1>
      <p>Curva de juros futuros da B3 (DI): quanto o mercado espera de juros no curto, no médio e no longo prazo, e como isso mudou. <i class="info" data-tip="${esc(DI_TIPS.oque)}">?</i></p></div>
      <div class="linha"><span class="sub">${esc(horaTxt)}</span><button class="btn peq" id="di-atualizar" title="Buscar a última taxa negociada na B3">${ICONE_ATUALIZAR} Atualizar</button></div></div>
      <div class="cartao"><div class="cartao-cab"><h3>Curva de juros <i class="info" data-tip="${esc(DI_TIPS.curva)}">?</i></h3>
        <span class="sub">Inclinação (10 anos menos 1 ano) no ajuste de ${dataBR(d.data)}: ${diPP(inc)} <i class="info" data-tip="${esc(DI_TIPS.inc)}">?</i></span></div>
        <div style="height:340px"><canvas id="g-di-curva"></canvas></div></div>
      ${grupos.filter(([, xs]) => xs.length).map(([g, xs]) => `<h2 class="cm-grupo">${esc(g)}</h2><div class="cm-grade">${xs.map(card).join("")}</div>`).join("")}
      <div class="cartao" style="margin-top:18px"><div class="cartao-cab al-cab"><h3>Histórico por prazo <i class="info" data-tip="${esc(DI_TIPS.vert)}">?</i></h3>
        <div class="linha">${[["1", "1 ano"], ["2", "2 anos"], ["5", "5 anos"]].map(([v, n]) => `<button class="btn peq ${v === periodo ? "" : "btn-contorno"}" data-di-p="${v}">${n}</button>`).join("")}</div></div>
        <div style="height:340px"><canvas id="g-di-hist"></canvas></div>
        <div class="tabela-wrap" style="margin-top:14px"><table class="resp"><thead><tr><th>Prazo</th><th class="n">Taxa em ${dataBR(d.data)}</th><th class="n">1 semana <i class="info" data-tip="${esc(DI_TIPS.pp)}">?</i></th><th class="n">1 mês</th><th class="n">12 meses</th><th class="n">ANBIMA <i class="info" data-tip="${esc(DI_TIPS.conf)}">?</i></th></tr></thead><tbody>${tabVert}</tbody></table></div></div>
      <div class="cartao" style="margin-top:18px"><div class="cartao-cab"><h3>Todos os vencimentos</h3></div>
        <div class="tabela-wrap alta"><table class="resp"><thead><tr><th>Contrato</th><th>Vencimento</th><th class="n">Taxa ${algumVivo ? "agora" : "de ajuste"}</th><th class="n">No dia <i class="info" data-tip="${esc(DI_TIPS.pp)}">?</i></th><th class="n">1 mês</th><th class="n">Contratos negociados</th></tr></thead><tbody>
        ${lista.map((c) => `<tr><td data-label="Contrato"><b>${c.codigo}</b> <small class="muted">${diNome(c.codigo)}</small></td><td data-label="Vencimento">${dataBR(c.vencimento)}</td><td class="n" data-label="Taxa">${diTaxa(c.atual)}</td><td class="n" data-label="No dia">${diPP(c.dia)}</td><td class="n" data-label="1 mês">${diPP(c.mes)}</td><td class="n" data-label="Contratos">${ok(c.negocios) ? new Intl.NumberFormat("pt-BR").format(c.negocios) : ND}</td></tr>`).join("")}
        </tbody></table></div></div>
      <p class="sub" style="margin-top:14px">Fontes: B3. Taxa ao vivo pelas cotações da B3 (atraso de até 15 minutos), buscada quando a página abre e a cada clique em Atualizar. Histórico pela curva DI x pré das Taxas Referenciais da B3 (arquivo diário do pregão) e taxa de ajuste dos contratos DI1 pelo Boletim Diário da B3, atualizados todo dia pelo robô do site. Conferência com a curva prefixada da ANBIMA de ${dataBR(conf.data)}. Conteúdo informativo, não é recomendação.</p>`;
    // gráfico da curva
    const el = $("#g-di-curva");
    if (el && window.Chart) {
      const ds = [], linha = (label, pts, c, tracejado) => ds.push({ label, data: pts, borderColor: c, backgroundColor: c, borderWidth: tracejado ? 1.4 : 2.2, borderDash: tracejado ? [5, 4] : [], pointRadius: tracejado ? 0 : 2.5, showLine: true, tension: 0.25 });
      if (algumVivo) linha(`Hoje ${DI_VIVO.hora.hm}`, lista.filter((c) => c.vivo && c.anos <= 11).map((c) => ({ x: c.anos, y: c.atual })), cor("--serie"));
      const fech = (ds0) => (d.curvas[ds0] || []).map(([dc, , tx]) => ({ x: dc / 365.25, y: tx }));
      const mc = d.marcos || {};
      linha(`Ajuste de ${dataBR(mc.ultimo)}`, d.contratos.map((c) => ({ x: (new Date(c.vencimento) - new Date(d.data)) / (365.25 * 864e5), y: c.taxa })).filter((p) => p.x > 0 && p.x <= 11), algumVivo ? cor("--txt-3") : cor("--serie"), algumVivo);
      if (mc["1m"]) linha(`1 mês antes (${dataBR(mc["1m"])})`, fech(mc["1m"]), "#e8a33d", true);
      if (mc["1a"]) linha(`1 ano antes (${dataBR(mc["1a"])})`, fech(mc["1a"]), "#c678dd", true);
      const o = optGraf({});
      o.interaction = { mode: "nearest", intersect: false };
      o.scales.x = { ...o.scales.x, type: "linear", min: 0, max: 11, ticks: { ...o.scales.x.ticks, stepSize: 1, maxTicksLimit: 12, autoSkip: false, callback: (v) => Number.isInteger(v) ? `${v} ${v === 1 ? "ano" : "anos"}` : "" } };
      o.scales.y.ticks.callback = (v) => `${nf2.format(v)}%`;
      o.plugins.tooltip.callbacks = { title: (it) => `Prazo: ${prazoAnosMeses(it[0].parsed.x)}`, label: (ctx) => `${ctx.dataset.label}: ${nf2.format(ctx.parsed.y)}%` };
      o.plugins.tooltip.itemSort = undefined;
      charts.push(new Chart(el, { type: "scatter", data: { datasets: ds }, options: o }));
    }
    // histórico dos prazos fixos
    const eh = $("#g-di-hist");
    if (eh && window.Chart) {
      const corte = new Date(d.data); corte.setFullYear(corte.getFullYear() - +periodo);
      const c0 = corte.toISOString().slice(0, 10);
      const cores = ["#56b6c2", "#5b8def", "#33c47a", "#e8a33d", "#e06c75", "#c678dd"];
      const ds = (d.vertices || []).map((v, i) => ({ label: v.nome, data: (hv[v.id] || []).filter(([x]) => x >= c0).map(([x, y]) => ({ x: new Date(x).getTime(), y })),
        borderColor: cores[i % cores.length], backgroundColor: cores[i % cores.length], borderWidth: 1.6, pointRadius: 0, showLine: true, hidden: v.id === "6m" || v.id === "3a" }));
      const o = optGraf({});
      o.scales.x = { ...o.scales.x, type: "linear", ticks: { ...o.scales.x.ticks, callback: (v) => { const x = new Date(v); return `${String(x.getMonth() + 1).padStart(2, "0")}/${String(x.getFullYear()).slice(2)}`; } } };
      o.scales.y.ticks.callback = (v) => `${nf2.format(v)}%`;
      o.plugins.tooltip.callbacks = { title: (it) => dataBR(new Date(it[0].parsed.x).toISOString().slice(0, 10)), label: (ctx) => `${ctx.dataset.label}: ${nf2.format(ctx.parsed.y)}%` };
      charts.push(new Chart(eh, { type: "scatter", data: { datasets: ds }, options: o }));
    }
    $$("[data-di-p]").forEach((b) => b.onclick = () => { location.hash = `#/juros?p=${b.dataset.diP}`; });
    const bt = $("#di-atualizar");
    bt.onclick = async () => { bt.disabled = true; bt.classList.add("girando"); await diBuscarVivo(); desenhar(); };
  };
  desenhar();
}

/* =====================================================================
   EMPRESAS COM BITCOIN: mNAV com o preço de tela da ação e do bitcoin
   (posição em BTC: data/mercado/bitcoin.json, pipeline/bitcoin_tesouraria.py)
   ===================================================================== */
/* ---------------------------------------------------------------- Carteira dos gurus (13F da SEC e CDA da CVM) */
const GU_TIPS = {
  aum: "Soma das posições informadas no relatório, a preço da data do relatório. No 13F entram só ações e ETFs listados nos EUA (sem opções, títulos, caixa ou ativos de fora); no fundo brasileiro, só a carteira de ações.",
  top5: "Quanto as 5 maiores posições representam da carteira. Acima de 60%: carteira concentrada; entre 35% e 60%: concentração média; abaixo de 35%: diversificada.",
  setor: "Setor com maior peso na carteira. Nos EUA, setor pelo código de atividade (SIC) que a empresa declara à SEC; no Brasil, o setor usado no site.",
  mov: "Comparação com o relatório anterior: nova (não existia), aumentou ou reduziu (quantidade de ações), mantida ou zerada (vendida toda).",
  fonte: "Nos EUA, gestoras com mais de US$ 100 milhões em ações entregam o 13F à SEC até 45 dias depois de cada trimestre. No Brasil, a CVM publica a carteira mensal dos fundos; o gestor pode manter a carteira em sigilo por alguns meses.",
};
const GU_MOV = { nova: ["Nova", "pos"], aumentou: ["Aumentou", "pos"], reduziu: ["Reduziu", "neg"], mantida: ["Mantida", "muted"] };
const guMoeda = (g) => (g.moeda === "USD" ? "US$" : "R$");
const guIni = (n) => n.split(" ").filter(Boolean).map((p) => p[0]).filter((c) => /[A-ZÀ-Ú]/.test(c)).slice(0, 2).join("");
function guAtivo(p, g) {
  if (!p.ticker) return `<span class="muted">${esc(p.nome || "")}</span>`;
  if (p.etf) return `<span class="gu-tk"><b>${p.ticker}</b><span class="gu-fundo">fundo</span></span>`;
  const lg = D.logos.has(p.ticker) ? logo(p.ticker, "mini") : "";
  return p.no_site ? `<a class="gu-tk" href="#/ativo/${p.ticker}">${lg}<b>${p.ticker}</b></a>` : `<span class="gu-tk">${lg}<b>${p.ticker}</b></span>`;
}
async function pgGurus(app) {
  app.innerHTML = '<div class="carregando"><span></span>Carregando as carteiras</div>';
  const ix = D.cache.guIx || (D.cache.guIx = await j("data/gurus/indice.json", null));
  if (!ix || !(ix.gurus || []).length) { app.innerHTML = '<div class="cartao"><p class="vazio">Carteiras indisponíveis no momento.</p></div>'; return; }
  const linha = (g) => `<tr class="clicavel" data-gu="${g.id}">
      <td><div class="gu-pessoa"><span class="gu-av">${esc(guIni(g.nome))}</span><span><b>${esc(g.nome)}</b><small class="muted">${esc(g.gestora)}</small></span></div></td>
      <td class="n" data-label="Patrimônio na carteira"><b>${guMoeda(g)} ${grande(g.total)}</b><small class="muted">${g.n} ativos</small></td>
      <td data-label="3 maiores posições"><div class="gu-top3">${g.top3.map((t) => `<span>${D.logos.has(t) ? logo(t, "mini") : ""}${esc(t)}</span>`).join("")}</div></td>
      <td class="n" data-label="Top 5">${nf2.format(g.top5 * 100)}%<small class="muted">${g.concentracao} concentração</small></td>
      <td class="n" data-label="Relatório">${dataBR(g.periodo)}${g.aviso ? ' <i class="info" data-tip="' + esc(g.aviso) + '">!</i>' : ""}</td>
      <td class="n"><a class="btn-ver" href="#/guru/${g.id}">Ver carteira →</a></td></tr>`;
  const grupo = (pais, tit) => {
    const gs = ix.gurus.filter((g) => g.pais === pais);
    return gs.length ? `<div class="cartao" style="margin-top:16px"><div class="cartao-cab"><h3>${tit}</h3></div>
      <div class="tabela-wrap"><table class="resp gu-lista"><thead><tr><th>Investidor</th><th class="n">Patrimônio na carteira <i class="info" data-tip="${esc(GU_TIPS.aum)}">?</i></th><th>3 maiores posições</th><th class="n">Top 5 <i class="info" data-tip="${esc(GU_TIPS.top5)}">?</i></th><th class="n">Posição em</th><th></th></tr></thead>
      <tbody>${gs.map(linha).join("")}</tbody></table></div></div>` : "";
  };
  app.innerHTML = `${trilha([["Carteira dos gurus"]])}<div class="cab-pagina"><div><h1>Carteira dos gurus</h1>
      <p>O que grandes investidores têm na carteira, pelo último relatório oficial: 13F da SEC (EUA) e carteira mensal dos fundos na CVM (Brasil). Clique num investidor para ver todas as posições, a divisão por setor e o que ele comprou e vendeu. <i class="info" data-tip="${esc(GU_TIPS.fonte)}">?</i></p>
      <div class="datas"><span class="pilula"><i></i>Atualizado em ${dataBR(ix.atualizado_em)}</span></div></div></div>
    ${grupo("EUA", "Estados Unidos (13F da SEC, em dólar)")}${grupo("Brasil", "Brasil (carteira do fundo na CVM, em reais)")}
    <p class="sub" style="margin-top:14px">Relatórios oficiais, com atraso: o 13F sai até 45 dias depois do fim de cada trimestre e mostra só ações e ETFs listados nos EUA; a CVM permite que o fundo mantenha a carteira em sigilo por alguns meses. Conteúdo informativo, não é recomendação.</p>`;
  $$("tr[data-gu]").forEach((tr) => tr.onclick = (e) => { if (!e.target.closest("a")) location.hash = `#/guru/${tr.dataset.gu}`; });
}
async function pgGuru(app, id, q = {}) {
  app.innerHTML = '<div class="carregando"><span></span>Carregando a carteira</div>';
  const g = D.cache["gu" + id] || (D.cache["gu" + id] = await j(`data/gurus/${id}.json`, null));
  if (!g) { app.innerHTML = '<div class="cartao"><p class="vazio">Carteira não encontrada.</p></div>'; return; }
  const mo = guMoeda(g), filtro = q.f || "todas", busca = (q.b || "").toUpperCase(), todas = q.todas === "1";
  const ir = (o) => { const x = { f: filtro, b: busca, todas: todas ? "1" : "0", ...o }; location.hash = `#/guru/${id}?f=${x.f}&b=${encodeURIComponent(x.b)}&todas=${x.todas}`; };
  const setorTop = g.setores[0];
  let lista = g.posicoes.filter((p) => filtro === "todas" || (filtro === "compras" ? ["nova", "aumentou"].includes(p.mov) : filtro === "vendas" ? p.mov === "reduziu" : p.mov === filtro));
  if (busca) lista = lista.filter((p) => (p.ticker || "").includes(busca) || (p.nome || "").toUpperCase().includes(busca));
  const mostra = todas || busca ? lista : lista.slice(0, 50);
  const movCel = (p) => p.mov ? `<span class="${GU_MOV[p.mov][1]}">${GU_MOV[p.mov][0]}${ok(p.var_qtd) && p.mov !== "mantida" ? ` (${p.var_qtd > 0 ? "+" : ""}${nf2.format(p.var_qtd * 100)}%)` : ""}</span>` : ND;
  const compras = g.posicoes.filter((p) => p.mov === "nova" || p.mov === "aumentou").sort((a, b) => b.valor - a.valor).slice(0, 8);
  const vendas = [...g.posicoes.filter((p) => p.mov === "reduziu").map((p) => ({ ...p, z: false })), ...(g.zeradas || []).map((p) => ({ ...p, mov: "zerada", z: true }))].sort((a, b) => b.valor - a.valor).slice(0, 8);
  const miniLista = (xs, vazio) => xs.length ? xs.map((p) => `<div class="gu-mini"><span>${guAtivo(p, g)}<small class="muted">${esc(p.nome || "")}</small></span><span class="${p.mov === "zerada" || p.mov === "reduziu" ? "neg" : "pos"}">${p.mov === "zerada" ? "Zerou" : p.mov === "nova" ? "Nova" : `${p.var_qtd > 0 ? "+" : ""}${nf2.format((p.var_qtd || 0) * 100)}%`}</span></div>`).join("") : `<p class="muted">${vazio}</p>`;
  const mv = g.movimentos || {};
  app.innerHTML = `${trilha([["Carteira dos gurus", "#/gurus"], [g.nome]])}
    <div class="cartao gu-cab"><span class="gu-av grande">${esc(guIni(g.nome))}</span><div><h1>${esc(g.nome)}</h1><p class="muted">${esc(g.gestora)}</p><p>${esc(g.bio)}</p>
      ${g.aviso ? `<p class="gu-aviso">${esc(g.aviso)}</p>` : ""}
      <div class="datas"><span class="pilula"><i></i>Posição em ${dataBR(g.periodo)}${g.divulgado_em ? `, entregue em ${dataBR(g.divulgado_em)}` : ""}</span><a class="pilula" href="${g.url}" target="_blank" rel="noopener">Fonte: ${esc(g.fonte)} ↗</a></div>${g.fundo ? `<p class="sub" style="margin-top:6px">Fundo usado: ${esc(g.fundo)}, o da casa com a carteira mais recente divulgada na CVM.</p>` : ""}</div></div>
    <div class="gu-kpis">
      <div class="cartao"><span>Patrimônio na carteira <i class="info" data-tip="${esc(GU_TIPS.aum)}">?</i></span><b>${mo} ${grande(g.total)}</b><small>${g.n} ativos${ok(g.pl_fundo) ? ` · patrimônio do fundo ${mo} ${grande(g.pl_fundo)}` : ""}</small></div>
      <div class="cartao"><span>Concentração no top 5 <i class="info" data-tip="${esc(GU_TIPS.top5)}">?</i></span><b>${nf2.format(g.top5 * 100)}%</b><small>${g.concentracao} concentração · ${g.top3.map(esc).join(", ")}</small></div>
      <div class="cartao"><span>Setor dominante <i class="info" data-tip="${esc(GU_TIPS.setor)}">?</i></span><b>${setorTop ? nf2.format(setorTop.peso * 100) + "%" : ND}</b><small>${setorTop ? esc(setorTop.setor) : ""}</small></div>
    </div>
    <div class="gu-dupla">
      <div class="cartao"><div class="cartao-cab"><h3>Alocação por setor</h3></div>
        <div class="gu-setores">${g.setores.slice(0, 10).map((s) => `<div><span>${esc(s.setor)}</span><i style="width:${(s.peso / g.setores[0].peso) * 100}%"></i><b>${nf2.format(s.peso * 100)}%</b></div>`).join("")}
        ${g.setores.length > 10 ? `<div><span>Outros</span><i style="width:${(g.setores.slice(10).reduce((a, s) => a + s.peso, 0) / g.setores[0].peso) * 100}%"></i><b>${nf2.format(g.setores.slice(10).reduce((a, s) => a + s.peso, 0) * 100)}%</b></div>` : ""}</div></div>
      <div class="cartao"><div class="cartao-cab"><h3>O que mudou ${g.periodo_anterior ? `desde ${dataBR(g.periodo_anterior)}` : ""} <i class="info" data-tip="${esc(GU_TIPS.mov)}">?</i></h3></div>
        ${g.periodo_anterior ? `<div class="gu-movs"><div><b class="pos">${mv.nova || 0}</b><span>Novas</span></div><div><b class="pos">${mv.aumentou || 0}</b><span>Aumentou</span></div><div><b class="neg">${mv.reduziu || 0}</b><span>Reduziu</span></div><div><b class="neg">${(g.zeradas || []).length}</b><span>Zerou</span></div><div><b>${mv.mantida || 0}</b><span>Mantidas</span></div></div>
        <div class="gu-dupla mini"><div><h4>Maiores compras</h4>${miniLista(compras, "Nenhuma compra.")}</div><div><h4>Maiores vendas</h4>${miniLista(vendas, "Nenhuma venda.")}</div></div>` : '<p class="muted">Sem relatório anterior para comparar.</p>'}</div>
    </div>
    <div class="cartao" style="margin-top:16px"><div class="cartao-cab al-cab"><h3>Todas as posições <span class="muted">(${lista.length})</span></h3>
        <div class="linha al-ctrl"><input id="gu-busca" placeholder="Buscar ativo" value="${esc(busca)}" aria-label="Buscar ativo">
        <select id="gu-f" aria-label="Movimento">${[["todas", "Todas"], ["compras", "Compras (novas e aumentos)"], ["nova", "Só novas"], ["vendas", "Reduziu"], ["mantida", "Mantidas"]].map(([v, n]) => `<option value="${v}" ${v === filtro ? "selected" : ""}>${n}</option>`).join("")}</select>
        <button class="btn peq" id="gu-xls">Baixar Excel</button></div></div>
      <div class="tabela-wrap alta"><table class="resp"><thead><tr><th>Ativo</th><th>Empresa</th><th class="n">Quantidade</th><th class="n">Valor (${mo})</th><th class="n">Mudança no período <i class="info" data-tip="${esc(GU_TIPS.mov)}">?</i></th><th class="n">% da carteira</th><th>Setor</th></tr></thead><tbody>
      ${mostra.map((p) => `<tr><td>${guAtivo(p, g)}</td><td class="muted al-nome">${esc(p.nome || "")}${p.classe && !/^COM/i.test(p.classe) ? ` <small>(${esc(p.classe)})</small>` : ""}</td><td class="n">${new Intl.NumberFormat("pt-BR").format(Math.round(p.qtd))}</td><td class="n">${mo} ${grande(p.valor)}</td><td class="n">${movCel(p)}</td><td class="n"><b>${nf2.format(p.peso * 100)}%</b></td><td class="muted">${p.etf ? "" : esc(p.setor || "")}</td></tr>`).join("") || '<tr><td colspan="7" class="vazio">Nenhuma posição neste filtro.</td></tr>'}
      </tbody></table></div>
      ${!todas && !busca && lista.length > 50 ? `<p style="margin-top:10px"><button class="btn-contorno" id="gu-todas">Ver as ${lista.length} posições</button></p>` : ""}
      ${(g.zeradas || []).length ? `<details style="margin-top:12px"><summary>Posições zeradas desde ${dataBR(g.periodo_anterior)} (${g.zeradas.length})</summary><div class="gu-zeradas">${g.zeradas.map((p) => `<span>${p.ticker ? `<b>${p.ticker}</b> ` : ""}<small class="muted">${esc(p.nome || "")}</small></span>`).join("")}</div></details>` : ""}
      <p class="sub" style="margin-top:10px">Valores na data da posição (${dataBR(g.periodo)}), como informados no relatório. Ativos com link já têm página no site. Conteúdo informativo, não é recomendação.</p></div>`;
  $("#gu-f").onchange = (e) => ir({ f: e.target.value });
  $("#gu-busca").onchange = (e) => ir({ b: e.target.value.trim().toUpperCase() });
  const bt = $("#gu-todas"); if (bt) bt.onclick = () => ir({ todas: "1" });
  $("#gu-xls").onclick = () => baixarExcel(`carteira_${id}_${g.periodo}`, [{ nome: "Carteira", cab: ["Ticker", "Empresa", "Quantidade", `Valor (${mo})`, "Movimento", "Variação da quantidade (%)", "% da carteira", "Setor"],
    linhas: g.posicoes.map((p) => [p.ticker || "", p.nome || "", p.qtd, p.valor, p.mov ? GU_MOV[p.mov][0] : "", ok(p.var_qtd) ? p.var_qtd * 100 : "", p.peso * 100, p.etf ? "Fundo" : p.setor || ""]) }]);
}

async function pgBitcoin(app) {
  app.innerHTML = '<div class="carregando"><span></span>Carregando</div>';
  const d = D.cache.btcTes || (D.cache.btcTes = await j("data/mercado/bitcoin.json", null));
  if (!d || !(d.empresas || []).length) { app.innerHTML = '<div class="cartao"><p class="vazio">Dados indisponíveis no momento.</p></div>'; return; }
  const ns = await Promise.all(d.empresas.map((e) => noticias(e.ticker)));
  const lista = d.empresas.flatMap((e, i) => (ns[i].noticias || []).map((x) => ({ ...x, t: e.ticker })));
  const vistos = new Set();
  const notic = lista.filter((x) => { const k = (x.titulo || "").toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || ""))).slice(0, 18);
  const nfBtc = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  const desenhar = () => {
    const m = D.macro || {};
    const btcBrl = (m.bitcoin_brl || {}).valor, btcUsd = (m.bitcoin_usd || {}).valor || (btcBrl && (m.dolar || {}).valor ? btcBrl / m.dolar.valor : null);
    const linhas = d.empresas.map((e) => {
      const p = D.prices[e.ticker] || {}, usd = e.moeda === "USD", mo = usd ? "US$" : "R$";
      const btcPx = usd ? btcUsd : btcBrl;
      const vm = ok(p.preco) && ok(e.acoes) ? p.preco * e.acoes : null;
      const nav = ok(btcPx) ? e.btc * btcPx : null;
      const dl = (e.divida_bruta || 0) - (e.caixa || 0);
      const ev = ok(vm) ? vm + dl : null;
      return { ...e, p, usd, mo, btcPx, vm, nav, dl, ev,
        mnav: ok(vm) && nav ? vm / nav : null, mnavEv: ok(ev) && nav ? ev / nav : null,
        implicito: ok(vm) ? vm / e.btc : null, sats: ok(e.acoes) ? (e.btc / e.acoes) * 1e8 : null,
        // preço médio de compra na moeda em que a empresa divulga; compara com o bitcoin de agora na mesma moeda
        cMo: e.custo_moeda === "USD" ? "US$" : "R$", cPx: e.custo_moeda === "USD" ? btcUsd : btcBrl };
    });
    const leitura = (x) => {
      if (!ok(x.mnav)) return "";
      const dif = x.mnav - 1;
      return dif < 0
        ? `O valor de mercado é <b>${nf2.format(-dif * 100)}% menor</b> que o valor dos bitcoins que a empresa tem: pela ação, cada bitcoin sai mais barato que no mercado (antes de dívida, caixa e custos da empresa).`
        : `O valor de mercado é <b>${nf2.format(dif * 100)}% maior</b> que o valor dos bitcoins que a empresa tem: pela ação, paga-se um ágio sobre o bitcoin direto.`;
    };
    const resumo = (x) => {   // a conta em uma linha: quanto se paga por 1 de bitcoin comprando pela ação
      if (!ok(x.mnav)) return "";
      const n = (v) => `${x.mo} ${nf2.format(v)}`;
      const caro = x.mnav >= 1;
      return `<div class="btc-resumo ${caro ? "neg" : "pos"}"><b>Em resumo:</b> comprando a ação, é como pagar <b>${n(x.mnav)}</b> por cada ${x.mo} 1,00 em bitcoin${ok(x.implicito) && ok(x.btcPx) ? ` (um bitcoin sai por ${n(x.implicito)}, contra ${n(x.btcPx)} no mercado)` : ""}.${ok(x.mnavEv) ? ` Contando a ${x.dl > 0 ? "dívida líquida" : "sobra de caixa"}, sai por <b>${n(x.mnavEv)}</b>.` : ""}</div>`;
    };
    const tip = {
      mnav: "mNAV = valor de mercado da empresa ÷ valor dos bitcoins que ela tem, ao preço de agora. Abaixo de 1,00: a bolsa paga menos que os bitcoins valem (desconto). Acima de 1,00: paga mais (ágio).",
      mnavEv: "mNAV ajustado = (valor de mercado + dívida − caixa em dinheiro) ÷ valor dos bitcoins. Considera que a dívida também precisa ser paga e o caixa em dinheiro também pertence ao acionista. Na Strategy, não inclui as ações preferenciais.",
      impl: "Quanto custa cada bitcoin comprado indiretamente pela ação: valor de mercado ÷ bitcoins da empresa.",
      sats: "Satoshis (1 bitcoin = 100 milhões de satoshis) por ação: a fatia de bitcoin que cada ação representa.",
      custo: "Quanto a empresa pagou, em média, por cada bitcoin que tem, segundo o próprio documento oficial (na moeda em que ela divulga).",
      vsCusto: "Diferença entre o preço do bitcoin agora e o preço médio de compra da empresa. O valor embaixo é o ganho ou a perda ainda não realizada sobre todos os bitcoins dela.",
    };
    const custoCel = (x) => {
      if (!ok(x.custo_medio)) return "";
      const dif = ok(x.cPx) ? x.cPx / x.custo_medio - 1 : null;
      const res = ok(x.cPx) ? (x.cPx - x.custo_medio) * x.btc : null;
      return `<div><span>Preço médio de compra <i class="info" data-tip="${esc(tip.custo)}">?</i></span><b>${x.cMo} ${nf2.format(x.custo_medio)}</b><small>em ${dataBR(x.custo_data)} <a class="info" href="${esc(x.custo_url || "")}" target="_blank" rel="noopener" data-tip="${esc("Fonte: " + x.custo_fonte)}">i</a></small></div>
        <div><span>Bitcoin vs. preço médio <i class="info" data-tip="${esc(tip.vsCusto)}">?</i></span><b class="${ok(dif) ? (dif >= 0 ? "pos" : "neg") : ""}">${ok(dif) ? (dif > 0 ? "+" : "") + nf2.format(dif * 100) + "%" : "n/d"}</b><small>${ok(res) ? `${res >= 0 ? "ganho" : "perda"} não realizada ${x.cMo} ${grande(Math.abs(res))}` : ""}</small></div>`;
    };
    const cel = (x) => `<div class="cartao btc-card">
      <div class="btc-cab">${empresa(x.ticker)}</div>
      <div class="btc-num"><span>mNAV <i class="info" data-tip="${esc(tip.mnav)}">?</i></span><b class="${ok(x.mnav) ? (x.mnav < 1 ? "pos" : "neg") : ""}">${ok(x.mnav) ? nf2.format(x.mnav) : "n/d"}</b></div>
      <div class="btc-barras" aria-hidden="true">${ok(x.vm) && x.nav ? (() => { const mx = Math.max(x.vm, x.nav); return `<div><span>Valor de mercado</span><i style="width:${(x.vm / mx) * 100}%" class="vm"></i><em>${x.mo} ${grande(x.vm)}</em></div><div><span>Bitcoins em caixa</span><i style="width:${(x.nav / mx) * 100}%" class="nav"></i><em>${x.mo} ${grande(x.nav)}</em></div>`; })() : ""}</div>
      <p class="btc-leitura">${leitura(x)}</p>
      ${resumo(x)}
      <div class="btc-grade">
        <div><span>Cotação</span><b>${ok(x.p.preco) ? x.mo + " " + nf2.format(x.p.preco) : "n/d"}</b> ${varHtml(x.p.var_dia)}</div>
        <div><span>Bitcoins da empresa</span><b>${nfBtc.format(x.btc)} BTC</b><small>em ${dataBR(x.data_btc)} <i class="info" data-tip="${esc("Fonte: " + x.fonte_btc)}">i</i></small></div>
        <div><span>mNAV ajustado <i class="info" data-tip="${esc(tip.mnavEv)}">?</i></span><b>${ok(x.mnavEv) ? nf2.format(x.mnavEv) : "n/d"}</b><small>${x.dl >= 0 ? "dívida líquida" : "caixa líquido"} ${x.mo} ${grande(Math.abs(x.dl))}</small></div>
        <div><span>Bitcoin pela ação <i class="info" data-tip="${esc(tip.impl)}">?</i></span><b>${ok(x.implicito) ? x.mo + " " + nf2.format(x.implicito) : "n/d"}</b><small>no mercado: ${ok(x.btcPx) ? x.mo + " " + nf2.format(x.btcPx) : "n/d"}</small></div>
        <div><span>Satoshis por ação <i class="info" data-tip="${esc(tip.sats)}">?</i></span><b>${ok(x.sats) ? new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(x.sats) : "n/d"}</b></div>
        <div><span>Ações consideradas</span><b>${ok(x.acoes) ? new Intl.NumberFormat("pt-BR").format(x.acoes) : "n/d"}</b></div>
        ${custoCel(x)}
      </div>
    </div>`;
    const quando = FAIXA.hora ? `atualizado às ${FAIXA.hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "fechamento";
    app.innerHTML = `${trilha([["Empresas com bitcoin"]])}<div class="cab-pagina"><div><h1>Empresas com bitcoin</h1>
      <p>Compara o valor de mercado de cada empresa, pela cotação de agora, com o valor dos bitcoins que ela tem. Serve para ver se sai mais barato ter o bitcoin pela ação ou comprá-lo direto.</p></div></div>
      <div class="btc-preco cartao"><div><span>Bitcoin agora</span><b>${ok(btcBrl) ? "R$ " + nf2.format(btcBrl) : "n/d"}</b> ${varHtml((m.bitcoin_brl || {}).var_dia)}</div><div><span>Em dólar</span><b>${ok(btcUsd) ? "US$ " + nf2.format(btcUsd) : "n/d"}</b></div><div class="muted">${quando}</div></div>
      <div class="btc-cards">${linhas.map(cel).join("")}</div>
      <div class="cartao" style="margin-top:16px"><div class="cartao-cab"><h3>Notícias dessas empresas</h3></div>
        ${notic.map((x) => `<div class="noticia"><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.titulo)}</a><div class="meta"><a href="#/ativo/${x.t}"><b>${x.t}</b></a> · ${esc(x.veiculo || "")} · ${x.data ? new Date(x.data).toLocaleDateString("pt-BR") : "n/d"}</div></div>`).join("") || '<p class="vazio">Sem notícias recentes.</p>'}</div>
      <p class="sub" style="margin-top:12px">Bitcoin ao vivo pela AwesomeAPI; cotação das ações pela faixa ao vivo (Yahoo, atraso de até 15 minutos no pregão). Posição em bitcoin: última divulgada por cada empresa (Strategy: 8-K semanal na SEC; OranjeBTC e Méliuz: resultados e fatos divulgados, conferidos com o balanço). Preço médio de compra: o divulgado por cada empresa em documento oficial (Strategy: 8-K na SEC; OranjeBTC: custo de aquisição na nota do ITR à CVM; Méliuz: release de resultados à CVM). Dívida e caixa do último balanço. Não considera impostos, custos da empresa nem outros ativos e passivos. Conteúdo informativo, não é recomendação.</p>`;
  };
  desenhar();
  PAGINA_VIVA.fn = () => { if (rota().r === "bitcoin") desenhar(); };
}

/* =====================================================================
   ALUGUEL DE AÇÕES (BTC da B3): ranking do dia de todos os papéis e série por ativo (pipeline/aluguel.py)
   ===================================================================== */
const AL_TIPS = {
  taxa: "Taxa média que o tomador paga ao ano para alugar a ação. Taxa alta costuma indicar muita procura para vender a descoberto (aposta na queda) ou ação difícil de encontrar para alugar.",
  qtd: "Quantidade de ações emprestadas em aberto (saldo no BTC da B3).",
  valor: "Valor em reais das ações emprestadas em aberto.",
  pct: "Ações alugadas em relação ao total de ações da classe. É uma aproximação da posição vendida (short interest): o tomador pode alugar também para hedge, arbitragem ou liquidação.",
  dpct: "Variação do percentual alugado sobre o pregão anterior, em pontos percentuais.",
  vm: "Valor de mercado da empresa (todas as classes de ação, ao fechamento do dia).",
  pctvm: "Valor alugado em relação ao valor de mercado da empresa.",
  dias: "Dias para zerar: ações alugadas dividido pelo volume médio diário negociado (até 21 pregões). Quanto maior, mais difícil zerar a posição vendida de uma vez.",
  dval: "Variação do valor alugado em reais sobre o pregão anterior.",
};
let AL_ROLAR = false;   // clique numa linha do ranking leva ao gráfico, que fica abaixo
// ---------------------------------------------------------------- Fluxo da B3 (saldo por tipo de investidor)
const FX_TIPOS = [["estrangeiro", "Investidor estrangeiro", "#f5c542"], ["institucional", "Institucional", "#5b8def"], ["pessoa_fisica", "Pessoa física", "#22b07d"],
  ["instituicao_financeira", "Instituição financeira", "#a463f2"], ["outros", "Outros", "#8a94a6"]];
const FX_MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function fxValor(v) {
  if (!ok(v)) return ND;
  const a = Math.abs(v), sinal = v < 0 ? "-" : "";
  const txt = a >= 1e9 ? `${nf2.format(a / 1e9)} bi` : `${nf2.format(a / 1e6)} mi`;
  return `<span class="${v > 0 ? "pos" : v < 0 ? "neg" : ""}">${sinal}R$ ${txt}</span>`;
}
async function pgFluxo(app) {
  app.innerHTML = '<div class="carregando"><span></span>Carregando o fluxo da B3</div>';
  const f = await j("data/mercado/fluxo_b3.json", null);
  if (!f || !f.dia) { app.innerHTML = '<div class="cartao"><p class="vazio">Fluxo da B3 indisponível no momento.</p></div>'; return; }
  const linhas = FX_TIPOS.map(([k, nome, cor]) => `<tr><td><span class="fx-ponto" style="background:${cor}"></span>${nome}</td><td class="n">${fxValor(f.dia[k])}</td><td class="n">${fxValor(f.mes[k])}</td><td class="n">${f.ano ? fxValor(f.ano[k]) : ND}</td></tr>`).join("");
  const meses = Object.keys(f.por_mes || {}).sort();
  const mesRot = (m) => `${FX_MESES[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}`;
  const tabMeses = meses.length ? `<div class="tabela-rolagem"><table class="fx-tab"><thead><tr><th>Mês</th>${FX_TIPOS.map(([, n]) => `<th class="n">${n}</th>`).join("")}</tr></thead><tbody>
    ${[...meses].reverse().map((m) => `<tr><td>${mesRot(m)}${m === f.pregao.slice(0, 7) ? ' <span class="muted">(até ' + dataBR(f.pregao).slice(0, 5) + ")</span>" : ""}</td>${FX_TIPOS.map(([k]) => `<td class="n">${fxValor(f.por_mes[m][k])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
  const tabDias = (f.diario || []).length ? `<div class="tabela-rolagem"><table class="fx-tab"><thead><tr><th>Pregão</th>${FX_TIPOS.map(([, n]) => `<th class="n">${n}</th>`).join("")}</tr></thead><tbody>
    ${[...f.diario].reverse().map((d) => `<tr><td>${dataBR(d.data)}</td>${FX_TIPOS.map(([k]) => `<td class="n">${fxValor(d[k])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
  const falta = (f.meses_faltando || []).length ? `<p class="sub" style="margin-top:8px">Acumulado do ano indisponível: a B3 não publicou o fechamento de ${f.meses_faltando.map(mesRot).join(", ")}.</p>` : "";
  app.innerHTML = `${trilha([["Fluxo da B3"]])}<div class="cab-pagina"><div><h1>Fluxo da B3</h1>
      <p>Quem comprou e quem vendeu ações no mercado à vista da B3: saldo líquido em reais (compras menos vendas) de cada tipo de investidor. Saldo positivo indica que o grupo comprou mais do que vendeu.</p></div>
      <div class="datas"><span class="pilula"><i></i>Último pregão: ${dataBR(f.pregao)}</span><span class="pilula">Fonte: B3, Boletim Diário</span></div></div>
    <div class="cartao"><div class="cartao-cab"><h3>Saldo dos investidores no mercado à vista</h3></div>
      <div class="tabela-rolagem"><table class="fx-tab fx-princ"><thead><tr><th>Tipo de investidor</th><th class="n">Último dia (${dataBR(f.pregao).slice(0, 5)})</th><th class="n">Acumulado no mês</th><th class="n">Acumulado no ano</th></tr></thead><tbody>${linhas}</tbody></table></div>${falta}</div>
    ${tabMeses ? `<div class="cartao"><div class="cartao-cab"><h3>Mês a mês em ${f.pregao.slice(0, 4)}</h3></div>${tabMeses}</div>` : ""}
    ${tabDias ? `<div class="cartao"><div class="cartao-cab"><h3>Últimos pregões</h3></div>${tabDias}</div>` : ""}
    <p class="sub" style="margin-top:10px">Fonte: ${esc(f.fonte)} A B3 divulga esses números com cerca de dois pregões de atraso; o saldo do dia é a diferença entre os acumulados do mês de dois pregões seguidos. Atualizado diariamente.</p>`;
}

/* =====================================================================
   AGENDA ECONÔMICA: calendário de divulgações do Brasil, EUA e China (robô: pipeline/agenda_economica.py)
   Dados ao vivo no ramo "mercado" (agenda.json, expectativas.json); cópia diária em data/agenda/
   ===================================================================== */
const AG_PAIS = { BR: "Brasil", US: "EUA", CN: "China" };
const AG_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const AG_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const AG_EST = "Data estimada pela regra usual do publicador (o órgão não divulga calendário oficial com antecedência). Confirme no site do órgão.";
const AG = { dados: null, exp: null, lido: 0 };

async function agCarregar(forcar = false) {
  if (!forcar && AG.dados && Date.now() - AG.lido < 180e3) return AG.dados;
  const vivo = await jsonVivo("agenda.json");
  const base = vivo || (await j(`data/agenda/agenda.json?t=${Math.floor(Date.now() / 300e3)}`, null));
  if (base) { AG.dados = base; AG.lido = Date.now(); }
  return AG.dados;
}
async function agExpectativas() {
  if (AG.exp) return AG.exp;
  AG.exp = (await jsonVivo("expectativas.json")) || (await j("data/agenda/expectativas.json", null));
  return AG.exp;
}
function agNum(v, casas) { return ok(v) ? new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(v) : null; }
function agFmt(ind, v) {
  const n = agNum(v, ind.casas);
  if (n === null) return null;
  const u = ind.unidade;
  if (u === "%" || u === "% ao ano") return `${n}%`;
  if (u === "US$ mi") return `US$ ${n} mi`;
  if (u === "mil vagas" || u === "mil") return `${n} mil`;
  return n;
}
function agPeriodo(ind, per, dv) {
  if (ind.freq === "reuniao") return "Reunião";
  if (ind.freq === "semanal") return dv ? `Semana até ${dataBR(agMenosDias(dv.data.slice(0, 10), 5)).slice(0, 5)}` : "Semanal";
  if (!per) return ND;
  let m = /^(\d{4})-T(\d)$/.exec(per);
  if (m) return `${m[2]}º tri/${m[1].slice(2)}`;
  m = /^(\d{4})-(\d{2})$/.exec(per);
  if (!m) return esc(per);
  const r = `${AG_MES[+m[2] - 1]}/${m[1].slice(2)}`;
  return ind.periodo_movel ? `tri. até ${r}` : r;
}
function agMenosDias(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); }
// valores de uma divulgação: anterior (último conhecido antes do período) e atual (o do período, quando já saiu)
function agValores(ind, dv) {
  const s = ind.serie || [], agora = Date.now(), quando = Date.parse(dv.data), passou = quando <= agora;
  const r = { passou, atual: null, anterior: null, faixaAt: null, faixaAnt: null, extra: null };
  if (ind.freq === "reuniao") {
    const dia = dv.data.slice(0, 10), ate = agMenosDias(dia, -1);
    const antes = (lst) => [...(lst || [])].filter((x) => x[0] < dia).pop();
    const depois = (lst) => [...(lst || [])].filter((x) => x[0] <= ate).pop();
    r.anterior = antes(s)?.[1] ?? null; r.faixaAnt = antes(ind.faixa)?.[1] ?? null;
    if (passou && (ind.buscado_em || "") > dv.data) { r.atual = depois(s)?.[1] ?? null; r.faixaAt = depois(ind.faixa)?.[1] ?? null; }
    return r;
  }
  if (ind.freq === "semanal") {
    const dia = dv.data.slice(0, 10), ini = agMenosDias(dia, 8);
    const i = s.findIndex((x) => x[0] > ini && x[0] < dia);
    if (i >= 0) { r.atual = s[i][1]; r.anterior = i > 0 ? s[i - 1][1] : null; }
    else r.anterior = [...s].filter((x) => x[0] < dia).pop()?.[1] ?? null;
    if (!passou) r.atual = null;
    return r;
  }
  const per = dv.periodo, i = per ? s.findIndex((x) => x[0] === per) : -1;
  if (i >= 0 && passou) {
    r.atual = s[i][1]; r.anterior = i > 0 ? s[i - 1][1] : null;
    const e = (ind.extra?.serie || []).find((x) => x[0] === per); if (e) r.extra = e[1];
  } else r.anterior = [...s].filter((x) => !per || x[0] < per).pop()?.[1] ?? null;
  return r;
}
function agValorHtml(ind, v, faixa) {
  if (!ok(v)) return null;
  if (ok(faixa)) return `${agNum(faixa, 2)}% a ${agNum(v, 2)}%`;
  return agFmt(ind, v);
}
function agDica(ind, val) {
  const partes = [ind.o_que];
  if (ok(val.atual) && ok(val.anterior)) {
    const dif = +(val.atual - val.anterior).toFixed(6);
    if (dif > 0) partes.push(`Veio acima do anterior (${agValorHtml(ind, val.anterior, val.faixaAnt)}). ${ind.alta}`);
    else if (dif < 0) partes.push(`Veio abaixo do anterior (${agValorHtml(ind, val.anterior, val.faixaAnt)}). ${ind.baixa}`);
    else partes.push("Igual ao anterior: sem mudança de direção.");
  } else partes.push(`Se vier acima do anterior: ${ind.alta} Se vier abaixo: ${ind.baixa}`);
  return partes.join(" ");
}
function agSeta(val) {
  if (!ok(val.atual) || !ok(val.anterior)) return "";
  const d = +(val.atual - val.anterior).toFixed(6);
  return d > 0 ? '<span class="ag-seta" aria-label="acima do anterior">▲</span>' : d < 0 ? '<span class="ag-seta" aria-label="abaixo do anterior">▼</span>' : '<span class="ag-seta" aria-label="igual ao anterior">=</span>';
}
function agHora(iso) { const d = new Date(iso); return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }); }
function agDiaBR(iso) { return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }); }   // AAAA-MM-DD em Brasília

// linha da tabela de detalhe (uma divulgação)
function agLinhaTab(x, focus) {
  const { ind, dv, val } = x;
  const atual = agValorHtml(ind, val.atual, val.faixaAt);
  const ant = agValorHtml(ind, val.anterior, val.faixaAnt);
  const fc = ind.id === "br_ipca" && ok(focus.meses?.[dv.periodo]) ? `<small class="ag-sub">Focus esperava ${agNum(focus.meses[dv.periodo], 2)}% <i class="info" data-tip="Mediana das projeções do mercado para o IPCA deste mês no Boletim Focus do Banco Central (último boletim antes da divulgação).">i</i></small>` : "";
  const ex = ok(val.extra) ? `<small class="ag-sub">${esc(ind.extra.nome)}: ${agFmt(ind, val.extra)}</small>` : "";
  let celAtual;
  if (atual) celAtual = `<b>${atual}</b> ${agSeta(val)}${ex}${fc}`;
  else if (val.passou) celAtual = `<span class="muted">aguardando o dado</span>`;
  else celAtual = `<span class="muted">a divulgar</span>${fc}`;
  return `<tr><td class="ag-hora">${agHora(dv.data)}${dv.estimada ? ` <i class="info" data-tip="${esc(AG_EST)}">e</i>` : ""}</td>
    <td><span class="ag-pais ag-${ind.pais.toLowerCase()}">${AG_PAIS[ind.pais]}</span></td>
    <td><a class="lk" href="${esc(ind.link)}" target="_blank" rel="noopener">${esc(ind.nome)}</a><small class="ag-sub">${esc(ind.orgao)}</small></td>
    <td>${agPeriodo(ind, dv.periodo, dv)}${dv.obs ? `<small class="ag-sub">${esc(dv.obs)}</small>` : ""}</td>
    <td class="n">${ant || ND}</td>
    <td class="n">${celAtual}</td>
    <td class="ag-q"><i class="info porque" data-tip="${esc(agDica(ind, val))}">?</i></td></tr>`;
}
// dica do quadrinho no calendário (HTML com textos escapados)
function agDicaEvento(x, focus) {
  const { ind, dv, val } = x;
  const atual = agValorHtml(ind, val.atual, val.faixaAt), ant = agValorHtml(ind, val.anterior, val.faixaAnt);
  const dt = new Date(agDiaBR(dv.data) + "T12:00:00Z");
  const fc = ind.id === "br_ipca" && ok(focus.meses?.[dv.periodo]) ? `<div>Focus esperava: <b>${agNum(focus.meses[dv.periodo], 2)}%</b></div>` : "";
  const ex = ok(val.extra) ? `<div>${esc(ind.extra.nome)}: ${agFmt(ind, val.extra)}</div>` : "";
  const per = agPeriodo(ind, dv.periodo, dv).replace(/<[^>]+>/g, "");
  return `<div class="ag-tt-tit"><b>${esc(ind.nome)}</b><span>${AG_PAIS[ind.pais]}</span></div>
    <div class="ag-tt-sub">${esc(ind.orgao)}</div>
    <div class="ag-tt-sub">${AG_DIA[dt.getUTCDay()]}, ${dataBR(agDiaBR(dv.data))}, ${agHora(dv.data)} (Brasília)${dv.estimada ? ", data estimada" : ""}</div>
    <div class="ag-tt-val"><span>Período<b>${esc(per)}</b></span><span>Anterior<b>${ant || "n/d"}</b></span><span>Atual<b>${atual || (val.passou ? "aguardando" : "a divulgar")}</b></span></div>
    ${ex}${fc}${dv.obs ? `<div class="ag-tt-sub">${esc(dv.obs)}</div>` : ""}
    <div class="ag-tt-txt">${esc(agDica(ind, val))}</div>`;
}
// nome curto para o quadrinho do calendário (o nome completo aparece na dica)
const AG_CURTO = { br_ipca: "IPCA", br_ipca15: "IPCA-15", br_igpm: "IGP-M", br_pib: "PIB", br_ibcbr: "IBC-Br", br_varejo: "Varejo restrito", br_varejo_amp: "Varejo ampliado",
  br_servicos: "Serviços", br_industria: "Produção industrial", br_desemprego: "Desemprego", br_caged: "Caged", br_balanca: "Balança comercial", br_selic: "Copom (Selic)",
  us_cpi: "CPI", us_cpi_nucleo: "CPI núcleo", us_ppi: "PPI", us_payroll: "Payroll", us_desemprego: "Desemprego", us_seguro: "Seguro-desemprego", us_varejo: "Varejo",
  us_pib: "PIB", us_pce: "PCE núcleo", us_fed: "FOMC (juros)", us_ism_ind: "ISM indústria", us_ism_serv: "ISM serviços", us_michigan: "Michigan", us_conf_cb: "Conference Board",
  cn_pib: "PIB", cn_cpi: "CPI", cn_ppi: "PPI", cn_industria: "Produção industrial", cn_varejo: "Varejo", cn_investimento: "Investimento fixo", cn_desemprego: "Desemprego",
  cn_pmi_ind: "PMI indústria", cn_pmi_serv: "PMI serviços", cn_lpr: "LPR (juros)" };
function agIsoUTC(dt) { return dt.toISOString().slice(0, 10); }
const AG_MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

async function pgAgenda(app, q) {
  app.innerHTML = '<div class="carregando"><span></span>Carregando a agenda econômica</div>';
  const d = await agCarregar();
  if (!d || !(d.indicadores || []).length) { app.innerHTML = '<div class="cartao"><p class="vazio">Agenda econômica indisponível no momento.</p></div>'; return; }
  const vis = q.get("v") === "semana" ? "semana" : "mes";
  const desl = Math.max(-24, Math.min(24, parseInt(q.get("o") || "0", 10) || 0));
  const pais = ["BR", "US", "CN"].includes(q.get("p")) ? q.get("p") : "todos";
  let diaSel = /^\d{4}-\d{2}-\d{2}$/.test(q.get("d") || "") ? q.get("d") : null;
  const ir = (o) => { const x = { v: vis, o: desl, p: pais, ...o }; location.hash = `#/agenda?v=${x.v}&o=${x.o}&p=${x.p}`; };
  const hoje = agDiaBR(new Date().toISOString());
  // período mostrado: a semana (domingo a sábado) ou o mês, deslocado pelas setas
  const h0 = new Date(hoje + "T12:00:00Z");
  let ini, fim, titulo, gradeIni, gradeFim, mesRef = null;
  if (vis === "semana") {
    const dom = new Date(h0); dom.setUTCDate(h0.getUTCDate() - h0.getUTCDay() + 7 * desl);
    ini = agIsoUTC(dom); fim = agMenosDias(ini, -6); gradeIni = ini; gradeFim = fim;
    const a = new Date(ini + "T12:00:00Z"), b = new Date(fim + "T12:00:00Z");
    titulo = a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()} a ${b.getUTCDate()} de ${AG_MES_LONGO[b.getUTCMonth()]} de ${b.getUTCFullYear()}`
      : `${a.getUTCDate()} de ${AG_MES_LONGO[a.getUTCMonth()]} a ${b.getUTCDate()} de ${AG_MES_LONGO[b.getUTCMonth()]} de ${b.getUTCFullYear()}`;
  } else {
    const m = new Date(Date.UTC(h0.getUTCFullYear(), h0.getUTCMonth() + desl, 1, 12));
    mesRef = m.getUTCMonth();
    ini = agIsoUTC(m); fim = agIsoUTC(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0, 12)));
    gradeIni = agMenosDias(ini, m.getUTCDay());
    const f = new Date(fim + "T12:00:00Z"); gradeFim = agMenosDias(fim, -(6 - f.getUTCDay()));
    titulo = `${AG_MES_LONGO[mesRef][0].toUpperCase()}${AG_MES_LONGO[mesRef].slice(1)} de ${m.getUTCFullYear()}`;
  }
  const desenhar = () => {
    const dd = AG.dados || d;
    const focus = dd.focus_ipca_mensal || {};
    const porDia = {}, linhas = [];
    for (const ind of dd.indicadores) {
      if (pais !== "todos" && ind.pais !== pais) continue;
      for (const dv of ind.divulgacoes || []) {
        const dia = agDiaBR(dv.data);
        if (dia < gradeIni || dia > gradeFim) continue;
        const x = { ind, dv, dia, val: agValores(ind, dv) };
        (porDia[dia] = porDia[dia] || []).push(x);
        if (dia >= ini && dia <= fim) linhas.push(x);
      }
    }
    const ordem = (a, b) => a.dv.data.localeCompare(b.dv.data) || a.ind.pais.localeCompare(b.ind.pais);
    Object.values(porDia).forEach((l) => l.sort(ordem));
    linhas.sort(ordem);
    if (!diaSel || diaSel < gradeIni || diaSel > gradeFim) diaSel = hoje >= ini && hoje <= fim ? hoje : (linhas[0]?.dia || ini);
    // grade
    let cel = "";
    for (let dia = gradeIni; dia <= gradeFim; dia = agMenosDias(dia, -1)) {
      const dt = new Date(dia + "T12:00:00Z"), evs = porDia[dia] || [];
      const fora = mesRef !== null && dt.getUTCMonth() !== mesRef, fds = dt.getUTCDay() === 0 || dt.getUTCDay() === 6;
      const chips = evs.map((x) => {
        const val = agValorHtml(x.ind, x.val.atual, x.val.faixaAt);
        return `<span class="ag-ev ag-ev-${x.ind.pais.toLowerCase()}${x.val.passou ? " saiu" : ""}" data-tiph="${esc(agDicaEvento(x, focus))}">
          <i class="ag-ev-pais">${x.ind.pais === "US" ? "EUA" : x.ind.pais}</i><span class="ag-ev-hora">${agHora(x.dv.data)}</span><span class="ag-ev-nome">${esc(AG_CURTO[x.ind.id] || x.ind.nome.replace(/ \(.*\)$/, ""))}</span>${vis === "semana" && val ? `<b class="ag-ev-val">${val}</b>` : ""}</span>`;
      }).join("");
      cel += `<div class="ag-cel${fora ? " fora" : ""}${fds ? " fds" : ""}${dia === hoje ? " hoje" : ""}${dia === diaSel ? " sel" : ""}" data-dia="${dia}" tabindex="0" role="button" aria-label="${AG_DIA[dt.getUTCDay()]}, ${dataBR(dia)}: ${evs.length} divulgações">
        <div class="ag-cel-cab"><span class="ag-num">${dt.getUTCDate()}</span>${evs.length ? `<span class="ag-qtd">${evs.length}</span>` : ""}</div>
        <div class="ag-evs">${chips}</div></div>`;
    }
    $("#ag-grade").className = `ag-grade ${vis}`;
    $("#ag-grade").innerHTML = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((n) => `<div class="ag-sem">${n}</div>`).join("") + cel;
    $$("#ag-grade .ag-cel").forEach((c) => {
      const sel = () => { diaSel = c.dataset.dia; desenhar(); $("#ag-det-cartao").scrollIntoView({ behavior: "smooth", block: "nearest" }); };
      c.onclick = sel; c.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel(); } };
    });
    // detalhe do dia escolhido
    const ds = porDia[diaSel] || [], dt = new Date(diaSel + "T12:00:00Z");
    $("#ag-det-tit").innerHTML = `${AG_DIA[dt.getUTCDay()]}, ${dataBR(diaSel)}${diaSel === hoje ? ' <span class="badge">Hoje</span>' : ""}`;
    $("#ag-tab").innerHTML = ds.length ? ds.map((x) => agLinhaTab(x, focus)).join("") : `<tr><td colspan="7" class="vazio">Nenhuma divulgação neste dia${pais !== "todos" ? ` para ${AG_PAIS[pais]}` : ""}.</td></tr>`;
    $("#ag-hora").textContent = `Atualizado: ${new Date(dd.atualizado_em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}`;
    agResumo(dd);
    AG.linhas = linhas;
  };
  const atalhos = [["semana", 0, "Esta semana"], ["semana", 1, "Próxima semana"], ["mes", 0, "Este mês"], ["mes", 1, "Próximo mês"]];
  const abaP = [["todos", "Todos"], ["BR", "Brasil"], ["US", "EUA"], ["CN", "China"]];
  app.innerHTML = `${trilha([["Agenda econômica"]])}<div class="cab-pagina"><div><h1>Agenda econômica</h1>
      <p>Quando saem os principais dados da economia do Brasil, dos EUA e da China, com o resultado anterior e o atual. Horários de Brasília. Os números vêm dos órgãos oficiais de cada país e, nos índices privados (ISM, Michigan e Conference Board), do próprio publicador.</p></div>
      <div class="datas"><span class="pilula"><i></i><span id="ag-hora"></span></span><span class="pilula">Fonte: órgãos oficiais</span></div></div>
    <div class="cartao">
      <div class="cartao-cab ag-cab">
        <div class="ag-nav"><button class="btn peq" id="ag-ant" aria-label="Período anterior">‹</button><h3>${titulo}</h3><button class="btn peq" id="ag-prox" aria-label="Próximo período">›</button></div>
        <div class="linha" style="gap:8px;flex-wrap:wrap">
          <div class="abas" id="ag-v" style="margin:0">${atalhos.map(([v, o, n]) => `<button data-v="${v}" data-o="${o}" class="${v === vis && o === desl ? "ativo" : ""}">${n}</button>`).join("")}</div>
          <div class="abas" id="ag-p" style="margin:0">${abaP.map(([v, n]) => `<button data-v="${v}" class="${v === pais ? "ativo" : ""}">${n}</button>`).join("")}</div>
          <button class="btn peq" id="ag-xls">Baixar Excel</button>
        </div></div>
      <div id="ag-grade" class="ag-grade"></div>
      <div class="ag-legenda"><span class="ag-ev-br"><i></i>Brasil</span><span class="ag-ev-us"><i></i>EUA</span><span class="ag-ev-cn"><i></i>China</span></div>
      <p class="sub" style="margin-top:10px">Passe o mouse sobre um dado para ver período, anterior, atual e o que o indicador mede; clique no dia para ver a lista completa abaixo. Em cinza, os dados que já saíram. "e": data estimada pela regra usual do publicador. O site confere as fontes logo após o horário de cada divulgação; o dado aparece em cerca de 5 a 15 minutos. Conteúdo informativo, não é recomendação.</p>
    </div>
    <div class="cartao" style="margin-top:16px" id="ag-det-cartao">
      <div class="cartao-cab"><h3 id="ag-det-tit"></h3></div>
      <div class="tabela-wrap"><table class="resp ag-tabela"><thead><tr><th>Hora</th><th>País</th><th>Indicador</th><th>Período</th><th class="n">Anterior</th><th class="n">Atual</th><th></th></tr></thead><tbody id="ag-tab"></tbody></table></div>
    </div>
    <div class="cartao" style="margin-top:16px"><div class="cartao-cab"><h3>Último dado de cada indicador</h3></div><div id="ag-resumo"></div></div>
    <div class="cartao" style="margin-top:16px" id="ag-exp-cartao">
      <div class="cartao-cab ag-cab"><h3>Expectativas do mercado (Boletim Focus)</h3><div class="abas" id="ag-exp-abas" style="margin:0"></div></div>
      <div class="grafico alto"><canvas id="g-ag-exp"></canvas></div>
      <div id="ag-exp-tab"></div>
      <p class="sub" id="ag-exp-nota" style="margin-top:6px"></p>
    </div>`;
  $$("#ag-v button").forEach((b) => b.onclick = () => ir({ v: b.dataset.v, o: +b.dataset.o }));
  $$("#ag-p button").forEach((b) => b.onclick = () => ir({ p: b.dataset.v }));
  $("#ag-ant").onclick = () => ir({ o: desl - 1 });
  $("#ag-prox").onclick = () => ir({ o: desl + 1 });
  $("#ag-xls").onclick = () => baixarExcel(`agenda_economica_${ini}_${fim}`, [{ nome: "Agenda", cab: ["Data", "Hora (Brasília)", "Data estimada", "País", "Indicador", "Órgão", "Período", "Unidade", "Anterior", "Atual"],
    linhas: (AG.linhas || []).map(({ ind, dv, val }) => [dataBR(agDiaBR(dv.data)), agHora(dv.data), dv.estimada ? "sim" : "não", AG_PAIS[ind.pais], ind.nome, ind.orgao, agPeriodo(ind, dv.periodo, dv).replace(/<[^>]+>/g, ""), ind.unidade, val.anterior, val.atual]) }]);
  desenhar();
  agFocus(q);
  PAGINA_VIVA.fn = async () => {
    if (rota().r !== "agenda") return;
    const antes = AG.dados && AG.dados.atualizado_em;
    await agCarregar();
    if (AG.dados && AG.dados.atualizado_em !== antes) desenhar();
  };
}

function agResumo(dd) {
  const el = $("#ag-resumo");
  if (!el) return;
  const agora = Date.now();
  el.innerHTML = ["BR", "US", "CN"].map((p) => {
    const inds = dd.indicadores.filter((i) => i.pais === p);
    return `<h4 class="ag-h4">${AG_PAIS[p]}</h4><div class="tabela-rolagem"><table class="resp ag-tabela"><thead><tr><th>Indicador</th><th>Período</th><th class="n">Último</th><th class="n">Anterior</th><th>Próxima divulgação</th><th></th></tr></thead><tbody>
    ${inds.map((ind) => {
      const s = ind.serie || [], u = s[s.length - 1], a = s[s.length - 2];
      const prox = (ind.divulgacoes || []).find((x) => Date.parse(x.data) > agora);
      const fx = (ind.faixa || []), fu = fx[fx.length - 1], fa = fx[fx.length - 2];
      const val = { atual: u?.[1], anterior: a?.[1], faixaAt: fu?.[1], faixaAnt: fa?.[1] };
      const e = u && (ind.extra?.serie || []).find((x) => x[0] === u[0]);
      const per = !u ? ND : ind.freq === "reuniao" ? `Desde ${dataBR(u[0])}` : ind.freq === "semanal" ? `Semana até ${dataBR(u[0]).slice(0, 5)}` : agPeriodo(ind, u[0]);
      return `<tr><td><a class="lk" href="${esc(ind.link)}" target="_blank" rel="noopener">${esc(ind.nome)}</a><small class="ag-sub">${esc(ind.orgao)}</small></td><td>${per}</td>
        <td class="n">${u ? `<b>${agValorHtml(ind, u[1], fu?.[1])}</b> ${agSeta(val)}${e ? `<small class="ag-sub">${esc(ind.extra.nome)}: ${agFmt(ind, e[1])}</small>` : ""}` : ND}</td>
        <td class="n">${a ? agValorHtml(ind, a[1], fa?.[1]) : ND}</td>
        <td>${prox ? `${dataBR(agDiaBR(prox.data))} ${agHora(prox.data)}${prox.estimada ? ` <i class="info" data-tip="${esc(AG_EST)}">e</i>` : ""}` : ND}</td>
        <td class="ag-q"><i class="info porque" data-tip="${esc(agDica(ind, val))}">?</i></td></tr>`;
    }).join("")}</tbody></table></div>`;
  }).join("");
}

const AG_FOCUS = { IPCA: ["IPCA", "%", 2], Selic: ["Selic (fim do ano)", "% ao ano", 2], PIB: ["PIB", "%", 2], "Câmbio": ["Câmbio (fim do ano)", "R$ por US$", 2] };
async function agFocus(q) {
  const e = await agExpectativas();
  const cartao = $("#ag-exp-cartao");
  if (!cartao) return;
  if (!e || !Object.keys(e.indicadores || {}).length) { cartao.innerHTML = '<p class="vazio">Expectativas do Focus indisponíveis no momento.</p>'; return; }
  const ks = Object.keys(AG_FOCUS).filter((k) => e.indicadores[k]);
  let k = ks.includes(q.get("f")) ? q.get("f") : ks[0];
  const desenhar = () => {
    $("#ag-exp-abas").innerHTML = ks.map((x) => `<button data-v="${x}" class="${x === k ? "ativo" : ""}">${AG_FOCUS[x][0].replace(/ \(.*/, "")}</button>`).join("");
    $$("#ag-exp-abas button").forEach((b) => b.onclick = () => { k = b.dataset.v; desenhar(); });
    const [nome, unid, casas] = AG_FOCUS[k];
    const series = e.indicadores[k];
    const anos = Object.keys(series).sort();
    const datas = [...new Set(anos.flatMap((a) => series[a].map((x) => x[0])))].sort();
    const cores = [cor("--serie") || cor("--acento"), cor("--serie-2"), cor("--alerta") || cor("--txt-2")];
    charts.forEach((c) => { if (c.canvas && c.canvas.id === "g-ag-exp") c.destroy(); });
    charts = charts.filter((c) => c.canvas && c.canvas.id !== "g-ag-exp");
    const o = optGraf({ legenda: true });
    o.plugins.title = { display: true, text: `${nome}: mediana das projeções (${unid})`, color: cor("--txt"), font: { family: "Inter", size: 14, weight: "600" } };
    o.plugins.tooltip.callbacks.label = (ctx) => `${ctx.dataset.label}: ${agNum(ctx.parsed.y, casas)}${unid.startsWith("%") ? "%" : ""}`;
    o.scales.y.ticks.callback = (v) => agNum(v, unid.startsWith("R$") ? 2 : 1);
    charts.push(new Chart($("#g-ag-exp"), { type: "line", data: { labels: datas.map(dataBR), datasets: anos.map((a, i) => {
      const m = new Map(series[a]);
      return { label: a, data: datas.map((dd) => m.get(dd) ?? null), borderColor: cores[i % 3], backgroundColor: cores[i % 3], borderWidth: 2, pointRadius: 0, tension: 0.1, spanGaps: true };
    }) }, options: o }));
    const ult = (a) => series[a][series[a].length - 1];
    const ha = (a, dias) => { const lim = agMenosDias(ult(a)[0], dias); return [...series[a]].filter((x) => x[0] <= lim).pop(); };
    const f = (v) => (ok(v) ? `${agNum(v, casas)}${unid.startsWith("%") ? "%" : ""}` : ND);
    $("#ag-exp-tab").innerHTML = `<div class="tabela-rolagem"><table class="resp ag-tabela"><thead><tr><th>Ano</th><th class="n">Hoje</th><th class="n">4 semanas antes</th><th class="n">12 meses antes</th></tr></thead><tbody>
      ${anos.map((a) => `<tr><td><b>${a}</b></td><td class="n"><b>${f(ult(a)[1])}</b></td><td class="n">${f(ha(a, 28)?.[1])}</td><td class="n">${f(ha(a, 365)?.[1])}</td></tr>`).join("")}</tbody></table></div>`;
    $("#ag-exp-nota").textContent = `Fonte: ${e.fonte}. Último boletim: ${dataBR(ult(anos[0])[0])}. ${k === "Selic" || k === "Câmbio" ? "Valor esperado para o fim de cada ano." : "Variação esperada para cada ano."} O Focus resume o que o mercado projeta; não é previsão do site.`;
  };
  desenhar();
}

/* =====================================================================
   ALUGUEL DE AÇÕES: ranking pelo % do free float alugado e radar de short squeeze (data/aluguel/ranking.json)
   ===================================================================== */
const nf1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const AL_NIVEIS = [[0.02, "Baixo", "até 2%"], [0.05, "Moderado", "2 a 5%"], [0.10, "Alto", "5 a 10%"], [Infinity, "Muito alto", "10% ou mais"]];
const alNivel = (p) => AL_NIVEIS.findIndex(([lim]) => p < lim);
const AL_RADAR = {
  forte: ["Pressão forte", "Muitos vendidos mantendo ou aumentando a posição, e o preço já subindo contra eles."],
  curso: ["Em curso", "O preço subiu forte e os vendidos já estão devolvendo as ações (recompra)."],
  observacao: ["Em observação", "Muitos vendidos, mas o preço ainda não engatou alta."],
};
const AL_EST = { aba: "ranking", f: "todas", per: "7", o: "pf", n: 25, busca: "", g: "todos" };
function alNome(x) {
  const n = x.no_site ? (A(x.t) || {}).nome || x.nome : x.nome || "";
  return n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s.&-])([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(S\.?a\.?|Sa)$/i, "S.A.") : n;
}
function alSpark(v, cls) {
  const s = (v || []).filter(ok);
  if (s.length < 2) return '<span class="al-spk vazio"></span>';
  const W = 72, H = 26, mn = Math.min(...s), mx = Math.max(...s), r = mx - mn || 1;
  const d = s.map((y, i) => `${i ? "L" : "M"}${((i / (s.length - 1)) * W).toFixed(1)},${(H - 3 - ((y - mn) / r) * (H - 6)).toFixed(1)}`).join("");
  return `<svg class="al-spk ${cls}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}"/></svg>`;
}
const alQtd = (v) => (v >= 1e6 ? nf1.format(v / 1e6) + " mi" : v >= 1e3 ? nf1.format(v / 1e3) + " mil" : String(v));
const alVar = (v, inverso = false) => (ok(v) ? `<span class="${inverso ? sinal(-v) : sinal(v)}">${v > 0 ? "+" : v < 0 ? "−" : ""}${nf1.format(Math.abs(v) * 100)}%</span>` : `<span class="muted">${ND}</span>`);
function alAcao(x) {
  const tag = x.no_site ? "a" : "span";
  return `<${tag} class="al-acao"${x.no_site ? ` href="#/ativo/${x.t}"` : ""}>${logo(x.t)}<span class="al-acao-txt"><b>${x.t}</b><span class="muted">${esc(alNome(x))}${x.setor ? ` · ${esc(x.setor)}` : ""}</span></span></${tag}>`;
}
/* taxa do aluguel ao ano (taxa média dos contratos do dia na B3): faixas de referência do site */
const AL_TAXAS = [[0.01, "Barata", "até 1%"], [0.05, "Moderada", "1 a 5%"], [0.15, "Cara", "5 a 15%"], [Infinity, "Muito cara", "15% ou mais"]];
const alNivelTaxa = (t) => AL_TAXAS.findIndex(([lim]) => t < lim);
const alTaxa = (x) => ok(x.taxa) ? `<span class="al-taxa"><b class="al-n${alNivelTaxa(x.taxa)}">${nf2.format(x.taxa * 100)}%</b><span class="muted">${AL_TAXAS[alNivelTaxa(x.taxa)][1]}</span></span>` : `<span class="al-taxa muted">${ND}</span>`;
/* dica do ranking: free float da empresa x parte dele que está alugada (vendida) */
function alDicaFF(x) {
  const ff = x.ff_acoes, alug = x.qtd, livre = ff ? Math.max(0, ff - alug) : null;
  const pct = Math.min(100, x.pct_ff * 100);
  const lin = (rot, val, cls = "") => `<div class="al-dica-l"><span>${rot}</span><b class="${cls}">${val}</b></div>`;
  const h = `<div class="al-dica"><div class="al-dica-t"><b>${esc(x.t)}</b> <span class="muted">${esc(alNome(x))}</span></div>
    ${ff ? lin("Free float (ações em circulação)", `${alQtd(ff)} de ações`) : ""}
    ${ok(x.pct_circ) && x.acoes_classe ? lin("Free float sobre o total da classe", `${nf1.format(x.pct_circ * 100)}% de ${alQtd(x.acoes_classe)}`) : ""}
    ${lin("Alugadas (posição vendida)", `${alQtd(alug)} de ações`, `al-n${alNivel(x.pct_ff)}`)}
    ${livre !== null ? lin("Restante do free float", `${alQtd(livre)} de ações`) : ""}
    ${ok(x.taxa) ? lin("Taxa do aluguel ao ano", `${nf2.format(x.taxa * 100)}% (${AL_TAXAS[alNivelTaxa(x.taxa)][1].toLowerCase()})`, `al-n${alNivelTaxa(x.taxa)}`) : ""}
    ${ok(x.taxa) && x.valor ? lin("Custo anual de manter os vendidos", `R$ ${grande(x.valor * x.taxa)}`) : ""}
    <div class="al-dica-barra"><i class="al-b${alNivel(x.pct_ff)}" style="width:${pct.toFixed(1)}%"></i></div>
    <div class="al-dica-rod"><b class="al-n${alNivel(x.pct_ff)}">${nf1.format(x.pct_ff * 100)}%</b> do free float está alugado</div></div>`;
  return h.replace(/"/g, "&quot;");
}
async function pgAluguel(app, q) {
  const aba = q.get("aba") || "ranking";
  const abasHtml = (atual) => `<div class="al-abas" role="tablist">${[["ranking", "Ranking"], ["radar", "Radar de short squeeze"], ["taxas", "Taxas e histórico"]].map(([k, n]) => `<button data-aba="${k}" class="${k === atual ? "ativo" : ""}">${n}</button>`).join("")}</div>`;
  const ligarAbas = () => $$(".al-abas button").forEach((b) => b.onclick = () => { location.hash = `#/aluguel?aba=${b.dataset.aba}`; });
  if (aba === "taxas") {
    await pgAluguelTaxas(app, q);
    app.querySelector(".cab-pagina")?.insertAdjacentHTML("afterend", abasHtml("taxas"));
    ligarAbas();
    return;
  }
  app.innerHTML = '<div class="carregando"><span></span>Carregando o aluguel de ações</div>';
  const R = D.cache.alRank || (D.cache.alRank = await j("data/aluguel/ranking.json", null));
  if (!R || !(R.linhas || []).length) { app.innerHTML = '<div class="cartao"><p class="vazio">Dados de aluguel indisponíveis no momento.</p></div>'; return; }
  AL_EST.aba = aba;
  const L = R.linhas, top = L[0];
  const relevantes = L.filter((x) => x.valor >= 10e6 && ok(x.d7_qtd));
  const sobe = [...relevantes].sort((a, b) => b.d7_qtd - a.d7_qtd)[0], cai = [...relevantes].sort((a, b) => a.d7_qtd - b.d7_qtd)[0];
  app.innerHTML = `${trilha([["Aluguel de ações"]])}
    <div class="cab-pagina"><div><h1>Aluguel de ações</h1>
      <p>Quanto de cada ação da B3 está alugado, em relação às ações que circulam no mercado (free float). Aluguel alto costuma indicar muita gente vendida, apostando na queda.</p></div>
      <div class="datas"><span class="pilula"><i></i>Posição de ${dataBR(R.data)}</span><span class="pilula">Fonte: B3 e CVM</span></div></div>
    <div class="al-resumo">
      <div class="al-res-item"><span class="muted">Mais alugada</span><b>${top.t}</b><span><b class="al-n${alNivel(top.pct_ff)}">${nf1.format(top.pct_ff * 100)}%</b> do free float</span></div>
      <div class="al-res-item"><span class="muted">Total alugado</span><b>R$ ${grande(R.valor_total)}</b><span>em ${R.total} ações</span></div>
      ${sobe ? `<div class="al-res-item"><span class="muted">Aluguel que mais subiu em 7 dias</span><b>${sobe.t}</b><span>${alVar(sobe.d7_qtd, true)} em ações alugadas</span></div>` : ""}
      ${cai ? `<div class="al-res-item"><span class="muted">Aluguel que mais caiu em 7 dias</span><b>${cai.t}</b><span>${alVar(cai.d7_qtd, true)} em ações alugadas</span></div>` : ""}
    </div>
    ${abasHtml(aba)}
    <div id="al-corpo"></div>`;
  ligarAbas();
  if (aba === "radar") alRadar(R); else alRanking(R);
}
function alRanking(R) {
  const L = R.linhas, E = AL_EST;
  const cont = { todas: L.length, muito: L.filter((x) => x.pct_ff >= 0.10).length, alto: L.filter((x) => x.pct_ff >= 0.05 && x.pct_ff < 0.10).length, subindo: L.filter((x) => x.d7_qtd > 0).length, cara: L.filter((x) => x.taxa >= 0.05).length };
  const corpo = $("#al-corpo");
  corpo.innerHTML = `<div class="cartao al-cartao">
    <div class="al-busca"><input id="al-q" type="search" placeholder="Buscar ação ou empresa" value="${esc(E.busca)}" aria-label="Buscar ação ou empresa"></div>
    <div class="al-filtros">
      <div class="chips" id="al-chips">${[["todas", "Todas"], ["muito", "Muito alto"], ["alto", "Alto"], ["subindo", "Aluguel subindo"], ["cara", "Taxa cara"]].map(([k, n]) => `<button class="chip ${E.f === k ? "ativo" : ""}" data-f="${k}">${k === "muito" ? '<i class="al-dot al-b3"></i>' : k === "alto" ? '<i class="al-dot al-b2"></i>' : ""}${n} <span class="al-cont">${cont[k]}</span></button>`).join("")}</div>
      <div class="al-per"><span class="muted">Variação</span>${[["1", "1D"], ["7", "7D"], ["21", "1M"]].map(([k, n]) => `<button data-p="${k}" class="${E.per === k ? "ativo" : ""}">${n}</button>`).join("")}</div>
    </div>
    <div class="al-legenda"><span class="muted">Nível do aluguel:</span>${AL_NIVEIS.map(([, n, f], i) => `<span><i class="al-dot al-b${i}"></i>${n} <span class="muted">${f}</span></span>`).join("")}</div>
    <div class="al-legenda"><span class="muted">Taxa do aluguel ao ano:</span>${AL_TAXAS.map(([, n, f], i) => `<span><i class="al-dot al-b${i}"></i>${n} <span class="muted">${f}</span></span>`).join("")}</div>
    <div class="al-lista" id="al-lista"></div>
    <div class="al-mais"><button class="btn" id="al-mais">Mostrar mais ações</button></div>
    <p class="sub al-nota">% do free float = ações alugadas em aberto (B3) ÷ ações da classe em circulação no mercado (Formulário de Referência entregue à CVM, aplicado à quantidade atual de ações). 7D compara com 5 pregões atrás e 1M com 21 pregões. Desdobramentos e grupamentos são ajustados. Parte do aluguel é arbitragem, long-short ou proteção de outras posições, não aposta na queda. Conteúdo informativo, não é recomendação.</p>
  </div>`;
  const desenhar = () => {
    const per = E.per, b = E.busca.trim().toLowerCase();
    let v = L.filter((x) => (E.f === "todas" || (E.f === "muito" && x.pct_ff >= 0.10) || (E.f === "alto" && x.pct_ff >= 0.05 && x.pct_ff < 0.10) || (E.f === "subindo" && x.d7_qtd > 0) || (E.f === "cara" && x.taxa >= 0.05))
      && (!b || x.t.toLowerCase().includes(b) || alNome(x).toLowerCase().includes(b)));
    const chave = { pf: (x) => x.pct_ff, qtd: (x) => x.qtd, valor: (x) => x.valor, dias: (x) => x.dias_zerar || 0, taxa: (x) => x.taxa || 0 }[E.o];
    v.sort((a, c) => chave(c) - chave(a));
    const maxPf = Math.max(...L.map((x) => x.pct_ff));
    const dicaNaLinha = matchMedia("(hover: hover)").matches;   // computador: a linha toda; celular: toque na barra (o nome continua sendo link)
    const n = per === "1" ? 2 : per === "7" ? 6 : 22;
    const rotPer = { 1: "1 dia", 7: "7 dias", 21: "1 mês" }[per];
    const cab = (k, rot) => `<button class="al-ord ${E.o === k ? "ativo" : ""}" data-o="${k}">${rot}${E.o === k ? " ↓" : ""}</button>`;
    $("#al-lista").innerHTML = `<div class="al-linha al-topo"><span>#</span><span>Ação</span>${cab("pf", "% do free float")}${cab("qtd", `Ações alugadas · ${rotPer}`)}${cab("valor", `Valor alugado · ${rotPer}`)}${cab("dias", 'Dias para zerar <i class="info" data-tip="Ações alugadas divididas pelo volume médio diário negociado (21 pregões). Quanto maior, mais tempo os vendidos levariam para recomprar tudo.">?</i>')}${cab("taxa", 'Taxa ao ano <i class="info" data-tip="Taxa média dos contratos de aluguel do último pregão (B3), ao ano. É o custo de quem está vendido para manter a posição: aluguel caro pesa no bolso e aumenta a pressão para recomprar, o que soma ao risco de squeeze.">?</i>')}</div>`
      + (v.slice(0, E.n).map((x, i) => {
        const nv = alNivel(x.pct_ff), dq = x[`d${per}_qtd`], dv = x[`d${per}_valor`];
        const dica = alDicaFF(x);
        return `<div class="al-linha"${dicaNaLinha ? ` data-tiph="${dica}"` : ""}><span class="al-pos">${i + 1}</span>${alAcao(x)}
          <span class="al-barra-c"${dicaNaLinha ? "" : ` data-tiph="${dica}"`}><span class="al-barra"><i class="al-b${nv}" style="width:${Math.max(3, (x.pct_ff / maxPf) * 100).toFixed(1)}%"></i></span><b class="al-n${nv}">${nf1.format(x.pct_ff * 100)}%</b></span>
          <span class="al-mov">${alSpark(x.sq.slice(-n), ok(dq) && dq > 0 ? "sobe" : "cai")}<span><b>${alQtd(x.qtd)}</b>${alVar(dq, true)}</span></span>
          <span class="al-mov">${alSpark(x.sv.slice(-n), ok(dv) && dv > 0 ? "sobe" : "cai")}<span><b>R$ ${grande(x.valor)}</b>${alVar(dv, true)}</span></span>
          <span class="al-dias">${ok(x.dias_zerar) ? nf1.format(x.dias_zerar) : ND}</span>${alTaxa(x)}</div>`;
      }).join("") || '<p class="vazio">Nenhuma ação neste filtro.</p>');
    $("#al-mais").parentElement.style.display = v.length > E.n ? "" : "none";
    $("#al-mais").textContent = `Mostrar mais ações (${Math.min(E.n, v.length)} de ${v.length})`;
    $$(".al-ord").forEach((b2) => b2.onclick = () => { E.o = b2.dataset.o; desenhar(); });
  };
  $$("#al-chips .chip").forEach((b) => b.onclick = () => { E.f = b.dataset.f; E.n = 25; $$("#al-chips .chip").forEach((c) => c.classList.toggle("ativo", c === b)); desenhar(); });
  $$(".al-per button").forEach((b) => b.onclick = () => { E.per = b.dataset.p; $$(".al-per button").forEach((c) => c.classList.toggle("ativo", c === b)); desenhar(); });
  $("#al-q").oninput = (e) => { E.busca = e.target.value; E.n = 25; desenhar(); };
  $("#al-mais").onclick = () => { E.n += 25; desenhar(); };
  desenhar();
}
function alRadar(R) {
  const E = AL_EST, L = R.linhas.filter((x) => x.radar);
  const cont = (g) => L.filter((x) => x.radar === g).length;
  $("#al-corpo").innerHTML = `<p class="al-intro">Short squeeze é quando muitos vendidos precisam recomprar a ação ao mesmo tempo e o preço dispara. O radar cruza o aluguel com o movimento do preço e separa as ações em três grupos, por regras fixas e públicas (veja como funciona no fim da página).</p>
    <div class="al-grupos">${Object.entries(AL_RADAR).map(([k, [n, d]]) => `<button class="al-grupo g-${k} ${E.g === k ? "ativo" : ""}" data-g="${k}"><span class="al-grupo-cab"><span class="al-selo g-${k}">${n}</span><b>${cont(k)}</b></span><span class="muted">${d}</span></button>`).join("")}</div>
    <div class="cartao al-cartao" style="margin-top:16px">
      <div class="cartao-cab"><h3 id="al-rad-tit"></h3><button class="btn peq" id="al-rad-todos">Ver todos os grupos</button></div>
      <div class="al-lista al-radar" id="al-rad-lista"></div>
    </div>
    <div class="cartao al-cartao al-metodo" style="margin-top:16px"><h3>Como o radar funciona</h3>
      <ul>
        <li><b>Quem entra:</b> ações com pelo menos 5% do free float alugado e 2 dias ou mais para zerar a posição (ações alugadas ÷ volume médio de 21 pregões).</li>
        <li><b>Pressão forte:</b> preço subiu 5% ou mais em 20 pregões, está acima da média dos últimos 20 dias, e as ações alugadas não caíram mais de 2% em 5 pregões (vendidos presos, mantendo ou aumentando a posição).</li>
        <li><b>Em curso:</b> preço subiu 10% ou mais em 20 pregões e as ações alugadas caíram 5% ou mais em 5 pregões (vendidos recomprando).</li>
        <li><b>Em observação:</b> as demais com nota 5 ou mais: aluguel alto, mas o preço ainda sem alta definida.</li>
        <li><b>Nota de 0 a 10:</b> % do free float alugado (até 4 pontos, nota cheia em 25%), dias para zerar (até 3, cheia em 10 dias), taxa do aluguel (até 1, cheia em 20% ao ano) e alta do preço em 20 pregões (até 2, cheia em +20%).</li>
      </ul>
      <p class="sub">É uma triagem, não recomendação de investimento. Parte do aluguel é arbitragem, long-short ou proteção, e não aposta na queda. Atualizado todo dia útil com a posição do pregão anterior.</p></div>`;
  const desenhar = () => {
    const v = L.filter((x) => E.g === "todos" || x.radar === E.g).sort((a, b) => b.nota - a.nota);
    $("#al-rad-tit").textContent = E.g === "todos" ? `Todas as ações do radar (${v.length})` : `${AL_RADAR[E.g][0]} (${v.length})`;
    $("#al-rad-todos").style.display = E.g === "todos" ? "none" : "";
    $$(".al-grupo").forEach((b) => b.classList.toggle("ativo", b.dataset.g === E.g));
    $("#al-rad-lista").innerHTML = `<div class="al-linha al-topo"><span>Ação</span><span>Nota de squeeze</span><span>% do free float</span><span>Dias para zerar</span><span>Alugadas · 7 dias</span><span>Preço · 20 pregões</span></div>`
      + (v.map((x) => `<div class="al-linha">${alAcao(x)}
        <span class="al-nota-c"><span class="al-nota-barra"><i style="width:${x.nota * 10}%"></i></span><b>${nf1.format(x.nota)}</b><span class="al-selo g-${x.radar} peq">${AL_RADAR[x.radar][0]}</span></span>
        <span><b class="al-n${alNivel(x.pct_ff)}">${nf1.format(x.pct_ff * 100)}%</b></span>
        <span>${ok(x.dias_zerar) ? nf1.format(x.dias_zerar) : ND}</span>
        <span>${alVar(x.d7_qtd, true)}</span>
        <span class="al-mov">${alSpark(x.sp, ok(x.ret20) && x.ret20 > 0 ? "preco-sobe" : "preco-cai")}<span>${ok(x.preco) ? "R$ " + nf2.format(x.preco) : ""}${varHtml(x.ret20)}</span></span></div>`).join("") || '<p class="vazio">Nenhuma ação neste grupo hoje.</p>');
  };
  $$(".al-grupo").forEach((b) => b.onclick = () => { E.g = E.g === b.dataset.g ? "todos" : b.dataset.g; desenhar(); });
  $("#al-rad-todos").onclick = () => { E.g = "todos"; desenhar(); };
  desenhar();
}
async function pgAluguelTaxas(app, q) {
  app.innerHTML = '<div class="carregando"><span></span>Carregando o aluguel de ações</div>';
  const ind = D.cache.alInd || (D.cache.alInd = await j("data/aluguel/indice.json", null));
  if (!ind || !(ind.datas || []).length) { app.innerHTML = '<div class="cartao"><p class="vazio">Dados de aluguel indisponíveis no momento.</p></div>'; return; }
  const data = ind.datas.includes(q.get("d")) ? q.get("d") : ind.datas[ind.datas.length - 1];
  const tipo = q.get("tipo") || "Ação", porte = q.get("porte") || "todos", minimo = q.get("min") !== "0";
  const tk = (q.get("t") || "").toUpperCase(), met = q.get("m") || "taxa", per = q.get("p") || "3m";
  const dd = D.cache["al" + data] || (D.cache["al" + data] = await j(`data/aluguel/dia/${data}.json`, { linhas: [] }));
  const ir = (o) => { const x = { d: data, tipo, porte, min: minimo ? "1" : "0", t: tk, m: met, p: per, ...o }; location.hash = `#/aluguel?aba=taxas&d=${x.d}&tipo=${encodeURIComponent(x.tipo)}&porte=${x.porte}&min=${x.min}&t=${x.t}&m=${x.m}&p=${x.p}`; };
  const PORTES = { todos: ["Todos os portes", () => true], small: ["Small caps (até R$ 10 bi)", (v) => ok(v) && v <= 10e9], mid: ["Mid caps (R$ 10 bi a R$ 50 bi)", (v) => ok(v) && v > 10e9 && v <= 50e9], large: ["Large caps (acima de R$ 50 bi)", (v) => ok(v) && v > 50e9] };
  const lista = dd.linhas.filter((x) => (tipo === "Todos" || x.tipo === tipo) && (!minimo || x.valor >= 1e6) && (porte === "todos" || PORTES[porte][1](x.vm)))
    .sort((a, b) => (b.taxa || 0) - (a.taxa || 0));
  const alvo = tk || (lista[0] || {}).t;
  const pct = (v, n = 2) => (ok(v) ? nf2.format(v * 100) + "%" : ND);
  const th = (rot, k, n = true) => `<th class="${n ? "n" : ""}">${rot}${AL_TIPS[k] ? ` <i class="info" data-tip="${esc(AL_TIPS[k])}">?</i>` : ""}</th>`;
  app.innerHTML = `${trilha([["Aluguel de ações"]])}<div class="cab-pagina"><div><h1>Aluguel de ações (BTC)</h1>
      <p>Posição alugada é o saldo de ações emprestadas no BTC da B3. Serve de aproximação da venda a descoberto, mas não é a venda em si: o tomador pode alugar para outros fins (hedge, arbitragem, liquidação).</p></div>
      <div class="datas"><span class="pilula"><i></i>Posição de ${dataBR(data)}</span><span class="pilula">Fonte: B3, Boletim Diário</span></div></div>
    <div class="cartao">
      <div class="cartao-cab al-cab"><h3>Ranking do dia por taxa ${minimo ? '<span class="muted">(posições a partir de R$ 1 mi)</span>' : ""}</h3>
        <div class="linha" style="gap:8px;flex-wrap:wrap">
          <select id="al-tipo" aria-label="Tipo de ativo">${["Ação", "Unit", "FII", "ETF", "BDR", "Todos"].map((x) => `<option ${x === tipo ? "selected" : ""}>${x}</option>`).join("")}</select>
          <select id="al-porte" aria-label="Porte">${Object.entries(PORTES).map(([k, [n]]) => `<option value="${k}" ${k === porte ? "selected" : ""}>${n}</option>`).join("")}</select>
          <select id="al-data" aria-label="Data">${[...ind.datas].reverse().map((x) => `<option value="${x}" ${x === data ? "selected" : ""}>${dataBR(x)}</option>`).join("")}</select>
          <label class="chk"><input type="checkbox" id="al-min" ${minimo ? "checked" : ""}> A partir de R$ 1 mi</label>
          <button class="btn peq" id="al-csv">Baixar Excel</button>
        </div></div>
      <div class="tabela-wrap alta"><table class="resp"><thead><tr><th>Ticker</th><th>Nome</th>${th("Ações alugadas", "qtd")}${th("R$ alugado", "valor")}${th("Taxa média", "taxa")}${th("% das ações", "pct")}${th("Δ % (p.p.)", "dpct")}${th("Valor de mercado", "vm")}${th("Alugado % do valor", "pctvm")}${th("Dias para zerar", "dias")}${th("Δ R$ (dia)", "dval")}</tr></thead><tbody>
      ${lista.map((x) => `<tr class="clicavel ${x.t === alvo ? "sel" : ""}" data-al="${x.t}"><td><b>${x.t}</b></td><td class="muted al-nome">${esc(x.nome || "")}</td><td class="n">${new Intl.NumberFormat("pt-BR").format(x.qtd)}</td><td class="n">R$ ${grande(x.valor)}</td><td class="n"><b>${pct(x.taxa)}</b>${x.herdada ? ' <i class="info" data-tip="Sem novos contratos no dia: a B3 repete a última taxa (taxa herdada).">h</i>' : ""}</td><td class="n">${pct(x.pct_acoes)}</td><td class="n">${ok(x.d_pct) ? `<span class="${sinal(-x.d_pct)}">${x.d_pct > 0 ? "+" : ""}${nf2.format(x.d_pct * 100)} p.p.</span>` : ND}</td><td class="n">${ok(x.vm) ? "R$ " + grande(x.vm) : ND}</td><td class="n">${pct(x.pct_vm)}</td><td class="n">${ok(x.dias_zerar) ? nf2.format(x.dias_zerar) : ND}</td><td class="n">${varHtml(x.d_valor)}</td></tr>`).join("") || `<tr><td colspan="11" class="vazio">Nenhum papel neste recorte.</td></tr>`}
      </tbody></table></div>
      <p class="sub" style="margin-top:10px">${lista.length} papéis. Clique numa linha para ver o gráfico logo abaixo; clique no cabeçalho para ordenar. "h": taxa herdada (sem contratos novos no dia). Todos os papéis com aluguel na B3, não só os acompanhados no site. Conteúdo informativo, não é recomendação.</p>
    </div>
    <div class="cartao" id="al-graf-cartao" style="margin-top:16px">
      <div class="linha al-ctrl">
        <input id="al-busca" list="al-tks" placeholder="Buscar ticker" value="${esc(alvo || "")}" aria-label="Ativo do gráfico">
        <datalist id="al-tks">${dd.linhas.filter((x) => x.valor >= 1e6).map((x) => `<option value="${x.t}">${esc(x.nome || "")}</option>`).join("")}</datalist>
        <div class="abas" id="al-met" style="margin:0">${[["taxa", "Taxa média (tomador, a.a.)"], ["qtd", "Ações alugadas"], ["valor", "R$ alugado"], ["pct", "% das ações"]].map(([v, n]) => `<button data-v="${v}" class="${v === met ? "ativo" : ""}">${n}</button>`).join("")}</div>
        <div class="abas" id="al-per" style="margin:0">${[["1m", "1 mês"], ["3m", "3 meses"], ["6m", "6 meses"], ["1a", "1 ano"], ["tudo", "Tudo"]].map(([v, n]) => `<button data-v="${v}" class="${v === per ? "ativo" : ""}">${n}</button>`).join("")}</div>
      </div>
      <div class="grafico alto"><canvas id="g-al"></canvas></div>
      <p class="sub" id="al-nota" style="margin-top:6px"></p>
    </div>`;
  $$("#al-met button").forEach((b) => b.onclick = () => ir({ m: b.dataset.v }));
  $$("#al-per button").forEach((b) => b.onclick = () => ir({ p: b.dataset.v }));
  $("#al-tipo").onchange = (e) => ir({ tipo: e.target.value });
  $("#al-porte").onchange = (e) => ir({ porte: e.target.value });
  $("#al-data").onchange = (e) => ir({ d: e.target.value });
  $("#al-min").onchange = (e) => ir({ min: e.target.checked ? "1" : "0" });
  $("#al-busca").onchange = (e) => { const v = e.target.value.trim().toUpperCase(); if (v) ir({ t: v }); };
  $$("tr[data-al]").forEach((tr) => tr.onclick = () => { AL_ROLAR = true; ir({ t: tr.dataset.al }); });
  if (AL_ROLAR) { AL_ROLAR = false; requestAnimationFrame(() => $("#al-graf-cartao")?.scrollIntoView({ block: "start" })); }
  $("#al-csv").onclick = () => baixarExcel(`aluguel_${data}`, [{ nome: "Aluguel", cab: ["Ticker", "Nome", "Tipo", "Ações alugadas", "R$ alugado", "Taxa média (% a.a.)", "Taxa herdada", "% das ações", "Valor de mercado (R$)", "Alugado % do valor", "Dias para zerar", "Variação R$ no dia (%)"],
    linhas: lista.map((x) => [x.t, x.nome, x.tipo, x.qtd, x.valor, ok(x.taxa) ? +(x.taxa * 100).toFixed(4) : null, x.herdada ? "sim" : "não", ok(x.pct_acoes) ? +(x.pct_acoes * 100).toFixed(4) : null, x.vm ?? null, ok(x.pct_vm) ? +(x.pct_vm * 100).toFixed(4) : null, ok(x.dias_zerar) ? +x.dias_zerar.toFixed(2) : null, ok(x.d_valor) ? +(x.d_valor * 100).toFixed(2) : null]) }]);
  // gráfico do ativo escolhido
  if (!alvo) return;
  const s = await j(`data/aluguel/serie/${alvo}.json`, null);
  const nota = $("#al-nota");
  if (!s || !s.serie.length) { nota.textContent = `Sem série de aluguel guardada para ${alvo} (o site guarda a série de papéis com pelo menos R$ 1 milhão alugado).`; return; }
  const dias = { "1m": 31, "3m": 92, "6m": 183, "1a": 366, tudo: 1e5 }[per] || 92;
  const corte = new Date(Date.parse(s.serie[s.serie.length - 1][0]) - dias * 864e5).toISOString().slice(0, 10);
  const pts = s.serie.filter((r) => r[0] >= corte);
  const idx = { taxa: 1, qtd: 2, valor: 3, pct: 4 }[met];
  const mult = met === "taxa" || met === "pct" ? 100 : 1;
  const rotM = { taxa: "Taxa média (tomador, % a.a.)", qtd: "Ações alugadas", valor: "R$ alugado", pct: "% das ações" }[met];
  const el = $("#g-al");
  const c = cor("--serie-3") || cor("--acento");
  const o = optGraf({ legenda: false });
  o.plugins.title = { display: true, text: `${alvo} · ${rotM}`, color: cor("--txt"), font: { family: "Inter", size: 14, weight: "600" } };
  o.plugins.tooltip.callbacks.label = (ctx) => `${rotM}: ${met === "valor" ? "R$ " + grande(ctx.parsed.y) : met === "qtd" ? new Intl.NumberFormat("pt-BR").format(ctx.parsed.y) : nf2.format(ctx.parsed.y) + "%"}${pts[ctx.dataIndex][5] && met === "taxa" ? " (taxa herdada)" : ""}`;
  o.scales.y.ticks.callback = (v) => (met === "valor" ? grande(v) : met === "qtd" ? grande(v) : nf2.format(v) + "%");
  charts.push(new Chart(el, { type: "line", data: { labels: pts.map((r) => dataBR(r[0])), datasets: [{ data: pts.map((r) => (ok(r[idx]) ? r[idx] * mult : null)), borderColor: c, backgroundColor: c, borderWidth: 2, tension: 0.15,
    pointRadius: 3, pointBackgroundColor: pts.map((r) => (r[5] ? "transparent" : c)), pointBorderColor: c }] }, options: o }));
  nota.textContent = `Ponto vazado: dia sem novos contratos (a B3 repete a última taxa). Histórico guardado desde ${dataBR(s.serie[0][0])}: a B3 só disponibiliza os últimos 21 pregões, e o site acumula a série dia a dia.`;
}

/* =====================================================================
   ANÁLISE TÉCNICA: médias móveis, MACD, IFR, ADX e Bandas de Bollinger (preços: data/tecnica/<T>.json)
   ===================================================================== */
const TEC = {
  sma(v, n) { const o = Array(v.length).fill(null); let s = 0; for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) o[i] = s / n; } return o; },
  ema(v, n) { const o = Array(v.length).fill(null), k = 2 / (n + 1); let e = null, ini = v.findIndex(ok); if (ini < 0) return o;
    for (let i = ini; i < v.length; i++) { if (!ok(v[i])) { o[i] = e; continue; } if (i < ini + n - 1) continue; if (e === null) { let s = 0; for (let j = i - n + 1; j <= i; j++) s += v[j]; e = s / n; } else e = v[i] * k + e * (1 - k); o[i] = e; } return o; },
  desvio(v, n) { const o = Array(v.length).fill(null); for (let i = n - 1; i < v.length; i++) { const f = v.slice(i - n + 1, i + 1), m = f.reduce((a, b) => a + b, 0) / n; o[i] = Math.sqrt(f.reduce((a, b) => a + (b - m) ** 2, 0) / n); } return o; },
  ifr(v, n = 14) { const o = Array(v.length).fill(null); let g = 0, p = 0;
    for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
      if (i <= n) { g += up; p += dn; if (i === n) { g /= n; p /= n; o[i] = p === 0 ? 100 : 100 - 100 / (1 + g / p); } }
      else { g = (g * (n - 1) + up) / n; p = (p * (n - 1) + dn) / n; o[i] = p === 0 ? 100 : 100 - 100 / (1 + g / p); } } return o; },
  adx(h, l, c, n = 14) { const len = c.length, pdi = Array(len).fill(null), mdi = Array(len).fill(null), adx = Array(len).fill(null);
    let tr = 0, pdm = 0, mdm = 0, dxs = [], a = null;
    for (let i = 1; i < len; i++) {
      const up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
      const p = up > dn && up > 0 ? up : 0, m = dn > up && dn > 0 ? dn : 0;
      const t = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      if (i <= n) { tr += t; pdm += p; mdm += m; if (i < n) continue; } else { tr = tr - tr / n + t; pdm = pdm - pdm / n + p; mdm = mdm - mdm / n + m; }
      const pi = tr ? (100 * pdm) / tr : 0, mi = tr ? (100 * mdm) / tr : 0; pdi[i] = pi; mdi[i] = mi;
      const dx = pi + mi ? (100 * Math.abs(pi - mi)) / (pi + mi) : 0;
      if (a === null) { dxs.push(dx); if (dxs.length === n) { a = dxs.reduce((x, y) => x + y, 0) / n; adx[i] = a; } } else { a = (a * (n - 1) + dx) / n; adx[i] = a; }
    }
    return { pdi, mdi, adx }; },
};
const TEC_TIPS = {
  mm200: "Média móvel de 200 dias: a média dos preços de fechamento dos últimos 200 pregões (cerca de 10 meses). É a referência mais usada para a tendência de longo prazo. Preço acima da MM200 costuma indicar tendência de alta; abaixo, de baixa. Também funciona como suporte (piso) ou resistência (teto) onde o preço costuma reagir.",
  mm50: "Médias de 20 e 50 dias: mostram a tendência de curto e médio prazo. Quando a MM50 cruza a MM200 para cima, chama-se 'cruz dourada' (golden cross), sinal de virada para alta; para baixo, 'cruz da morte' (death cross), sinal de virada para baixa.",
  macd: "MACD: diferença entre duas médias exponenciais (12 e 26 dias), comparada com a sua própria média de 9 dias (linha de sinal). MACD acima da linha de sinal e acima de zero indica tendência de alta ganhando força; abaixo, de baixa. Serve para confirmar mudanças de tendência.",
  ifr: "IFR (Índice de Força Relativa, ou RSI), de 14 dias, vai de 0 a 100 e mede a velocidade das altas contra as baixas. Acima de 70: ativo 'sobrecomprado' (subiu muito rápido, pode corrigir). Abaixo de 30: 'sobrevendido' (caiu muito rápido, pode repicar). Entre 30 e 70: neutro.",
  adx: "ADX, de 14 dias: mede a FORÇA da tendência, sem dizer a direção. Acima de 25: tendência forte; abaixo de 20: mercado de lado (sem tendência), em que sinais de rompimento costumam falhar. A direção vem das linhas DI+ e DI−: DI+ acima de DI− indica tendência de alta; o contrário, de baixa.",
  bb: "Bandas de Bollinger: uma média de 20 dias com uma faixa de 2 desvios-padrão acima e abaixo. As bandas se abrem quando a volatilidade aumenta e se fecham quando diminui (aperto costuma vir antes de um movimento forte). Preço 'caminhando' na banda de cima indica alta forte; na de baixo, baixa forte.",
};
async function pgTecnica(app, q) {
  const todos = [...D.tickers, ...(D.stocks || []), ...((D.fiis || []).map((f) => f.ticker))];
  const t = (q.get("t") || "").toUpperCase(), per = q.get("p") || "1a";
  const ir = (o) => { const x = { t, p: per, ...o }; location.hash = `#/tecnica?t=${x.t}&p=${x.p}`; };
  const nomeDe = (x) => (D.univMap[x] ? D.univMap[x].nome : (D.fiiMap && D.fiiMap[x] ? D.fiiMap[x].nome : ""));
  const cab = `${trilha([["Análise técnica"]])}<div class="cab-pagina"><div><h1>Análise técnica</h1>
    <p>Escolha um ativo para ver a tendência pelos indicadores mais usados. Passe o mouse no <i class="info">?</i> de cada indicador para entender o que ele mostra e como ler o sinal.</p></div></div>
    <div class="cartao tec-sel"><label>Ativo <input id="tec-t" list="tec-lista" value="${esc(t)}" placeholder="Digite o código, ex.: PETR4" autocomplete="off"></label>
      <datalist id="tec-lista">${todos.map((x) => `<option value="${x}">${esc(nomeDe(x))}</option>`).join("")}</datalist>
      <div class="abas" id="tec-per" style="margin:0">${[["6m", "6 meses"], ["1a", "1 ano"], ["2a", "2 anos"]].map(([v, n]) => `<button data-v="${v}" class="${v === per ? "ativo" : ""}">${n}</button>`).join("")}</div></div>`;
  const ligar = () => {
    $("#tec-t").onchange = (e) => { const v = e.target.value.trim().toUpperCase(); if (v) ir({ t: v }); };
    $$("#tec-per button").forEach((b) => b.onclick = () => ir({ p: b.dataset.v }));
  };
  if (!t) { app.innerHTML = cab + '<div class="cartao"><p class="vazio">Escolha um ativo acima.</p></div>'; ligar(); return; }
  app.innerHTML = cab + '<div class="carregando"><span></span>Calculando indicadores</div>'; ligar();
  const d = await j(`data/tecnica/${t}.json`, null);
  if (!d || !(d.d || []).length) { app.innerHTML = cab + `<div class="cartao"><p class="vazio">Sem histórico de preços para ${esc(t)}.</p></div>`; ligar(); return; }
  const lin = d.d, dt = lin.map((r) => r[0]), h = lin.map((r) => r[1]), l = lin.map((r) => r[2]), c = lin.map((r) => r[3]);
  const mo = d.moeda === "USD" ? "US$" : "R$";
  const mm20 = TEC.sma(c, 20), mm50 = TEC.sma(c, 50), mm200 = TEC.sma(c, 200), dp = TEC.desvio(c, 20);
  const bbS = mm20.map((m, i) => (ok(m) ? m + 2 * dp[i] : null)), bbI = mm20.map((m, i) => (ok(m) ? m - 2 * dp[i] : null));
  const e12 = TEC.ema(c, 12), e26 = TEC.ema(c, 26), macd = e12.map((x, i) => (ok(x) && ok(e26[i]) ? x - e26[i] : null));
  const sinalM = TEC.ema(macd, 9), hist = macd.map((x, i) => (ok(x) && ok(sinalM[i]) ? x - sinalM[i] : null));
  const ifr = TEC.ifr(c), A = TEC.adx(h, l, c);
  const n = c.length - 1, P = c[n];
  const fmtP = (v) => (ok(v) ? `${mo} ${nf2.format(v)}` : ND);
  // leituras
  const cards = [];
  const tag = (s) => `<span class="tec-tag ${s}">${{ alta: "Alta", baixa: "Baixa", neutro: "Neutro", forte: "Tendência forte", fraca: "Sem tendência", sobrec: "Sobrecomprado", sobrev: "Sobrevendido" }[s]}</span>`;
  if (ok(mm200[n])) {
    const dist = P / mm200[n] - 1, incl = ok(mm200[n - 20]) ? mm200[n] / mm200[n - 20] - 1 : null;
    cards.push(["Média móvel de 200 dias", "mm200", fmtP(mm200[n]), tag(dist >= 0 ? "alta" : "baixa"),
      `O preço (${fmtP(P)}) está <b>${nf2.format(Math.abs(dist) * 100)}% ${dist >= 0 ? "acima" : "abaixo"}</b> da média de 200 dias: tendência de longo prazo de ${dist >= 0 ? "alta" : "baixa"}. A média está ${incl === null ? "n/d" : incl > 0.002 ? "subindo" : incl < -0.002 ? "caindo" : "de lado"} no último mês.`]);
  } else cards.push(["Média móvel de 200 dias", "mm200", ND, "", "Histórico menor que 200 pregões."]);
  if (ok(mm50[n]) && ok(mm200[n])) {
    let cruz = null;
    for (let i = n; i > 0 && i > n - 260; i--) { if (!ok(mm50[i - 1]) || !ok(mm200[i - 1])) break; const a = mm50[i] - mm200[i], b = mm50[i - 1] - mm200[i - 1]; if (a * b < 0) { cruz = [i, a > 0]; break; } }
    const acima = mm50[n] > mm200[n];
    cards.push(["Médias de 20 e 50 dias", "mm50", `${fmtP(mm20[n])} · ${fmtP(mm50[n])}`, tag(acima ? "alta" : "baixa"),
      `A MM50 está ${acima ? "acima" : "abaixo"} da MM200${cruz ? `; o último cruzamento foi uma <b>${cruz[1] ? "cruz dourada (para cima)" : "cruz da morte (para baixo)"}</b> em ${dataBR(dt[cruz[0]])}` : "; sem cruzamento no último ano"}. Preço ${P > mm20[n] ? "acima" : "abaixo"} da MM20 (curto prazo).`]);
  }
  if (ok(macd[n]) && ok(sinalM[n])) {
    const alta = macd[n] > sinalM[n], pos = macd[n] > 0, cresce = ok(hist[n - 5]) && Math.abs(hist[n]) > Math.abs(hist[n - 5]);
    cards.push(["MACD", "macd", nf2.format(macd[n]), tag(alta && pos ? "alta" : !alta && !pos ? "baixa" : "neutro"),
      `MACD ${alta ? "acima" : "abaixo"} da linha de sinal e ${pos ? "acima" : "abaixo"} de zero: ${alta && pos ? "tendência de alta" : !alta && !pos ? "tendência de baixa" : alta ? "sinal de melhora, ainda abaixo de zero" : "sinal de perda de força, ainda acima de zero"}${cresce ? ", ganhando força" : ", perdendo força"}.`]);
  }
  if (ok(ifr[n])) {
    const v = ifr[n];
    cards.push(["IFR (RSI) de 14 dias", "ifr", nf2.format(v), tag(v >= 70 ? "sobrec" : v <= 30 ? "sobrev" : "neutro"),
      v >= 70 ? "Acima de 70: o ativo subiu rápido demais no curto prazo e pode corrigir." : v <= 30 ? "Abaixo de 30: o ativo caiu rápido demais no curto prazo e pode repicar." : `Entre 30 e 70: zona neutra (${v >= 50 ? "mais força compradora" : "mais força vendedora"}).`]);
  }
  if (ok(A.adx[n])) {
    const v = A.adx[n], alta = A.pdi[n] > A.mdi[n];
    cards.push(["ADX (força da tendência)", "adx", nf2.format(v), tag(v >= 25 ? "forte" : v < 20 ? "fraca" : "neutro"),
      `${v >= 25 ? "Acima de 25: tendência forte" : v < 20 ? "Abaixo de 20: mercado de lado, sem tendência definida" : "Entre 20 e 25: tendência moderada"}. DI+ (${nf2.format(A.pdi[n])}) ${alta ? "acima" : "abaixo"} de DI− (${nf2.format(A.mdi[n])}): direção de ${alta ? "alta" : "baixa"}.`]);
  }
  if (ok(bbS[n])) {
    const pb = (P - bbI[n]) / (bbS[n] - bbI[n]), larg = (bbS[n] - bbI[n]) / mm20[n], larg20 = ok(bbS[n - 20]) ? (bbS[n - 20] - bbI[n - 20]) / mm20[n - 20] : null;
    cards.push(["Bandas de Bollinger", "bb", `${fmtP(bbI[n])} a ${fmtP(bbS[n])}`, tag(pb > 0.8 ? "alta" : pb < 0.2 ? "baixa" : "neutro"),
      `Preço ${pb > 1 ? "acima da banda de cima" : pb < 0 ? "abaixo da banda de baixo" : `a ${nf2.format(pb * 100)}% do caminho entre a banda de baixo e a de cima`}. Bandas ${larg20 === null ? "" : larg > larg20 * 1.1 ? "se abrindo (volatilidade subindo)" : larg < larg20 * 0.9 ? "se fechando (volatilidade caindo; costuma anteceder movimento forte)" : "estáveis"}.`]);
  }
  const dias = { "6m": 126, "1a": 252, "2a": 520 }[per] || 252, ini = Math.max(0, c.length - dias), cort = (v) => v.slice(ini);
  const rot = cort(dt).map(dataBR);
  app.innerHTML = cab + `
    <div class="cartao tec-res"><div>${empresa(t)}</div><div><span>Último fechamento</span><b>${fmtP(P)}</b> <span class="muted">${dataBR(dt[n])}</span></div></div>
    <div class="tec-cards">${cards.map(([nm, k, v, tg, txt]) => `<div class="cartao tec-card"><div class="tec-card-cab"><span>${nm} <i class="info" data-tip="${esc(TEC_TIPS[k])}">?</i></span>${tg}</div><b class="tec-val">${v}</b><p>${txt}</p></div>`).join("")}</div>
    <div class="cartao" style="margin-top:14px"><div class="cartao-cab"><h3>Preço, médias móveis e Bandas de Bollinger <i class="info" data-tip="${esc(TEC_TIPS.mm200 + " " + TEC_TIPS.bb)}">?</i></h3></div><div class="grafico alto"><canvas id="g-tec-p"></canvas></div></div>
    <div class="tec-graf2">
      <div class="cartao"><div class="cartao-cab"><h3>MACD <i class="info" data-tip="${esc(TEC_TIPS.macd)}">?</i></h3></div><div class="grafico"><canvas id="g-tec-m"></canvas></div></div>
      <div class="cartao"><div class="cartao-cab"><h3>IFR (RSI) <i class="info" data-tip="${esc(TEC_TIPS.ifr)}">?</i></h3></div><div class="grafico"><canvas id="g-tec-i"></canvas></div></div>
      <div class="cartao"><div class="cartao-cab"><h3>ADX, DI+ e DI− <i class="info" data-tip="${esc(TEC_TIPS.adx)}">?</i></h3></div><div class="grafico"><canvas id="g-tec-a"></canvas></div></div>
    </div>
    <p class="sub" style="margin-top:12px">Indicadores calculados pelo site com os preços diários do Yahoo Finance (ajustados por desdobramento, não por proventos), até o último fechamento. Análise técnica descreve o comportamento passado do preço; não prevê o futuro e não é recomendação de compra ou venda.</p>`;
  ligar();
  const ds = (label, data, cor_, extra = {}) => ({ label, data, borderColor: cor_, backgroundColor: cor_, borderWidth: 1.6, pointRadius: 0, tension: 0.1, spanGaps: true, ...extra });
  const c1 = cor("--txt"), c2 = cor("--serie-2"), c3 = cor("--cm-cor"), c4 = cor("--acento"), cb = cor("--txt-3");
  const oP = optGraf({ legenda: true });
  charts.push(new Chart($("#g-tec-p"), { type: "line", data: { labels: rot, datasets: [
    ds("Preço", cort(c), c1, { borderWidth: 2 }), ds("MM20", cort(mm20), c3), ds("MM50", cort(mm50), c2), ds("MM200", cort(mm200), c4, { borderWidth: 2.2 }),
    ds("Banda de cima", cort(bbS), cb, { borderDash: [4, 4], borderWidth: 1 }), ds("Banda de baixo", cort(bbI), cb, { borderDash: [4, 4], borderWidth: 1 })] }, options: oP }));
  const oM = optGraf({ legenda: true });
  charts.push(new Chart($("#g-tec-m"), { data: { labels: rot, datasets: [
    { type: "bar", label: "Histograma", data: cort(hist), backgroundColor: cort(hist).map((v) => (v >= 0 ? cor("--pos") || "#33c47a" : cor("--neg") || "#e5484d")), borderWidth: 0 },
    { type: "line", ...ds("MACD", cort(macd), c2) }, { type: "line", ...ds("Sinal", cort(sinalM), c4) }] }, options: oM }));
  const oI = optGraf({ legenda: false }); oI.scales.y.min = 0; oI.scales.y.max = 100;
  charts.push(new Chart($("#g-tec-i"), { type: "line", data: { labels: rot, datasets: [ds("IFR", cort(ifr), c2),
    ds("70", rot.map(() => 70), cb, { borderDash: [3, 3], borderWidth: 1 }), ds("30", rot.map(() => 30), cb, { borderDash: [3, 3], borderWidth: 1 })] }, options: oI }));
  const oA = optGraf({ legenda: true });
  charts.push(new Chart($("#g-tec-a"), { type: "line", data: { labels: rot, datasets: [ds("ADX", cort(A.adx), c1, { borderWidth: 2 }), ds("DI+", cort(A.pdi), cor("--pos") || "#33c47a"), ds("DI−", cort(A.mdi), cor("--neg") || "#e5484d"),
    ds("25", rot.map(() => 25), cb, { borderDash: [3, 3], borderWidth: 1 })] }, options: oA }));
}

/* participação da ação no Ibovespa e no Small Cap (carteira do dia da B3, data/mercado/indices_b3.json) */
async function preencherIndices() {
  const els = $$("[data-idx]"); if (!els.length) return;
  const d = D.cache.idxB3 || (D.cache.idxB3 = await j("data/mercado/indices_b3.json", null));
  for (const el of els) {
    if (!d || !d.indices) { el.innerHTML = ""; continue; }
    const t = el.dataset.idx;
    const dentro = Object.entries(d.indices).filter(([, x]) => ok(x.part[t]));
    const dt = Object.values(d.indices)[0].data;
    const tip = `Fonte: ${d.fonte}, carteira de ${dataBR(dt)}. Peso de cada ação = quantidade teórica definida pela B3 × preço de fechamento, sobre o total do índice. Fundos de índice e investidores que aplicam no índice como um todo, como boa parte do capital estrangeiro, compram as ações nessa proporção. Conferência: ${Object.entries(d.indices).map(([k, x]) => `${k}, ${x.conferencia}`).join("; ")}.`;
    el.classList.toggle("fora", !dentro.length);
    el.innerHTML = dentro.length
      ? `<div class="idx-tit">Faz parte ${dentro.length > 1 ? "dos índices" : "do índice"} <i class="info" data-tip="${esc(tip)}">?</i></div>${dentro.map(([k, x]) => `<div class="idx-lin"><span>${esc(x.nome)} (${k})</span><b>${nf2.format(x.part[t])}% do índice</b></div>`).join("")}<div class="idx-rod">Carteira da B3 de ${dataBR(dt)}, peso calculado sobre o último fechamento · ${dentro.map(([k, x]) => `${k} tem ${x.acoes} ações`).join(" · ")}</div>`
      : `<div class="idx-tit">Não faz parte do Ibovespa (IBOV) nem do Índice Small Cap (SMLL) <i class="info" data-tip="${esc(tip)}">?</i></div><div class="idx-rod">Carteira da B3 de ${dataBR(dt)}</div>`;
  }
}

/* média móvel de 200 dias no quadro de cotação de ações, stocks e FIIs (preços de data/tecnica) */
async function preencherMM200() {
  for (const el of $$("[data-mm200]")) {
    const t = el.dataset.mm200;
    const d = await j(`data/tecnica/${t}.json`, null);
    if (!d || !d.d || d.d.length < 200) { el.remove(); continue; }
    const c = d.d.map((r) => r[3]), mm = c.slice(-200).reduce((a, b) => a + b, 0) / 200;
    const p = (D.prices[t] && D.prices[t].preco) || (D.vivoFii && D.vivoFii[t] && D.vivoFii[t].preco) || c[c.length - 1];
    const dist = p / mm - 1, mo = d.moeda === "USD" ? "US$" : "R$";
    el.innerHTML = `Média de 200 dias: <b>${mo} ${nf2.format(mm)}</b> · preço <span class="${dist >= 0 ? "pos" : "neg"}">${nf2.format(Math.abs(dist) * 100)}% ${dist >= 0 ? "acima" : "abaixo"}</span> <i class="info" data-tip="${esc(TEC_TIPS.mm200)}">?</i> · <a class="lk" href="#/tecnica?t=${t}">Análise técnica</a>`;
  }
}
