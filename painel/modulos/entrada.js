"use strict";
/* ---------- estado ---------- */
let EU = null, PERFIL = null, RES = null, DIAS = 30;
const MOD = [
 { id: "visao", t: "Visão geral", i: "home" },
 { id: "lia", t: "LIA | Central de Inteligência", curto: "LIA", i: "star" },
 { id: "auditoria360", t: "Auditoria 360°", i: "shield" },
 { g: "Cadastros", i: "clip", itens: [
  { id: "cadastros", t: "Cadastros recebidos" },
  { id: "prestadores", t: "Prestadores" },
  { id: "clientes", t: "Clientes" }
 ] },
 { g: "Prestadores e clientes", i: "users", itens: [
  { id: "pedidos", t: "Pedidos e atendimentos" },
  { id: "indicacoes", t: "Vínculos e indicações" }
 ] },
 { g: "CRM e funil de campanhas", i: "target", itens: [
  { id: "prospeccao", t: "Funil de prestadores" },
  { id: "funil_clientes", t: "Funil de clientes" },
  { id: "analise", t: "Análise e conversões" },
  { id: "auditoria", t: "Auditoria de contatos" }
 ] },
 { g: "Marketing e campanhas", i: "mega", itens: [
  { id: "marketing", t: "Central de Marketing" },
  { id: "criador", t: "Criador de imagens com IA" },
  { id: "instagram", t: "Instagram" },
  { id: "site", t: "Publicação no site" }
 ] },
 { g: "Financeiro", i: "wallet", itens: [
  { id: "financeiro", t: "Financeiro" },
  { id: "cobrancas", t: "Cobranças e assinaturas" }
 ] },
 { g: "Comunicação", i: "msg", itens: [
  { id: "whatsapp", t: "WhatsApp e conversas", badge: "mensagens_aguardando" }
 ] },
 { id: "relatorios", t: "Relatórios", i: "chart" },
 { id: "equipe", t: "Equipe e permissões", curto: "Equipe", i: "users" },
 { id: "lixeira", t: "Lixeira", i: "trash" },
 { g: "Configurações", i: "gear", itens: [
  { id: "config", t: "Configurações" },
  { id: "historico", t: "Histórico e auditoria" }
 ] }
];
const EQUIPE_PODE = ["prospeccao", "whatsapp"];
const admin = () => PERFIL && PERFIL.papel === "admin";
const pode = (id) => admin() || EQUIPE_PODE.includes(id);
const titulo = (id) => { for (const m of MOD) { if (m.id === id) return m.t; for (const s of m.itens || []) if (s.id === id) return s.t; } return ""; };

/* ---------- entrada ---------- */
function tela(qual) { ["telaAuth", "telaEspera", "telaNova", "app"].forEach((i) => $("#" + i).hidden = i !== qual); }
$("#fAuth").addEventListener("submit", async (ev) => {
 ev.preventDefault(); const b = $("#aEntrar"); b.disabled = true; $("#aMsg").className = "msg"; $("#aMsg").textContent = "Entrando…";
 const { error } = await sb.auth.signInWithPassword({ email: $("#aEmail").value.trim(), password: $("#aSenha").value });
 b.disabled = false;
 if (error) { $("#aMsg").className = "msg err"; $("#aMsg").textContent = /Invalid login/i.test(error.message) ? "E-mail ou senha incorretos." : error.message; return; }
 iniciar();
});
$("#aEsqueci").onclick = async () => {
 const em = $("#aEmail").value.trim(); if (!em) { $("#aMsg").className = "msg err"; $("#aMsg").textContent = "Digite o seu e-mail primeiro."; return; }
 const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + "/painel/" });
 $("#aMsg").className = error ? "msg err" : "msg"; $("#aMsg").textContent = error ? error.message : "Se o e-mail estiver cadastrado, chega um link para criar uma senha nova.";
};
async function sair() { await sb.auth.signOut(); location.reload(); }
$("#esperaSair").onclick = sair;

