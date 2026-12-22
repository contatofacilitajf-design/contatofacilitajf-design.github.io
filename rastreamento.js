/* Facilita JF: medição de anúncios, sempre com a permissão da pessoa.
   - Enquanto GTM estiver vazio, nada é carregado e o aviso de cookies não aparece.
   - Só as páginas públicas incluem este arquivo. Nunca incluir em /painel/, /portal/, /pagar/, /fotos/
     ou /fotos-pedido/: os endereços delas podem levar nome, telefone ou código de acesso.
   - GA4, Google Ads e Pixel da Meta ficam DENTRO do Tag Manager. Não colar essas tags no HTML (contaria em dobro).
   - Nenhum evento daqui leva nome, telefone, e-mail ou texto digitado. A correspondência automática do Pixel, ligada na conta
     da Meta, pode ler e enviar contatos em código (hash); está na política. Mudou a política? Trocar o número em CHAVE pergunta de novo.
   - Ao mudar este arquivo, trocar também a VERSAO em /sw.js, senão quem já visitou continua com o antigo. */
(function () {
 "use strict";
 var GTM = "GTM-W84N28FF"; // código público do contêiner, no formato GTM-XXXXXXX
 var WHATS = "5532988062217", CHAVE = "fj-cookies-2", ORIGEM = "fj-origem", REVER = 180 * 864e5;
 var ligado = /^GTM-[A-Z0-9]+$/.test(GTM), carregou = false, espera = [], jaIniciou = {};

 function le(caixa, k) { try { return JSON.parse(caixa().getItem(k)); } catch (_) { return null; } }
 function grava(caixa, k, v) { try { caixa().setItem(k, JSON.stringify(v)); } catch (_) { /* navegador sem armazenamento */ } }
 var local = function () { return window.localStorage; }, sessao = function () { return window.sessionStorage; };

 /* ---- de qual campanha a pessoa veio (só o nome da campanha, sem identificador de clique) ---- */
 function limpa(v) { return String(v || "").replace(/[^\wÀ-ÿ .\-]/g, "").trim().slice(0, 60); }
 (function () {
  var u = new URLSearchParams(location.search), o = {};
  var fonte = limpa(u.get("utm_source")) || (u.has("gclid") || u.has("gbraid") || u.has("wbraid") ? "google" : u.has("fbclid") ? "facebook ou instagram" : "");
  if (!fonte) return;
  o["Origem do acesso"] = fonte;
  var meio = limpa(u.get("utm_medium")), camp = limpa(u.get("utm_campaign"));
  if (meio) o["Tipo de acesso"] = meio;
  if (camp) o["Campanha"] = camp;
  grava(sessao, ORIGEM, o);
 })();
 window.FJ_ORIGEM = function () { return le(sessao, ORIGEM) || {}; };

 /* ---- eventos ---- */
 function gtag() { window.dataLayer.push(arguments); }
 function sinais(c) {
  var a = c.anuncios ? "granted" : "denied", m = c.medicao ? "granted" : "denied";
  return { ad_storage: a, ad_user_data: a, ad_personalization: a, analytics_storage: m };
 }
 function carrega(c) {
  if (carregou || !(c.medicao || c.anuncios)) return;
  carregou = true;
  window.dataLayer = window.dataLayer || [];
  gtag("consent", "default", sinais(c));
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtm.js?id=" + GTM;
  document.head.appendChild(s);
  espera.splice(0).forEach(function (e) { window.dataLayer.push(e); });
 }
 function evento(nome, dados) {
  if (!ligado) return;
  var e = Object.assign({ event: nome, event_id: Date.now().toString(36) + Math.random().toString(36).slice(2, 10) }, dados);
  if (carregou) window.dataLayer.push(e);
  else if (!escolha()) espera.push(e); // ainda não respondeu ao aviso: só segue se aceitar nesta página
 }
 /* Chamado pelos formulários só depois que o envio foi confirmado. "painel" = gravado no banco; "email" = só chegou por e-mail. */
 window.FJ_ENVIO = function (tipo, noBanco) {
  try {
   var nome = { pedido: "pedido_concluido", profissional: "cadastro_prestador_concluido" }[tipo];
   if (nome) evento(nome, { recebido_por: noBanco ? "painel" : "email" });
  } catch (_) { /* a medição nunca pode atrapalhar o envio */ }
 };
 document.addEventListener("input", function (ev) {
  var f = ev.target.closest && ev.target.closest("form.formulario"); if (!f) return;
  var qual = location.pathname.indexOf("/pedir") === 0 ? "pedido" : location.pathname.indexOf("/seja-prestador") === 0 ? "cadastro_prestador" : "";
  if (!qual || jaIniciou[qual]) return;
  jaIniciou[qual] = true; evento("form_start", { formulario: qual });
 }, true);
 document.addEventListener("click", function (ev) {
  var a = ev.target.closest && ev.target.closest("a[href]"); if (!a) return;
  if (a.href.indexOf("wa.me/" + WHATS) > -1) evento("whatsapp_click", { pagina: location.pathname });
  if (a.getAttribute("href") === "#cookies") { ev.preventDefault(); abre(true); }
 }, true);

 /* ---- aviso de cookies ---- */
 function escolha() {
  var c = le(local, CHAVE);
  return c && Date.now() - c.quando < REVER ? c : null;
 }
 function decide(c) {
  var antes = escolha();
  c.quando = Date.now(); grava(local, CHAVE, c); fecha();
  if (!c.medicao && !c.anuncios) espera = [];
  var tirou = antes && ((antes.medicao && !c.medicao) || (antes.anuncios && !c.anuncios));
  if (tirou) { apaga(); location.reload(); return; }
  if (carregou) gtag("consent", "update", sinais(c)); else carrega(c);
 }
 function apaga() {
  var casa = location.hostname.replace(/^www\./, "");
  document.cookie.split(";").forEach(function (p) {
   var n = p.split("=")[0].trim(); if (!/^(_ga|_gid|_gcl|_fbp|_fbc)/.test(n)) return;
   ["", "; domain=" + casa, "; domain=." + casa].forEach(function (d) { document.cookie = n + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + d; });
  });
 }
 var aberta = null, vigia = null;
 function fecha() { if (vigia) vigia.disconnect(); var b = aberta; aberta = vigia = null; if (b) b.remove(); }
 /* Ao iniciar, a página pode refazer o próprio conteúdo e levar o aviso junto: se sumir sem resposta, volta. */
 function mostra() {
  if (!document.getElementById("fj-cookies-css")) document.head.appendChild(el("style", { id: "fj-cookies-css", texto: CSS }));
  if (!aberta.isConnected && document.body) document.body.appendChild(aberta);
 }
 function el(t, a, filhos) {
  var e = document.createElement(t); Object.keys(a || {}).forEach(function (k) { if (k === "texto") e.textContent = a[k]; else if (k === "clique") e.onclick = a[k]; else e.setAttribute(k, a[k]); });
  (filhos || []).forEach(function (f) { e.appendChild(f); }); return e;
 }
 var CSS = "#fj-cookies{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147482000;max-width:560px;margin:0 auto;box-sizing:border-box;background:#fff;color:#111A33;border:1px solid #DCE3F2;" +
  "border-radius:16px;padding:16px;font:400 15px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 10px 30px rgba(11,27,63,.25);max-height:80vh;overflow:auto}" +
  "#fj-cookies p{margin:0 0 12px;color:inherit;font-size:15px}#fj-cookies a{color:#1652F0;text-decoration:underline}" +
  "#fj-cookies .b{display:flex;flex-wrap:wrap;gap:8px}#fj-cookies button{flex:1 1 130px;min-height:44px;border-radius:12px;padding:10px 14px;font:700 15px system-ui,sans-serif;cursor:pointer;background:#0B1B3F;color:#fff;border:1px solid #0B1B3F}" +
  "#fj-cookies button.t{background:#fff;color:#0B1B3F}#fj-cookies label{display:flex;gap:10px;align-items:flex-start;margin:0 0 10px;cursor:pointer}#fj-cookies input{width:20px;height:20px;margin:1px 0 0;flex:none}";
 function abre(detalhe) {
  fecha();
  var c = escolha() || {}, caixa = el("div", { id: "fj-cookies", role: "region", "aria-label": "Aviso de cookies" });
  var texto = el("p", { texto: "Podemos usar cookies para saber quais anúncios trazem pedidos e cadastros? O site funciona igual se você recusar. " }, [el("a", { href: "/privacidade/", texto: "Política de privacidade" })]);
  var recusa = el("button", { type: "button", texto: "Recusar", clique: function () { decide({ medicao: false, anuncios: false }); } });
  var aceita = el("button", { type: "button", texto: "Aceitar", clique: function () { decide({ medicao: true, anuncios: true }); } });
  caixa.appendChild(texto);
  if (detalhe) {
   var opcao = function (marcado, t) { var i = el("input", { type: "checkbox" }); i.checked = !!marcado; caixa.appendChild(el("label", {}, [i, el("span", { texto: t })])); return i; };
   var m = opcao(c.medicao, "Medição: contar visitas e formulários (Google Analytics)");
   var a = opcao(c.anuncios, "Anúncios: saber qual anúncio funcionou (Google Ads e Meta)");
   caixa.appendChild(el("div", { class: "b" }, [recusa, el("button", { type: "button", class: "t", texto: "Salvar escolha", clique: function () { decide({ medicao: m.checked, anuncios: a.checked }); } }), aceita]));
  } else caixa.appendChild(el("div", { class: "b" }, [recusa, aceita, el("button", { type: "button", class: "t", texto: "Escolher", clique: function () { abre(true); } })]));
  aberta = caixa; mostra();
  vigia = new MutationObserver(function () { if (aberta && !aberta.isConnected) mostra(); });
  vigia.observe(document, { childList: true, subtree: true });
 }

 if (!ligado) return;
 var c = escolha();
 if (c) carrega(c);
 else if (document.readyState === "complete") abre(false);
 else window.addEventListener("load", function () { if (!escolha()) abre(false); });
})();
