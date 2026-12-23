"use strict";
/* ---------- Auditoria 360° ----------
   Regras fixas verificam cada setor. O que precisa de ação vira tarefa na LIA. Só uma nova verificação marca algo como resolvido.
   Setor sem dado aparece como "sem dados", nunca como certo. */
const AUD_P = [["P0 Crítico", "vermelho"], ["P1 Alto", "vermelho"], ["P2 Médio", "amarelo"], ["P3 Baixo", "azul"], ["P4 Melhoria", "cinza"]];
const AUD_SIT = { nova: ["Nova", "azul"], em_execucao: ["Em execução", "roxo"], aguardando_aprovacao: ["Esperando aprovação", "amarelo"], aguardando_terceiros: ["Esperando terceiros", "amarelo"], bloqueada: ["Bloqueada", "vermelho"], aceita: ["Risco aceito", "cinza"], resolvida: ["Resolvida", "verde"], reaberta: ["Reaberta", "vermelho"] };
const AUD_RES = { ok: ["Tudo certo", "verde"], ocorrencia: ["Encontrou", "amarelo"], sem_dados: ["Sem dados", "cinza"], erro: ["Não rodou", "vermelho"] };
const AUD_ABAS = [["painel", "Painel"], ["ocorrencias", "Ocorrências"], ["setores", "Setores"], ["inventario", "Inventário"], ["relatorios", "Relatórios"], ["regras", "Regras"], ["ajustes", "Ajustes"]];
const AUD_REL = { diaria: "Dia", semanal: "Semana até", mensal: "Mês até" };
let AUD_ABA = "painel", AUD_FIL = { sit: "abertas", setor: "" };
const audIr = (aba, fil) => { AUD_ABA = aba; if (fil) AUD_FIL = { ...AUD_FIL, ...fil }; return abrir("auditoria360"); };
const audAberta = (o) => o.situacao !== "resolvida" && o.situacao !== "aceita";
const audSetor = (d, id) => (d.setores.find((s) => s.id === id) || {}).nome || id;
const audFicha = (pares) => h("dl", { class: "lia-d" }, pares.filter((x) => x[1] != null && x[1] !== "").map(([n, v]) => [h("dt", { text: n }), h("dd", null, v)]));

