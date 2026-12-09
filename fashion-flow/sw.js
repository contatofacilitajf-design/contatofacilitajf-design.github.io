// Fashion Flow: permite instalar como aplicativo. Sempre busca a versão mais nova na internet.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