async function iniciar() {
 if (RECUPERANDO) return tela("telaNova");
 const { data: { session } } = await sb.auth.getSession();
 if (!session) return tela("telaAuth");
 EU = session.user;
 const { data: p } = await sb.from("perfis").select("id,nome,email,papel").eq("id", EU.id).maybeSingle();
 PERFIL = p || { papel: "pendente", email: EU.email };
 if (PERFIL.papel !== "admin" && PERFIL.papel !== "equipe") {
  const { data: pa } = await sb.from("prestador_acesso").select("lead_id").eq("user_id", EU.id).maybeSingle();
  if (pa) { location.replace("/portal/"); return; }
  $("#esperaTxt").textContent = PERFIL.papel === "bloqueado" ? "Este acesso está bloqueado. Fale com a administração da Facilita JF." : "Seu acesso ainda não foi liberado pela administração. Assim que for liberado, é só entrar de novo.";
  return tela("telaEspera");
 }
 tela("app"); montarCasca();
 if (admin()) carregarResumo(); // não segura a abertura: cada tela carrega o que é dela
 abrir(location.hash.slice(2) || (admin() ? "visao" : "prospeccao"));
}

/* ---------- casca ---------- */
function montarCasca() {
 const nome = PERFIL.nome || (PERFIL.email || EU.email || "").split("@")[0];
 $("#uAv").textContent = nome.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();
 $("#uNome").textContent = nome; $("#uPapel").textContent = admin() ? "Administradora" : "Equipe";
 $("#seguroIco").replaceChildren(ic("shield"));
 $("#seguroTx").textContent = "Último acesso: " + (EU.last_sign_in_at ? DT(EU.last_sign_in_at) : "agora");
 $("#sairIco").replaceChildren(ic("out")); $("#btnSair").onclick = sair;
 $("#btnMenu").replaceChildren(ic("menu")); $("#buscaIco").replaceChildren(ic("search")); $("#btnSino").replaceChildren(ic("bell"));
 $("#btnAjuda").replaceChildren(ic("headset")); $("#marcaIco").replaceChildren(ic("ext")); $("#fab").replaceChildren(ic("wa"));
 const agora = new Date(); const d = agora.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", year: "numeric" });
 $("#hoje").replaceChildren(h("b", { text: "Hoje, " + d.replace(/ de (\w)/, (m, l) => " de " + l.toUpperCase()) }), agora.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }));
 $("#btnMenu").onclick = () => $("#side").classList.toggle("aberta");
 $("#fab").onclick = () => abrir("whatsapp"); $("#fab").hidden = !pode("whatsapp");
 $("#busca").closest(".busca").hidden = !admin(); $("#btnSino").parentElement.hidden = !admin();
 desenharMenu(); montarBusca(); montarSino();
}
function desenharMenu() {
 const nav = $("#nav"); nav.replaceChildren();
 const item = (m, sub) => {
  const b = h("a", { class: "nav-i", href: "#/" + m.id, "data-mod": m.id }, sub ? null : ic(m.i), h("span", { class: "lb", text: sub ? m.t : (m.curto || m.t) }));
  if (m.badge && RES && RES.indicadores[m.badge]) b.append(h("span", { class: "badge", text: N(RES.indicadores[m.badge]) }));
  return b;
 };
 for (const m of MOD) {
  if (m.itens) {
   const it = m.itens.filter((s) => pode(s.id)); if (!it.length) continue;
   const g = h("div", { class: "nav-g" });
   g.append(h("button", { class: "nav-i", type: "button", "aria-expanded": "false", onclick: () => { g.classList.toggle("open"); g.firstChild.setAttribute("aria-expanded", g.classList.contains("open")); } }, ic(m.i), h("span", { class: "lb", text: m.g }), ic("down", "chev")));
   g.append(h("div", { class: "nav-sub" }, it.map((s) => item(s, true)))); nav.append(g);
  } else if (pode(m.id)) nav.append(item(m));
 }
 const bn = $("#bnav"); bn.replaceChildren();
 const rap = admin() ? [["visao", "home", "Início"], ["pedidos", "cart", "Pedidos"], ["whatsapp", "wa", "WhatsApp"], ["prestadores", "ucheck", "Prestadores"]] : [["prospeccao", "target", "Prospecção"], ["whatsapp", "wa", "WhatsApp"]];
 for (const [id, i, t] of rap) {
  const b = h("button", { type: "button", "data-mod": id, onclick: () => abrir(id) }, ic(i), t);
  if (id === "whatsapp" && RES && RES.indicadores.mensagens_aguardando) b.append(h("span", { class: "badge", text: RES.indicadores.mensagens_aguardando }));
  bn.append(b);
 }
 bn.append(h("button", { type: "button", onclick: () => $("#side").classList.add("aberta") }, ic("menu"), "Menu"));
 bn.style.gridTemplateColumns = "repeat(" + bn.children.length + ",1fr)";
}
function marcarMenu(id) {
 $("#fab").hidden = id === "whatsapp" || !pode("whatsapp"); // na própria tela do WhatsApp o botão só cobria as conversas
 document.querySelectorAll("[data-mod]").forEach((e) => e.classList.toggle("on", e.dataset.mod === id));
 const a = document.querySelector('.nav-sub [data-mod="' + id + '"]'); if (a) a.closest(".nav-g").classList.add("open");
}
/* se o mesmo resumo já está sendo buscado, espera por ele em vez de pedir outra vez */
let _resumo = null;
function carregarResumo() {
 if (_resumo && _resumo.dias === DIAS) return _resumo.p;
 const eu = { dias: DIAS };
 eu.p = (async () => {
  let r = null; try { r = await q(sb.rpc("painel_resumo", { dias: eu.dias })); } catch (e) { erro(e); }
  if (_resumo !== eu) return _resumo && _resumo.p; // mudou o período no meio: vale o pedido mais novo
  _resumo = null; RES = r; desenharMenu(); montarSino(); marcarMenu(atual());
 })();
 _resumo = eu; return eu.p;
}
function montarSino() {
 const b = $("#btnSino"); b.replaceChildren(ic("bell"));
 if (!RES) return;
 const pend = RES.pendencias.filter((p) => p.n > 0), al = RES.alertas || [];
 const tot = pend.length + al.length; if (tot) b.append(h("span", { class: "dot", text: tot }));
 const pop = $("#popSino");
 pop.replaceChildren(h("h4", { text: "Notificações" }));
 if (!tot) pop.append(h("div", { class: "empty", text: "Nada pendente agora." }));
 al.forEach((a) => pop.append(h("div", { class: "al " + a.nivel }, ic("alert"), a.texto)));
 const ALVO = { pedidos_atrasados: "pedidos", cadastros: "cadastros", mensagens: "whatsapp", perfis: "site", acessos: "equipe", faq: "config" };
 pend.forEach((p) => pop.append(h("button", { class: "it", type: "button", onclick: () => { pop.hidden = true; abrir(ALVO[p.chave]); } }, h("span", { class: "badge", text: p.n }), h("span", { text: p.texto }))));
 b.onclick = (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; };
}
document.addEventListener("click", (e) => {
 if (!e.target.closest("#popSino") && !e.target.closest("#btnSino")) $("#popSino").hidden = true;
 if (!e.target.closest(".busca")) $("#buscaRes").hidden = true;
 if (e.target.closest(".side .nav-i[href]")) $("#side").classList.remove("aberta");
});
function montarBusca() {
 const inp = $("#busca"), res = $("#buscaRes"); let t;
 inp.oninput = () => { clearTimeout(t); t = setTimeout(async () => {
  const v = inp.value.trim(); if (v.length < 2) { res.hidden = true; return; }
  try {
   const r = await q(sb.rpc("painel_busca", { q: v })); res.replaceChildren();
   if (!r.length) res.append(h("div", { class: "empty", text: "Nada encontrado para “" + v + "”." }));
   r.forEach((x) => res.append(h("button", { type: "button", onclick: () => { res.hidden = true; abrirItem(x.tipo, x.id); } },
    h("b", { text: x.titulo }), h("small", { text: ({ contato: "Contato", pedido: "Pedido", cadastro: "Cadastro" })[x.tipo] + " · " + x.sub }))));
   res.hidden = false;
  } catch (e) { erro(e); }
 }, 280); };
}
function abrirItem(tipo, id) { if (tipo === "contato") detLead(id); else detEnvio(Number(id)); }

