"use strict";
/* Pagantes que escreveram e ainda não tiveram resposta (meta: responder no mesmo dia) */
async function cardEsperando(onde) {
 const es = await q(sb.rpc("pagantes_esperando")).catch(() => null); if (!es || !es.length) return;
 const horas = (d) => { const n = Math.floor((Date.now() - new Date(d).getTime()) / 36e5); return n < 1 ? "menos de 1 h" : n < 48 ? n + " h" : Math.floor(n / 24) + " dias"; };
 onde.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Pagantes esperando resposta (" + es.length + ")" })),
  h("div", { class: "rows" }, es.map((e) => h("button", { class: "row", type: "button", onclick: () => detLead(e.lead_id) }, h("span", { class: "rt" }, h("b", { text: fmtNome(e.nome) }), h("small", { text: e.texto || "" })), pill("há " + horas(e.desde), Date.now() - new Date(e.desde).getTime() > 864e5 ? "vermelho" : "amarelo"))))));
}
/* ---------- 1. Visão geral ---------- */
TELAS.visao = async (c) => {
 /* tudo de uma vez, em vez de uma consulta esperar a outra */
 const pAnalise = q(sb.rpc("analise_prospeccao", { dias: 30 })).catch((e) => { console.warn("Análise de prospecção indisponível", e); return null; });
 const pPeds = q(sb.from("envios").select("id,criado,dados,etapa").eq("tipo", "pedido").is("apagado_em", null).not("etapa", "in", "(feito,avaliado,cancelado)").order("criado", { ascending: false }).limit(5));
 pPeds.catch(() => {}); // o erro aparece no await lá embaixo
 await carregarResumo();
 if (!RES) { c.replaceChildren(vazio("Não foi possível carregar os indicadores.", "Confira a conexão e tente de novo.")); return; }
 const I = RES.indicadores, S = RES.series || [];
 const soma = (k) => S.reduce((a, d) => a + Number(d[k] || 0), 0);
 const nome = PERFIL.nome ? PERFIL.nome.split(/\s+/)[0] : "";
 c.replaceChildren();
 c.append(h("div", { class: "analytics-head" },
  h("div", null, h("h1", { text: "Visão analítica" }), h("p", { text: "Indicadores de crescimento, aquisição, conversão e resultado da Facilita JF." })),
  h("div", { class: "analytics-stamp" }, "Atualizado em ", new Date(RES.gerado_em || Date.now()).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }))));

 const caixaEspera = h("div"); c.append(caixaEspera); if (admin()) cardEsperando(caixaEspera); // não segura o resto da tela
 const kpi = (cor, icone, v, l, d, alvo) => h("button", { class: "kpi " + cor, type: "button", onclick: () => alvo() }, h("span", { class: "kb" }, ic(icone)),
  h("span", { class: "kt" }, h("span", { class: "kv", text: v }), h("span", { class: "kl", text: l }), d ? h("span", { class: "kd" }, d) : null));
 c.append(h("div", { class: "kpis" },
  kpi("blue", "users", N(I.prestadores_cadastrados), "Prestadores cadastrados", "+" + N(soma("cadastros")) + " fichas no período", () => abrir("prestadores")),
  kpi("green", "check", N(I.prestadores_ativos), "Prestadores ativos", N(I.prestadores_publicados) + " publicados no site", () => { FILTRO.prestadores = "ativos"; abrir("prestadores"); }),
  kpi("purple", "cart", N(I.pedidos_recebidos), "Pedidos recebidos", "+" + N(soma("pedidos")) + " no período", () => abrir("pedidos")),
  kpi("orange", "dollar", BRL(I.receita_recebida), "Receita recebida", BRL(soma("receita")) + " no período", () => abrir("financeiro"))));

 // Painel estratégico: meta de 500 prestadores pagantes e aquisição
 const META_PAGANTES = 500;
 const pagantes = Number(I.prestadores_pagantes || 0);
 const faltam = Math.max(0, META_PAGANTES - pagantes);
 const progresso = Math.min(100, pagantes / META_PAGANTES * 100);
 const A30 = await pAnalise;
 const M30 = A30?.mensagens || {}, F30 = A30?.funil || {}, T30 = A30?.taxas || {};
 const metaCard = h("div", { class: "card meta500" },
  h("div", null,
   h("div", { style: "font-size:12px;font-weight:800;letter-spacing:.12em;color:#9FB9F4;text-transform:uppercase", text: "Objetivo principal da Facilita JF" }),
   h("h2", { text: "Rumo aos 500 prestadores pagantes" }),
   h("div", { class: "big", text: N(pagantes) + " / " + N(META_PAGANTES) }),
   h("div", { class: "sub", text: faltam ? "Faltam " + N(faltam) + " prestadores pagando para alcançar a meta." : "Meta de 500 prestadores pagantes alcançada!" }),
   h("div", { class: "stats" },
    h("div", { class: "stat" }, h("b", { text: progresso.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%" }), h("span", { text: "Meta concluída" })),
    h("div", { class: "stat" }, h("b", { text: N(I.prestadores_cadastrados) }), h("span", { text: "Cadastros qualificados" })),
    h("div", { class: "stat" }, h("b", { text: N(I.prestadores_publicados) }), h("span", { text: "Perfis publicados" })))),
  h("div", { class: "goal-side" },
   h("div", { class: "goal-line" }, h("b", { text: "Progresso da meta" }), h("b", { text: progresso.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%" })),
   h("div", { class: "track" }, h("span", { style: "width:" + progresso + "%" })),
   h("div", { class: "goal-foot" }, h("span", { text: "0 pagantes" }), h("span", { text: "Meta: 500" })),
   h("div", { style: "margin-top:16px;padding-top:13px;border-top:1px solid rgba(255,255,255,.14);display:flex;justify-content:space-between;gap:10px;align-items:center" },
    h("span", { style: "font-size:12px;color:#D7E3FF", text: "Receita confirmada no período selecionado" }),
    h("b", { style: "font-size:17px;color:#fff", text: BRL(soma("receita")) }))));
 c.append(metaCard);

 const etapas = [
  ["Abordagens", Number(F30.enviados_status || 0)],
  ["Responderam", Number(F30.responderam_status || 0)],
  ["Interessados", Number(F30.interessados || 0)],
  ["Cadastro/ficha", Number(F30.cadastros || 0)],
  ["Aprovados", Number(F30.aprovados || 0)],
  ["Pagantes", pagantes]
 ];
 const maxEtapa = Math.max(1, ...etapas.map(x=>x[1]));
 const funilCard = h("div", { class: "card" },
  h("div", { class: "card-h" }, h("h3", null, ic("target"), "Funil de aquisição"), h("span", { class: "msg", text: "Situação atual da base" })),
  A30 ? h("div", { class: "growth-funnel" }, etapas.map(([rotulo,valor])=>h("div",{class:"growth-step"},
   h("span",{text:rotulo}),h("span",{class:"track"},h("span",{style:"width:"+Math.max(valor?1:0,valor/maxEtapa*100)+"%"})),h("b",{text:N(valor)}))))
   : vazio("Funil indisponível","Não foi possível consultar a análise agora."),
  h("p",{class:"msg",style:"margin:12px 0 0",text:"Os pagantes são contados por prestadores únicos com pagamento registrado. Os demais estágios mostram o status atual dos contatos."}));
 const canaisCard = h("div", { class: "card" },
  h("div", { class: "card-h" }, h("h3", null, ic("message"), "Desempenho da prospecção"), h("span", { class: "msg", text: "Últimos 30 dias" })),
  h("div", { class: "signal-grid" },
   h("div",{class:"signal"},h("b",{text:N(M30.contatos_alcancados)}),h("span",{text:"Contatos alcançados"}),h("small",{text:"Números únicos com envio aceito"})),
   h("div",{class:"signal"},h("b",{text:N(M30.contatos_responderam)}),h("span",{text:"Contatos que responderam"}),h("small",{text:"Números únicos que retornaram"})),
   h("div",{class:"signal"},h("b",{text:(T30.resposta??0).toLocaleString("pt-BR")+"%"}),h("span",{text:"Taxa de resposta"}),h("small",{text:"Respostas ÷ contatos alcançados"})),
   h("div",{class:"signal"},h("b",{text:(T30.falha??0).toLocaleString("pt-BR")+"%"}),h("span",{text:"Taxa de falha WhatsApp"}),h("small",{text:N(M30.falhas)+" mensagens com falha em "+N(M30.tentativas)+" tentativas"}))),
  h("p",{class:"msg",style:"margin:12px 0 0",text:"Uma mesma pessoa pode receber mais de uma mensagem; a taxa de resposta usa contatos únicos para evitar inflar o resultado."}));
 c.append(h("div",{class:"growth-grid"},funilCard,canaisCard));

 const pct = (a,b) => b>0 ? a/b*100 : 0;
 const conversaoCadastro = pct(pagantes, Number(I.prestadores_cadastrados || 0));
 const taxaEntrega = Number(T30.entrega || 0);
 const taxaFalha = Number(T30.falha || 0);
 const taxaResposta = Number(T30.resposta || 0);
 const execMetrics = h("div",{class:"exec-metrics"},
  h("div",{class:"exec-metric"},h("b",{text:conversaoCadastro.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%"}),h("span",{text:"Cadastro para pagante"})),
  h("div",{class:"exec-metric"},h("b",{text:taxaResposta.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%"}),h("span",{text:"Taxa de resposta no WhatsApp"})),
  h("div",{class:"exec-metric"},h("b",{text:taxaEntrega.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%"}),h("span",{text:"Taxa de entrega no WhatsApp"})),
  h("div",{class:"exec-metric"},h("b",{text:taxaFalha.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%"}),h("span",{text:"Taxa de falha no WhatsApp"})));
 const leituras = [];
 leituras.push(h("div",{class:"reading "+(faltam>0?"warn":"good")},h("b",{text:"Meta comercial: "}),"faltam "+N(faltam)+" prestadores pagantes para chegar aos 500. O avanço atual é de "+progresso.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%."));
 leituras.push(h("div",{class:"reading "+(taxaFalha>=15?"warn":"good")},h("b",{text:"Qualidade da abordagem: "}),taxaFalha.toLocaleString("pt-BR",{maximumFractionDigits:1})+"% das tentativas de WhatsApp falharam no período analisado. "+(taxaFalha>=15?"É um gargalo que precisa de correção antes de aumentar o volume de disparos.":"A entrega está dentro de um patamar controlado.")));
 leituras.push(h("div",{class:"reading "+(taxaResposta<10?"warn":"good")},h("b",{text:"Interesse dos contatos: "}),taxaResposta.toLocaleString("pt-BR",{maximumFractionDigits:1})+"% dos contatos alcançados responderam. "+(taxaResposta<10?"Vale revisar segmentação e primeira mensagem.":"Acompanhe se as respostas estão avançando para cadastro e pagamento.")));
 leituras.push(h("div",{class:"reading"},h("b",{text:"Conversão da base: "}),conversaoCadastro.toLocaleString("pt-BR",{maximumFractionDigits:1})+"% dos prestadores cadastrados aparecem como pagantes. Indicador calculado sobre a base atual, não como coorte de aquisição."));
 const execCard = h("div",{class:"card"},
  h("div",{class:"card-h"},h("h3",{text:"Indicadores de conversão"}),h("span",{class:"msg",text:"Últimos 30 dias, exceto conversão da base"})),
  execMetrics);
 const leituraCard = h("div",{class:"card"},
  h("div",{class:"card-h"},h("h3",{text:"Leitura gerencial"}),h("span",{class:"msg",text:"Pontos que merecem atenção"})),
  h("div",{class:"exec-reading"},leituras));
 c.append(h("div",{class:"executive"},execCard,leituraCard));

 // evolução
 const sel = h("select", { class: "sel", "aria-label": "Período" }, [[7, "Últimos 7 dias"], [30, "Últimos 30 dias"], [90, "Últimos 90 dias"]].map(([v, t]) => h("option", { value: v, text: t, selected: v === DIAS })));
 sel.onchange = () => { DIAS = Number(sel.value); abrir("visao"); };
 const temDados = S.some((d) => d.pedidos || d.cadastros || d.msg_recebidas);
 const evol = h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("chart"), "Evolução da operação"), sel),
  temDados ? grafLinha([{ n: "Pedidos", cor: "#1652F0", v: S.map((d) => d.pedidos) }, { n: "Cadastros de prestador", cor: "#12B76A", v: S.map((d) => d.cadastros) }, { n: "Mensagens recebidas", cor: "#7A3FF2", v: S.map((d) => d.msg_recebidas) }], S.map((d) => d.dia.slice(8, 10) + "/" + d.dia.slice(5, 7)))
   : vazio("Sem movimento no período.", "Pedidos, cadastros e mensagens aparecem aqui assim que chegarem."));

 // situação dos prestadores (dados reais por status)
 /* a análise já traz estas contagens; resumo_status lê a base inteira, então só entra se a análise falhar */
 const cont = {};
 if (A30) Object.assign(cont, { nosite: Number(F30.publicados || 0), assinou: Number(F30.assinantes || 0), aprovado: Number(F30.aprovados || 0), cadastro: Number(F30.cadastros || 0) });
 else (await q(sb.rpc("resumo_status")).catch(() => [])).forEach((r) => cont[r.status] = (cont[r.status] || 0) + Number(r.n));
 const partes = [{ t: "Publicados no site", v: cont.nosite || 0, cor: "#1652F0" }, { t: "Pagantes não publicados", v: cont.assinou || 0, cor: "#12B76A" },
  { t: "Aprovados, aguardando pagamento", v: cont.aprovado || 0, cor: "#FDB022" }, { t: "Aguardando aprovação", v: (cont.cadastro || 0) + (cont.ficha || 0), cor: "#F04438" }];
 const sit = h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("ucheck"), "Situação dos prestadores")),
  grafRosca(partes, I.prestadores_ativos, "ativos"));
 c.append(h("div", { class: "grid2" }, evol, sit));

 // pedidos em andamento + atividades
 const peds = await pPeds;
 const corIco = ["#FFE9D6:#E8590C", "#EFE7FE:#7A3FF2", "#E3F7EC:#12B76A", "#FDE7EF:#D6336C", "#E6EEFF:#1652F0"];
 const cPed = h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Pedidos em andamento" }), h("button", { class: "lk", type: "button", onclick: () => abrir("pedidos") }, "Ver todos", ic("arrow"))),
  peds.length ? h("div", { class: "rows" }, peds.map((p, i) => { const d = p.dados || {}; const [bg, fg] = corIco[i % 5].split(":");
   return h("button", { class: "row", type: "button", onclick: () => detEnvio(p.id) }, h("span", { class: "ri", style: `background:${bg};color:${fg}` }, ic("wrench")),
    h("span", { class: "rt" }, h("b", { text: d["Serviço"] || "Serviço" }), h("small", { text: "Bairro: " + (d.Bairro || "—") + " · " + ha(p.criado) })), etPill(p.etapa), ic("right")); }))
   : vazio("Nenhum pedido em andamento.", "Quando um cliente pedir um serviço pelo site, ele aparece aqui."));
 const AT_IC = { pedido: ["cart", "#E6EEFF", "#1652F0"], cadastro: ["ucheck", "#EFE7FE", "#7A3FF2"], pagamento: ["check", "#E3F7EC", "#12B76A"], status: ["refresh", "#FFF1DE", "#F79009"], mensagem: ["msg", "#E6EEFF", "#1652F0"] };
 const ativ = (RES.atividades || []).slice(0, 6);
 const cAt = h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", { text: "Atividades recentes" }), admin() ? h("button", { class: "lk", type: "button", onclick: () => abrir("historico") }, "Ver histórico", ic("arrow")) : null),
  ativ.length ? h("div", { class: "rows" }, ativ.map((a) => { const [i, bg, fg] = AT_IC[a.tipo] || AT_IC.status;
   return h("button", { class: "row", type: "button", onclick: () => a.tipo === "pedido" || a.tipo === "cadastro" ? detEnvio(Number(a.ref)) : a.ref ? detLead(a.ref) : null },
    h("span", { class: "ri", style: `background:${bg};color:${fg}` }, ic(i)), h("span", { class: "rt" }, h("b", { text: String(a.texto).replace(/mudou para (\S+)$/, (m, k) => "mudou para " + (STATUS[k] || k).toLowerCase()) })), h("span", { class: "rm", text: ha(a.quando) })); }))
   : vazio("Sem atividades recentes."));
 c.append(h("div", { class: "grid2b" }, cPed, cAt));

 // indicadores completos + alertas
 const IND = [
  ["Total de clientes", I.clientes, "clientes"], ["Prestadores cadastrados", I.prestadores_cadastrados, "prestadores"], ["Prestadores ativos", I.prestadores_ativos, "prestadores", "ativos"],
  ["Prestadores publicados", I.prestadores_publicados, "site"], ["Prestadores gratuitos", I.prestadores_gratuitos, "prestadores", "ativos"], ["Prestadores pagantes", I.prestadores_pagantes, "financeiro"],
  ["Profissionais fundadores", I.profissionais_fundadores, "prestadores"], ["Cortesias vigentes", I.cortesias_vigentes, "cobrancas"],
  ["Pedidos recebidos", I.pedidos_recebidos, "pedidos"], ["Pedidos em andamento", I.pedidos_andamento, "pedidos", "andamento"], ["Pedidos concluídos", I.pedidos_concluidos, "pedidos", "concluidos"],
  ["Pedidos sem profissional", I.pedidos_sem_profissional, "pedidos", "sem"], ["Cadastros aguardando análise", I.cadastros_aguardando, "cadastros"],
  ["Cobranças pendentes", I.cobrancas_pendentes, "cobrancas"], ["Receita recebida", I.receita_recebida, "financeiro", null, true], ["Mensagens aguardando resposta", I.mensagens_aguardando, "whatsapp", "aguardando"]
 ];
 const alertas = RES.alertas || [];
 c.append(h("div", { class: "grid2" },
  h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("target"), "Todos os indicadores")),
   h("div", { class: "mini" }, IND.map(([l, v, alvo, f, din]) => h("button", { class: "mk" + (v == null ? " nd" : ""), type: "button", onclick: () => { if (f) FILTRO[alvo] = f; abrir(alvo); } },
    h("div", { class: "v", text: v == null ? "Sem registro ainda" : din ? BRL(v) : N(v) }), h("div", { class: "l", text: l }))))),
  h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("alert"), "Alertas e pendências")),
   h("div", { class: "alertas" }, alertas.length ? alertas.map((a) => h("div", { class: "al " + a.nivel }, ic("alert"), a.texto)) : h("div", { class: "al ok" }, ic("check"), "Nenhum alerta operacional agora."),
    RES.pendencias.filter((p) => p.n > 0).map((p) => h("div", { class: "al medio" }, h("b", { text: N(p.n) }), p.texto))))));

 // atalhos
 c.append(h("div", { class: "atalhos" },
  h("button", { class: "at green", type: "button", onclick: novoPrestador }, ic("user"), h("span", null, h("b", { text: "Novo prestador" }), h("span", { text: "Cadastro manual" }))),
  h("a", { class: "at blue", href: "/pedir/", target: "_blank", rel: "noopener" }, ic("clip"), h("span", null, h("b", { text: "Nova solicitação" }), h("span", { text: "Pedido de cliente pelo site" }))),
  h("button", { class: "at purple", type: "button", onclick: () => abrir("marketing") }, ic("mega"), h("span", null, h("b", { text: "Campanha de marketing" }), h("span", { text: "Posts e e-mails" }))),
  h("button", { class: "at orange", type: "button", onclick: () => abrir("relatorios") }, ic("chart"), h("span", null, h("b", { text: "Relatórios" }), h("span", { text: "Veja os resultados" })))));
};
const FILTRO = {};
