const C='syair-v3';
const F=['./','index.html','style.css','fonts.css','app.js','data.js','manifest.json','icon.svg'];

self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(C);
  await c.addAll(F);
  try{
    const css=await (await fetch('fonts.css')).text();
    const urls=[...css.matchAll(/url\(([^)]+)\)/g)].map(m=>m[1]);
    if(urls.length) await c.addAll(urls);
  }catch{}
  self.skipWaiting();
})()));

self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k!==C).map(k=>caches.delete(k)));
  await clients.claim();
})()));

self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin) return;

  // Cache-first untuk font lokal yang tidak berubah
  if(url.pathname.includes('/fonts/')){
    e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{
      const cp=res.clone();
      caches.open(C).then(c=>c.put(e.request,cp));
      return res;
    })));
    return;
  }

  // Network-first untuk HTML/CSS/JS/data agar Live Server selalu segar, fallback ke cache saat offline
  e.respondWith((async()=>{
    try{
      const res=await fetch(e.request);
      if(res&&res.ok){
        const cp=res.clone();
        caches.open(C).then(c=>c.put(e.request,cp));
      }
      return res;
    }catch{
      return (await caches.match(e.request))||(await caches.match('index.html'));
    }
  })());
});