/* ---------- roteamento ---------- */
const TELAS = {};
window.addEventListener("hashchange", () => abrir(location.hash.slice(2)));
/* depois de excluir, restaurar etc.: recarrega a tela no mesmo filtro, busca, página e altura */
const LUGAR = {}; let VOLTA = "";
async function reabrir() {
 const id = atual(), y = window.scrollY, l = document.querySelector(".wal-list"), w = l ? l.scrollTop : 0;
 VOLTA = id; if (id === "whatsapp" && LUGAR.whatsapp) FILTRO.whatsapp = LUGAR.whatsapp.f;
 try { await abrir(id); } finally { VOLTA = ""; }
 if (atual() !== id) return;
 window.scrollTo(0, y); const n = document.querySelector(".wal-list"); if (n) n.scrollTop = w;
}
const lugar = (id) => VOLTA === id && LUGAR[id] || null;
async function abrir(id) {
 if (!TELAS[id] || !pode(id)) id = admin() ? "visao" : "prospeccao";
 if (location.hash !== "#/" + id) history.replaceState(null, "", "#/" + id);
 marcarMenu(id); $("#side").classList.remove("aberta");
 /* cada abertura usa uma área nova: se outra tela demorar a responder, ela não aparece por cima desta */
 const c = h("main", { class: "content", id: "tela" }, h("div", { class: "load", text: "Carregando…" })); $("#tela").replaceWith(c);
 try { await TELAS[id](c); } catch (e) { c.replaceChildren(h("div", { class: "card empty" }, h("b", { text: "Não foi possível carregar esta tela." }), (e && e.message) || "")); }
 if (c.isConnected) window.scrollTo(0, 0);
}
function cab(c, t, sub, ...acts) { c.replaceChildren(h("div", { class: "mod-h" }, h("div", null, h("h1", { text: t }), sub ? h("p", { text: sub }) : null), acts.length ? h("div", { class: "acts" }, acts) : null)); }
function vazio(t, s) { return h("div", { class: "empty" }, h("b", { text: t }), s || ""); }
function tabela(cols, linhas, onRow) {
 if (!linhas.length) return vazio("Nenhum registro.", "Quando houver dados, eles aparecem aqui.");
 return h("div", { class: "tw" }, h("table", { class: "tab resp" },
  h("thead", null, h("tr", null, cols.map((c) => h("th", { text: c[0], class: c[2] === "n" ? "n" : null })))),
  h("tbody", null, linhas.map((l) => h("tr", { class: onRow ? "cl" : null, onclick: onRow ? () => onRow(l) : null },
   cols.map((c) => { const v = fmtPorRotulo(c[0], c[1](l)); const vz = !(v instanceof Node) && (v == null || v === "" || v === "—"); return h("td", { "data-l": c[0], class: [c[2] === "n" ? "n" : "", vz ? "vz" : ""].join(" ").trim() || null }, v instanceof Node ? v : (vz ? "—" : String(v))); }))))));
}
function csv(nome, cols, linhas) {
 const esc = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
 const txt = [cols.map((c) => esc(c[0])).join(";")].concat(linhas.map((l) => cols.map((c) => { const v = c[1](l); return esc(v instanceof Node ? v.textContent : v); }).join(";"))).join("\n");
 const a = h("a", { href: URL.createObjectURL(new Blob(["﻿" + txt], { type: "text/csv;charset=utf-8" })), download: nome + ".csv" }); a.click();
}
