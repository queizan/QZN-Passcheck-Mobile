// Cache ONLY the explicit static application shell. Never cache or upload vault files.
const VERSION='qzn-passcheck-mobile-1.0.1';
const BASE=new URL('./',self.location.href);
const PREFIX='qzn-passcheck-mobile:'+BASE.pathname+':';
const CACHE=PREFIX+VERSION;
const FILES=['./','./index.html','./style.css','./app.js','./vault.js','./storage.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
const ALLOWED=new Set(FILES.map(file=>new URL(file,BASE).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(async cache=>{
    for(const url of ALLOWED){const response=await fetch(new Request(url,{credentials:'omit',cache:'reload',referrerPolicy:'no-referrer'}));if(!response.ok)throw new Error('Static asset unavailable');await cache.put(url,response);}
  }));
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==BASE.origin){event.respondWith(Promise.resolve(Response.error()));return;}
  url.search='';url.hash='';
  if(!ALLOWED.has(url.href)){event.respondWith(Promise.resolve(Response.error()));return;}
  event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(url.href);if(cached)return cached;return fetch(new Request(url.href,{credentials:'omit',referrerPolicy:'no-referrer'}));})());
});
