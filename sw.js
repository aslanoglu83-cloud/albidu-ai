const CACHE_NAME = "albidu-shell-v1";
const BASE_PATH = new URL(self.registration.scope).pathname;
const SHELL = [BASE_PATH,BASE_PATH+"manifest.webmanifest",BASE_PATH+"assets/app-i18n.js",BASE_PATH+"assets/consent-manager.js",BASE_PATH+"assets/albidu-logo.webp",BASE_PATH+"integrations/ui.js"];
self.addEventListener("install",event=>{event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll(SHELL);await self.skipWaiting();})());});
self.addEventListener("activate",event=>{event.waitUntil((async()=>{const names=await caches.keys();await Promise.all(names.filter(name=>name.startsWith("albidu-shell-")&&name!==CACHE_NAME).map(name=>caches.delete(name)));await self.clients.claim();})());});
self.addEventListener("fetch",event=>{
 const request=event.request;if(request.method!=="GET")return;
 const url=new URL(request.url);if(url.origin!==self.location.origin||!url.pathname.startsWith(BASE_PATH))return;
 if(url.search||/\/(api|auth|payments|integrations\/oauth)\b/i.test(url.pathname))return;
 if(request.mode==="navigate"){
  event.respondWith((async()=>{try{const response=await fetch(request);if(response.ok&&response.type==="basic"){const cache=await caches.open(CACHE_NAME);await cache.put(BASE_PATH,response.clone());}return response;}catch{const cached=await caches.match(BASE_PATH);return cached||new Response("AlBiDu AI çevrimdışı. Bağlantı kurulduğunda yeniden deneyin.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}});}})());return;
 }
 if(!SHELL.includes(url.pathname))return;
 event.respondWith((async()=>{
  const cached=await caches.match(request);
  try{
   const response=await fetch(request);
   if(response.ok&&response.type==="basic"){const cache=await caches.open(CACHE_NAME);await cache.put(request,response.clone());}
   return response;
  }catch{
   return cached||new Response("AlBiDu AI çevrimdışı. Bu kaynak önbellekte bulunamadı.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}});
  }
 })());
});
