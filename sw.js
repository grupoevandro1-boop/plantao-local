const C="nd-v4";
self.addEventListener("install",()=>self.skipWaiting());
// Apaga só o cache antigo do próprio app (cópias de páginas e respostas), nada que a pessoa salvou.
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);
 // Notícias e preços (/api/) nunca são guardados: dado velho não pode parecer atual.
 if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/api/"))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request)))});
