/* Sempre tenta a versão nova; sem internet, abre a última guardada. */
const CACHE='entregas-v30',LEITOR='leitor-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&!k.startsWith('ruas')&&k!==LEITOR).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  /* o leitor de etiquetas é grande e não muda: baixa uma vez só */
  if(new URL(e.request.url).pathname.includes('/leitor/'))return e.respondWith(caches.open(LEITOR).then(k=>k.match(e.request).then(g=>g||fetch(e.request).then(r=>{if(r.ok)e.waitUntil(k.put(e.request,r.clone()));return r}))));
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(CACHE).then(k=>k.put(e.request,c)))}return r.status>=500?caches.match(e.request).then(g=>g||r):r}).catch(()=>caches.match(e.request).then(r=>r||Response.error())));
});
