/* Service worker do site Facilita JF.
   Regras de segurança:
   - Só guarda em cache páginas e arquivos PÚBLICOS do próprio site.
   - Nunca toca em /painel/, /portal/, /pagar/, /pagamento-ok/, /fotos/, /sair/ nem em chamadas ao Supabase,
     ao Mercado Pago ou a qualquer outro servidor: essas vão sempre direto para a internet.
   - Formulários não funcionam sem internet: o envio depende de o servidor confirmar.
   Atualização: cada versão tem um nome de cache novo; a página mostra "Nova versão disponível" e
   só troca quando a pessoa toca em "Atualizar" (ou quando todas as abas fecham). */
const VERSAO = "facilita-2027-01-01-mes-sem-pedido";
const ESTATICO = "estatico-" + VERSAO;
const PAGINAS = "paginas-" + VERSAO;
const PRECACHE_PAGINAS = [
 "/", "/pedir/", "/seja-prestador/", "/prestadores/", "/termos/", "/privacidade/", "/offline.html",
 "/index.txt", "/pedir/index.txt", "/privacidade/index.txt", "/seja-prestador/index.txt", "/termos/index.txt"
];
const PRECACHE_ESTATICOS = [
 "/logo.svg", "/logo-escuro.svg", "/icon.svg", "/manifest.webmanifest", "/pwa.js", "/rastreamento.js", "/servicos.js",
 "/icons/icone-192.png", "/icons/icone-512.png", "/icons/apple-touch-icon.png",
 // Arquivos versionados do build público atual.
 "/_next/static/chunks/255-0e5ac6cd71b0e266.js",
 "/_next/static/chunks/4bd1b696-c023c6e3521b1417.js",
 "/_next/static/chunks/619-ba102abea3e3d0e4.js",
 "/_next/static/chunks/app/page-d9a6ae99b5978b1f.js",
 "/_next/static/chunks/app/pedir/page-dd7d9c755de9fd7d.js",
 "/_next/static/chunks/app/seja-prestador/page-ed0409d9123de70e.js",
 "/_next/static/chunks/app/termos/page-4cbfb76f14a123ba.js",
 "/_next/static/chunks/main-app-c4d59dbeb5513428.js",
 "/_next/static/chunks/polyfills-42372ed130431b0a.js",
 "/_next/static/chunks/webpack-000e7061179c56e4.js",
 "/_next/static/css/3007f73277b1d86b.css",
 "/_next/static/media/60c9b95e8d9e49be-s.p.woff2",
 "/_next/static/media/61d96c4884191721-s.p.woff2",
 "/_next/static/media/6ad0344ed98ac2e9-s.p.woff2",
 "/_next/static/media/b0bb26939bb40fdb-s.p.woff2",
 "/_next/static/media/cb8236635aff3c3e-s.p.woff2"
];
const PRIVADO = /^\/(painel|portal|pagar|pagamento-ok|fotos|sair)(\/|$)/;

self.addEventListener("install", (e) => {
 const guardar = async (nome, urls) => {
  const cache = await caches.open(nome);
  await Promise.all(urls.map(async (url) => {
   try { await cache.add(new Request(url, { cache: "reload" })); }
   catch (_) { /* Um arquivo ausente não deve cancelar todo o pré-cache. */ }
  }));
 };
 e.waitUntil(Promise.all([
  guardar(PAGINAS, PRECACHE_PAGINAS),
  guardar(ESTATICO, PRECACHE_ESTATICOS)
 ]));
});

self.addEventListener("activate", (e) => {
 e.waitUntil((async () => {
  const nomes = await caches.keys();
  await Promise.all(nomes.filter((n) => !n.endsWith(VERSAO)).map((n) => caches.delete(n)));
  if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
  await self.clients.claim();
 })());
});

self.addEventListener("message", (e) => { if (e.data === "ATUALIZAR") self.skipWaiting(); });

self.addEventListener("fetch", (e) => {
 const req = e.request;
 if (req.method !== "GET") return;
 const url = new URL(req.url);
 if (url.origin !== self.location.origin) return;          // APIs e outros sites: sempre direto
 if (PRIVADO.test(url.pathname)) return;                     // áreas com login ou pagamento: sem cache
 if (url.pathname === "/sw.js") return;

 // arquivos com nome versionado (Next.js), fontes e imagens: cache primeiro
 if (url.pathname.startsWith("/_next/static/") || /\.(js|css|webmanifest|woff2?|png|jpg|jpeg|svg|webp|ico)$/.test(url.pathname)) {
  e.respondWith(caches.open(ESTATICO).then(async (c) => {
   const hit = await c.match(req); if (hit) return hit;
   const r = await fetch(req); if (r.ok && r.type === "basic") c.put(req, r.clone()); return r;
  }));
  return;
 }

 // páginas: internet primeiro (sempre a versão mais nova); sem conexão, a cópia guardada ou a tela offline
 if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html") || url.pathname.endsWith(".txt")) {
  e.respondWith((async () => {
   try {
    const pre = e.preloadResponse ? await e.preloadResponse : null;
    const r = pre || await fetch(req);
    if (r.ok && r.type === "basic") { const c = await caches.open(PAGINAS); c.put(req, r.clone()); }
    return r;
   } catch (err) {
    const c = await caches.open(PAGINAS);
    return (await c.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? await c.match("/offline.html") : Response.error());
   }
  })());
 }
});

/* Notificações push: preparado para quando houver servidor de envio (chaves VAPID + função no Supabase).
   Só aparece notificação se a pessoa autorizou no navegador. */
self.addEventListener("push", (e) => {
 let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { corpo: e.data && e.data.text() }; }
 e.waitUntil(self.registration.showNotification(d.titulo || "Facilita JF", {
  body: d.corpo || "", icon: "/icons/icone-192.png", badge: "/icons/icone-192.png", data: { url: d.url || "/" }, lang: "pt-BR"
 }));
});
self.addEventListener("notificationclick", (e) => {
 e.notification.close();
 const alvo = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
 e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
  for (const c of cs) if (c.url === alvo && "focus" in c) return c.focus();
  return self.clients.openWindow(alvo);
 }));
});
