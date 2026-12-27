"use strict";
/* ---------- 2. Cadastros recebidos ---------- */
TELAS.cadastros = async (c) => {
 const f = FILTRO.cadastros || "nova"; delete FILTRO.cadastros;
 const ls = await q(sb.from("envios").select("id,criado,tipo,dados,situacao,lead_id").in("tipo", ["profissional", "fotos"]).is("apagado_em", null).order("criado", { ascending: false }).limit(300));
 cab(c, "Cadastros recebidos", "Fichas de profissional e envios de fotos pelo site.");
 const fil = ls.filter((e) => f === "todas" || e.situacao === f);
 const ch = h("div", { class: "chips" }, [["nova", "Aguardando análise"], ["aprovada", "Aprovados"], ["vista", "Vistos"], ["recusada", "Recusados"], ["todas", "Todos"]].map(([k, t]) =>
  h("button", { class: "chip" + (k === f ? " on" : ""), type: "button", onclick: () => { FILTRO.cadastros = k; abrir("cadastros"); } }, t + " (" + (k === "todas" ? ls.length : ls.filter((e) => e.situacao === k).length) + ")")));
 c.append(h("div", { class: "card" }, ch, h("div", { style: "height:12px" }), tabela([["Recebido", (e) => DT(e.criado)], ["Nome", (e) => (e.dados || {}).Nome], ["Tipo", (e) => e.tipo === "fotos" ? "Fotos" : "Ficha"], ["Serviços", (e) => (e.dados || {})["Serviços"] || (e.dados || {})["Outro serviço"]], ["WhatsApp", (e) => (e.dados || {}).WhatsApp], ["Situação", (e) => pill(e.situacao, e.situacao === "nova" ? "amarelo" : e.situacao === "recusada" ? "vermelho" : "verde")]], fil, (e) => detEnvio(e.id))));
};

