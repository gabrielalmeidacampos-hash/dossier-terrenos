// Dossier de Terrenos: a app abre sem rede com a última versão guardada neste dispositivo,
// e as imagens de mapa já vistas (ortofotos da DGT e da Câmara, PDM, BUPi) ficam guardadas para usar no campo.
// Os mapas da Câmara e do BUPi vêm sempre do servidor quando há rede (podem mudar); a cópia só serve sem rede.
// As fotografias dos terrenos (cifradas, no repositório dossier-fotos) ficam guardadas depois de vistas, para usar sem rede.
const APP='dossier-app-v1',MAPAS='dossier-mapas-v1',FONTES='dossier-fontes-v1',FOTOS='dossier-fotos-v1',CAMPO='dossier-campo-v1'; // CAMPO: mapas guardados com o botão "Mapas sem rede" (não entram no limite)
const BASE=['./','index.html','app.js','dados.enc','manifest.webmanifest','icons/icon-192.png','lib/leaflet/leaflet.js','lib/leaflet/leaflet.css','lib/leaflet/images/layers.png','lib/leaflet/images/layers-2x.png'];
const MAPA_HOSTS=['geo.dgterritorio.gov.pt','ortos.dgterritorio.gov.pt','cartografia.dgterritorio.gov.pt','sig.cm-pombal.pt','geo.bupi.gov.pt'];
const FRESCOS=['sig.cm-pombal.pt','geo.bupi.gov.pt'];
const FONTE_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];
const MAX_MAPAS=2500,VALIDADE=90*864e5; // até 2500 imagens de mapa (~50 MB); renovadas ao fim de 90 dias quando há rede

self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('dossier-')&&![APP,MAPAS,FONTES,FOTOS,CAMPO].includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));

self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin===location.origin)e.respondWith(rede(e));
  else if(MAPA_HOSTS.includes(u.hostname)&&r.destination==='image')e.respondWith(FRESCOS.includes(u.hostname)?fresco(e):guardado(e,MAPAS,true));
  else if(FONTE_HOSTS.includes(u.hostname))e.respondWith(guardado(e,FONTES,false));
  else if(u.hostname==='raw.githubusercontent.com'&&/\/dossier-fotos\/main\/f\/[0-9a-f]{16}(\.p)?\.enc$/.test(u.pathname))e.respondWith(guardado(e,FOTOS,false)); // cada foto nunca muda (nome único)
});

// Ficheiros da app e dados: primeiro a rede, para ter sempre a versão mais recente.
// Sem rede, ou se a rede demorar mais de 4 segundos, usa-se a cópia guardada.
async function rede(e){
  const r=e.request,c=await caches.open(APP),k=new URL(r.url);k.search='';k.hash='';
  const net=fetch(r,{cache:'no-cache'}).then(x=>x.ok&&x.type==='basic'?c.put(k.href,x.clone()).then(()=>x,()=>x):x);
  e.waitUntil(net.catch(()=>{}));
  try{return await Promise.race([net,new Promise((_,j)=>setTimeout(j,4000))])}
  catch(_){
    const m=await c.match(k.href)||(r.mode==='navigate'?await c.match(new URL('./',location.href).href):undefined);
    if(!m)return net;
    const h=new Headers(m.headers);h.set('x-copia-guardada','1'); // a app avisa que está a mostrar a cópia guardada
    return new Response(m.body,{status:m.status,statusText:m.statusText,headers:h});
  }
}

// Imagens de mapa e letras: primeiro a cópia guardada; se não houver, vai à rede e guarda.
let novos=0;
async function guardado(e,nome,mapa){
  const r=e.request,c=await caches.open(nome),m=await c.match(r.url)||(mapa?await(await caches.open(CAMPO)).match(r.url):undefined);
  if(m&&!(mapa&&Date.now()-(+m.headers.get('x-guardado')||0)>VALIDADE))return m;
  try{
    const x=await fetch(r.url,{mode:'cors',credentials:'omit'});
    if(!x.ok)return m||x;
    const h=new Headers({'content-type':x.headers.get('content-type')||'','x-guardado':String(Date.now())});
    const y=new Response(await x.blob(),{status:200,headers:h});
    e.waitUntil(c.put(r.url,y.clone()).then(()=>{if(mapa&&++novos%100===0)return aparar(c)}).catch(()=>{}));
    return y;
  }catch(err){return m||fetch(r)}
}
// Mapas que podem mudar (Câmara, BUPi): primeiro a rede; sem rede, ou se demorar mais de 4 segundos, a cópia guardada.
async function fresco(e){
  const r=e.request,c=await caches.open(MAPAS);
  const net=fetch(r.url,{mode:'cors',credentials:'omit'}).then(async x=>{
    if(!x.ok)return x;
    const y=new Response(await x.blob(),{status:200,headers:{'content-type':x.headers.get('content-type')||'','x-guardado':String(Date.now())}});
    e.waitUntil(c.put(r.url,y.clone()).then(()=>{if(++novos%100===0)return aparar(c)}).catch(()=>{}));
    return y;
  });
  e.waitUntil(net.catch(()=>{}));
  try{return await Promise.race([net,new Promise((_,j)=>setTimeout(j,4000))])}
  catch(_){const m=await c.match(r.url);return m||net.catch(()=>fetch(r))}
}
async function aparar(c){const ks=await c.keys();for(const k of ks.slice(0,Math.max(0,ks.length-MAX_MAPAS)))await c.delete(k)}
