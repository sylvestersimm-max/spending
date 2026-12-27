// The page: newest when online, saved copy when offline. The reader (lib/): fetched once, then kept.
const C='spending-1',F=['./','parse.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
const L=['tesseract.min.js','worker.min.js','tesseract-core-simd-lstm.wasm.js','eng.traineddata.gz','pdf.min.mjs','pdf.worker.min.mjs'].map(f=>'lib/'+f);
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
addEventListener('activate',e=>e.waitUntil(clients.claim().then(()=>caches.open(C)).then(async c=>{for(const f of L)if(!await c.match(f))await c.add(f).catch(()=>{})})));
addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 const net=()=>fetch(r).then(x=>{if(x.ok){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(r,y)))}return x});
 e.respondWith(r.url.includes('/lib/')?caches.match(r).then(x=>x||net()):net().catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||caches.match('./'))))});
