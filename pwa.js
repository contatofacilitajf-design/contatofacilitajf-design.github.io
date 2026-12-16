/* Facilita JF como aplicativo (PWA): registra o service worker, avisa de nova versão e de falta de conexão. */
(function () {
 "use strict";
 if (!("serviceWorker" in navigator)) return;
 var css = ".fj-bar{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;display:flex;gap:12px;align-items:center;justify-content:space-between;" +
  "background:#0B1B3F;color:#fff;border-radius:14px;padding:12px 14px;font:600 14px/1.35 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:560px;margin:0 auto}" +
  ".fj-bar button{border:0;border-radius:10px;padding:9px 14px;font:700 14px system-ui,sans-serif;background:#FDB022;color:#0B1B3F;cursor:pointer;white-space:nowrap}" +
  ".fj-bar.off{background:#B42318}";
 function barra(id, texto, botao, acao, classe) {
  var b = document.getElementById(id);
  if (!b) {
   if (!document.getElementById("fj-css")) { var s = document.createElement("style"); s.id = "fj-css"; s.textContent = css; document.head.appendChild(s); }
   b = document.createElement("div"); b.id = id; b.className = "fj-bar" + (classe ? " " + classe : ""); b.setAttribute("role", "status");
   document.body.appendChild(b);
  }
  b.textContent = "";
  var t = document.createElement("span"); t.textContent = texto; b.appendChild(t);
  if (botao) { var k = document.createElement("button"); k.type = "button"; k.textContent = botao; k.onclick = acao; b.appendChild(k); }
  return b;
 }
 function tira(id) { var b = document.getElementById(id); if (b) b.remove(); }

 window.addEventListener("load", function () {
  navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(function (reg) {
   function avisa(sw) {
    barra("fj-nova", "Nova versão do Facilita JF disponível.", "Atualizar", function () { sw.postMessage("ATUALIZAR"); });
   }
   if (reg.waiting && navigator.serviceWorker.controller) avisa(reg.waiting);
   reg.addEventListener("updatefound", function () {
    var n = reg.installing; if (!n) return;
    n.addEventListener("statechange", function () { if (n.state === "installed" && navigator.serviceWorker.controller) avisa(n); });
   });
   setInterval(function () { reg.update().catch(function () {}); }, 60 * 60 * 1000);
  }).catch(function () {});
  var recarregou = false;
  navigator.serviceWorker.addEventListener("controllerchange", function () { if (recarregou) return; recarregou = true; location.reload(); });
 });

 function conexao() {
  if (navigator.onLine) tira("fj-off");
  else barra("fj-off", "Sem conexão com a internet. Você pode ver as páginas já abertas, mas pedidos e cadastros só são enviados com internet.", null, null, "off");
 }
 window.addEventListener("online", conexao); window.addEventListener("offline", conexao);
 if (document.readyState !== "loading") conexao(); else document.addEventListener("DOMContentLoaded", conexao);
})();
