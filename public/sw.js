// Rivl service worker: notifications + opening the app with no signal
const SHELL='rivl-shell-v1',ASSETS='rivl-assets-v1',DATA='rivl-data-v1',LIB='rivl-lib-v1';
const KEEP=[SHELL,ASSETS,DATA,LIB];
// plain map style for when there's no signal (stage lines and dots still draw on top)
const OFFLINE_STYLE={version:8,name:'Rivl offline',glyphs:'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#ECEAE4'}}]};

self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then(c=>c.add('/')).catch(()=>{}));
});
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rivl-')&&!KEEP.includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));

async function trim(name,max){try{const c=await caches.open(name);const keys=await c.keys();for(let i=0;i<keys.length-max;i++)await c.delete(keys[i]);}catch(e){}}
function withTimeout(p,ms){return new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),ms);p.then(v=>{clearTimeout(t);res(v);},e=>{clearTimeout(t);rej(e);});});}
function markOffline(r){const h=new Headers(r.headers);h.set('x-rivl-offline','1');return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});}

// the app itself: try the network (5 s), otherwise open the saved copy
async function page(req){
  try{const r=await withTimeout(fetch(req),5000);if(r&&r.ok){const c=await caches.open(SHELL);c.put('/',r.clone());}return r;}
  catch(e){const c=await caches.match('/',{cacheName:SHELL});if(c)return c;throw e;}
}
// files that never change once built (/assets/...): saved copy first
async function cacheFirst(req,name,max){
  const hit=await caches.match(req,{cacheName:name});if(hit)return hit;
  const r=await fetch(req);if(r&&(r.ok||r.type==='opaque')){const c=await caches.open(name);c.put(req,r.clone());if(max)trim(name,max);}return r;
}
// icons, fonts: show the saved copy, update it in the background
async function staleWhileRevalidate(req,name){
  const hit=await caches.match(req,{cacheName:name});
  const net=fetch(req).then(r=>{if(r&&(r.ok||r.type==='opaque'))caches.open(name).then(c=>c.put(req,r.clone()));return r;}).catch(()=>null);
  return hit||(await net)||Response.error();
}
// Rivl data (stages, leaderboards, courses, feed): network first, saved copy when there's no signal
async function data(req){
  try{const r=await fetch(req);if(r&&r.ok){const c=await caches.open(DATA);c.put(req.url,r.clone());trim(DATA,400);}return r;}
  catch(e){const hit=await caches.match(req.url,{cacheName:DATA,ignoreVary:true});if(hit)return markOffline(hit);throw e;}
}
// map style: real Mapbox style when there's signal, plain background when there isn't (nothing from Mapbox is saved)
async function mapStyle(req){
  try{return await fetch(req);}
  catch(e){return new Response(JSON.stringify(OFFLINE_STYLE),{headers:{'Content-Type':'application/json','x-rivl-offline':'1'}});}
}

self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin===self.location.origin){
    if(req.mode==='navigate'){event.respondWith(page(req));return;}
    if(url.pathname.startsWith('/assets/')){event.respondWith(cacheFirst(req,ASSETS,60));return;}
    if(url.pathname==='/sw.js'||url.pathname.startsWith('/api/')||url.pathname.startsWith('/_vercel/'))return;
    event.respondWith(staleWhileRevalidate(req,SHELL));return;
  }
  if(url.hostname.endsWith('.supabase.co')){
    if(url.pathname.startsWith('/rest/v1/')&&url.pathname.length>9){event.respondWith(data(req));return;}
    if(url.pathname.startsWith('/storage/v1/object/public/')){event.respondWith(staleWhileRevalidate(req,DATA));return;}
    return;
  }
  if(url.hostname==='api.mapbox.com'){
    if(url.pathname.startsWith('/mapbox-gl-js/')){event.respondWith(cacheFirst(req,LIB));return;}
    if(/^\/styles\/v1\/[^/]+\/[^/]+$/.test(url.pathname)){event.respondWith(mapStyle(req));return;}
    return;
  }
  if(url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com'){event.respondWith(staleWhileRevalidate(req,LIB));return;}
});

self.addEventListener('push',event=>{
  let data={};
  try{data=event.data?event.data.json():{};}catch(e){data={title:'GATE',body:event.data?event.data.text():''};}
  event.waitUntil(self.registration.showNotification(data.title||'GATE',{body:data.body||'',icon:'/icon-192.png',badge:'/icon-192.png',data:{url:data.url||'/'},tag:data.tag||undefined}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const url=(event.notification.data&&event.notification.data.url)||'/';
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    for(const c of list){if('focus' in c)return c.focus();}
    if(self.clients.openWindow)return self.clients.openWindow(url);
  }));
});