function audEvidencia(e) {
 const nomes = { total: "Quantidade", valor: "Valor", enviados: "Enviados", devolvidos: "Devolvidos", enviadas: "Enviadas", nao_entregues: "Não entregues", sem_foto: "Sem foto", sem_preco: "Sem faixa de preço", ultima: "Mais recente", mais_antigo: "Mais antigo", mais_antiga: "Mais antiga", modelos: "Modelos", tabelas: "Tabelas", nomes: "Nomes", ativos: "Ativos", alvo: "Meta", novos_7_dias: "Novos em 7 dias", precisa_por_semana: "Necessário por semana", vezes: "Vezes", desde: "Desde", sumiu_em: "Quando" };
 const mostra = (v) => Array.isArray(v) ? v.join(", ") : typeof v === "number" ? N(v) : /^\d{4}-\d\d-\d\dT/.test(v) ? DT(v) : /^\d{4}-\d\d-\d\d$/.test(v) ? DIA(v + "T12:00:00") : String(v);
 const links = [...(e.leads || []).filter(Boolean).map((id, i) => ["Cadastro " + (i + 1), () => detLead(id)]), ...(e.pedidos || []).map((id) => ["Pedido " + id, () => detEnvio(Number(id))])];
 const itens = Object.entries(nomes).filter(([k]) => e[k] != null).map(([k, n]) => n + ": " + mostra(e[k]));
 return [itens.join(" · "), links.length ? h("div", { class: "chips", style: "margin-top:6px" }, links.map(([t, f]) => h("button", { class: "btn sm sec", type: "button", onclick: f }, t))) : null];
}
function audOcorrencia(d, o) {
 const p = AUD_P[o.prioridade], s = AUD_SIT[o.situacao], atr = audAberta(o) && o.prazo && o.prazo < hojeSP(), daLia = o.regra === "dir_vigia_lia";
 const hist = h("details", { class: "lia-rel" }, h("summary", { text: "Histórico" }));
 hist.ontoggle = async () => { if (!hist.open || hist.children.length > 1) return; const b = h("div", { class: "msg", text: "Carregando…" }); hist.append(b);
  try { const xs = await q(sb.rpc("aud_historia", { p_id: o.id })); b.replaceWith(h("ul", null, xs.map((x) => h("li", { text: DT(x.quando) + ": " + x.acao + (x.quem ? " por " + x.quem : "") + (x.detalhe ? ". " + x.detalhe : "") })))); } catch (e) { b.remove(); hist.open = false; erro(e); } };
 const escolha = h("select", { class: "sel", "aria-label": "Mudar a situação de " + o.titulo }, h("option", { value: "", text: "Mudar situação…" }), [["em_execucao", "Em execução"], ["aguardando_aprovacao", "Esperando aprovação"], ["aguardando_terceiros", "Esperando terceiros"], ["bloqueada", "Bloqueada"], ["aceita", "Aceitar o risco"]].filter(([v]) => v !== o.situacao).map(([v, t]) => h("option", { value: v, text: t })));
 const nota = h("input", { class: "inp", maxlength: "500", placeholder: "Motivo", "aria-label": "Motivo" }), salva = liaBt("Salvar", "", async () => {
  if (["aceita", "bloqueada"].includes(escolha.value) && !nota.value.trim()) return toast("Escreva o motivo.");
  await liaFaz("aud_situacao", { p_id: o.id, p_situacao: escolha.value, p_nota: nota.value.trim() || null }, "Situação salva.")(); });
 const mais = h("div", { class: "lia-r", hidden: true }, nota, salva); escolha.onchange = () => { mais.hidden = !escolha.value; };
 return h("details", { class: "lia-g aud-o" }, h("summary", null, pill(p[0], p[1]), " ", h("b", { text: o.titulo }), " ", pill(s[0], s[1])),
  audFicha([["Setor", audSetor(d, o.setor)], ["Causa provável", o.causa], ["Impacto", o.impacto], ["Plano de correção", o.plano], ["Evidência", audEvidencia(o.evidencia)], ["Responsável", o.responsavel], ["Prazo", o.prazo ? h("span", { class: atr ? "lia-atr" : null, text: (atr ? "Atrasada desde " : "Até ") + diaBR(o.prazo) }) : null],
   ["Encontrada em", DT(o.criado) + (o.vezes > 1 ? ". Já apareceu " + o.vezes + " vezes." : "")], ["Última verificação que encontrou", DT(o.visto_ultimo)], ["Resolvida em", o.resolvido_em ? DT(o.resolvido_em) : null], ["Observação", o.nota],
   ["Tarefa na LIA", daLia ? "A LIA já acompanha este ponto." : o.tarefa ? ({ aberta: "Aberta", feita: "Feita", cancelada: "Cancelada" })[o.tarefa.situacao] : null]]), hist,
  o.situacao === "resolvida" ? null : h("div", { class: "chips aud-m" }, o.tarefa && o.tarefa.situacao === "aberta" ? h("button", { class: "btn sm sec", type: "button", onclick: () => liaIr("tarefas") }, "Abrir as tarefas") : daLia ? h("button", { class: "btn sm sec", type: "button", onclick: () => liaIr("operacao") }, "Abrir na LIA") : null, escolha, mais));
}
function audResumo(c, d) {
 const e = d.execucao, ab = d.ocorrencias.filter(audAberta), graves = ab.filter((o) => o.prioridade <= 1), aplicam = d.setores.filter((s) => s.aplica), com = aplicam.filter((s) => s.verificadas > 0), sem = aplicam.filter((s) => !s.verificadas);
 if (!e) { c.append(liaCard("shield", "Primeira verificação", vazio("A auditoria ainda não rodou.", "Toque em Verificar agora."))); return; }
 if (!d.ajustes.ligada) c.append(h("div", { class: "al medio" }, ic("alert"), "A verificação diária está desligada. Religue em Ajustes."));
 else if (Date.now() - new Date(e.fim) > 26 * 36e5) c.append(h("div", { class: "al alto" }, ic("alert"), "A última verificação foi " + ha(e.fim).toLowerCase() + ". A rotina diária pode ter parado."));
 if (e.erros) c.append(h("div", { class: "al alto" }, ic("alert"), e.erros + (e.erros === 1 ? " regra não rodou" : " regras não rodaram") + ". Veja em Regras."));
 c.append(liaCard("chart", "Agora", liaNumeros([...AUD_P.map(([n], i) => [n, N(ab.filter((o) => o.prioridade === i).length)]), ["Atrasadas", N(ab.filter((o) => o.prazo && o.prazo < hojeSP()).length)], ["Riscos aceitos", N(d.ocorrencias.filter((o) => o.situacao === "aceita").length)], ["Resolvidas em 30 dias", N(d.ocorrencias.filter((o) => o.situacao === "resolvida").length)]]),
  h("div", { class: "msg", text: "Última verificação: " + DT(e.fim) + ". " + e.ok + " regras rodaram, " + e.sem_dados + " sem dados e " + e.erros + " com erro." })));
 c.append(liaCard("alert", "Mais urgentes", graves.length ? graves.map((o) => audOcorrencia(d, o)) : vazio("Nada crítico ou alto aberto.", "Veja os outros em Ocorrências.")));
 c.append(liaCard("shield", "O que foi verificado", h("p", { style: "margin:0 0 8px" }, h("b", { text: com.length + " de " + aplicam.length + " setores" }), " têm dados no sistema e foram verificados."), h("div", { class: "lia-b" }, h("i", { style: "width:" + Math.round(100 * com.length / aplicam.length) + "%" })),
  sem.length ? h("p", { class: "msg", text: "Sem dados para verificar: " + sem.map((s) => s.nome).join(", ") + "." }) : null, h("p", { class: "msg", text: "Não se aplica à Facilita JF: " + d.setores.filter((s) => !s.aplica).map((s) => s.nome).join(", ") + "." })));
 c.append(liaCard("clock", "Atividade recente", d.historico.length ? h("ul", { class: "aud-h" }, d.historico.slice(0, 15).map((x) => h("li", null, h("b", { text: x.acao }), x.detalhe ? ": " + x.detalhe : "", h("small", { text: " " + DT(x.quando) + (x.quem ? " por " + x.quem : "") })))) : vazio("Nada registrado ainda.", "")));
}
function audOcorrencias(c, d) {
 const sits = [["abertas", "Abertas", audAberta], ["nova", "Novas"], ["em_execucao", "Em execução"], ["aguardando_aprovacao", "Esperando aprovação"], ["aguardando_terceiros", "Esperando terceiros"], ["bloqueada", "Bloqueadas"], ["reaberta", "Reabertas"], ["aceita", "Riscos aceitos"], ["resolvida", "Resolvidas"]];
 const passa = (k) => (sits.find((x) => x[0] === k) || [])[2] || ((o) => o.situacao === k), doSetor = d.ocorrencias.filter((o) => !AUD_FIL.setor || o.setor === AUD_FIL.setor);
 const setor = h("select", { class: "sel", "aria-label": "Setor" }, h("option", { value: "", text: "Todos os setores" }), d.setores.filter((s) => d.ocorrencias.some((o) => o.setor === s.id)).map((s) => h("option", { value: s.id, selected: s.id === AUD_FIL.setor }, s.nome)));
 setor.onchange = () => audIr("ocorrencias", { setor: setor.value });
 const xs = doSetor.filter(passa(AUD_FIL.sit));
 c.append(h("div", { class: "filtros" }, setor), h("div", { class: "chips rolar" }, sits.filter(([k]) => k === "abertas" || k === AUD_FIL.sit || doSetor.some(passa(k))).map(([k, t]) => h("button", { class: "chip" + (k === AUD_FIL.sit ? " on" : ""), type: "button", onclick: () => audIr("ocorrencias", { sit: k }) }, t, h("span", { class: "ct", text: N(doSetor.filter(passa(k)).length) })))),
  liaCard("clip", "Ocorrências", xs.length ? xs.map((o) => audOcorrencia(d, o)) : vazio("Nada nesta lista.", "")));
}
function audSetores(c, d) {
 c.append(liaCard("users", "Setores", h("p", { class: "msg", style: "margin:0 0 6px", text: "Cada setor é verificado por regras fixas. A análise com inteligência artificial ainda não faz parte da auditoria." }), d.setores.map((s) => {
  const p = !s.aplica ? ["Não se aplica", "cinza"] : !s.verificadas ? ["Sem dados", "cinza"] : s.abertas ? [s.abertas + (s.abertas === 1 ? " aberta" : " abertas"), AUD_P[s.pior][1]] : ["Nada aberto", "verde"];
  return h("div", { class: "lia-s" }, h("div", { class: "lia-t" }, s.abertas ? h("button", { class: "lia-nome", type: "button", onclick: () => audIr("ocorrencias", { setor: s.id, sit: "abertas" }) }, s.nome) : h("b", { text: s.nome }), pill(p[0], p[1]), s.regras ? h("small", { text: s.verificadas + " de " + s.regras + " regras rodaram" }) : null), s.limite ? h("p", { class: "msg", text: s.limite }) : null);
 })));
}
function audInventario(c, d) {
 const locais = [...new Set(d.modulos.map((m) => m.local))];
 c.append(h("p", { class: "msg", text: "O inventário vai até o nível de tela e tabela. Botões e campos ainda não foram listados um a um." }));
 locais.forEach((l) => c.append(liaCard("clip", l, d.modulos.filter((m) => m.local === l).map((m) => h("details", { class: "lia-g" }, h("summary", null, h("b", { text: m.nome }), " ", !m.regras.length ? pill("Sem regra própria", "cinza") : m.problemas ? pill(m.problemas + (m.problemas === 1 ? " ponto aberto" : " pontos abertos"), "amarelo") : pill("Nada aberto", "verde")),
  audFicha([["Para que serve", m.finalidade], ["Como deve funcionar", m.esperado], ["Setor", audSetor(d, m.setor)], ["Dados que usa", m.dados.join(", ")], ["Integrações", m.integra], ["O que ela afeta", m.afeta], ["Quem acessa", m.acesso], ["Testes", m.teste], ["Regras que verificam", m.regras.map((r) => (d.regras.find((g) => g.id === r) || {}).nome).filter(Boolean).join(", ")]]))))));
 c.append(liaCard("gear", "Estrutura do sistema", liaNumeros([["Tabelas", N(d.itens.tabela || 0)], ["Funções", N(d.itens["função"] || 0)], ["Rotinas automáticas", N(d.itens.rotina || 0)], ["Permissões", N(d.itens["permissão"] || 0)], ["Gatilhos", N(d.itens.gatilho || 0)]]), h("h4", { text: "Mudanças" }),
  d.mudancas.length ? tabela([["Quando", (x) => DT(x.quando)], ["O que", (x) => x.o_que], ["Tipo", (x) => x.tipo], ["Nome", (x) => x.nome]], d.mudancas) : vazio("Nada mudou desde a primeira verificação.", "")));
}
function audRelatorios(c, d) {
 c.append(liaCard("chart", "Relatórios", d.relatorios.length ? d.relatorios.map((r) => { const x = r.dados, n = x.numeros, a = x.antes, ab = Object.values(x.abertas).reduce((s, v) => s + v, 0);
  return h("details", { class: "lia-rel" }, h("summary", { text: AUD_REL[r.tipo] + " " + diaBR(r.dia) + ": " + N(ab) + " abertas, " + N(x.resolvidas) + " resolvidas" }),
   liaNumeros([["Encontradas", N(x.encontradas)], ["Reabertas", N(x.reabertas)], ["Resolvidas", N(x.resolvidas)], ["Atrasadas", N(x.atrasadas)], ["Pedidos", N(n.pedidos), "antes: " + N(a.pedidos)], ["Aprovados", N(n.aprovados), "antes: " + N(a.aprovados)], ["Recebido", BRL(n.recebido), "antes: " + BRL(a.recebido)]]),
   x.graves.length ? [h("h4", { text: "Mais urgentes" }), h("ul", null, x.graves.map((g) => h("li", { text: "P" + g.prioridade + " · " + audSetor(d, g.setor) + ": " + g.titulo })))] : null, x.corrigidos.length ? [h("h4", { text: "Resolvidas" }), h("ul", null, x.corrigidos.map((t) => h("li", { text: t })))] : null,
   x.falharam.length ? h("p", { class: "lia-atr", text: "Não rodaram: " + x.falharam.join(", ") + "." }) : null); }) : vazio("Nenhum relatório ainda.", "O do dia sai depois da verificação, o da semana às segundas e o do mês no dia 1.")));
 c.append(liaCard("clock", "Verificações", tabela([["Quando", (x) => DT(x.inicio)], ["Quem pediu", (x) => x.gatilho === "rotina" ? "Rotina diária" : "Administração"], ["Rodaram", (x) => N(x.ok), "n"], ["Sem dados", (x) => N(x.sem_dados), "n"], ["Com erro", (x) => N(x.erros), "n"], ["Novas", (x) => N(x.novas), "n"], ["Resolvidas", (x) => N(x.resolvidas), "n"]], d.execucoes)));
}
function audRegras(c, d) {
 c.append(liaCard("shield", "O que a auditoria verifica", h("p", { class: "msg", style: "margin:0 0 6px", text: "Desligar uma regra não resolve o que ela já encontrou." }), d.regras.map((r) => {
  const k = h("input", { type: "checkbox", checked: r.ligada, "aria-label": "Verificar: " + r.nome }), p = !r.ligada ? ["Desligada", "cinza"] : AUD_RES[r.resultado] || ["Ainda não rodou", "cinza"];
  k.onchange = async () => { try { await liaFaz("aud_regra", { p_id: r.id, p_ligada: k.checked }, k.checked ? "Regra ligada." : "Regra desligada.")(); } catch (e) { k.checked = !k.checked; erro(e); } };
  return h("div", { class: "tog" }, h("div", null, h("b", { text: r.nome }), " ", pill(p[0], p[1]), h("div", { class: "msg", style: "margin:2px 0 0", text: audSetor(d, r.setor) + ". " + r.verifica + (r.resultado === "erro" && r.erro ? " Erro: " + r.erro : "") })), h("label", { class: "sw" }, k, h("span"))); })));
}
function audAjustes(c, d) {
 const a = d.ajustes, u = d.autonomia, liga = h("input", { type: "checkbox", checked: a.ligada, "aria-label": "Verificação diária" }), hora = h("select", { class: "sel", "aria-label": "Horário" }, Array.from({ length: 24 }, (_, i) => h("option", { value: i, selected: i === a.hora }, i + "h20")));
 const salva = async () => { try { await liaFaz("aud_ajustes", { p_ligada: liga.checked, p_hora: Number(hora.value) }, "Ajustes salvos.")(); } catch (e) { liga.checked = a.ligada; hora.value = a.hora; erro(e); } }; liga.onchange = hora.onchange = salva;
 c.append(liaCard("gear", "Verificação diária", h("div", { class: "tog" }, h("div", null, h("b", { text: "Ligada" }), h("div", { class: "msg", style: "margin:2px 0 0", text: "Verifica tudo uma vez por dia. Problema novo crítico ou alto chega no seu e-mail." })), h("label", { class: "sw" }, liga, h("span"))), h("div", { class: "tog" }, h("b", { text: "Horário" }), hora)));
 const nivel = (n, t, xs) => h("div", { class: "lia-s" }, h("div", { class: "lia-t" }, pill("Nível " + n, ["verde", "amarelo", "vermelho"][n - 1]), h("b", { text: t })), h("ul", null, xs.map((x) => h("li", { text: x }))));
 c.append(liaCard("star", "O que cada um pode fazer hoje",
  nivel(1, "Faz sozinha", ["Auditoria: verifica, registra, abre tarefa e faz relatório.", "LIA: verifica a operação e prepara sugestões." + (u.lia_pausada === "sim" ? " Está pausada agora." : ""), u.lia_envia === "sim" ? "LIA: envia as mensagens dos tipos que você liberou, até " + u.lia_limite + " por dia." : "LIA: o envio automático está desligado.", u.aprovacao_auto === "sim" ? "Sistema: aprova cadastros de prestador na hora. A aprovação automática está ligada." : "Sistema: a aprovação automática de cadastros está desligada."]),
  nivel(2, "Precisa da sua autorização", ["Mudar limites e ligar ou desligar o robô.", "Criar campanha.", "Aceitar um risco ou desligar uma regra."]),
  nivel(3, "Nunca faz", ["Pagar, transferir ou devolver dinheiro.", "Apagar dados de vez.", "Assinar documento ou enviar declaração."])));
}
TELAS.auditoria360 = async (c) => {
 const d = await q(sb.rpc("aud_painel"));
 cab(c, "Auditoria 360°", "Verifica cada setor, mostra a prova e acompanha até resolver.", liaBt("Verificar agora", "", async () => { const r = await q(sb.rpc("aud_rodar_agora")); toast(r.ocupada ? "Já há uma verificação em andamento." : "Verificado: " + N(r.novas) + (r.novas === 1 ? " nova, " : " novas, ") + N(r.resolvidas) + (r.resolvidas === 1 ? " resolvida" : " resolvidas") + (r.erros ? ", " + N(r.erros) + " com erro" : "") + "."); await reabrir(); }));
 const n = { ocorrencias: d.ocorrencias.filter(audAberta).length };
 const abas = h("div", { class: "chips rolar", role: "tablist" }, AUD_ABAS.map(([id, t]) => h("button", { class: "chip" + (id === AUD_ABA ? " on" : ""), type: "button", role: "tab", "aria-selected": String(id === AUD_ABA), onclick: () => audIr(id) }, t, n[id] ? h("span", { class: "ct", text: N(n[id]) }) : null)), h("span"));
 c.append(abas); abas.scrollLeft = abas.querySelector(".on").offsetLeft - 40;
 ({ painel: audResumo, ocorrencias: audOcorrencias, setores: audSetores, inventario: audInventario, relatorios: audRelatorios, regras: audRegras, ajustes: audAjustes })[AUD_ABA](c, d);
};
