"use strict";
/* ---------- Central da LIA ----------
   A LIA sugere e prepara o texto. Aprovar só registra a decisão e abre o cadastro: quem envia é a pessoa. */
const LIA_PRIO = { 1: ["Urgente", "vermelho"], 2: ["Importante", "amarelo"], 3: ["Quando der", "azul"] };
const LIA_DEC = { aprovada: ["Aprovada", "verde"], adiada: ["Adiada", "amarelo"], dispensada: ["Dispensada", "cinza"] };
const liaAbrir = (tipo, id) => tipo === "envio" ? detEnvio(Number(id)) : detLead(id);
function liaSugestao(s, aoDecidir) {
 const p = LIA_PRIO[s.prioridade] || LIA_PRIO[3];
 const linha = h("div", { class: "lia-s" });
 const decidir = async (decisao) => {
  const bs = linha.querySelectorAll("button"); bs.forEach((b) => { b.disabled = true; });
  try { await q(sb.rpc("lia_decidir", { p_chave: s.chave, p_decisao: decisao })); }
  catch (e) { bs.forEach((b) => { b.disabled = false; }); erro(e); return; }
  if (decisao === "aprovada") {
   let copiou = false;
   if (s.mensagem) try { await navigator.clipboard.writeText(s.mensagem); copiou = true; } catch { /* a pessoa ainda vê o texto na sugestão */ }
   toast(copiou ? "Aprovada. O texto foi copiado, e nada foi enviado ainda." : "Aprovada. Nada foi enviado ainda.");
   liaAbrir(s.alvo_tipo, s.alvo_id);
  } else toast(decisao === "adiada" ? "Volto a lembrar amanhã." : "Dispensada por 30 dias.");
  aoDecidir(linha, decisao === "aprovada" ? s.mensagem : null);
 };
 linha.append(h("div", { class: "lia-t" }, pill(p[0], p[1]), h("b", { text: s.titulo }), h("small", { text: ha(s.desde) })),
  h("p", { text: s.motivo }), s.mensagem ? h("blockquote", { text: s.mensagem }) : null,
  h("div", { class: "chips" },
   h("button", { class: "btn sm green", type: "button", onclick: () => decidir("aprovada") }, ic("check"), s.mensagem ? "Aprovar e copiar o texto" : "Aprovar e abrir"),
   h("button", { class: "btn sm sec", type: "button", onclick: () => liaAbrir(s.alvo_tipo, s.alvo_id) }, "Ver cadastro"),
   h("button", { class: "btn sm sec", type: "button", onclick: () => decidir("adiada") }, "Amanhã"),
   h("button", { class: "btn sm sec", type: "button", onclick: () => decidir("dispensada") }, "Dispensar")));
 return linha;
}
function liaRegra(r) {
 const liga = h("input", { type: "checkbox", checked: r.ligada, "aria-label": "Sugerir: " + r.titulo });
 const lim = h("input", { class: "inp", type: "number", min: "0", max: "50", value: r.limite_dia, "aria-label": "Limite por dia: " + r.titulo });
 const salvar = async () => {
  const n = Number(lim.value);
  if (!Number.isInteger(n) || n < 0 || n > 50) { lim.value = r.limite_dia; return toast("O limite vai de 0 a 50 por dia."); }
  try { await q(sb.rpc("lia_regra", { p_tipo: r.tipo, p_ligada: liga.checked, p_limite: n })); r.ligada = liga.checked; r.limite_dia = n; toast("Regra salva."); }
  catch (e) { liga.checked = r.ligada; lim.value = r.limite_dia; erro(e); }
 };
 liga.onchange = salvar; lim.onchange = salvar;
 return h("div", { class: "tog" }, h("b", { text: r.titulo }), h("div", { class: "lia-r" }, h("label", null, "Por dia ", lim), h("label", { class: "sw" }, liga, h("span"))));
}
TELAS.lia = async (c) => {
 const d = await q(sb.rpc("lia_central"));
 cab(c, "Central da LIA", "A LIA mostra o que fazer agora e prepara o texto. Nada é enviado sem você.",
  h("a", { class: "btn sm sec", href: "/painel/saude.html" }, ic("shield"), "Saúde do sistema"),
  h("button", { class: "btn sm sec", type: "button", onclick: () => reabrir() }, ic("refresh"), "Atualizar"));
 if (d.alertas.length) c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("alert"), "Alertas")), h("div", { class: "lia-al" }, d.alertas.map((a) => h("div", { class: "al alto" }, ic("alert"), a.texto)))));
 const conta = h("span", { class: "pill p-azul" }), lista = h("div");
 const semNada = () => { const n = lista.querySelectorAll(".lia-s:not(.feita)").length; conta.textContent = N(n); if (!lista.children.length) lista.append(vazio("Tudo em dia.", "Quando aparecer algo para fazer, a LIA mostra aqui.")); };
 const some = (linha, texto) => {
  if (texto) { linha.classList.add("feita"); linha.replaceChildren(h("div", { class: "lia-t" }, pill("Aprovada", "verde"), h("small", { text: "Texto para enviar:" })), h("blockquote", { text: texto })); }
  else linha.remove();
  semNada();
 };
 lista.append(...d.sugestoes.map((s) => liaSugestao(s, some))); semNada();
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("clip"), "O que fazer agora"), conta), lista));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("chart"), "Últimos 7 dias")),
  h("div", { class: "lia-n" }, d.semana.map((x) => h("div", null, h("b", { text: N(x.agora) }), h("span", { text: x.nome }), h("small", { text: "7 dias antes: " + N(x.antes) }))))));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("clock"), "Decisões registradas")),
  tabela([["Quando", (x) => DT(x.quando)], ["Sugestão", (x) => x.titulo], ["Decisão", (x) => { const k = LIA_DEC[x.decisao] || [x.decisao, "cinza"]; return pill(k[0], k[1]); }], ["Por", (x) => x.quem]], d.historico, (x) => liaAbrir(x.alvo_tipo, x.alvo_id))));
 c.append(h("div", { class: "card" }, h("div", { class: "card-h" }, h("h3", null, ic("gear"), "O que a LIA pode sugerir")),
  h("div", { class: "msg", style: "margin:0 0 6px", text: "O limite vale para quantas sugestões de cada tipo podem ser aprovadas por dia. Enviar, cobrar, excluir e mudar cadastro continuam sempre com você." }), d.regras.map(liaRegra)));
};