/* ---------- 3. Prestadores ---------- */
TELAS.prestadores = async (c) => {
 const vl = lugar("prestadores"), f = vl ? vl.f : FILTRO.prestadores || "todos"; delete FILTRO.prestadores;
 const ls = await q(sb.from("leads").select("id,nome,categoria,sub,status,tel,bairro,atualizado,vinculo,cortesia_ate,situacao_cadastral,situacao_operacional").in("status", CADASTRADOS).is("apagado_em", null).order("atualizado", { ascending: false, nullsFirst: false }).limit(500));
 // Busca os serviços específicos cadastrados no perfil público, sem depender do resumo genérico do lead.
 const ids = ls.map((l) => l.id);
 const perfis = ids.length ? await q(sb.from("prestador_perfil").select("lead_id,servicos").in("lead_id", ids)).catch(() => []) : [];
 const servicosPorLead = new Map((perfis || []).map((p) => [p.lead_id, p.servicos]));
 // Pedidos já enviados a cada prestador: mensagens do pedido (robô ou painel) + registro de ofertas, sem contar o mesmo pedido duas vezes.
 const [msgsPed, ofertas] = await Promise.all([
  q(sb.from("mensagens").select("lead_id,bruto").eq("modelo", "fj_pedido_prestador").eq("direcao", "enviada").neq("situacao", "falhou").not("lead_id", "is", null).limit(5000)).catch(() => []),
  q(sb.from("pedido_ofertas").select("lead_id,envio_id").limit(5000)).catch(() => [])]);
 const pedidosPorLead = new Map();
 const somaPed = (lead, env) => { if (!lead || env == null || env === "") return; if (!pedidosPorLead.has(lead)) pedidosPorLead.set(lead, new Set()); pedidosPorLead.get(lead).add(String(env)); };
 (msgsPed || []).forEach((m) => somaPed(m.lead_id, (m.bruto || {}).envio_id));
 (ofertas || []).forEach((o) => somaPed(o.lead_id, o.envio_id));
 const nPed = (l) => (pedidosPorLead.get(l.id) || new Set()).size;
 const pedPill = (l) => { const n = nPed(l); return h("b", { text: n ? n + (n === 1 ? " pedido" : " pedidos") : "nenhum ainda", style: n ? "color:#1442C0" : "color:var(--mut);font-weight:500" }); };
 // Padrão único para todos: a grade mostra no máximo as duas primeiras funções.
 // A lista original permanece intacta no cadastro; esta função altera apenas a exibição.
 const servicoExibicao = (l) => {
  const bruto = servicosPorLead.get(l.id) || l.sub || l.categoria || "";
  const itens = window.FJ_LISTA ? window.FJ_LISTA(bruto) : String(bruto).split(/[,;\\n]+/).map((x) => x.trim()).filter(Boolean);
  const unicos = [...new Set(itens.map((x) => String(x).trim()).filter(Boolean))];
  return unicos.slice(0, 2).join(", ") || "Serviço não informado";
 };
 const grupos = { todos: ["Todos", () => true], ativos: ["Ativos", (l) => ATIVOS.includes(l.status)], gratis: ["Gratuitos e cortesias", (l) => ["gratuito", "cortesia"].includes(l.vinculo)], recebem: ["Recebem pedidos", (l) => elegivel(l)[0]], aprovado: ["Aguardando pagamento", (l) => l.status === "aprovado"], analise: ["Aguardando aprovação", (l) => ["cadastro", "ficha"].includes(l.status)], nosite: ["Publicados", (l) => l.status === "nosite"] };
 let txt = vl ? vl.t : "";
 cab(c, "Prestadores", "Profissionais que fizeram cadastro, foram aprovados ou estão ativos.", h("button", { class: "btn sm", type: "button", onclick: novoPrestador }, ic("plus"), "Novo prestador"));
 const lista = h("div");
 const desenha = () => { LUGAR.prestadores = { f, t: txt }; const fil = ls.filter(grupos[f][1]).filter((l) => !txt || (l.nome + " " + servicoExibicao(l) + " " + l.bairro + " " + l.tel).toLowerCase().includes(txt));
  lista.replaceChildren(tabela([["Nome", (l) => l.nome], ["Profissão / serviços", (l) => servicoExibicao(l)], ["Bairro", (l) => l.bairro], ["Situação", (l) => stPill(l.status)], ["Pedidos recebidos", (l) => pedPill(l)], ["Última mudança", (l) => DIA(l.atualizado)]], fil, (l) => detLead(l.id))); };
 const busca = h("input", { class: "inp", type: "search", placeholder: "Filtrar por nome, serviço, bairro…", value: txt, oninput: (e) => { txt = e.target.value.toLowerCase(); desenha(); } });
 c.append(h("div", { class: "card" }, h("div", { class: "filtros" }, busca, h("div", { class: "chips" }, Object.entries(grupos).map(([k, [t, fn]]) => h("button", { class: "chip" + (k === f ? " on" : ""), type: "button", onclick: () => { FILTRO.prestadores = k; abrir("prestadores"); } }, t + " (" + ls.filter(fn).length + ")")))), h("div", { style: "height:12px" }), lista));
 desenha();
};
async function novoPrestador() {
 if (!admin()) return;
 const f = { nome: h("input", { class: "inp", required: true }), tel: h("input", { class: "inp", inputmode: "tel", placeholder: "(32) 9xxxx-xxxx", required: true }), categoria: h("input", { class: "inp", placeholder: "Ex.: Casa, obras e reparos" }), sub: h("input", { class: "inp", placeholder: "Ex.: eletricista" }), bairro: h("input", { class: "inp" }), email: h("input", { class: "inp", type: "email" }) };
 const msg = h("div", { class: "msg" });
 const vinc = h("select", { class: "sel" }, h("option", { value: "", text: "Segue o fluxo normal (pré-cadastro e pagamento)" }), Object.entries(VINC).filter(([k]) => k !== "suspenso").map(([k, t]) => h("option", { value: k, text: t })));
 const cort = h("input", { class: "inp", type: "date", min: hojeSP() }), fCort = h("div", { class: "fld", style: "display:none" }, h("label", { text: "Cortesia válida até" }), cort);
 vinc.onchange = () => { fCort.style.display = vinc.value === "cortesia" ? "" : "none"; };
 const form = h("form", null, [["Nome", "nome"], ["WhatsApp", "tel"], ["Categoria", "categoria"], ["Serviço", "sub"], ["Bairro", "bairro"], ["E-mail", "email"]].map(([l, k]) => h("div", { class: "fld" }, h("label", { text: l }), f[k])),
  h("div", { class: "fld" }, h("label", { text: "Vínculo comercial" }), vinc), fCort,
  h("p", { class: "msg", text: "Gratuito e cortesia entram já aprovados e ativos, sem cobrança. Fundador e pagante entram aprovados, aguardando pagamento." }),
  h("button", { class: "btn full", type: "submit" }, "Cadastrar"), msg);
 const o = gaveta("Novo prestador (cadastro manual)", form);
 form.onsubmit = async (e) => { e.preventDefault(); let tel = soDig(f.tel.value); if (tel.startsWith("55") && tel.length > 11) tel = tel.slice(2);
  if (tel.length < 10) { msg.className = "msg err"; msg.textContent = "Confira o WhatsApp com DDD."; return; }
  if (vinc.value === "cortesia" && !cort.value) { msg.className = "msg err"; msg.textContent = "Informe até quando vale a cortesia."; return; }
  const ja = await q(sb.from("leads").select("id,nome").eq("tel", tel).limit(1)).catch(() => []);
  if (ja && ja.length) { msg.className = "msg err"; msg.textContent = "Esse WhatsApp já está cadastrado: " + ja[0].nome + "."; return; }
  try { await q(sb.from("leads").insert({ id: "m-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nome: f.nome.value.trim(), primeiro: f.nome.value.trim().split(/\s+/)[0], tel, categoria: f.categoria.value.trim() || "Não informado", sub: f.sub.value.trim(), bairro: f.bairro.value.trim(), email: f.email.value.trim().toLowerCase(), status: ["gratuito", "cortesia"].includes(vinc.value) ? "liberado" : (vinc.value ? "aprovado" : "cadastro"), ...(vinc.value ? { vinculo: vinc.value, cortesia_ate: vinc.value === "cortesia" ? cort.value || null : null } : {}), manual: true, origem: "Cadastro à mão", responsavel: EU.id }));
   toast("Prestador cadastrado."); o.remove(); if (atual() === "prestadores" || atual() === "visao") reabrir(); } catch (er) { msg.className = "msg err"; msg.textContent = er.message; } };
}

/* ---------- 4. Clientes ---------- */
/* Prestadores indicados por pedido: um prestador conta uma vez, mesmo que o aviso tenha sido reenviado.
   Só conta como falha quando nenhum aviso a ele saiu. Sem aviso pelo robô, vale a anotação de "Marcar como encaminhado". */
const FALHOU = ["failed", "falhou"];
function indicadosDe(pedidos, avisos) {
 const M = new Map();
 for (const p of pedidos) {
  const ms = avisos.get(String(p.id)) || [];
  ms.forEach((m) => { const k = m.lead_id || m.telefone; M.set(k, M.get(k) || !FALHOU.includes(m.situacao)); });
  if (!ms.length) [...String(p.obs || "").matchAll(/Encaminhado em [^|]*? para: ([^|[]+)/g)].forEach((x) => x[1].replace(/\([^)]*\)/g, "").replace(/\. Cliente .*$/, "").split(",").map((n) => n.trim()).filter(Boolean).forEach((n) => M.set("nome:" + n.toLowerCase(), true)));
 }
 return { n: M.size, falhas: [...M.values()].filter((ok) => !ok).length };
}
TELAS.clientes = async (c) => {
 const ps = await q(sb.from("envios").select("id,criado,dados,etapa,obs").eq("tipo", "pedido").is("apagado_em", null).order("criado", { ascending: false }).limit(1000));
 // Se a consulta falhar, as colunas mostram "—" em vez de dizer que ninguém foi indicado.
 const ms = await q(sb.from("mensagens").select("lead_id,telefone,situacao,envio:bruto->>envio_id").eq("modelo", "fj_pedido_prestador").eq("direcao", "enviada").order("criado", { ascending: false }).limit(5000)).catch((e) => { erro(e); return null; });
 const avisos = new Map(); (ms || []).forEach((m) => { if (!avisos.has(m.envio)) avisos.set(m.envio, []); avisos.get(m.envio).push(m); });
 const indPill = (i) => !ms ? null : !i.n ? pill("Não indicado", "cinza") : i.falhas === i.n ? pill("Aviso falhou", "vermelho") : pill("Indicado", "verde");
 const indQtd = (i) => !ms ? null : i.n + (i.falhas ? " (" + i.falhas + (i.falhas > 1 ? " falharam)" : " falhou)") : "");
 const M = {}; for (const p of ps) { const d = p.dados || {}; const k = soDig(d.WhatsApp) || ("sem-" + p.id); (M[k] = M[k] || { nome: d.Nome, tel: d.WhatsApp, bairro: d.Bairro, pedidos: [], ultimo: p.criado }).pedidos.push(p); }
 const cl = Object.values(M); cl.forEach((x) => { x.ind = indicadosDe(x.pedidos, avisos); });
 // Quem começou o pedido no WhatsApp já tem cadastro de cliente ("cli-"), mesmo sem terminar. Se a consulta falhar, a lista mostra só quem tem pedido.
 const ls = await q(sb.from("leads").select("id,nome,tel,bairro,sub,criado").like("id", "cli-%").eq("categoria", "Cliente (pedido de serviço)").is("apagado_em", null).order("criado", { ascending: false }).limit(1000)).catch((e) => { erro(e); return []; });
 const comPedido = new Set(cl.map((x) => soDig(x.tel).slice(-11))), semPedido = ls.filter((l) => !comPedido.has(soDig(l.tel).slice(-11)));
 semPedido.forEach((l) => cl.push({ lead: l.id, nome: l.nome, tel: fmtTel(l.tel), bairro: l.bairro, pedidos: [], ultimo: l.criado, ind: { n: 0, falhas: 0 } }));
 cl.sort((a, b) => new Date(b.ultimo) - new Date(a.ultimo));
 cab(c, "Clientes", "Quem pediu serviço pelo site ou pelo WhatsApp, contado uma vez por número." + (semPedido.length ? " " + semPedido.length + (semPedido.length === 1 ? " ainda não tem" : " ainda não têm") + " pedido registrado." : ""), h("button", { class: "btn sm sec", type: "button", onclick: () => csv("clientes", COLS, cl) }, ic("dl"), "Baixar CSV"));
 const COLS = [["Nome", (x) => x.nome], ["WhatsApp", (x) => x.tel], ["Bairro", (x) => x.bairro], ["Pedidos", (x) => x.pedidos.length, "n"], ["Indicado", (x) => x.lead ? pill("Sem pedido registrado", "amarelo") : indPill(x.ind)], ["Quantos prestadores", (x) => x.lead ? null : indQtd(x.ind), "n"], ["Quando pediu", (x) => DT(x.ultimo)]];
 c.append(h("div", { class: "card" }, tabela(COLS, cl, (x) => x.lead ? detLead(x.lead) : x.pedidos.length === 1 ? detEnvio(x.pedidos[0].id) : gaveta(x.nome || "Cliente", kv([["WhatsApp", x.tel], ["Bairro", x.bairro]]),
  h("div", { class: "rows" }, x.pedidos.map((p) => h("button", { class: "row", type: "button", onclick: () => detEnvio(p.id) }, h("span", { class: "rt" }, h("b", { text: (p.dados || {})["Serviço"] || "Serviço" }), h("small", { text: DT(p.criado) + (ms ? " · prestadores indicados: " + indQtd(indicadosDe([p], avisos)) : "") })), etPill(p.etapa))))))));
};
