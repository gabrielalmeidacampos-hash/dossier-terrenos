{
const DIRS=[['n','Norte'],['s','Sul'],['e','Nascente'],['w','Poente']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));


const b64e=o=>{const u=new TextEncoder().encode(JSON.stringify(o));let b='';u.forEach(c=>b+=String.fromCharCode(c));return btoa(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const b64d=s=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
const bin=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
// Links de partilha novos (#v2=): o mesmo conteúdo, comprimido (deflate) para o link ficar mais curto. Ao abrir, descomprime-se
// aqui, sem depender do navegador, porque os telemóveis mais antigos não têm DecompressionStream. Os links #v= já enviados continuam a abrir.
function infla(u,max=2e6){ // RFC 1951; dá erro se os dados estiverem cortados ou estragados
  let p=0,b=0,n=0,fim;const o=[];
  const bits=k=>{while(n<k){if(p>=u.length)throw new Error('cortado');b|=u[p++]<<n;n+=8}const v=b&((1<<k)-1);b>>>=k;n-=k;return v};
  const arv=ls=>{const c=Array(16).fill(0),of=Array(16).fill(0),s=[];for(const l of ls)c[l]++;c[0]=0;for(let i=1;i<16;i++)of[i]=of[i-1]+c[i-1];ls.forEach((l,i)=>{if(l)s[of[l]++]=i});return {c,s}};
  const simb=h=>{let cod=0,pri=0,ix=0;for(let l=1;l<16;l++){cod|=bits(1);const c=h.c[l];if(cod-c<pri)return h.s[ix+cod-pri];ix+=c;pri=(pri+c)<<1;cod<<=1}throw new Error('código')};
  const LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LX=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DX=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  do{fim=bits(1);const tp=bits(2);
    if(tp===0){b=n=0;const l=u[p]|u[p+1]<<8;p+=4;if(!(p+l<=u.length)||o.length+l>max)throw new Error('cortado');for(let i=0;i<l;i++)o.push(u[p++]);continue}
    let H,D;
    if(tp===1){H=arv(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8));D=arv(Array(30).fill(5))}
    else if(tp===2){const nl=bits(5)+257,nd=bits(5)+1,nc=bits(4)+4,cl=Array(19).fill(0),ls=[];
      for(let i=0;i<nc;i++)cl[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][i]]=bits(3);
      const C=arv(cl);while(ls.length<nl+nd){const x=simb(C);if(x<16)ls.push(x);else{if(x===16&&!ls.length)throw new Error('código');const v=x===16?ls[ls.length-1]:0,k=x===16?3+bits(2):x===17?3+bits(3):11+bits(7);for(let i=0;i<k;i++)ls.push(v)}}
      H=arv(ls.slice(0,nl));D=arv(ls.slice(nl,nl+nd))}
    else throw new Error('bloco');
    for(let x;(x=simb(H))!==256;){if(x<256)o.push(x);else{x-=257;if(!(x<29))throw new Error('código');const l=LB[x]+bits(LX[x]),y=simb(D);if(!(y<30))throw new Error('código');const d=DB[y]+bits(DX[y]);if(d>o.length)throw new Error('distância');for(let i=0;i<l;i++)o.push(o[o.length-d])}
      if(o.length>max)throw new Error('grande demais')}
  }while(!fim);
  return Uint8Array.from(o)}
async function linkV(o){ // a parte do link depois do endereço; sem CompressionStream (navegador antigo) sai no formato anterior
  const v1='#v='+b64e(o);if(typeof CompressionStream==='undefined')return v1;
  try{const s=new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('deflate-raw')),v2='#v2='+b64u(new Uint8Array(await new Response(s).arrayBuffer()));
    return v2.length<v1.length?v2:v1}catch(e){return v1}}
let db,ver=null;
// Links de partilha (#v=): os dados vêm de fora, por isso só se aceitam os campos conhecidos, com o tipo certo.
const S_=v=>v==null?'':String(v),N_=v=>{const n=Number(v);return Number.isFinite(n)?n:null};
const PT_=p=>Array.isArray(p)&&N_(p[0])!==null&&N_(p[1])!==null?[N_(p[0]),N_(p[1])]:null;
const RING_=r=>Array.isArray(r)?r.map(PT_).filter(Boolean):[];
const FT_={m:'marco',d:'drone',o:'outra',marco:'marco',drone:'drone',outra:'outra'};
function fRec(x){ // uma fotografia (da lista cifrada ou de um link de partilha): só os campos conhecidos
  if(!x||typeof x!=='object'||!/^[0-9a-f]{16}$/.test(x.id)||!/^[A-Za-z0-9_-]{43}$/.test(x.k))return null;
  const r={id:x.id,k:x.k,t:S_(x.t),tipo:FT_[x.tipo]||'outra'},v=S_(x.v).slice(0,12),tx=S_(x.txt).slice(0,300),d=S_(x.data).slice(0,20),ll=PT_(x.ll);
  if(v)r.v=v;if(tx)r.txt=tx;if(d)r.data=d;if(ll&&Math.abs(ll[0])<=90&&Math.abs(ll[1])<=180)r.ll=ll;
  for(const k of ['pr','alt','dir','w','h'])if(x[k]!=null&&N_(x[k])!==null)r[k]=N_(x[k]);
  if(x.fonte==='gps'||x.fonte==='foto')r.fonte=x.fonte;if(x.em)r.em=S_(x.em).slice(0,30);return r}
function limpa(o){
  if(!o||typeof o!=='object')return null;
  const t={id:'v',nome:S_(o.nome)};
  for(const k of ['freguesia','concelho','distrito','descricao','pdm','acesso','relevo','vegetacao','fogo','notas'])if(o[k]!=null)t[k]=S_(o[k]);
  if(['florestal','agricola','urbano'].includes(o.cat))t.cat=o.cat;
  t.polys=Array.isArray(o.polys)?o.polys.map(RING_).filter(r=>r.length>=3):[];
  const p=PT_(o.ponto);if(p)t.ponto=p;
  if(o.venda&&typeof o.venda==='object'){t.venda={estado:S_(o.venda.estado),obs:S_(o.venda.obs)};const pc=N_(o.venda.preco);if(pc)t.venda.preco=pc}
  t.artigos=(Array.isArray(o.artigos)?o.artigos:[]).filter(x=>x&&typeof x==='object').map((x,i)=>{const r={id:'a'+i};
    for(const k of ['tipo','numero','seccao','freguesia','local','desc','ano','vpt','area','parte','n','s','e','w'])if(x[k]!=null)r[k]=S_(x[k]);
    if(x.bupi&&typeof x.bupi==='object'){const an=RING_(x.bupi.anel);if(an.length>=3)r.bupi={proc:S_(x.bupi.proc).replace(/\D/g,''),area:N_(x.bupi.area)||0,anel:an}}
    return r});
  if(o.semViz)t.semViz=1;
  if(Array.isArray(o.ocultar))t.ocultar=o.ocultar.filter(k=>typeof k==='string');
  if(Array.isArray(o.fotos))t.fotos=o.fotos.slice(0,20).map(a=>Array.isArray(a)?fRec({id:a[0],k:a[1],t:'v',tipo:a[2],v:a[3],txt:a[4],data:a[5],ll:a.length>=8?[a[6],a[7]]:null}):null).filter(Boolean);
  return t;
}
let linkMau=false; // link de partilha cortado ou estragado
const LV=/^#v2?=/.exec(location.hash);
if(LV){const h=location.hash.slice(LV[0].length);try{ver=limpa(LV[0]==='#v='?b64d(h):JSON.parse(new TextDecoder().decode(infla(bin(h)))))}catch(e){ver=null}linkMau=!ver}
if(ver){db={terrenos:[ver]};document.body.classList.add('ver')}
if(!db)db={terrenos:[]};
let msg='A carregar os terrenos…';
// A chave do dossier só está na memória (chaveMem) depois do PIN ou da impressão digital: ver "segurança", mais abaixo.
const KK='dossierTerrenos.chave'; // versão anterior: chave guardada sem PIN (só serve para passar a PIN)
let LINK=null; // link-chave aberto agora: #p= (chave cifrada com uma palavra-passe) ou #k= (chave às claras, links antigos)
if(/^#[kp]=/.test(location.hash)){LINK={t:location.hash[1],s:location.hash.slice(3)};history.replaceState(null,'',location.pathname)}
let chaveMem=null,envP=null,faltaD=false; // faltaD: não foi possível descarregar o dossier (sem rede)
// dados.enc descarrega-se enquanto a pessoa escreve o PIN; a chave só fica confirmada se o conseguir decifrar
const baixar=()=>envP||(envP=(async()=>{try{const r=await fetch('dados.enc',{cache:'no-cache'});if(!r.ok)throw new Error('HTTP '+r.status);
  const f=await r.json();if(!f||typeof f.iv!=='string'||typeof f.ct!=='string')throw new Error('formato');return {f,copia:!!r.headers.get('x-copia-guardada')}}catch(e){return {erro:'rede'}}})());
async function provaChave(k){let e=await baixar();envP=null;if(e.erro){e=await baixar();envP=null}if(e.erro)return e; // falhou antes (enquanto se escrevia o PIN)? tenta mais uma vez
  try{const key=await crypto.subtle.importKey('raw',bin(k),'AES-GCM',false,['decrypt']);
    return {d:JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bin(e.f.iv)},key,bin(e.f.ct)))),copia:e.copia}}
  catch(x){return {erro:'chave'}}}
const msgRede=()=>navigator.onLine===false?'Sem ligação à internet: não foi possível descarregar os terrenos. Tente de novo quando tiver rede.':'Não foi possível descarregar os terrenos agora. Tente de novo daqui a pouco.';
function usaD(x){const d=x.d;db={terrenos:Array.isArray(d.terrenos)?d.terrenos:[]};fotosK=(d.fotos&&Array.isArray(d.fotos.chaves)?d.fotos.chaves:[]).filter(c=>c&&/^[\w-]{1,20}$/.test(c.id)&&/^[A-Za-z0-9_-]{43}$/.test(c.k));
  msg='Ainda não há terrenos.';if(!db.terrenos.some(t=>t.id===selId))selId=db.terrenos[0]?.id||null;aplicaAtual();
  if(x.copia)aviso25=true; // sem rede, o aviso sobre a imagem de 2025 não faz sentido
  if(x.copia||navigator.onLine===false)toast('Sem rede: está a ver a última versão guardada neste dispositivo.',6000)}
async function carregar(){ // volta a descarregar o dossier (verificar atualizações, ou quando volta a rede)
  if(!chaveMem)return false;const x=await provaChave(chaveMem);
  if(x.erro){faltaD=x.erro==='rede';msg=faltaD?msgRede():'A chave deste aparelho já não abre o dossier: abra o link-chave novo.';return false}
  faltaD=false;usaD(x);return true}
async function deNovo(){if(await carregar()){aplicar();fotosCarregar()}else render()}

let selId=db.terrenos[0]?.id||null, q='', vista=ver?'t':'l';
function aplicar(){document.body.classList.toggle('vl',vista==='l');render();map.invalidateSize();draw(true);scrollTo(0,0);$('side').scrollTop=0}
function abrir(id){selId=id;if(vista!=='t')history.pushState({t:1},'');vista='t';aplicar()}
let rzT;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if(!pr){map.invalidateSize();if(vista==='l'&&gpsW===null)draw(true)}},300)});
addEventListener('popstate',()=>{if(!$('quadro').hidden||!$('fotoV').hidden)return;if(vista==='t'&&!ver){vista='l';aplicar()}}); // com uma janela aberta, voltar atrás só a fecha
const cur=()=>db.terrenos.find(t=>t.id===selId);
const centro=t=>t.polys.length?(c=>[c.lat,c.lng])(L.latLngBounds(t.polys.flat()).getCenter()):t.ponto||null;
const CATS={florestal:['Pinhal / florestal','#7bc96f'],agricola:['Cultura / agrícola','#f4d35e'],urbano:['Urbano / casa','#c77dff']};
const cat=t=>t.cat||(t.artigos.some(a=>/urbano/i.test(a.tipo))?'urbano':/pinhal|eucal|mato|florest/i.test(t.nome+' '+t.artigos.map(a=>a.desc||'').join(' '))?'florestal':'agricola');
// trajeto de carro até ao terreno: Google Maps (direções a partir de onde a pessoa está) e Waze (navegação)
const navU=c=>{const ll=`${c[0].toFixed(6)},${c[1].toFixed(6)}`;return {gm:`https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=driving`,wz:`https://waze.com/ul?ll=${ll}&navigate=yes`}};
// contorno do terreno em miniatura, desenhado a partir do próprio polígono (norte para cima)
const ALF='<path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.4"/>';
function silh(t,cor,l=44){
  const ps=t.polys.filter(p=>p.length>2),pts=ps.flat();
  if(!pts.length)return `<svg class="silh" width="${l}" height="${l}" viewBox="-10 -10 44 44" fill="none" stroke="${cor}" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true">${ALF}</svg>`;
  const k=Math.cos(pts[0][0]*Math.PI/180),X=pts.map(p=>p[1]*k),Y=pts.map(p=>-p[0]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),m=l*.13,e=(l-2*m)/(Math.max(x1-x0,y1-y0)||1);
  const f=p=>((p[1]*k-(x0+x1)/2)*e+l/2).toFixed(1)+' '+((-p[0]-(y0+y1)/2)*e+l/2).toFixed(1);
  return `<svg class="silh" width="${l}" height="${l}" viewBox="0 0 ${l} ${l}" aria-hidden="true"><path d="${ps.map(p=>'M'+p.map(f).join('L')+'Z').join('')}" fill="${cor}" fill-opacity=".32" stroke="${cor}" stroke-width="2" stroke-linejoin="round"/></svg>`}
const ico=(d,l=20)=>`<svg class="ico" viewBox="0 0 24 24" width="${l}" height="${l}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={quadro:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 10v10"/>',atz:'<path d="M20 11a8 8 0 0 0-14.3-4L3 9.5M4 13a8 8 0 0 0 14.3 4l2.7-2.5"/><path d="M3 4.5v5h5M21 19.5v-5h-5"/>',campo:'<path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',seg:'<path d="M12 3 5 6v5.5c0 4.5 3 7.800 7 9.5 4-1.700 7-5 7-9.5V6z"/><path d="m9 12 2.200 2.200L15.200 10"/>',
 pdm:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5M3 17l9 5 9-5"/>',registo:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',valor:'<path d="M17.5 6.5A7 7 0 1 0 17.5 17.5M4 10.5h9M4 13.5h8"/>',acesso:'<path d="M8 3 4 21M16 3l4 18M12 4v3M12 10.5v3M12 17v3"/>',relevo:'<path d="m2.5 19 6.5-11 4 6.5 2.5-4L21.5 19z"/>',vegetacao:'<path d="m12 2.5 5 7h-2.5L19 16h-6v5h-2v-5H5l4.5-6.5H7z"/>',fogo:'<path d="M12 3c.5 4 5.5 5.800 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.300-4 2.5-5 .2 1.700.9 2.600 1.800 3C10.400 8.800 10.600 5.5 12 3z"/>'};
const nArtT=n=>n+(n===1?' artigo':' artigos');
const PIN='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z" fill="#d7263d"/><circle cx="12" cy="9" r="2.6" fill="#fff"/></svg>';
const navF=t=>{const c=centro(t);if(!c||ver&&(t.ocultar||[]).includes('chegar'))return '';const u=navU(c);return `<div class="row navf"><a class="btn" href="${esc(u.gm)}" target="_blank" rel="noopener">${PIN} Ir de carro: Google Maps</a><a class="btn" href="${esc(u.wz)}" target="_blank" rel="noopener">Waze</a></div>`};
const fmtEur=v=>Number(v).toLocaleString('pt-PT',{maximumFractionDigits:0})+' €';
const vendaTxt=t=>{const v=t.venda;if(!v||!v.estado)return '';let s=v.estado;if(v.preco)s+=' · '+fmtEur(v.preco);const a=area(t.polys);if(v.preco&&a)s+=` (${(v.preco/a).toLocaleString('pt-PT',{maximumFractionDigits:2})} €/m²)`;return s};
let fc='';
const sem=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const textoT=t=>t._q||(t._q=sem([t.nome,t.freguesia,t.concelho,t.notas,t.pdm,...t.artigos.flatMap(a=>[a.tipo,a.numero,a.local,a.desc,a.n,a.s,a.e,a.w])].filter(Boolean).join(' ')));
const OPC=[['mapa','Mapa de pormenor (satélite)'],['medidas','Vértices e medidas no mapa'],['loc','Mapa de localização'],['bupi','Limite BUPi'],['pdm','Enquadramento no PDM'],['acesso','Acessos'],['relevo','Relevo'],['vegetacao','Árvores / vegetação'],['fogo','Risco de incêndio'],['venda','Preço / estado de venda'],['artigos','Artigos matriciais'],['vpt','Valor patrimonial (VPT)'],['viz','Nomes dos vizinhos'],['vert','Tabelas de vértices e lados'],['chegar','Coordenadas / como chegar'],['fotos','Fotografias'],['notas','Notas']];
const ESSENC=['mapa','medidas','loc','pdm','acesso','artigos','fotos'];
const KO='dossierTerrenos.pdfOff';
const offG=()=>{try{const v=JSON.parse(localStorage.getItem(KO));if(Array.isArray(v))return [...new Set([...v,'notas'])]}catch(e){}return ['notas']}; // as notas nunca ficam marcadas de um terreno para o outro
const temOpc=(t,k)=>({mapa:t.polys.length||t.ponto,medidas:t.polys.length,loc:t.polys.length||t.ponto,bupi:t.artigos.some(a=>a.bupi),pdm:t.pdm,acesso:t.acesso,relevo:t.relevo,vegetacao:t.vegetacao,fogo:t.fogo,venda:t.venda&&t.venda.estado,artigos:t.artigos.length,vpt:t.artigos.some(a=>a.vpt),viz:t.artigos.some(a=>DIRS.some(([d])=>a[d])),vert:t.polys.length,chegar:t.polys.length,fotos:fotosDe(t).length,notas:t.notas})[k];

const map=L.map('map',{zoomControl:true}).setView([39.6,-8.1],7);
const ESRI_SAT='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const sat=L.tileLayer(ESRI_SAT,{maxZoom:21,maxNativeZoom:19,attribution:'Imagem © Esri, Maxar, Earthstar'});
const ruas=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:20,maxNativeZoom:19,attribution:'© OpenStreetMap'});
const nomes=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:19}).addTo(map);
// PDM de Pombal (ArcGIS Server do Município), pedido como imagens por mosaico
const Esri=L.TileLayer.extend({getTileUrl(c){const s=this.getTileSize(),z=c.z,P=p=>L.CRS.EPSG3857.project(map.unproject(p,z)),
  a=P(L.point(c.x*s.x,(c.y+1)*s.y)),b=P(L.point((c.x+1)*s.x,c.y*s.y));
  return `${this._url}/export?bbox=${a.x},${a.y},${b.x},${b.y}&bboxSR=3857&imageSR=3857&size=${s.x},${s.y}&format=${this.options.fmt||'png32&transparent=true'}&dpi=96&f=image`}});
const PDM='https://sig.cm-pombal.pt/arcgis/rest/services/PDM2014/';
// Ortofotomapa 2023 do Município de Pombal (fora do concelho vê-se a imagem Esri por baixo)
const ORTO='https://sig.cm-pombal.pt/arcgis/rest/services/Cartografia/Ortos2023/MapServer';
const ortoGrupo=()=>{const e=L.tileLayer(ESRI_SAT,{maxZoom:21,maxNativeZoom:19,attribution:'Imagem © Esri, Maxar, Earthstar'}),o=new Esri(ORTO,{maxZoom:21,minZoom:15,maxNativeZoom:19,fmt:'jpg&compressionQuality=80',bounds:[[39.80,-8.88],[40.03,-8.46]],attribution:'Ortofotomapa 2023 © Município de Pombal'});return {g:L.layerGroup([e,o]),e,o}};
const orto=ortoGrupo().g;
// Ortofotomapas nacionais da DGT (WMS)
const dgt=(url,layer,attr,o={})=>L.tileLayer.wms(url,{layers:layer,format:'image/jpeg',version:'1.3.0',maxZoom:21,maxNativeZoom:o.nz||19,attribution:attr+' © DGT'});
// O servidor da ortofoto de 2025 falha às vezes. Cada quadrado que não chega (erro ou demora) vem da imagem de 2023 da DGT e,
// se essa também falhar, da Esri. Depois de falhas seguidas espera-se menos tempo pelo de 2025; não se deixa de o pedir,
// porque pode estar guardado neste aparelho.
const U25='https://geo.dgterritorio.gov.pt/wms/ortos2025/service',L25='Ortos2025-RGB',U23='https://ortos.dgterritorio.gov.pt/wms/ortosat2023',L23='ortoSat2023-CorVerdadeira';
const url23=u=>u.replace(U25,U23).replace(L25,L23);
let falhas25=0,aviso25=false;
const Orto25=L.TileLayer.WMS.extend({createTile(c,done){
  const im=document.createElement('img');im.alt='';const u=this.getTileUrl(c),us=[u,url23(u),L.Util.template(ESRI_SAT,c)];let i=0,to=0;
  const vai=()=>{clearTimeout(to);if(i<us.length-1)to=setTimeout(falha,i?8000:falhas25>=3?1500:8000);im.src=us[i]};
  const falha=()=>{clearTimeout(to);if(!i)falhas25++;if(++i<us.length)vai();else{im.onload=im.onerror=null;done(new Error('imagem'),im)}};
  im.onerror=falha;im.onload=()=>{clearTimeout(to);im.onload=im.onerror=null;if(!i)falhas25=0;else this._reserva(i);done(null,im)};
  im._para=()=>{clearTimeout(to);im.onload=im.onerror=null}; // o mapa já não precisa deste quadrado
  vai();return im},
  _reserva(i){const m=this._map,k=i===1?'OrtoSat 2023 © DGT':'Imagem © Esri, Maxar, Earthstar';this._res=this._res||new Set();
    if(m&&m.attributionControl&&!this._res.has(k)){this._res.add(k);m.attributionControl.addAttribution(k)}
    if(!aviso25&&m===map&&(ver||aberta)&&navigator.onLine!==false){aviso25=true;toast('A imagem aérea de 2025 não está a responder: nas zonas em falta vê-se outra imagem.',6000)}},
  onRemove(m){if(this._res&&m.attributionControl)this._res.forEach(k=>m.attributionControl.removeAttribution(k));this._res=null;L.TileLayer.WMS.prototype.onRemove.call(this,m)}});
const D25=()=>{const l=new Orto25(U25,{layers:L25,format:'image/jpeg',version:'1.3.0',maxZoom:21,maxNativeZoom:19,attribution:'Ortofotomapa 2025 © DGT'});l.on('tileunload',e=>e.tile._para&&e.tile._para());return l};
const dgt25=D25().addTo(map);
// Imagens de outros anos: ortofotos da Câmara e arquivo histórico da Esri (Wayback)
const CMB='https://sig.cm-pombal.pt/arcgis/rest/services/Cartografia/';
const WB=[["2026-12-17",12718],["2025-12-18",13192],["2024-12-12",16453],["2023-12-07",56102],["2022-12-14",45134],["2021-12-21",26120],["2020-12-16",29260],["2019-12-12",4756],["2018-12-14",23448],["2017-11-16",25521],["2016-12-20",18966],["2015-12-16",28163],["2014-12-30",5844]];
const PBB=[[39.80,-8.88],[40.03,-8.46]];
const ANOS=[
 ['d2023','DGT 2023 (satélite)',()=>dgt('https://ortos.dgterritorio.gov.pt/wms/ortosat2023','ortoSat2023-CorVerdadeira','OrtoSat 2023')],
 ['d2023f','DGT 2023 infravermelho',()=>dgt('https://ortos.dgterritorio.gov.pt/wms/ortosat2023','ortoSat2023-FalsaCor','OrtoSat 2023 falsa cor')],
 ['d2021','DGT 2021',()=>dgt('https://cartografia.dgterritorio.gov.pt/wms/ortos2021','Ortos2021-RGB','Ortofotomapa 2021',{nz:18})],
 ['d2021i','DGT 2021 infravermelho',()=>dgt('https://cartografia.dgterritorio.gov.pt/wms/ortos2021','Ortos2021-IRG','Ortofotomapa 2021 IRG',{nz:18})],
 ['d2018','DGT 2018',()=>dgt('https://cartografia.dgterritorio.gov.pt/wms/ortos2018','Ortos2018-RGB','Ortofotomapa 2018')],
 ['d2004','DGT 2004-2006',()=>dgt('https://cartografia.dgterritorio.gov.pt/wms/ortos2004-2006','Ortos2004-2006-RGB','Ortofotomapa 2004-2006',{nz:18})],
 ['d1995','DGT 1995 infravermelho',()=>dgt('https://cartografia.dgterritorio.gov.pt/wms/ortos1995','Ortos1995-FalsaCor','Ortofotomapa 1995',{nz:17})],['c2018','Câmara 2018',()=>new Esri(CMB+'ortos18/MapServer',{maxZoom:21,minZoom:16,maxNativeZoom:19,fmt:'jpg&compressionQuality=80',bounds:PBB,attribution:'Ortofotomapa 2018 © Município de Pombal'})],
 ['c2015','Câmara 2015',()=>new Esri(CMB+'Ortos2015Pombal/MapServer',{maxZoom:21,minZoom:12,maxNativeZoom:19,fmt:'jpg&compressionQuality=80',bounds:PBB,attribution:'Ortofotomapa 2015 © Município de Pombal'})],
 ['c1999','Câmara 1999',()=>new Esri(CMB+'Ortos1999/MapServer',{maxZoom:21,minZoom:12,maxNativeZoom:19,fmt:'jpg&compressionQuality=80',bounds:PBB,attribution:'Ortofotomapa 1999 © Município de Pombal'})],
 ...WB.map(([d,id])=>['w'+id,'Esri '+d.slice(0,7),()=>L.tileLayer(`https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${id}/{z}/{y}/{x}`,{maxZoom:21,maxNativeZoom:19,attribution:'Imagem Esri World Imagery (Wayback '+d+')'})])];
let anoL=null;
const lidarG=()=>{const g=L.layerGroup(db.terrenos.filter(t=>t.lidar).map(t=>L.imageOverlay(t.lidar.img,t.lidar.b,{attribution:'Relevo: LiDAR DGT 2024'})));g.setOpacity=o=>g.eachLayer(l=>l.setOpacity(o));return g};
const anoC=L.control({position:'topright'});anoC.onAdd=()=>{const d=L.DomUtil.create('div','anoc');L.DomEvent.disableClickPropagation(d);
  d.innerHTML=`<select id="selAno" aria-label="Imagem de outro ano"><option value="">Imagem de 2025</option>${ver?'':'<optgroup label="Relevo"><option value="lidar">Relevo LiDAR 2024 (curvas)</option></optgroup>'}<optgroup label="DGT (nacional)">${ANOS.filter(a=>a[0][0]==='d').map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</optgroup><optgroup label="Ortofotos da Câmara">${ANOS.filter(a=>a[0][0]==='c').map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</optgroup><optgroup label="Arquivo Esri (fim de cada ano)">${ANOS.filter(a=>a[0][0]==='w').map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</optgroup></select><input id="opAno" type="range" min="0" max="100" value="100" aria-label="Transparência da imagem antiga" hidden>`;
  d.querySelector('select').onchange=e=>{if(anoL){map.removeLayer(anoL);anoL=null}const a=e.target.value==='lidar'?['lidar','',lidarG]:ANOS.find(x=>x[0]===e.target.value);const r=d.querySelector('input');r.hidden=!a;if(a){anoL=a[2]();anoL.setOpacity(r.value/100);anoL.addTo(map);if(e.target.value==='lidar'&&!db.terrenos.some(t=>t.lidar))toast('Ainda não há relevo LiDAR para estes terrenos.');if(e.target.value==='c2018'&&map.getZoom()<16)toast('Aproxime o mapa para ver a imagem de 2018.')}draw()};
  d.querySelector('input').oninput=e=>{if(anoL)anoL.setOpacity(e.target.value/100)};
  return d};
const pdm=(n,o=.6)=>new Esri(PDM+n+'/MapServer',{opacity:o,maxZoom:20,minZoom:11,attribution:'PDM © Município de Pombal'});
L.control.layers({'Ortofoto DGT 2025':dgt25,'Ortofoto Câmara 2023':orto,'Satélite Esri':sat,'Mapa':ruas},{'Nomes de locais':nomes,
  'PDM Pombal: ordenamento (classes de solo)':pdm('PO_ClassificacaoSolo'),
  'PDM Pombal: RAN':pdm('PG_RAN'),
  'PDM Pombal: REN':pdm('PG_REN'),
  'PDM Pombal: condicionantes gerais':pdm('PG_CondicionantesGerais',.8),
  'Perigosidade de incêndio rural (atual)':new Esri('https://sig.cm-pombal.pt/arcgis/rest/services/GTF/Perig_estrutural/MapServer',{opacity:.55,maxZoom:21,minZoom:11,attribution:'© Município de Pombal'}),
  'BUPi: prédios registados (Mapa Público, atual)':new Esri('https://geo.bupi.gov.pt/gisbupi/rest/services/opendata/RGG_Query/MapServer',{opacity:.7,maxZoom:21,minZoom:14,attribution:'BUPi (Mapa Público)'}),
  'Faixas de gestão de combustível':new Esri('https://sig.cm-pombal.pt/arcgis/rest/services/PMDFCI/FGC_POMBAL_PMDFCI/MapServer',{opacity:.6,maxZoom:21,minZoom:11,attribution:'© Município de Pombal'})},{collapsed:true}).addTo(map);
anoC.addTo(map);
L.control.scale({imperial:false}).addTo(map);
const layer=L.featureGroup().addTo(map);

const ringArea=p=>{if(p.length<3)return 0;const R=6378137,d=Math.PI/180;let a=0;for(let i=0;i<p.length;i++){const[la1,ln1]=p[i],[la2,ln2]=p[(i+1)%p.length];a+=(ln2-ln1)*d*(2+Math.sin(la1*d)+Math.sin(la2*d))}return Math.abs(a*R*R/2)};
const area=polys=>polys.reduce((s,p)=>s+ringArea(p),0);
const fmtA=m=>(m=Number(m)||0)>=10000?`${(m/10000).toLocaleString('pt-PT',{maximumFractionDigits:2})} ha`:`${m.toLocaleString('pt-PT',{maximumFractionDigits:1})} m²`;
const num=v=>parseFloat(String(v||'').replace(/\s/g,'').replace(',','.'))||0;
const areaReg=t=>t.artigos.reduce((s,a)=>s+num(a.area),0);
function vizinhos(t){
  const o={};for(const[k]of DIRS)o[k]=[...new Set(t.artigos.map(a=>(a[k]||'').trim()).filter(Boolean))];return o;
}

const legC=L.control({position:'bottomleft'});legC.onAdd=()=>{const d=L.DomUtil.create('div','mleg');L.DomEvent.disableClickPropagation(d);return d};legC.addTo(map);
const SW=(c,dash,txt)=>`<div><svg width="26" height="10"><line x1="1" y1="5" x2="25" y2="5" stroke="${c}" stroke-width="3" ${dash?'stroke-dasharray="5 4"':''}/></svg>${txt}</div>`;
function legenda(){const el=legC.getContainer();if(!el)return;const t=vista==='t'&&cur();let h='';
  if(t){h+=SW('#ff6f59',0,'Terreno');if(t.artigos.some(a=>a.bupi))h+=SW('#ffd166',1,'Limite no BUPi');}
  else h=Object.values(CATS).map(([n,c])=>SW(c,0,n)).join('');
  el.innerHTML=h;el.style.display=h?'':'none'}
function draw(fit){legenda();if(fit)gpsSeg=false;
  layer.clearLayers();const polyOf=[];
  for(const t of db.terrenos){
    if(vista==='l'&&fc&&(fc==='venda'?!(t.venda&&/venda/i.test(t.venda.estado||'')):cat(t)!==fc))continue;
    const sel=vista==='t'&&t.id===selId;
    for(const p of t.polys){
      const pg=L.polygon(p,{color:sel?'#ff6f59':CATS[cat(t)][1],weight:sel?3:2,fillOpacity:sel?(anoL?0:.25):vista==='l'?.35:.12}).addTo(layer);
      if(sel)polyOf.push(pg);
      pg.on('click',()=>{if(!rg)abrir(t.id)});
      pg.bindTooltip(esc(t.nome),{sticky:true});
    }
    if(t.ponto&&!t.polys.length){const mk=L.circleMarker(t.ponto,{radius:sel?10:7,color:sel?'#ff6f59':'#e6f5c8',weight:3,fillOpacity:.35}).addTo(layer);mk.on('click',()=>{if(!rg)abrir(t.id)});mk.bindTooltip(esc(t.nome));if(sel&&!pr)L.tooltip({permanent:true,direction:'top',offset:[0,-10],className:'lbl nm'}).setLatLng(t.ponto).setContent(esc(t.nome)).addTo(layer)}
    if(sel)for(const a of t.artigos)if(a.bupi)L.polygon(a.bupi.anel,{color:'#ffd166',weight:2,dashArray:'6 6',fill:false,interactive:false}).addTo(layer);
    if(sel&&!pr)for(const r of fotosDe(t))if(r.ll){const mk=L.marker(r.ll,{icon:L.divIcon({className:'fmk',html:fIco(r),iconSize:[28,28],iconAnchor:[14,14]}),keyboard:false,title:fTit(r)}).addTo(layer);mk.on('click',()=>{if(!rg)abreFoto(t,r.id)})}
    if(sel&&t.polys.length){
      const b=L.latLngBounds(t.polys.flat());
      if(!pr)L.tooltip({permanent:true,direction:'center',className:'lbl nm'}).setLatLng(b.getCenter()).setContent(esc(t.nome)).addTo(layer);
      const v=vizinhos(t),c=b.getCenter(),pos={n:[b.getNorth(),c.lng,'top'],s:[b.getSouth(),c.lng,'bottom'],e:[c.lat,b.getEast(),'right'],w:[c.lat,b.getWest(),'left']};
      if(!(t.semViz||pr&&!pr.viz))for(const[k,nm]of DIRS)if(v[k].length){
        const[la,ln,d]=pos[k];
        L.tooltip({permanent:true,direction:d,offset:{top:[0,-8],bottom:[0,8],right:[8,0],left:[-8,0]}[d],className:'lbl'}).setLatLng([la,ln]).setContent(`${nm}:${'ew'.includes(k)?'<br>':' '}${v[k].map(esc).join(', ')}`).addTo(layer);
      }
    }
  }
  if(fit){const t=vista==='t'&&cur();if(t&&t.polys.length)map.fitBounds(L.latLngBounds(t.polys.flat()),{padding:[pr?110:Math.min(150,map.getSize().x/3),pr?40:50],maxZoom:20});else if(t&&t.ponto)map.setView(t.ponto,18);else{const ps=[];layer.eachLayer(l=>{if(l instanceof L.Polygon)ps.push(l.getBounds())});const bb=ps.reduce((b,x)=>b?b.extend(x):L.latLngBounds(x.getSouthWest(),x.getNorthEast()),null);if(bb)map.fitBounds(bb,{padding:[30,30]});else if(layer.getLayers().length)map.fitBounds(layer.getBounds(),{padding:[40,40],maxZoom:17})}}
  gpsInfo();
}

// só a lista de terrenos: ao escrever na pesquisa muda-se apenas isto, sem mexer na caixa (o teclado não se fecha)
function listaH(){
  const lista=db.terrenos.filter(t=>(!q||textoT(t).includes(sem(q)))&&(!fc||(fc==='venda'?t.venda&&/venda/i.test(t.venda.estado||''):cat(t)===fc)));
  return lista.map(x=>`<button class="item" data-id="${esc(x.id)}">${silh(x,`var(--c-${cat(x)})`)}<span class="itx"><strong>${esc(x.nome||'Sem nome')}</strong><small>${esc([...new Set([x.freguesia,x.concelho].filter(Boolean))].join(', '))} · ${nArtT(x.artigos.length)}</small>${vendaTxt(x)?`<span class="badge">${esc(vendaTxt(x).split(' (')[0])}</span>`:''}</span><span class="iar">${x.polys.length?fmtA(area(x.polys)):x.ponto?'só localização':'sem polígono'}</span></button>`).join('')||`<p class="hint">${esc(db.terrenos.length?(q?`Nenhum terreno corresponde a "${q}"${fc?' neste filtro':''}.`:'Nenhum terreno neste filtro.'):msg)}</p>${faltaD&&chaveMem?'<button id="bDeNovo" type="button">Tentar de novo</button>':''}`}
function listaLiga(){
  $('lst').querySelectorAll('.item').forEach(b=>b.onclick=()=>abrir(b.dataset.id));
  if($('bDeNovo'))$('bDeNovo').onclick=e=>{e.target.disabled=true;e.target.textContent='A descarregar…';deNovo()}}
function render(){
  const s=document.getElementById('side');
  const tot=db.terrenos.reduce((a,t)=>a+area(t.polys),0);
  const nArt=totaisA().n;
  const t=cur();
  if(vista==='t'&&t){
    s.innerHTML=`${ver?'':`<div class="row" style="margin-top:0"><button id="bVolt">← Todos os terrenos</button>${db.terrenos.length>1?`<select id="selT" aria-label="Escolher terreno" style="flex:1;width:auto">${db.terrenos.map(x=>`<option value="${esc(x.id)}"${x.id===selId?' selected':''}>${esc(x.nome)}</option>`).join('')}</select>`:''}</div>`}
    <div id="det">${ficha(t)}</div>`;
    if(!ver){$('bVolt').onclick=()=>history.back();if($('selT'))$('selT').onchange=e=>{selId=e.target.value;aplicar()}}
    bindFicha(t);return;
  }
  s.innerHTML=`
  <div class="tot"><div><b>${db.terrenos.length}</b><span>terrenos</span></div><div><b>${fmtA(tot)}</b><span>área desenhada</span></div><div><b>${nArt}</b><span>artigos</span></div></div>
  ${db.terrenos.length?`<div class="row lbt"><button id="bQuadro" type="button">${ico(IC.quadro)}Quadro-resumo e Excel</button><button id="bAtz" type="button">${ico(IC.atz)}Verificar atualizações</button><button id="bCampo" type="button">${ico(IC.campo)}Mapas sem rede</button>${chaveMem?'<button id="bSeg" type="button">'+ico(IC.seg)+'Segurança</button>':''}</div>${atualG().quando?`<p class="hint lbh">Última verificação do BUPi e do PDM: ${dataPT(atualG().quando)}</p>`:''}`:''}
  <input id="q" placeholder="Procurar por nome, artigo, vizinho…" value="${esc(q)}" aria-label="Procurar">
  <div class="chips">${[['','Todos'],...Object.entries(CATS).map(([k,[n]])=>[k,n.split(' /')[0]]),...(db.terrenos.some(t=>t.venda&&t.venda.estado)?[['venda','À venda']]:[])].map(([k,n])=>`<button data-f="${k}" class="${fc===k?'on':''}">${k&&k!=='venda'?`<i style="background:${CATS[k][1]}"></i>`:''}${n}</button>`).join('')}</div><div class="row mbt"><button id="bMapa" class="mapa">${ico(IC.campo,18)}${document.body.classList.contains('vm')?'Esconder mapa':'Ver no mapa'}</button><button id="bGps" class="mapa">${ico(ALF,18)}Onde estou</button></div>
  <div id="lst">${listaH()}</div>
`;
  $('q').oninput=e=>{q=e.target.value;$('lst').innerHTML=listaH();listaLiga()};
  listaLiga();
  if($('bQuadro'))$('bQuadro').onclick=abreQ;
  if($('bAtz'))$('bAtz').onclick=abreAtz;
  if($('bCampo'))$('bCampo').onclick=abreCampo;
  if($('bSeg'))$('bSeg').onclick=abreSeg;
  s.querySelectorAll('.chips [data-f]').forEach(b=>b.onclick=()=>{fc=b.dataset.f;render();draw(true)});
  $('bMapa').onclick=()=>{document.body.classList.toggle('vm');if(!document.body.classList.contains('vm'))gpsDesliga();render();map.invalidateSize();draw(true)};
  $('bGps').onclick=()=>{if(!document.body.classList.contains('vm')){document.body.classList.add('vm');render();map.invalidateSize();draw(true)}gpsLiga()};
}

function ficha(t){
  const v=vizinhos(t),ad=area(t.polys),ar=areaReg(t);
  const D=(ic,n,h)=>`<div class="tx"><dt>${ico(IC[ic],18)}${n}</dt><dd>${h}</dd></div>`;
  return `<div class="ftit"><h2>${esc(t.nome||'Sem nome')}</h2><p><i class="dot" style="background:var(--c-${cat(t)})"></i>${CATS[cat(t)][0]}${[t.freguesia,t.concelho,t.distrito].some(Boolean)?' · '+esc([...new Set([t.freguesia,t.concelho,t.distrito].filter(Boolean))].join(', ')):''}</p></div>
  <div class="row acts">${ver?'<button class="pri" id="bPdf">Guardar em PDF</button>':'<button class="pri" id="bShare">Partilhar</button>'}</div>${navF(t)}
  ${ver?'':`<div id="cShare" hidden class="art"><strong>Partilhar esta ficha</strong>
   <p class="hint">Quem abrir o link vê só este terreno: mapa, área e artigos. Os dados vão dentro do próprio link e não ficam guardados em lado nenhum.${fotosDe(t).length?' As fotografias vão cifradas: o link leva só as chaves das fotos deste terreno.':''}${fFila.some(x=>x.op==='add'&&x.rec.t===t.id)?' As fotos ainda por enviar não vão no link.':''}</p>
   <p style="margin:8px 0 2px;font-weight:600">O que incluir</p><p class="hint" style="margin:0 0 4px">Vale para o PDF e para o link (no link o mapa aparece sempre). O valor indicativo nunca vai.${t.notas?' As notas só vão se as marcar aqui, terreno a terreno.':''}</p>
   <div class="opc">${OPC.filter(([k])=>temOpc(t,k)||k==='fotos'&&fotosK.length).map(([k,n])=>`<label${temOpc(t,k)?'':' hidden'}><input type="checkbox" data-o="${k}" ${offG().includes(k)?'':'checked'}> ${n}</label>`).join('')}</div>
   <div class="row" style="margin:2px 0 0"><button id="shTodos" type="button">Marcar tudo</button><button id="shMin" type="button">Só o essencial</button></div>
   <input id="shLink" readonly style="margin-top:8px;font-size:13px" aria-label="Link de partilha">
   <div class="row"><button class="pri" id="shCopy">Copiar link</button><a class="btn" id="shWa" target="_blank" rel="noopener" style="text-decoration:none;display:inline-flex;align-items:center">Enviar por WhatsApp</a><button id="shPdf">Ficha em PDF</button></div>
   ${location.protocol==='file:'?'<p class="hint">Atenção: o link só funciona para outras pessoas quando a app estiver aberta a partir do endereço online.</p>':''}</div>`}
  <dl class="fic">
   <div class="${t.polys.length?'k':'tx'}"><dt>Área desenhada</dt><dd>${t.polys.length?fmtA(ad):t.ponto?'— (só a localização, assinalada no mapa)':'— (sem polígono)'}</dd></div>
   ${t.polys.length?`<div class="k"><dt>Perímetro</dt><dd>${fmtM(perim(t))}</dd></div>`:''}
   <div class="k"><dt>Área total dos artigos</dt><dd>${ar?fmtA(ar)+' <span class="hint">(na caderneta)</span>':'—'}</dd></div>
   ${vendaTxt(t)?D('valor','Venda',`<b>${esc(vendaTxt(t))}</b>${t.venda.obs?'<br>'+esc(t.venda.obs):''}`):''}
   ${t.avaliacao&&!ver?D('valor','Valor indicativo',`${esc(t.avaliacao)} <span class="hint">(só aqui, não vai na partilha nem no PDF)</span>`):''}
   ${t.descricao?D('registo','Registo predial',esc(t.descricao)):''}
   ${t.pdm?D('pdm','PDM',esc(t.pdm)):''}
   ${t.acesso?D('acesso','Acessos',esc(t.acesso)):''}
   ${t.relevo?D('relevo','Relevo',esc(t.relevo)):''}${t.vegetacao?D('vegetacao','Vegetação',esc(t.vegetacao)):''}
   ${t.fogo?D('fogo','Incêndio',esc(t.fogo)):''}
  </dl>
  <div id="fSec">${fotosH(t)}</div>
  <h3>Artigos matriciais</h3>
  ${t.artigos.map(a=>`<div class="art"><strong>${esc(a.tipo)} ${esc(a.numero)}${a.seccao?' · secção '+esc(a.seccao):''}</strong><div class="hint">${esc([a.local,a.freguesia&&'freguesia '+a.freguesia].filter(Boolean).join(' · '))}${a.area?' · artigo com '+fmtA(num(a.area)):''}${a.parte?' · quota '+esc(a.parte):''}</div>
   ${a.bupi?`<div class="hint"><span class="bpt">┅</span> BUPi: processo n.º ${esc(a.bupi.proc)}, limite do artigo com ${fmtA(a.bupi.area)} (tracejado amarelo no mapa)${t.verif?`, confirmado a ${dataPT(t.verif)}`:''}</div>`:''}
   ${a.desc||a.vpt?`<div class="hint">${esc([a.desc,a.ano&&'inscrito em '+a.ano,a.vpt&&'VPT '+a.vpt+' €'].filter(Boolean).join(' · '))}</div>`:''}
   ${(t.semViz||pr&&!pr.viz)?'':`<dl class="cf">${DIRS.map(([k,n])=>`<div><dt>${n}</dt><dd>${esc(a[k]||'—')}</dd></div>`).join('')}</dl>`}</div>`).join('')||'<p class="hint">Sem artigos.</p>'}
  ${(t.semViz||pr&&!pr.viz)?'':`<h3>Vizinhos (confrontações)</h3>
  <div class="rosa">${DIRS.map(([k,n])=>`<div class="r${k}"><b>${n}</b>${v[k].map(esc).join(', ')||'—'}</div>`).join('')}<div class="rc">${silh(t,'var(--accent)',84)}</div></div>`}
  ${t.notas&&(!pr||pr.notas)?`<h3>Notas</h3><p style="white-space:pre-wrap">${esc(t.notas)}</p>`:''}
  <div class="row"><button id="bZoom">Ver no mapa</button></div>${ver?`<p class="hint">Ficha partilhada por link. <a href="${esc(location.pathname)}">Abrir o meu próprio dossier</a></p>`:`
  ${centro(t)?`<div class="row"><a class="btn" target="_blank" rel="noopener" href="https://earth.google.com/web/@${centro(t)[0].toFixed(6)},${centro(t)[1].toFixed(6)},150a,400d,35y,0h,0t,0r">Ver no Google Earth</a>${t.polys.length?'<button id="bKml">KML para o Google Earth</button>':''}</div><p class="hint">No Google Earth (app ou computador) há imagens de outros anos: no Google Earth Pro, botão do relógio "Imagens históricas". O ficheiro KML abre o terreno desenhado no Google Earth.</p>`:''}`}
`;
}
function bindFicha(t){
  bindFotos(t);
  $('bZoom').onclick=()=>{draw(true);scrollTo({top:0,behavior:'smooth'})};
  if($('bKml'))$('bKml').onclick=()=>{const k=`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(t.nome)}</name><Style id="s"><LineStyle><color>ff596fff</color><width>3</width></LineStyle><PolyStyle><color>33596fff</color></PolyStyle></Style>${t.polys.map((p,i)=>`<Placemark><name>${esc(t.nome)}${t.polys.length>1?' '+(i+1):''}</name><styleUrl>#s</styleUrl><Polygon><outerBoundaryIs><LinearRing><coordinates>${[...p,p[0]].map(v=>v[1]+','+v[0]+',0').join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`).join('')}${t.artigos.filter(a=>a.bupi).map(a=>`<Placemark><name>BUPi ${esc(a.numero)}</name><Style><LineStyle><color>ff66d1ff</color><width>2</width></LineStyle><PolyStyle><fill>0</fill></PolyStyle></Style><Polygon><outerBoundaryIs><LinearRing><coordinates>${[...a.bupi.anel,a.bupi.anel[0]].map(v=>v[1]+','+v[0]+',0').join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`).join('')}</Document></kml>`;
    baixa(new Blob([k],{type:'application/vnd.google-earth.kml+xml'}),(t.nome||'terreno').replace(/[^\w\-À-ú ]+/g,'')+'.kml')};
  if(ver){$('bPdf').onclick=()=>{const off=t.ocultar||[];imprimir({off,viz:!off.includes('viz'),notas:1})};
    return}
  const cx=[...document.querySelectorAll('#cShare [data-o]')];
  const off=()=>cx.filter(c=>!c.checked).map(c=>c.dataset.o);
  const S=k=>!off().includes(k);
  $('shPdf').onclick=()=>imprimir({off:off(),viz:S('viz'),notas:S('notas')});
  let lk=null;
  const link=()=>{try{localStorage.setItem(KO,JSON.stringify(off()))}catch(e){}
    const o={nome:t.nome,freguesia:t.freguesia,concelho:t.concelho,distrito:t.distrito,descricao:t.descricao,polys:t.polys,ponto:t.ponto,cat:cat(t)};
    for(const k of ['pdm','acesso','relevo','vegetacao','fogo','venda'])if(S(k))o[k]=t[k];
    o.artigos=S('artigos')?t.artigos.map(({id,n,s,e,w,vpt,bupi,...a})=>({...a,...(S('viz')?{n,s,e,w}:{}),...(S('vpt')?{vpt}:{}),...(S('bupi')?{bupi}:{})})):[];
    if(!S('viz'))o.semViz=1;
    if(S('notas'))o.notas=t.notas;
    if(S('fotos')){const fs=fotosDe(t).filter(r=>!r.fila).slice(0,12);if(fs.length)o.fotos=fs.map(r=>[r.id,r.k,r.tipo[0],r.v||'',r.txt||'',(r.data||'').slice(0,10),...(r.ll?[+r.ll[0].toFixed(6),+r.ll[1].toFixed(6)]:[])])}
    const oc=off().filter(k=>['mapa','medidas','loc','vert','chegar','vpt','bupi'].includes(k));if(oc.length)o.ocultar=oc;
    // enquanto o link novo não está pronto não fica lá o anterior, que podia levar algo que se acabou de desmarcar
    const L=$('shLink'),W=$('shWa');L.value='';W.removeAttribute('href');
    const eu=lk=linkV(o).then(h=>{const u=location.href.split('#')[0]+h;if(eu===lk&&L.isConnected){L.value=u;W.href='https://wa.me/?text='+encodeURIComponent(`Terreno ${t.nome}: ${u}`)}})};
  $('bShare').onclick=()=>{$('cShare').hidden=!$('cShare').hidden;link()};
  cx.forEach(c=>c.onchange=link);
  $('shTodos').onclick=()=>{cx.forEach(c=>{if(c.dataset.o!=='notas')c.checked=true});link()};
  $('shMin').onclick=()=>{cx.forEach(c=>c.checked=ESSENC.includes(c.dataset.o));link()};
  $('shCopy').onclick=async()=>{await lk;try{await navigator.clipboard.writeText($('shLink').value);toast('Link copiado.')}catch(e){$('shLink').select();toast('Selecione o link e copie.')}};
}

let pr=null;
// ---- medidas e relatório ----
const dist=(a,b)=>{const R=6371008.8,d=Math.PI/180,x=Math.sin((b[0]-a[0])*d/2)**2+Math.cos(a[0]*d)*Math.cos(b[0]*d)*Math.sin((b[1]-a[1])*d/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
const rumo=(a,b)=>{const d=Math.PI/180,y=Math.sin((b[1]-a[1])*d)*Math.cos(b[0]*d),x=Math.cos(a[0]*d)*Math.sin(b[0]*d)-Math.sin(a[0]*d)*Math.cos(b[0]*d)*Math.cos((b[1]-a[1])*d);return(Math.atan2(y,x)/d+360)%360};
const ROSA=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'];
const fmtM=m=>m.toLocaleString('pt-PT',{minimumFractionDigits:2,maximumFractionDigits:2})+' m';
const dms=(v,p,n)=>{const s=v<0?n:p;v=Math.abs(v);const g=Math.floor(v),mm=(v-g)*60,m=Math.floor(mm),x=(mm-m)*60;return `${g}° ${String(m).padStart(2,'0')}' ${x.toFixed(3).replace('.',',')}" ${s}`};
const pnome=(t,ri,j)=>(t.polys.length>1?String.fromCharCode(65+ri)+'-':'')+'P'+j;
const perim=t=>t.polys.reduce((s,p)=>s+p.reduce((a,v,j)=>a+dist(v,p[(j+1)%p.length]),0),0);
function relatorio(t,o){
  const S=k=>!(o.off||[]).includes(k)&&!(k==='viz'&&t.semViz);
  const viz=S('viz')&&o.viz!==0,v=vizinhos(t),ad=area(t.polys),ar=areaReg(t),d=new Date(),all=t.polys.flat();
  const c=!all.length&&t.ponto?t.ponto:all.length?[all.reduce((s,p)=>s+p[0],0)/all.length,all.reduce((s,p)=>s+p[1],0)/all.length]:null;
  const hoje=`${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
  const vert=t.polys.flatMap((p,ri)=>p.map((x,j)=>`<tr><td>${pnome(t,ri,j)}</td><td>${dms(x[0],'N','S')}</td><td>${dms(x[1],'E','O')}</td></tr>`)).join('');
  const fts=S('fotos')?fotosDe(t).slice(0,16):[];
  const lados=t.polys.flatMap((p,ri)=>p.map((x,j)=>{const n=p[(j+1)%p.length],b=rumo(x,n);return `<tr><td>${pnome(t,ri,j)} → ${pnome(t,ri,(j+1)%p.length)}</td><td class="n">${fmtM(dist(x,n))}</td><td>${ROSA[Math.round(b/22.5)%16]} (${Math.round(b)}°)</td></tr>`})).join('');
  return `<h2>${esc(t.nome)}</h2>
  <p class="sub">${esc([...new Set([t.freguesia,t.concelho,t.distrito].filter(Boolean))].join(', '))}${t.artigos.length?' · artigo(s) '+t.artigos.map(a=>esc(a.numero)).join(' + '):''}${S('venda')&&vendaTxt(t)?' · <b>'+esc(vendaTxt(t))+'</b>':''}</p>
  ${(all.length||t.ponto)&&S('mapa')?`<div id="pm1" class="pm"></div><p class="leg"><span style="color:#ff6f59">━━</span> terreno (levantamento${S('medidas')?', com vértices e medidas dos lados':''})${S('bupi')&&t.artigos.some(a=>a.bupi)?' &nbsp; <span style="color:#e0a800">╍╍</span> limite do artigo registado no BUPi':''}</p>`:''}
  ${(all.length||t.ponto)&&S('loc')?`<div class="blk"><div class="pmw"><div id="pm2" class="pm"></div>${c&&S('chegar')?`<a class="pml" href="${esc(navU(c).gm)}" target="_blank" rel="noopener" aria-label="Abrir o trajeto de carro no Google Maps"></a>`:''}</div><p class="leg">Localização: o terreno está assinalado a vermelho; nomes dos lugares segundo a Câmara Municipal de Pombal${c&&S('chegar')?'. Toque no mapa para abrir o trajeto de carro no Google Maps.':''}</p></div>`:''}
  ${c&&S('chegar')?`<div class="nav">${PIN}<b>Como chegar de carro:</b><a class="gm" href="${esc(navU(c).gm)}" target="_blank" rel="noopener">Abrir no Google Maps</a><a class="wz" href="${esc(navU(c).wz)}" target="_blank" rel="noopener">Abrir no Waze</a></div>`:''}
  <div>
  <div class="kp"><div><b>${ad?fmtA(ad):'—'}</b><span>área do polígono</span></div><div><b>${ar?fmtA(ar):'—'}</b><span>área total dos artigos (caderneta)</span></div><div><b>${ad?fmtM(perim(t)).replace(',00',''):'—'}</b><span>perímetro</span></div><div><b>${all.length}</b><span>vértices</span></div></div>
  ${t.pdm&&S('pdm')?`<h3>Enquadramento no PDM</h3><p>${esc(t.pdm)}</p>`:''}</div>
  ${(t.acesso&&S('acesso'))||(t.relevo&&S('relevo'))||(t.vegetacao&&S('vegetacao'))||(t.fogo&&S('fogo'))?`<div class="blk"><h3>O local</h3>${t.acesso&&S('acesso')?`<p><b>Acessos:</b> ${esc(t.acesso)}</p>`:''}${t.relevo&&S('relevo')?`<p><b>Relevo:</b> ${esc(t.relevo)}</p>`:''}${t.vegetacao&&S('vegetacao')?`<p><b>Vegetação:</b> ${esc(t.vegetacao)}</p>`:''}${t.fogo&&S('fogo')?`<p><b>Incêndio:</b> ${esc(t.fogo)}</p>`:''}</div>`:''}
  ${fts.length?`<h3>Fotografias</h3><div class="fot">${fts.map(r=>`<figure class="${r.tipo==='drone'?'lg':''}"><img data-fp="${esc(r.id)}" alt="${esc(fTit(r))}"><figcaption><b>${esc(fTit(r))}</b>${r.data?' · '+esc(dataF(r.data).slice(0,10)):''}${r.txt?' · '+esc(r.txt):''}</figcaption></figure>`).join('')}</div>`:''}
  ${S('artigos')&&t.artigos.length?`<div class="blk"><h3>Artigos matriciais</h3>
  <table><tr><th>Artigo</th><th>Freguesia / local</th><th>Descrição</th><th>Quota</th><th class="n">Área do artigo</th>${S('vpt')?'<th class="n">VPT</th>':''}</tr>
  ${t.artigos.map(a=>`<tr><td>${esc(a.tipo)} ${esc(a.numero)}${a.seccao?' (secção '+esc(a.seccao)+')':''}${a.bupi&&S('bupi')?'<br><small>BUPi n.º '+esc(a.bupi.proc)+' ('+fmtA(a.bupi.area)+')</small>':''}</td><td>${esc([a.freguesia,a.local].filter(Boolean).join(' · ')||'—')}</td><td>${esc([a.desc,a.ano&&'inscrito em '+a.ano].filter(Boolean).join(', ')||'—')}</td><td>${esc(a.parte||'—')}</td><td class="n">${a.area?fmtA(num(a.area)):'—'}</td>${S('vpt')?`<td class="n">${a.vpt?esc(a.vpt)+' €':'—'}</td>`:''}</tr>`).join('')}</table></div>`:''}
  ${viz?`<div class="blk"><h3>Confrontações</h3><table>${DIRS.map(([k,n])=>`<tr><th style="width:9em">${n}</th><td>${v[k].map(esc).join(', ')||'—'}</td></tr>`).join('')}</table></div>`:''}
  ${all.length&&S('vert')?`<div class="dois"><div><h3>Vértices (ETRS89)</h3><table><tr><th>Ponto</th><th>Latitude</th><th>Longitude</th></tr>${vert}</table></div>
  <div><h3>Lados</h3><table><tr><th>Lado</th><th class="n">Comprimento</th><th>Orientação</th></tr>${lados}</table></div></div>`:''}
  ${all.length&&S('chegar')?`<h3>Como chegar</h3><p>Centro do terreno: ${dms(c[0],'N','S')}, ${dms(c[1],'E','O')} (${c[0].toFixed(6)}, ${c[1].toFixed(6)}).<br>Google Maps: <a href="${esc(navU(c).gm)}">maps.google.com/?q=${c[0].toFixed(6)},${c[1].toFixed(6)}</a> · Waze: <a href="${esc(navU(c).wz)}">abrir o trajeto no Waze</a></p>`:''}
  ${t.notas&&o.notas?`<h3>Notas</h3><p style="white-space:pre-wrap">${esc(t.notas)}</p>`:''}
  <p class="rod">Ficha gerada a ${hoje}. Áreas e medidas do terreno calculadas a partir das coordenadas dos vértices. A área do artigo é a da caderneta e pode não coincidir com a do terreno: um artigo pode estar em compropriedade (ver quota) ou o terreno corresponder só a parte dele, e as áreas matriciais antigas são muitas vezes aproximadas. A classificação do PDM é aproximada (percentagens estimadas sobre o polígono). A tracejado amarelo no mapa: limite do artigo segundo o BUPi (Mapa Público, georreferenciação declarada pelos proprietários). Acessos e incêndio calculados a partir da cartografia e dos planos públicos do Município de Pombal (distâncias aproximadas); relevo e vegetação medidos com o LiDAR da DGT (voo de 2024). Documento informativo, não substitui a caderneta predial nem a certidão do registo predial.</p>`;
}
let pMaps=[];
async function lugares(m,c){try{
  const bb=m.getBounds(),u='https://sig.cm-pombal.pt/arcgis/rest/services/PDM2014/Carta_Base/MapServer/0/query?'+new URLSearchParams({where:'1=1',geometry:[bb.getWest(),bb.getSouth(),bb.getEast(),bb.getNorth()].join(','),geometryType:'esriGeometryEnvelope',inSR:4326,spatialRel:'esriSpatialRelIntersects',outFields:'lug11desig',returnGeometry:true,outSR:4326,maxAllowableOffset:.0005,f:'json'});
  const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),8000);
  const d=await(await fetch(u,{signal:ctl.signal})).json();clearTimeout(to);
  const cp=m.latLngToContainerPoint(c);
  (d.features||[]).forEach(f=>{const r=(f.geometry.rings||[]).flat();if(!r.length||!f.attributes.lug11desig)return;
    const ll=L.latLngBounds(r.map(v=>[v[1],v[0]])).getCenter(),pt=m.latLngToContainerPoint(ll),sz=m.getSize();
    if(pt.x<40||pt.y<14||pt.x>sz.x-40||pt.y>sz.y-14||pt.distanceTo(cp)<45)return;
    L.tooltip({permanent:true,direction:'center',className:'lbl lug'}).setLatLng(ll).setContent(esc(f.attributes.lug11desig)).addTo(m)});
}catch(e){}}
const espera=l=>new Promise(r=>{let ok=0;const f=()=>{if(!ok){ok=1;r()}};l.once('load',f);setTimeout(f,12000)});
function mapaFixo(id){return L.map(id,{zoomControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,touchZoom:false,boxZoom:false,keyboard:false,fadeAnimation:false,zoomAnimation:false,attributionControl:true,zoomSnap:.25})}
async function imprimir(o){
  const t=cur();if(!t)return;pr=o;
  const h=document.querySelector('h1'),h0=h.textContent;h.textContent='Ficha de terreno';
  $('rel').innerHTML=relatorio(t,o);document.title='Ficha - '+t.nome;
  document.body.classList.add('imprimir');
  toast('A preparar a ficha…');
  pMaps.forEach(m=>m.remove());pMaps=[];
  const espere=[];
  const S=k=>!(o.off||[]).includes(k);
  if((t.polys.length||t.ponto)&&(S('mapa')||S('loc'))){
    const b=t.polys.length?L.latLngBounds(t.polys.flat()):L.latLngBounds([t.ponto,t.ponto]);
    // mapa de pormenor: satélite + polígono + vértices + medidas
    if(S('mapa')){const m1=mapaFixo('pm1');pMaps.push(m1);
    const s1=D25().addTo(m1);
    if(S('bupi'))t.artigos.forEach(a=>{if(a.bupi)L.polygon(a.bupi.anel,{color:'#ffd166',weight:2.5,dashArray:'7 6',fill:false}).addTo(m1)});
    t.polys.forEach((p,ri)=>{L.polygon(p,{color:'#ff6f59',weight:3,fillOpacity:.12}).addTo(m1);
      if(S('medidas'))p.forEach((x,j)=>{const n=p[(j+1)%p.length];
        L.circleMarker(x,{radius:4,color:'#fff',weight:2,fillColor:'#ff6f59',fillOpacity:1}).addTo(m1);
        L.tooltip({permanent:true,direction:'top',offset:[0,-4],className:'lbl pt'}).setLatLng(x).setContent(pnome(t,ri,j)).addTo(m1);
        L.tooltip({permanent:true,direction:'center',className:'lbl med'}).setLatLng([(x[0]+n[0])/2,(x[1]+n[1])/2]).setContent(fmtM(dist(x,n)).replace(/,(\d)\d m/,',$1 m')).addTo(m1)})});
    if(t.polys.length)m1.fitBounds(b,{padding:[45,45],maxZoom:20});else{m1.setView(t.ponto,18);L.circleMarker(t.ponto,{radius:12,color:'#fff',weight:3,fillColor:'#ff6f59',fillOpacity:.6}).addTo(m1)}L.control.scale({imperial:false}).addTo(m1);
    espere.push(espera(s1));}
    // mapa de localização: mapa com nomes de lugares
    if(S('loc')){const m2=mapaFixo('pm2');pMaps.push(m2);
    const s2=D25().addTo(m2);
    m2.setView(b.getCenter(),14);
    t.polys.forEach(p=>L.polygon(p,{color:'#fff',weight:5,fill:false}).addTo(m2));
    t.polys.forEach(p=>L.polygon(p,{color:'#d7263d',weight:2.5,fillColor:'#d7263d',fillOpacity:.6}).addTo(m2));
    L.circleMarker(b.getCenter(),{radius:22,color:'#fff',weight:5,fill:false}).addTo(m2);
    L.circleMarker(b.getCenter(),{radius:22,color:'#d7263d',weight:3,fill:false}).addTo(m2);
    L.tooltip({permanent:true,direction:'right',offset:[24,0],className:'lbl alvo'}).setLatLng(b.getCenter()).setContent(esc(t.nome)).addTo(m2);
    espere.push(lugares(m2,b.getCenter()));
    L.control.scale({imperial:false}).addTo(m2);
    espere.push(espera(s2));}
  }
  if(S('fotos'))for(const im of document.querySelectorAll('#rel img[data-fp]')){const r=fotosDe(t).find(x=>x.id===im.dataset.fp);
    espere.push((r?fotoPDF(r):Promise.reject(new Error('foto'))).then(u=>{im.src=u;return im.decode().catch(()=>{})}).catch(()=>{const f=im.closest('figure');if(f)f.remove()}))}
  await Promise.all(espere);
  const fo=document.querySelector('#rel .fot');if(fo&&!fo.children.length){fo.previousElementSibling.remove();fo.remove()}
  const fim=()=>{if(!pr)return;pr=null;document.body.classList.remove('imprimir');pMaps.forEach(m=>m.remove());pMaps=[];h.textContent=h0;document.title=ver?'Terreno '+ver.nome:'Dossier de Terrenos';render();map.invalidateSize();draw(true)};
  addEventListener('afterprint',fim,{once:true});
  try{window.print()}catch(e){toast('Use o menu do navegador: Imprimir > Guardar como PDF.')}
  $('bVolta').onclick=fim;
}
// ---- GPS "Onde estou": a posição é usada só neste dispositivo e não é enviada para lado nenhum ----
map.createPane('gps');map.getPane('gps').style.zIndex=660;map.getPane('gps').style.pointerEvents='none';
const gpsL=L.layerGroup().addTo(map);
let gpsW=null,gpsP=null,gpsPrim=false,gpsSeg=false,gpsAlvo=null,gpsAcc=null,gpsDot=null,gpsLin=null;
const GPSO={enableHighAccuracy:true,maximumAge:5000,timeout:30000};
const RUMOS=['norte','nordeste','este','sudeste','sul','sudoeste','oeste','noroeste'];
const dirTxt=b=>RUMOS[Math.round(b/45)%8];
const fmtD=m=>m<1000?Math.round(m)+' m':(m/1000).toLocaleString('pt-PT',{maximumFractionDigits:1})+' km';
const MG=Math.PI/180*6371008.8; // metros por grau de latitude
const dentro=(p,r)=>{let d=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[yi,xi]=r[i],[yj,xj]=r[j];if((yi>p[0])!==(yj>p[0])&&p[1]<(xj-xi)*(p[0]-yi)/(yj-yi)+xi)d=!d}return d};
const dentroT=(p,t)=>t.polys.some(r=>dentro(p,r));
function perto(p,t){ // limite e vértice do terreno mais próximos de p, num plano local em metros
  const c=Math.cos(p[0]*Math.PI/180),xy=v=>[(v[1]-p[1])*MG*c,(v[0]-p[0])*MG],rb=(x,y)=>(Math.atan2(x,y)*180/Math.PI+360)%360;
  let lim={d:Infinity},vt={d:Infinity};
  t.polys.forEach((r,ri)=>r.forEach((v,j)=>{
    const A=xy(v),B=xy(r[(j+1)%r.length]),dx=B[0]-A[0],dy=B[1]-A[1],l2=dx*dx+dy*dy,u=l2?Math.max(0,Math.min(1,-(A[0]*dx+A[1]*dy)/l2)):0,x=A[0]+u*dx,y=A[1]+u*dy,d=Math.hypot(x,y);
    if(d<lim.d)lim={d,b:rb(x,y),ll:[p[0]+y/MG,p[1]+x/(MG*c)]};
    const dv=Math.hypot(A[0],A[1]);if(dv<vt.d)vt={d:dv,b:rb(A[0],A[1]),n:pnome(t,ri,j)}}));
  return {lim,vt};
}
const dT=(p,t)=>t.polys.length?(dentroT(p,t)?0:perto(p,t).lim.d):t.ponto?dist(p,t.ponto):Infinity;
const gpsC=L.control({position:'bottomleft'});
gpsC.onAdd=()=>{const d=L.DomUtil.create('div','gpsb');d.innerHTML='<div class="gtx"></div><div class="gbt"><span class="gac"></span><button type="button" class="gfm" hidden></button><button type="button" class="gab" hidden>Abrir ficha</button><button type="button" class="gx">Desligar</button></div>';
  L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);
  d.querySelector('.gab').onclick=()=>{if(gpsAlvo)abrir(gpsAlvo)};d.querySelector('.gx').onclick=gpsDesliga;return d};
const gpsB=L.control({position:'topleft'});
gpsB.onAdd=()=>{const d=L.DomUtil.create('div','leaflet-bar gpsbt');d.innerHTML='<button type="button" title="Onde estou (GPS)" aria-label="Onde estou (GPS)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M12 1.5V5M12 19v3.5M1.5 12H5M19 12h3.5"/></svg></button>';
  L.DomEvent.disableClickPropagation(d);d.firstChild.onclick=gpsLiga;return d};
gpsB.addTo(map);
map.on('dragstart',()=>{gpsSeg=false}); // quem arrasta o mapa deixa de o ver seguir a posição
const gpsTx=(a,b)=>{const d=gpsC.getContainer();if(!d)return;if(a!=null)d.querySelector('.gtx').innerHTML=a;if(b!=null)d.querySelector('.gac').textContent=b};
// com o GPS ligado, o ecrã não se apaga sozinho
let ecraL=null,ecraP=false;
async function ecraOn(){if(ecraL||ecraP||!navigator.wakeLock||document.hidden)return;ecraP=true;
  try{const l=await navigator.wakeLock.request('screen');if(gpsW===null)l.release().catch(()=>{});else{ecraL=l;l.addEventListener('release',()=>{if(ecraL===l)ecraL=null})}}catch(e){}finally{ecraP=false}}
function ecraOff(){const l=ecraL;ecraL=null;if(l)l.release().catch(()=>{})}
function gpsLiga(){
  if(!navigator.geolocation||!window.isSecureContext){toast('Este navegador não dá acesso à localização.');return}
  gpsSeg=true;
  if(gpsW!==null){if(gpsP)map.setView(gpsP.p,Math.max(map.getZoom(),17));return}
  gpsPrim=true;document.body.classList.add('gps');gpsB.getContainer().classList.add('on');gpsC.addTo(map);
  gpsTx('A procurar a sua posição…','A localização é usada só neste dispositivo e não é enviada para lado nenhum.');
  gpsW=navigator.geolocation.watchPosition(gpsOk,gpsErro,GPSO);ecraOn();
}
function gpsDesliga(){if(typeof gpsW==='number')navigator.geolocation.clearWatch(gpsW);gpsW=gpsP=gpsAlvo=gpsDot=gpsAcc=gpsLin=null;ecraOff();gpsL.clearLayers();gpsC.remove();document.body.classList.remove('gps');gpsB.getContainer().classList.remove('on')}
function gpsOk(pos){const c=pos.coords;gpsP={p:[c.latitude,c.longitude],acc:c.accuracy||0};
  if(!gpsDot){gpsAcc=L.circle(gpsP.p,{pane:'gps',radius:gpsP.acc,color:'#4da3ff',weight:1,fillColor:'#4da3ff',fillOpacity:.15,interactive:false}).addTo(gpsL);gpsDot=L.circleMarker(gpsP.p,{pane:'gps',radius:8,color:'#fff',weight:3,fillColor:'#1a73e8',fillOpacity:1,interactive:false}).addTo(gpsL)}
  else{gpsAcc.setLatLng(gpsP.p).setRadius(gpsP.acc);gpsDot.setLatLng(gpsP.p)}
  if(gpsPrim){gpsPrim=false;gpsCentra()}else if(gpsSeg)map.panInside(gpsP.p,{padding:[60,60]});
  gpsInfo()}
function gpsErro(e){ // só a recusa de autorização desliga; as falhas de sinal são passageiras e o GPS continua a tentar
  if(e.code===1){toast('A app não tem autorização para usar a localização. Permita-a para este site (no cadeado ao lado do endereço) e tente de novo.',8000);gpsDesliga();return}
  if(!gpsP)gpsTx(e.code===3?'O GPS está a demorar. Num sítio aberto apanha sinal mais depressa…':'Ainda sem posição. Confirme que a localização do telemóvel está ligada.')}
function gpsCentra(){const p=gpsP.p,t=vista==='t'&&cur();
  if(t&&(t.polys.length||t.ponto)&&dT(p,t)<1500)map.fitBounds((t.polys.length?L.latLngBounds(t.polys.flat()):L.latLngBounds([t.ponto,t.ponto])).extend(p),{padding:[40,40],maxZoom:19});
  else map.setView(p,Math.max(map.getZoom(),17))}
function gpsInfo(){
  if(gpsW===null||!gpsP)return;
  const p=gpsP.p,acc=gpsP.acc,sel=vista==='t'&&cur(),com=db.terrenos.filter(t=>t.polys.length||t.ponto);
  const den=com.find(t=>t.polys.length&&dentroT(p,t));
  const alvo=sel&&(sel.polys.length||sel.ponto)?sel:den||com.reduce((m,t)=>!m||dT(p,t)<dT(p,m)?t:m,null);
  let h,ir=null,fm=null;gpsAlvo=null;
  if(!alvo)h='Ainda não há terrenos com localização.';
  else{
    const nm=`<b>${esc(alvo.nome)}</b>`,este=alvo===sel;
    if(alvo.polys.length){const z=perto(p,alvo),inn=dentroT(p,alvo);
      if(inn)h=`Está dentro ${este?'deste terreno':'de '+nm}. O limite mais perto fica a ${fmtD(z.lim.d)}, para ${dirTxt(z.lim.b)}.`;
      else{h=(este?'Está fora deste terreno. O limite fica':`Terreno mais perto: ${nm}. O limite fica`)+` a ${fmtD(z.lim.d)}, para ${dirTxt(z.lim.b)}.`;ir=z.lim.ll}
      if(inn||z.lim.d<100)h+=` Vértice mais perto: ${z.vt.n}, a ${fmtD(z.vt.d)}, para ${dirTxt(z.vt.b)}.`;
      if(!ver&&fotosK.length&&z.vt.d<=Math.max(25,acc))fm={t:alvo.id,v:z.vt.n};
      if(z.lim.d<acc)h+=' <i>Está mais perto do limite do que a precisão do GPS: pode estar do outro lado.</i>';
    }else{const d=dist(p,alvo.ponto);
      if(d<=Math.max(30,acc))h=`Está no local ${este?'deste terreno':'de '+nm}.`;
      else{h=(este?'Este terreno fica':`Terreno mais perto: ${nm}. Fica`)+` a ${fmtD(d)}, para ${dirTxt(rumo(p,alvo.ponto))}.`;ir=alvo.ponto}}
    if(!ver){if(!sel)gpsAlvo=alvo.id;else if(den&&den!==sel){h+=`<br>Está dentro de <b>${esc(den.nome)}</b>.`;gpsAlvo=den.id}}
  }
  gpsTx(h,`GPS ±${fmtD(acc)}${acc>30?': ainda pouco preciso, espere uns segundos ao ar livre':''}`);
  const ab=gpsC.getContainer()&&gpsC.getContainer().querySelector('.gab');if(ab)ab.hidden=!gpsAlvo;
  const fb=gpsC.getContainer()&&gpsC.getContainer().querySelector('.gfm');if(fb){fb.hidden=!fm;if(fm){fb.innerHTML=`${CAM} Fotografar o marco ${esc(fm.v)}`;fb.onclick=()=>escolheFotos({t:fm.t,tipo:'marco',v:fm.v,cam:true})}}
  if(ir&&dist(p,ir)<5000){if(gpsLin)gpsLin.setLatLngs([p,ir]);else gpsLin=L.polyline([p,ir],{pane:'gps',color:'#4da3ff',weight:2.5,dashArray:'5 7',interactive:false}).addTo(gpsL)}
  else if(gpsLin){gpsL.removeLayer(gpsLin);gpsLin=null}
}
document.addEventListener('visibilitychange',()=>{if(gpsW===null)return;if(document.hidden){if(typeof gpsW==='number'){navigator.geolocation.clearWatch(gpsW);gpsW='pausa'}}else{if(gpsW==='pausa')gpsW=navigator.geolocation.watchPosition(gpsOk,gpsErro,GPSO);ecraOn()}}); // o Android larga o ecrã quando se sai da app
// ---- régua: medir distâncias e áreas no mapa ----
let rg=null;
const rgC=L.control({position:'bottomleft'});
rgC.onAdd=()=>{const d=L.DomUtil.create('div','gpsb rgb');d.innerHTML='<div class="gtx"></div><div class="gbt"><button type="button" class="rgu">Desfazer</button><button type="button" class="rgl">Limpar</button><button type="button" class="gx">Fechar régua</button></div>';
  L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);
  d.querySelector('.rgu').onclick=()=>{rg.pts.pop();rgDesenha()};d.querySelector('.rgl').onclick=()=>{rg.pts=[];rgDesenha()};d.querySelector('.gx').onclick=rgFecha;return d};
const rgB=L.control({position:'topleft'});
rgB.onAdd=()=>{const d=L.DomUtil.create('div','leaflet-bar gpsbt');d.innerHTML='<button type="button" title="Régua: medir distâncias e áreas" aria-label="Régua: medir distâncias e áreas"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2.5 16.5 16.5 2.5l5 5-14 14z"/><path d="M6.5 12.5l2 2M9.5 9.5l2 2M12.5 6.5l2 2"/></svg></button>';
  L.DomEvent.disableClickPropagation(d);d.firstChild.onclick=()=>rg?rgFecha():rgAbre();return d};
rgB.addTo(map);
function rgAbre(){rg={pts:[],g:L.layerGroup().addTo(map)};rgB.getContainer().classList.add('on');rgC.addTo(map);map.doubleClickZoom.disable();map.getContainer().classList.add('medir');document.body.classList.add('medindo');rgDesenha()}
function rgFecha(){if(!rg)return;map.removeLayer(rg.g);rg=null;rgC.remove();rgB.getContainer().classList.remove('on');map.doubleClickZoom.enable();map.getContainer().classList.remove('medir');document.body.classList.remove('medindo')}
map.on('click',e=>{if(!rg)return;let p=[e.latlng.lat,e.latlng.lng],best=16;
  for(const t of db.terrenos)for(const r of t.polys)for(const v of r){const d=map.latLngToContainerPoint(v).distanceTo(e.containerPoint);if(d<best){best=d;p=v}} // agarra aos vértices dos terrenos
  rg.pts.push(p);rgDesenha()});
function rgDesenha(){const g=rg.g,P=rg.pts,o={pane:'gps',interactive:false};g.clearLayers();
  if(P.length>=3){L.polygon(P,{...o,stroke:false,fillColor:'#ffd166',fillOpacity:.2}).addTo(g);L.polyline([P[P.length-1],P[0]],{...o,color:'#ffd166',weight:2,dashArray:'5 6'}).addTo(g)}
  if(P.length>=2)L.polyline(P,{...o,color:'#ffd166',weight:3}).addTo(g);
  P.forEach(v=>L.circleMarker(v,{...o,radius:5,color:'#10201a',weight:2,fillColor:'#ffd166',fillOpacity:1}).addTo(g));
  let tot=0;for(let i=1;i<P.length;i++){const d=dist(P[i-1],P[i]);tot+=d;L.tooltip({permanent:true,direction:'center',className:'lbl med'}).setLatLng([(P[i-1][0]+P[i][0])/2,(P[i-1][1]+P[i][1])/2]).setContent(fmtM(d).replace(/,(\d)\d m/,',$1 m')).addTo(g)}
  const c=rgC.getContainer();
  c.querySelector('.gtx').innerHTML=!P.length?'Toque no mapa para marcar pontos. Perto do vértice de um terreno, o ponto fica exatamente no vértice.':
    P.length===1?'1 ponto. Toque no ponto seguinte.':`Comprimento: <b>${fmtM(tot)}</b>${P.length>=3?`<br>Área, fechando a figura: <b>${fmtA(ringArea(P))}</b> (perímetro ${fmtM(tot+dist(P[P.length-1],P[0]))})`:''}`;
  c.querySelector('.rgu').disabled=c.querySelector('.rgl').disabled=!P.length}
// ---- verificar atualizações: núcleo (BUPi e PDM/RAN/REN da Câmara) ----
const fetchT=async(u,ms)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return r}finally{clearTimeout(t)}};
const pool=async(fs,n)=>{const out=[];let i=0;await Promise.all(Array.from({length:Math.min(n,fs.length)},async()=>{while(i<fs.length){const k=i++;out[k]=await fs[k]()}}));return out};
const PDM_SV=[['solo','PO_ClassificacaoSolo','all:4,5,6,7,8'],['ran','PG_RAN','all'],['ren','PG_REN','all']];
const SOLO_N={'Aglomerados Rurais: Aglomerados Rurais':'aglomerado rural (solo rústico)','Solo Rústico: EF: Espaço de Uso Múltiplo Agrícola e Florestal - Tipo II':'solo rústico, espaço de uso múltiplo agrícola e florestal (tipo II)','Solo Rústico: Espaços agrícolas: Espaço agrícola de produção':'solo rústico, espaço agrícola de produção','Solo Rústico: Espaços florestais: Espaço Florestal de Conservação':'solo rústico, espaço florestal de conservação','Solo Rústico: Espaços florestais: Espaço Florestal de Produção':'solo rústico, espaço florestal de produção','Solo Urbano: Espaços urbanos de baixa densidade':'solo urbano, espaços urbanos de baixa densidade','Solo Urbano: Espaços verdes':'solo urbano, espaços verdes','Áreas de Edificação Dispersa: Áreas de Edificação Dispersa':'área de edificação dispersa (solo rústico)'};
const REN_N={AMI:'áreas de máxima infiltração',ARE:'áreas com risco de erosão',CLA:'cabeceiras das linhas de água',LCA:'leitos dos cursos de água',ZAC:'zonas ameaçadas pelas cheias',AIV:'áreas de instabilidade de vertentes',ZAM:'zonas ameaçadas pelo mar',AEPRA:'áreas estratégicas de proteção e recarga de aquíferos'};
const chaveR=(s,r)=>{const a=r.attributes||{};return s==='solo'?r.layerName+': '+(a.descricao||r.value||''):s==='ren'?(a.tipologia||r.value):r.layerName};
// assinatura dos polígonos do PDM que tocam o terreno: se a Câmara alterar algum, a área ou o perímetro mudam
const assin=(s,rs)=>rs.map(r=>{const a=r.attributes||{};return [s,r.layerId,chaveR(s,r),a.objectid_1,a.objectid,a.st_area_sh,a.st_length_].join('~')}).sort().join('|');
async function idf(svc,lay,geom,gtype,ext){
  const u=PDM+svc+'/MapServer/identify?'+new URLSearchParams({geometry:geom,geometryType:gtype,sr:4326,layers:lay,tolerance:0,mapExtent:ext,imageDisplay:'800,800,96',returnGeometry:false,f:'json'});
  for(let i=0;;i++){try{const d=await(await fetchT(u,40000)).json();if(d.error)throw new Error(d.error.message||'erro');return d.results||[]}catch(e){if(i>=2)throw e;await new Promise(r=>setTimeout(r,1000*(i+1)))}}
}
const PDM_CONC=t=>sem(t.concelho).trim()==='pombal'; // o PDM, a RAN e a REN que a app consulta são os da Câmara de Pombal
async function pdmAgora(t){ // classes do PDM, RAN e REN que tocam o terreno (todas as parcelas dele)
  const ps=t.polys,pts=ps.flat(),lo=pts.map(p=>p[1]),la=pts.map(p=>p[0]);
  const ext=[Math.min(...lo)-.01,Math.min(...la)-.01,Math.max(...lo)+.01,Math.max(...la)+.01].join(',');
  // com várias parcelas, todas no sentido dos ponteiros do relógio: ao contrário, o servidor entende-as como buracos
  const hor=r=>r.reduce((s,p,i)=>{const n=r[(i+1)%r.length];return s+(n[1]-p[1])*(n[0]+p[0])},0)>0;
  const rings=(ps.length>1?ps.map(r=>hor(r)?r:[...r].reverse()):ps).map(r=>[...r,r[0]].map(p=>[p[1],p[0]]));
  const geom=JSON.stringify({rings,spatialReference:{wkid:4326}});
  const res={};for(const [s,svc,lay] of PDM_SV)res[s]=await idf(svc,lay,geom,'esriGeometryPolygon',ext);
  return {ps,ext,res,sig:PDM_SV.map(([s])=>assin(s,res[s])).join('#')};
}
function amostraPts(r){ // grelha 7x7 dentro de uma parcela (como no estudo de 19-12-2026)
  const lo=r.map(p=>p[1]),la=r.map(p=>p[0]),x0=Math.min(...lo),x1=Math.max(...lo),y0=Math.min(...la),y1=Math.max(...la),pts=[];
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){const q=[y0+(j+.5)*(y1-y0)/7,x0+(i+.5)*(x1-x0)/7];if(dentro(q,r))pts.push(q)}
  if(pts.length<5){let b=null,bd=Infinity;const cy=(y0+y1)/2,cx=(x0+x1)/2;
    for(let i=0;i<21;i++)for(let j=0;j<21;j++){const q=[y0+(j+.5)*(y1-y0)/21,x0+(i+.5)*(x1-x0)/21],dd=(q[0]-cy)**2+(q[1]-cx)**2;if(dd<bd&&dentro(q,r)){bd=dd;b=q}}
    pts.push(b||r[0])}
  return pts;
}
async function pdmFracoes(c,n=6){ // percentagens por amostragem de pontos
  const o={},tot=area(c.ps);let am=null; // am: pontos de cada parcela; cada parcela pesa conforme a sua área
  for(const [s,svc,lay] of PDM_SV){const cls=[...new Set(c.res[s].map(x=>chaveR(s,x)))].sort();
    if(!cls.length){o[s]={};continue}
    if(cls.length===1&&s==='solo'){o[s]={[cls[0]]:1};continue}
    am=am||c.ps.map(amostraPts);const cnt=am.map(()=>({}));
    await pool(am.flatMap((pts,i)=>pts.map(q=>async()=>{const rs=await idf(svc,lay,`${q[1]},${q[0]}`,'esriGeometryPoint',c.ext);const ks=[...new Set(rs.map(x=>chaveR(s,x)))];(ks.length?ks:['(nenhum)']).forEach(k=>cnt[i][k]=(cnt[i][k]||0)+1)})),n);
    o[s]={};for(const k of [...new Set(cnt.flatMap(Object.keys))].sort())o[s][k]=Math.round((am.length>1?am.reduce((x,pts,i)=>x+(cnt[i][k]||0)/pts.length*ringArea(c.ps[i])/tot,0):cnt[0][k]/am[0].length)*100)/100;
    for(const k of cls)if(!(k in o[s]))o[s][k]=.01}
  return o;
}
const capT=s=>s.charAt(0).toUpperCase()+s.slice(1);
function textoPDM(o,data){
  const nome=k=>SOLO_N[k]||k.toLowerCase().replace(/: /g,', ');
  const solo=Object.entries(o.solo||{}).filter(([k])=>!/^Aglomerados Urbanos/.test(k)).sort((a,b)=>b[1]-a[1]);
  const ts=solo.length===1?nome(solo[0][0]):solo.map(([k,v])=>`${nome(k)} (${v<.05?'pequena parte':'~'+Math.round(v*100)+'%'})`).join('; ');
  const pc=v=>v>=.99?'todo o terreno':v<.05?'uma pequena parte':'cerca de '+Math.round(v*100)+'%';
  const ran=o.ran||{},temRan=Object.keys(ran).some(k=>k!=='(nenhum)');
  const tr=temRan?`RAN: ${pc(1-(ran['(nenhum)']||0))}${ran['Aproveitamentos Hidroagrícolas']?', em aproveitamento hidroagrícola':''}`:'fora da RAN';
  const ren=o.ren||{},tips=Object.entries(ren).filter(([k])=>k!=='(nenhum)').sort((a,b)=>b[1]-a[1]).map(([k])=>REN_N[k]||k);
  const te=tips.length?`REN: ${pc(1-(ren['(nenhum)']||0))} (${tips.join(', ')})`:'fora da REN';
  return `${capT(ts||'sem classificação no PDM')}. ${capT(tr)}; ${te}. (PDM de Pombal em vigor, consultado a ${data}; percentagens aproximadas)`;
}
const semData=s=>String(s||'').replace(/consultado a [\d-]+/,'');
// BUPi: limites atuais dos artigos de um terreno (consulta por área, que é a que o servidor do BUPi aceita)
const BUPI_Q='https://geo.bupi.gov.pt/gisbupi/rest/services/opendata/RGG_Query/MapServer/0/query';
const FREG_DICOFRE={pombal:'101509'};
const mtzA=a=>`${(a.tipo||'?')[0].toUpperCase()}-${a.numero}`;
async function bupiAgora(t){
  const pts=[...t.polys.flat(),...t.artigos.filter(a=>a.bupi).flatMap(a=>a.bupi.anel)];if(!pts.length)return null;
  const la=pts.map(p=>p[0]),lo=pts.map(p=>p[1]),m=.0005;
  const u=BUPI_Q+'?'+new URLSearchParams({where:'1=1',geometry:[Math.min(...lo)-m,Math.min(...la)-m,Math.max(...lo)+m,Math.max(...la)+m].join(','),geometryType:'esriGeometryEnvelope',inSR:4326,spatialRel:'esriSpatialRelIntersects',outFields:'processoid,numeromatriz,dicofre',returnGeometry:true,outSR:4326,f:'json'});
  let d;for(let i=0;;i++){try{d=await(await fetchT(u,40000)).json();if(d.error)throw new Error(d.error.message||'erro');break}catch(e){if(i>=2)throw e;await new Promise(r=>setTimeout(r,1000*(i+1)))}}
  const fs=(d.features||[]).map(f=>{const rings=((f.geometry||{}).rings||[]).map(r=>r.map(([x,y])=>[+y.toFixed(7),+x.toFixed(7)]));const anel=rings.reduce((b,r)=>ringArea(r)>ringArea(b)?r:b,rings[0]||[]);
    if(anel.length>1&&anel[0][0]===anel[anel.length-1][0]&&anel[0][1]===anel[anel.length-1][1])anel.pop();
    return {mtz:String(f.attributes.numeromatriz||''),dicofre:String(f.attributes.dicofre||''),proc:String(f.attributes.processoid),anel}});
  const out={};
  for(const a of t.artigos){if(!/^[RM]/i.test(a.tipo||''))continue;
    const dc=FREG_DICOFRE[String(a.freguesia||t.freguesia||'').toLowerCase()];
    const c=fs.filter(f=>f.mtz===mtzA(a)&&(!dc||f.dicofre===dc)&&f.anel.length>=3);
    const f=c.find(x=>a.bupi&&x.proc===String(a.bupi.proc))||c.sort((x,y)=>ringArea(y.anel)-ringArea(x.anel))[0];
    out[mtzA(a)]=f?{proc:f.proc,area:Math.round(ringArea(f.anel)),anel:f.anel}:null}
  return out;
}
const bupiMudou=(v,n)=>!v!==!n||(v&&n&&(String(v.proc)!==String(n.proc)||Math.abs(ringArea(v.anel)-ringArea(n.anel))>1||v.anel.length!==n.anel.length));

// ---- verificar atualizações (só para o dono): o que mudou fica guardado neste aparelho, por cima do dossier ----
const KA='dossierTerrenos.atual';
let atualMem={}; // fica guardado cifrado com a chave do dossier (lido ao desbloquear, em segredos())
const atualG=()=>atualMem;
function atualPor(g){atualMem=g;if(chaveMem)selaJ(chaveMem,g).then(e=>{try{localStorage.setItem(KA,JSON.stringify(e))}catch(x){}}).catch(()=>{})}
const dataPT=d=>{const x=new Date(d);return `${String(x.getDate()).padStart(2,'0')}-${String(x.getMonth()+1).padStart(2,'0')}-${x.getFullYear()}`};
const plT=(n,a,b)=>n+' '+(n===1?a:b);
const bupiBase=v=>v?v.proc+':'+Math.round(ringArea(v.anel)):'-';
function aplicaAtual(){const g=atualG();
  for(const t of db.terrenos){
    if(!t._m)t._m={pdm:t.pdm,sig:t.pdmSig||'',b:Object.fromEntries(t.artigos.map(a=>[mtzA(a),a.bupi||null]))};
    t.pdm=t._m.pdm;t.pdmSig=t._m.sig;for(const a of t.artigos){const v=t._m.b[mtzA(a)];if(v)a.bupi=v;else delete a.bupi}
    const p=(g.pdm||{})[t.id];if(p&&p.base===t._m.sig){t.pdm=p.txt;t.pdmSig=p.sig}
    const b=(g.bupi||{})[t.id]||{};for(const a of t.artigos){const o=b[mtzA(a)];if(o&&o.v&&o.base===bupiBase(t._m.b[mtzA(a)]))a.bupi=o.v}
    t.verif=(g.ok||{})[t.id]||null;t._q=null}}
async function verificaT(t,hoje){const r={t,ok:true,pdm:null,bupi:[]};
  try{const n=await bupiAgora(t);if(n)for(const a of t.artigos){const k=mtzA(a);if(!(k in n))continue;const v=a.bupi||null,w=n[k];
      if(!w&&v)r.bupi.push({k,tipo:'sumiu',v});else if(w&&bupiMudou(v,w))r.bupi.push({k,tipo:v?'mudou':'novo',v,w})}}
  catch(e){r.ok=false}
  if(t.polys.length&&t.pdm&&PDM_CONC(t))try{const c=await pdmAgora(t);
      if(c.sig===t.pdmSig)r.pdm={igual:true,sig:c.sig,txt:t.pdm.replace(/consultado a [\d-]+/,'consultado a '+hoje)};
      else{const txt=textoPDM(await pdmFracoes(c,4),hoje);r.pdm={igual:semData(txt)===semData(t.pdm),sig:c.sig,txt,antes:t.pdm}}}
    catch(e){r.ok=false}
  return r}
let atzCorre=false;
function abreAtz(){const q=$('quadro');q.innerHTML=`<div class="qtop"><h2>Verificar atualizações</h2><button id="qFecha" type="button">Fechar</button></div>
  <p class="hint">A app volta a consultar, para cada terreno, o BUPi (limites dos artigos) e a Câmara (PDM, RAN e REN), e compara com o que está no dossier. Os mapas da Câmara e do BUPi já vêm sempre do servidor quando há rede. Demora menos de um minuto.</p>
  <div id="atzP" class="art"></div><div id="atzR"></div>`;
  q.hidden=false;document.body.classList.add('q');history.pushState({q:1},'');scrollTo(0,0);$('qFecha').onclick=()=>history.back();
  verificar()}
async function verificar(){if(atzCorre)return;atzCorre=true;const P=h=>{const e=$('atzP');if(e)e.innerHTML=h};
  try{
    P('A descarregar a versão mais recente do dossier…');await carregar();aplicaAtual();
    const T=db.terrenos.filter(t=>t.polys.length),hoje=dataPT(Date.now());let n=0;
    P(`A consultar o BUPi e a Câmara: 0 de ${T.length} terrenos…`);
    const res=await pool(T.map(t=>async()=>{const r=await verificaT(t,hoje);P(`A consultar o BUPi e a Câmara: ${++n} de ${T.length} terrenos…`);return r}),3);
    const okN=res.filter(r=>r.ok).length;
    if(!okN){P('<b>Não foi possível consultar o BUPi nem a Câmara.</b> Confirme que tem rede e tente de novo.');return}
    const g=atualG();g.quando=new Date().toISOString();g.pdm=g.pdm||{};g.bupi=g.bupi||{};g.ok=g.ok||{};
    for(const r of res){const t=r.t;
      if(r.pdm)g.pdm[t.id]={txt:r.pdm.txt,sig:r.pdm.sig,base:t._m.sig};
      for(const x of r.bupi)if(x.w)(g.bupi[t.id]=g.bupi[t.id]||{})[x.k]={v:x.w,base:bupiBase(t._m.b[x.k])};
      if(r.ok)g.ok[t.id]=g.quando}
    atualPor(g);
    aplicaAtual();
    map.eachLayer(l=>{if(l.redraw)l.redraw()}); // as cópias guardadas dos mapas ficam: servem para usar sem rede (sw.js vai sempre primeiro ao servidor)
    const pm=res.filter(r=>r.pdm&&!r.pdm.igual),bm=res.flatMap(r=>r.bupi.map(x=>({...x,t:r.t}))),falhas=res.filter(r=>!r.ok);
    const nB=res.reduce((s,r)=>s+r.t.artigos.filter(a=>a.bupi).length,0);
    const m2=v=>Math.round(ringArea(v.anel)).toLocaleString('pt-PT')+' m²';
    $('atzR')&&($('atzR').innerHTML=`<h3>Resultado de ${hoje}, ${new Date().toTimeString().slice(0,5)}</h3>
     <p><b>PDM, RAN e REN:</b> ${pm.length?`alterações em ${plT(pm.length,'terreno','terrenos')}:`:`sem alterações nos ${res.filter(r=>r.pdm).length} terrenos verificados.`}</p>
     ${pm.length?`<ul>${pm.map(r=>`<li><b>${esc(r.t.nome)}</b><br><span class="hint">Antes:</span> ${esc(semData(r.pdm.antes))}<br><span class="hint">Agora:</span> ${esc(semData(r.pdm.txt))}</li>`).join('')}</ul>`:''}
     <p><b>BUPi:</b> ${bm.length?`alterações em ${plT(bm.length,'artigo','artigos')}:`:`sem alterações (${nB} artigos com limite registado no BUPi).`}</p>
     ${bm.length?`<ul>${bm.map(x=>`<li><b>${esc(x.t.nome)}</b>, ${esc(x.k)}: ${x.tipo==='novo'?`passou a estar no BUPi (processo n.º ${esc(x.w.proc)}, ${m2(x.w)})`:x.tipo==='mudou'?`o limite mudou (${m2(x.v)} → ${m2(x.w)}${x.v.proc!==x.w.proc?`, processo n.º ${esc(x.w.proc)}`:''})`:'já não aparece no BUPi (fica o limite antigo no mapa)'}</li>`).join('')}</ul>`:''}
     <p><b>Mapas:</b> os mapas da Câmara e do BUPi vêm sempre do servidor quando há rede; as cópias guardadas neste aparelho só servem sem rede.</p>
     ${falhas.length?`<p class="hint">Não foi possível verificar ${plT(falhas.length,'terreno','terrenos')}: ${falhas.map(r=>esc(r.t.nome)).join(', ')}. Tente de novo mais tarde.</p>`:''}
     ${pm.length||bm.length?'<p class="hint">O que mudou já aparece neste aparelho (mapa, ficha, PDF e links de partilha). Para passar também aos outros aparelhos com a chave, é preciso atualizar o dossier.</p>':''}`);
    P(`<b>Verificação concluída.</b> ${pm.length+bm.length?`Há ${plT(pm.length+bm.length,'alteração','alterações')}.`:'Não há alterações.'}`);
    toast(pm.length+bm.length?'Verificação concluída: há alterações.':'Verificação concluída: não há alterações.',5000);
    render();draw();
  }catch(e){P('<b>A verificação falhou.</b> Tente de novo daqui a pouco.')}
  finally{atzCorre=false}}
// ---- fotografias de cada terreno (marcos, drone) ----
// As fotos vão cifradas para um repositório público próprio no GitHub (dossier-fotos): sem a chave não se veem.
// Cada foto tem a sua chave; a lista das fotos (i.enc) vai cifrada com a chave das fotos, que está dentro do
// dossier (dados.enc). Um link de partilha leva só as chaves das fotos desse terreno.
// Só envia fotos o aparelho com a chave de acesso do GitHub (fica só nesse aparelho). Até lá, ou sem rede,
// as fotos ficam guardadas neste aparelho (IndexedDB), já cifradas, e aparecem logo na ficha.
const DONO=location.hostname.endsWith('.github.io')?location.hostname.split('.')[0]:'gabrielalmeidacampos-hash';
const FRAW=`https://raw.githubusercontent.com/${DONO}/dossier-fotos/main/`,FAPI=`https://api.github.com/repos/${DONO}/dossier-fotos`,APPAPI=`https://api.github.com/repos/${DONO}/dossier-terrenos`;
const KG='dossierTerrenos.gh',KI='dossierTerrenos.fotosI';
const FTN={marco:'Marco do terreno',drone:'Foto de drone',outra:'Outra fotografia'};
const CAM='<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/></svg>';
let fotosK=[],fIdx={v:1,rev:0,fotos:[]},fFila=[],fEnvia=false,fErro='',ghMem='';
const ghT=()=>ghMem; // a chave do GitHub fica guardada cifrada com a chave do dossier (ver segredos())
async function ghGuarda(tk){ghMem=tk;if(!chaveMem)throw new Error('bloqueada');localStorage.setItem(KG,JSON.stringify(await selaJ(chaveMem,{t:tk})))}
const b64u=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const b64B=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(r.error);r.readAsDataURL(new Blob([b]))});
const hexA=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('');
const aesK=(k,u)=>crypto.subtle.importKey('raw',bin(k),'AES-GCM',false,u);
async function cifraB(k,dados){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aesK(k,['encrypt']),dados)),o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return o}
async function decifraB(k,buf){const u=new Uint8Array(buf);return crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},await aesK(k,['decrypt']),u.subarray(12))}
async function idxCifra(o){const c=fotosK[0],iv=crypto.getRandomValues(new Uint8Array(12));
  return JSON.stringify({v:1,kid:c.id,iv:b64u(iv),ct:b64u(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aesK(c.k,['encrypt']),new TextEncoder().encode(JSON.stringify(o)))))})}
async function idxDecifra(s){const e=JSON.parse(s),c=fotosK.find(x=>x.id===e.kid);if(!c)throw new Error('chave das fotos');
  const o=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bin(e.iv)},await aesK(c.k,['decrypt']),bin(e.ct))));
  return {v:1,rev:N_(o.rev)||0,fotos:(Array.isArray(o.fotos)?o.fotos:[]).map(fRec).filter(Boolean)}}
// fila deste aparelho: fotos novas (já cifradas), alterações e apagamentos ainda por enviar
const fDB=()=>new Promise((ok,no)=>{const q=indexedDB.open('dossierFotos',1);q.onupgradeneeded=()=>q.result.createObjectStore('fila',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
async function filaOp(modo,f){const b=await fDB();return new Promise((ok,no)=>{const tx=b.transaction('fila',modo);let r;const q=f(tx.objectStore('fila'));if(q)q.onsuccess=()=>{r=q.result};tx.oncomplete=()=>{b.close();ok(r)};tx.onerror=tx.onabort=()=>{b.close();no(tx.error)}})}
// na fila, os dados de cada foto (a chave dela, a posição, a legenda) ficam cifrados com a chave das fotos
async function filaPor(x){const c=fotosK[0];if(!c)return filaOp('readwrite',s=>s.put(x));
  const {rec,campos,...r}=x,iv=crypto.getRandomValues(new Uint8Array(12));r.kid=c.id;r.iv=b64u(iv);
  r.ct=b64u(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aesK(c.k,['encrypt']),new TextEncoder().encode(JSON.stringify({rec,campos})))));
  return filaOp('readwrite',s=>s.put(r))}
async function filaLer(){const l=await filaOp('readonly',s=>s.getAll()).then(l=>l||[]).catch(()=>[]),o=[];
  for(const x of l){
    if(!x.ct){o.push(x);if(fotosK[0]&&(x.rec||x.campos))await filaPor(x).catch(()=>{});continue} // da versão anterior: passa a ficar cifrada
    const c=fotosK.find(k=>k.id===x.kid);if(!c)continue;
    try{const p=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bin(x.iv)},await aesK(c.k,['decrypt']),bin(x.ct)))),{kid,iv,ct,...r}=x;
      if(p.rec)r.rec=p.rec;if(p.campos)r.campos=p.campos;o.push(r)}catch(e){}}
  return o}
const filaTira=id=>filaOp('readwrite',s=>s.delete(id));
const vN=v=>{const m=/^(?:([A-Z])-)?P(\d+)$/.exec(v||'');return m?(m[1]?m[1].charCodeAt(0)-64:0)*1e4+ +m[2]:1e9};
const ORD={drone:0,marco:1,outra:2};
const ordemF=(a,b)=>ORD[a.tipo]-ORD[b.tipo]||(a.tipo==='marco'?vN(a.v)-vN(b.v):0)||String(a.data||'').localeCompare(String(b.data||''));
function fotosTodas(){const m=new Map(fIdx.fotos.map(r=>[r.id,{...r}]));
  for(const q of fFila){if(q.op==='add')m.set(q.fid,{...q.rec,fila:1});else if(q.op==='edit'){const r=m.get(q.fid);if(r){Object.assign(r,q.campos);for(const k in q.campos)if(q.campos[k]==='')delete r[k]}}else if(q.op==='del')m.delete(q.fid)}
  return [...m.values()]}
const fotosDe=t=>(ver?(t.fotos||[]):fotosTodas().filter(r=>r.t===t.id)).slice().sort(ordemF);
const fIco=r=>`<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">${r.tipo==='drone'&&r.dir!=null?`<path transform="rotate(${Math.round(r.dir)} 14 14)" d="M14 0 19 8H9z" fill="#ffd166" stroke="#10201a" stroke-width="1"/>`:''}<circle cx="14" cy="14" r="9.5" fill="${r.tipo==='marco'?'#ff6f59':r.tipo==='drone'?'#00463c':'#2b6cb0'}" stroke="#fff" stroke-width="2"/><path d="M9 11.5h2.3l1.2-1.7h3l1.2 1.7H19v6.2H9z" fill="#fff"/><circle cx="14" cy="14.6" r="1.7" fill="${r.tipo==='marco'?'#ff6f59':r.tipo==='drone'?'#00463c':'#2b6cb0'}"/></svg>`;
const fTit=r=>r.tipo==='marco'?(r.v?'Marco '+r.v:'Marco'):r.tipo==='drone'?'Foto de drone':'Fotografia';
const dataF=d=>{const m=/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d:\d\d))?/.exec(d||'');return m?`${m[3]}-${m[2]}-${m[1]}${m[4]?' '+m[4]:''}`:''};
const dLoc=ms=>{const d=new Date(ms),z=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`};
const vertsT=t=>t.polys.flatMap((p,ri)=>p.map((x,j)=>({n:pnome(t,ri,j),ll:x})));
const fNome=(t,r)=>`${(t.nome||'terreno').replace(/[^\w\-À-ú ]+/g,'').trim()} - ${fTit(r)}${r.data?' '+r.data.slice(0,10):''}.jpg`;
// imagens: pequena (p) para as miniaturas, grande (g) para ver; decifradas só aqui, na memória
const fURL=new Map();
function fotoURL(r,q){const ch=r.id+q;if(fURL.has(ch))return fURL.get(ch);
  const p=(async()=>{const fq=fFila.find(x=>x.op==='add'&&x.fid===r.id);let buf;
    if(fq)buf=q==='p'?fq.thumb:fq.full;
    else{const x=await fetch(FRAW+'f/'+r.id+(q==='p'?'.p':'')+'.enc');if(!x.ok)throw new Error('HTTP '+x.status);buf=await x.arrayBuffer()}
    return URL.createObjectURL(new Blob([await decifraB(r.k,buf)],{type:'image/jpeg'}))})();
  fURL.set(ch,p);p.catch(()=>fURL.delete(ch));return p}
function fotoPDF(r){const ch=r.id+'d';if(fURL.has(ch))return fURL.get(ch);
  const p=(async()=>{const im=new Image();im.src=await fotoURL(r,'g');await im.decode();
    const s=Math.min(1,1100/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);
    const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);
    return URL.createObjectURL(await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('jpeg')),'image/jpeg',.8)))})();
  fURL.set(ch,p);p.catch(()=>fURL.delete(ch));return p}
async function fotosCarregar(){
  if(ver||!fotosK.length)return;
  fFila=await filaLer();
  let s=null,loc=null,rem=null,env=null;try{s=localStorage.getItem(KI)}catch(e){}
  if(s)try{loc=await idxDecifra(s)}catch(e){}
  try{let r=null;const tk=ghT();
    // com a chave do GitHub lê-se pela API (sempre a versão acabada de enviar); sem ela, pelo raw (pode atrasar uns minutos)
    if(tk&&navigator.onLine!==false)try{r=await fetch(FAPI+'/contents/i.enc',{cache:'no-store',headers:{Authorization:'Bearer '+tk,Accept:'application/vnd.github.raw'}});if(r.status===401)fErro='a chave de acesso do GitHub já não é válida (pode ter sido apagada).';if(!r.ok&&r.status!==404)r=null}catch(e){r=null}
    if(!r)r=await fetch(FRAW+'i.enc',{cache:'no-cache'});
    if(r.ok){env=await r.text();rem=await idxDecifra(env)}else if(r.status===404)rem={v:1,rev:0,fotos:[]}}catch(e){}
  const o=rem&&(!loc||rem.rev>=loc.rev)?rem:loc;
  if(o){fIdx=o;if(o===rem&&env)try{localStorage.setItem(KI,env)}catch(e){}}
  fRefaz();fotosEnviar()}
function fRefaz(){if(pr)return;const t=vista==='t'&&cur();if(t&&$('fSec')){$('fSec').innerHTML=fotosH(t);bindFotos(t);
  const o=document.querySelector('#cShare [data-o="fotos"]');if(o)o.parentNode.hidden=!fotosDe(t).length} // as fotos podem chegar depois de a ficha abrir
  draw()}
function fEstado(t){const nt=fFila.filter(x=>x.op==='add'&&x.rec.t===t.id).length,na=fFila.filter(x=>x.op==='add').length;
  if(!ghT())return `${nt?plT(nt,'foto guardada','fotos guardadas')+' só neste aparelho. ':''}Para as fotos ficarem no dossier e aparecerem nos outros telemóveis com a chave, ligue a app ao GitHub (faz-se uma vez). <button type="button" class="lnk" id="bGh">Ligar ao GitHub</button>`;
  if(fEnvia)return 'A enviar as fotos para o dossier…';
  if(fErro)return `As fotos ainda não foram enviadas: ${esc(fErro)} <button type="button" class="lnk" id="bGh">Ligação ao GitHub</button>`;
  if(fFila.length){const x=na?plT(na,'foto por enviar','fotos por enviar'):'Alterações por enviar';return navigator.onLine===false?`${x}: ${na===1?'vai':'vão'} quando houver rede.`:x+'.'}
  return 'As fotos ficam no dossier, cifradas, e aparecem em todos os telemóveis com a chave.'}
function fEst(){const t=vista==='t'&&cur(),e=$('fEst');if(t&&e){e.innerHTML=fEstado(t);if($('bGh'))$('bGh').onclick=abreGh}}
function fotosH(t){const fs=fotosDe(t),dono=!ver&&fotosK.length>0;
  if(!fs.length&&!dono)return '';
  return `<h3>Fotografias${fs.length?` <span class="hint">(${fs.length})</span>`:''}</h3>
  ${fs.length?`<div class="fgal">${fs.map(r=>`<button type="button" class="fth" data-f="${esc(r.id)}" aria-label="${esc(fTit(r))}"><img alt="" data-fi="${esc(r.id)}">${r.tipo!=='outra'?`<span class="ftag">${esc(r.tipo==='marco'?(r.v||'Marco'):'Drone')}</span>`:''}${r.fila?'<span class="fq">por enviar</span>':''}</button>`).join('')}</div>`:'<p class="hint">Ainda sem fotografias. Junte fotos dos marcos (ficam com a posição do GPS) ou fotos de drone.</p>'}
  ${dono?`<div class="row fbt">${t.polys.length?`<button type="button" id="bFotoM">${CAM} Fotografar marco</button>`:''}<button type="button" id="bFotoA">${t.polys.length?'Juntar fotos (galeria, drone)':CAM+' Juntar fotos'}</button></div><p class="hint" id="fEst">${fEstado(t)}</p>`:''}`}
function bindFotos(t){const s=$('fSec');if(!s)return;
  const fs=fotosDe(t);
  s.querySelectorAll('img[data-fi]').forEach(im=>{const r=fs.find(x=>x.id===im.dataset.fi);if(r)fotoURL(r,'p').then(u=>{im.src=u}).catch(()=>im.parentNode.classList.add('ferr'))});
  s.querySelectorAll('.fth').forEach(b=>b.onclick=()=>abreFoto(t,b.dataset.f));
  if($('bFotoM'))$('bFotoM').onclick=()=>escolheFotos({t:t.id,tipo:'marco',cam:true});
  if($('bFotoA'))$('bFotoA').onclick=()=>escolheFotos({t:t.id});
  if($('bGh'))$('bGh').onclick=abreGh}
// ler a data, a posição e os dados do drone guardados dentro da foto (EXIF e XMP)
function exif(buf){const o={};try{const v=new DataView(buf);if(v.getUint16(0)!==0xFFD8)return o;let p=2;
  while(p+4<=v.byteLength){const m=v.getUint16(p);if((m&0xFF00)!==0xFF00)break;const mk=m&0xFF;if(mk===0xD9||mk===0xDA)break;const len=v.getUint16(p+2);
    if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC){o.h=v.getUint16(p+5);o.w=v.getUint16(p+7)}
    else if(mk===0xE1){const s=p+4;if(v.getUint32(s)===0x45786966)tiff(v,s+6,o);
      else{const t=new TextDecoder().decode(new Uint8Array(buf,s,Math.max(0,Math.min(len-2,v.byteLength-s))));if(t.startsWith('http://ns.adobe.com/xap/1.0/'))xmp(t,o)}}
    p+=2+len}}catch(e){}return o}
function tiff(v,b,o){const le=v.getUint16(b)===0x4949,u16=x=>v.getUint16(x,le),u32=x=>v.getUint32(x,le),rat=x=>{const d=u32(x+4);return d?u32(x)/d:0};
  const ifd=(off,f)=>{const n=u16(b+off);for(let i=0;i<n;i++){const e=b+off+2+i*12;f(u16(e),u32(e+4),e+8)}};
  const str=(c,vo)=>{const at=c>4?b+u32(vo):vo;let s='';for(let i=0;i<c;i++){const x=v.getUint8(at+i);if(!x)break;s+=String.fromCharCode(x)}return s.trim()};
  let gp=0,ex=0;
  ifd(u32(b+4),(tg,c,vo)=>{if(tg===0x010F)o.make=str(c,vo);else if(tg===0x0110)o.model=str(c,vo);else if(tg===0x0112)o.ori=u16(vo);else if(tg===0x8825)gp=u32(vo);else if(tg===0x8769)ex=u32(vo)});
  if(ex)ifd(ex,(tg,c,vo)=>{if(tg===0x9003)o.data=str(c,vo)});
  if(gp){const g={};ifd(gp,(tg,c,vo)=>{if(tg===1||tg===3)g[tg]=String.fromCharCode(v.getUint8(vo));else if(tg===5)g[5]=v.getUint8(vo);else if(tg===2||tg===4){const a=b+u32(vo);g[tg]=rat(a)+rat(a+8)/60+rat(a+16)/3600}else if(tg===6||tg===0x11)g[tg]=rat(b+u32(vo))});
    if(g[2]!=null&&g[4]!=null&&(g[2]||g[4])){o.lat=g[2]*(g[1]==='S'?-1:1);o.lon=g[4]*(g[3]==='W'?-1:1)}
    if(g[0x11]!=null)o.dir=g[0x11]}}
function xmp(t,o){const g=n=>{const m=new RegExp('drone-dji:'+n+'(?:="([^"]*)"|>([^<]*)<)').exec(t);return m?parseFloat(m[1]??m[2]):NaN};
  if(!/drone-dji:/.test(t))return;
  const la=g('GpsLatitude'),lo=Number.isFinite(g('GpsLongitude'))?g('GpsLongitude'):g('GpsLongtitude');
  if(o.lat==null&&Number.isFinite(la)&&Number.isFinite(lo)&&(la||lo)){o.lat=la;o.lon=lo}
  o.dj={alt:g('RelativeAltitude'),yaw:Number.isFinite(g('GimbalYawDegree'))?g('GimbalYawDegree'):g('FlightYawDegree'),pitch:g('GimbalPitchDegree')}}
// reduzir no próprio aparelho (máx. 2048 px; miniatura 360 px), rodada como deve ser; sai sem os dados EXIF
async function reduz(f,ex){const M=2048,rot=ex.ori>=5&&ex.ori<=8,W=rot?ex.h:ex.w,H=rot?ex.w:ex.h;let b=null;
  if(W&&H&&Math.max(W,H)>M){const s=M/Math.max(W,H);try{b=await createImageBitmap(f,{resizeWidth:Math.round(W*s),resizeHeight:Math.round(H*s),resizeQuality:'high',imageOrientation:'from-image'})}catch(e){b=null}}
  if(!b)b=await createImageBitmap(f);
  let w=b.width,h=b.height;const s=Math.min(1,M/Math.max(w,h));w=Math.round(w*s);h=Math.round(h*s);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(b,0,0,w,h);if(b.close)b.close();
  const jpg=(cv,q)=>new Promise((ok,no)=>cv.toBlob(x=>x?ok(x):no(new Error('jpeg')),'image/jpeg',q));
  const s2=Math.min(1,360/Math.max(w,h)),c2=document.createElement('canvas');c2.width=Math.round(w*s2);c2.height=Math.round(h*s2);const g2=c2.getContext('2d');g2.imageSmoothingQuality='high';g2.drawImage(c,0,0,c2.width,c2.height);
  return {full:await jpg(c,.82),thumb:await jpg(c2,.72),w,h}}
async function prepFoto(f,o){const buf=await f.arrayBuffer(),ex=exif(buf),r=await reduz(f,ex);
  const dm=/^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d)/.exec(ex.data||'');
  const it={...r,u:URL.createObjectURL(r.thumb),data:dm&&+dm[1]>1990?`${dm[1]}-${dm[2]}-${dm[3]}T${dm[4]}`:dLoc(f.lastModified||Date.now())};
  if(ex.lat!=null&&Math.abs(ex.lat)<=90&&Math.abs(ex.lon)<=180){it.ll=[+ex.lat.toFixed(7),+ex.lon.toFixed(7)];it.fonte='foto'}
  if(ex.dj){if(Number.isFinite(ex.dj.alt))it.alt=+ex.dj.alt.toFixed(1);if(Number.isFinite(ex.dj.yaw))it.dir=Math.round((ex.dj.yaw%360+360)%360)}else if(ex.dir!=null)it.dir=Math.round(ex.dir);
  it.tipo=o.tipo||(ex.dj||/\b(dji|autel|parrot|skydio|hubsan|fimi|potensic)\b/i.test(ex.make||'')?'drone':'outra');
  return it}
const posAgora=()=>new Promise(ok=>{if(!navigator.geolocation||!window.isSecureContext)return ok(null);
  navigator.geolocation.getCurrentPosition(x=>ok({p:[x.coords.latitude,x.coords.longitude],acc:x.coords.accuracy||0}),()=>ok(null),{enableHighAccuracy:true,timeout:30000,maximumAge:15000})});
function escolheFotos(o){document.querySelectorAll('input.fin').forEach(x=>x.remove());
  const i=document.createElement('input');i.type='file';i.accept='image/*';i.className='fin';i.hidden=true;
  if(o.cam){i.setAttribute('capture','environment');if(!(gpsW!==null&&gpsP))o.pos=posAgora()}else i.multiple=true; // a posição pede-se já, enquanto se tira a foto
  i.onchange=()=>{const fs=[...i.files];i.remove();if(fs.length)novasFotos(fs,o)};
  document.body.append(i);i.click()}
function abreOv(q){q.hidden=false;document.body.classList.add('q');history.pushState({q:1},'');scrollTo(0,0);$('qFecha').onclick=()=>history.back()}
function fnPos(el,x,t,vPre){const s=el.querySelector('select[data-k=v]'),h=el.querySelector('.fpos');
  if(!x.ll){h.textContent=x.espera?'A obter a posição do GPS…':'Sem posição: a foto fica na ficha, sem lugar no mapa.';if(s&&vPre&&!s.dataset.toque)s.value=vPre;return}
  const d=vertsT(t).map(v=>({n:v.n,d:dist(x.ll,v.ll)}));
  if(s){[...s.options].forEach(op=>{const z=d.find(q=>q.n===op.value);if(z)op.textContent=`${z.n} (a ${fmtD(z.d)})`});
    const b=d.reduce((m,q)=>!m||q.d<m.d?q:m,null);if(!s.dataset.toque){if(vPre)s.value=vPre;else if(b&&b.d<=Math.max(25,(x.pr||0)*1.5))s.value=b.n}}
  h.textContent=`Posição ${x.fonte==='gps'?'do GPS':'guardada na foto'}${x.pr?' (±'+fmtD(x.pr)+')':''}.`}
async function novasFotos(fs,o){const t=db.terrenos.find(x=>x.id===o.t);if(!t)return;
  const q=$('quadro');q.innerHTML=`<div class="qtop"><h2>${fs.length>1?'Novas fotografias':'Nova fotografia'}</h2><button id="qFecha" type="button">Cancelar</button></div><p class="hint">${esc(t.nome)}</p><div id="fnL"><p class="hint">A preparar ${plT(fs.length,'fotografia','fotografias')}…</p></div>`;
  abreOv(q);
  const its=[];for(const f of fs){try{its.push(await prepFoto(f,o))}catch(e){its.push({erro:1,nome:f.name||''})}}
  if(q.hidden||!$('fnL'))return; // cancelou entretanto
  const vts=vertsT(t),bons=its.filter(x=>!x.erro);
  if(o.cam&&bons[0]&&!bons[0].ll){const x=bons[0];if(gpsW!==null&&gpsP){x.ll=gpsP.p.slice();x.pr=gpsP.acc;x.fonte='gps'}else if(o.pos)x.espera=1}
  $('fnL').innerHTML=its.map((x,i)=>x.erro?`<div class="fnov"><p class="hint">Não foi possível abrir ${esc(x.nome||'esta imagem')}: formato não suportado (use fotografias JPEG).</p></div>`:
   `<div class="fnov" data-i="${i}"><img alt="" src="${x.u}"><div class="fnc">
    <label>Tipo<select data-k="tipo">${Object.entries(FTN).map(([k,n])=>`<option value="${k}"${x.tipo===k?' selected':''}>${n}</option>`).join('')}</select></label>
    ${vts.length?`<label class="fvl"${x.tipo==='marco'?'':' hidden'}>Qual marco<select data-k="v"><option value="">— sem vértice —</option>${vts.map(v=>`<option value="${esc(v.n)}">${esc(v.n)}</option>`).join('')}</select></label>`:''}
    <label>Legenda<input data-k="txt" maxlength="300" placeholder="Opcional (ex.: marco de pedra junto ao muro)"></label>
    <p class="hint fpos"></p></div></div>`).join('')+(bons.length?`<div class="row"><button class="pri" id="fnG" type="button">${bons.length>1?'Guardar as '+bons.length+' fotografias':'Guardar fotografia'}</button></div>`:'');
  q.querySelectorAll('.fnov[data-i]').forEach(el=>{const x=its[+el.dataset.i],tp=el.querySelector('[data-k=tipo]'),vs=el.querySelector('[data-k=v]');
    tp.onchange=()=>{const l=el.querySelector('.fvl');if(l)l.hidden=tp.value!=='marco'};if(vs)vs.onchange=()=>{vs.dataset.toque=1};
    fnPos(el,x,t,o.v)});
  if(o.cam&&bons[0]&&bons[0].espera)o.pos.then(g=>{const x=bons[0];x.espera=0;if(g){x.ll=g.p;x.pr=g.acc;x.fonte='gps'}const el=q.querySelector(`.fnov[data-i="${its.indexOf(x)}"]`);if(el)fnPos(el,x,t,o.v)});
  if(!$('fnG'))return;
  $('fnG').onclick=async()=>{const bt=$('fnG');bt.disabled=true;bt.textContent='A guardar…';
    try{let n=0;for(const el of q.querySelectorAll('.fnov[data-i]')){const x=its[+el.dataset.i],V=k=>{const e=el.querySelector(`[data-k=${k}]`);return e?e.value:''};
        const tipo=FTN[V('tipo')]?V('tipo'):'outra',v=tipo==='marco'?V('v'):'',txt=V('txt').trim().slice(0,300);
        const id=hexA(8),k=b64u(crypto.getRandomValues(new Uint8Array(32)));
        const rec={id,k,t:t.id,tipo,data:x.data,w:x.w,h:x.h,em:new Date().toISOString()};
        if(v)rec.v=v;if(txt)rec.txt=txt;if(x.ll){rec.ll=x.ll;rec.fonte=x.fonte;if(x.pr)rec.pr=Math.round(x.pr)}if(x.alt!=null)rec.alt=x.alt;if(x.dir!=null)rec.dir=x.dir;
        const full=await cifraB(k,new Uint8Array(await x.full.arrayBuffer())),thumb=await cifraB(k,new Uint8Array(await x.thumb.arrayBuffer()));
        await filaPor({id,op:'add',fid:id,rec,full,thumb});n++;
        fURL.set(id+'p',Promise.resolve(x.u));fURL.set(id+'g',Promise.resolve(URL.createObjectURL(x.full)))}
      try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
      fFila=await filaLer();history.back();fRefaz();toast(n>1?n+' fotografias guardadas.':'Fotografia guardada.');fotosEnviar()}
    catch(e){bt.disabled=false;bt.textContent='Guardar';toast('Não foi possível guardar as fotografias neste aparelho.',6000)}}}
// ver as fotografias em grande
let fv=null;
function abreFoto(t,id){const l=fotosDe(t),i=l.findIndex(r=>r.id===id);if(i<0)return;fv={t,l,i};$('fotoV').hidden=false;document.body.classList.add('fv');history.pushState({fv:1},'');fvMostra()}
function fechaFV(){$('fotoV').hidden=true;$('fotoV').innerHTML='';document.body.classList.remove('fv');fv=null}
addEventListener('popstate',()=>{if(!$('fotoV').hidden)fechaFV()});
const fvVai=d=>{if(!fv||fv.l.length<2)return;fv.i=(fv.i+d+fv.l.length)%fv.l.length;fvMostra()};
document.addEventListener('keydown',e=>{if(!fv)return;if(e.key==='ArrowRight')fvVai(1);else if(e.key==='ArrowLeft')fvVai(-1);else if(e.key==='Escape')history.back()});
function fvMostra(){const {t,l,i}=fv,r=l[i],v=$('fotoV'),pode=!ver&&(r.fila||ghT());
  const pz=r.ll&&t.polys.length?perto(r.ll,t).vt:null;
  v.innerHTML=`<div class="fvtop"><span class="fvt">${esc(fTit(r))}${r.data?' · '+esc(dataF(r.data)):''}${l.length>1?` <span class="fvc">${i+1} de ${l.length}</span>`:''}</span><button type="button" id="fvX">Fechar</button></div>
  <div class="fvimg"><img id="fvI" alt="${esc(fTit(r))}">${l.length>1?'<button type="button" class="fvp" id="fvA" aria-label="Anterior">‹</button><button type="button" class="fvn" id="fvS" aria-label="Seguinte">›</button>':''}</div>
  <div class="fvinf">${r.txt?`<p>${esc(r.txt)}</p>`:''}<p class="hint">${r.ll?`Posição ${r.fonte==='gps'?'do GPS':'guardada na foto'}${r.pr?' (±'+fmtD(r.pr)+')':''}${pz?`, a ${fmtD(pz.d)} do vértice ${esc(pz.n)}`:''}.`:'Sem posição no mapa.'}${r.tipo==='drone'&&r.alt?` Drone a ${Math.round(r.alt)} m de altura.`:''}${r.fila?' Ainda não foi enviada para o dossier.':''}</p>
  <div class="row">${r.ll?'<button type="button" id="fvMapa">Ver no mapa</button>':''}<a class="btn" id="fvDl" download="${esc(fNome(t,r))}">Descarregar</a>${pode?'<button type="button" id="fvEd">Editar</button><button type="button" id="fvDel">Apagar</button>':''}</div><div id="fvF"></div></div>`;
  const im=$('fvI');fotoURL(r,'p').then(u=>{if(fv&&fv.l[fv.i]===r&&!im.dataset.g)im.src=u}).catch(()=>{});
  fotoURL(r,'g').then(u=>{if(fv&&fv.l[fv.i]===r){im.src=u;im.dataset.g=1;$('fvDl').href=u}}).catch(()=>{if(fv&&fv.l[fv.i]===r&&!im.src)im.alt='Não foi possível abrir esta fotografia.'});
  $('fvX').onclick=()=>history.back();
  if($('fvA')){$('fvA').onclick=()=>fvVai(-1);$('fvS').onclick=()=>fvVai(1)}
  let x0=null;const z=v.querySelector('.fvimg');z.ontouchstart=e=>{x0=e.touches.length===1?e.touches[0].clientX:null};z.ontouchend=e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>60)fvVai(dx<0?1:-1)};
  if($('fvMapa'))$('fvMapa').onclick=()=>{const p=r.ll;history.back();setTimeout(()=>{map.setView(p,Math.max(map.getZoom(),19));scrollTo({top:0,behavior:'smooth'})},50)};
  if($('fvEd'))$('fvEd').onclick=()=>{const vts=vertsT(t);$('fvF').innerHTML=`<div class="fved"><label>Tipo<select id="fvTp">${Object.entries(FTN).map(([k,n])=>`<option value="${k}"${r.tipo===k?' selected':''}>${n}</option>`).join('')}</select></label>${vts.length?`<label id="fvVl"${r.tipo==='marco'?'':' hidden'}>Qual marco<select id="fvV"><option value="">— sem vértice —</option>${vts.map(x=>`<option value="${esc(x.n)}"${x.n===r.v?' selected':''}>${esc(x.n)}</option>`).join('')}</select></label>`:''}<label>Legenda<input id="fvTx" maxlength="300" value="${esc(r.txt||'')}"></label><div class="row"><button class="pri" type="button" id="fvGu">Guardar alterações</button></div></div>`;
    $('fvTp').onchange=()=>{if($('fvVl'))$('fvVl').hidden=$('fvTp').value!=='marco'};
    $('fvGu').onclick=async()=>{const tipo=$('fvTp').value,c={tipo,v:tipo==='marco'&&$('fvV')?$('fvV').value:'',txt:$('fvTx').value.trim().slice(0,300)};await fotoMuda(r.id,c);Object.assign(r,c);for(const k in c)if(c[k]==='')delete r[k];fv.l=fotosDe(t);fv.i=Math.max(0,fv.l.findIndex(x=>x.id===r.id));fvMostra();toast('Alterações guardadas.')}};
  if($('fvDel'))$('fvDel').onclick=async()=>{if(!confirm('Apagar esta fotografia do dossier?'))return;await fotoApaga(r.id);fv.l=fotosDe(t);if(!fv.l.length){history.back();return}fv.i=Math.min(fv.i,fv.l.length-1);fvMostra();toast('Fotografia apagada.')}}
async function fotoMuda(id,c){const a=fFila.find(x=>x.op==='add'&&x.fid===id);
  if(a){Object.assign(a.rec,c);for(const k in c)if(c[k]==='')delete a.rec[k];await filaPor(a)}
  else{const e=fFila.find(x=>x.id==='e'+id);await filaPor({id:'e'+id,op:'edit',fid:id,campos:{...(e?e.campos:{}),...c}})}
  fFila=await filaLer();fRefaz();fotosEnviar()}
async function fotoApaga(id){const a=fFila.find(x=>x.op==='add'&&x.fid===id);
  if(a)await filaTira(id);else await filaPor({id:'d'+id,op:'del',fid:id});
  if(fFila.some(x=>x.id==='e'+id))await filaTira('e'+id);
  fFila=await filaLer();fURL.delete(id+'p');fURL.delete(id+'g');fURL.delete(id+'d');fRefaz();fotosEnviar()}
// enviar para o GitHub: um commit por lote (fotos novas, alterações e a lista nova, cifrada)
async function gh(u,o={}){const r=await fetch(u.startsWith('http')?u:FAPI+u,{method:o.method||'GET',cache:'no-store',headers:{Authorization:'Bearer '+ghT(),Accept:o.raw?'application/vnd.github.raw':'application/vnd.github+json',...(o.body?{'Content-Type':'application/json'}:{})},body:o.body?JSON.stringify(o.body):undefined});
  if(o.raw)return r;if(!r.ok){const e=new Error('GitHub '+r.status);e.status=r.status;throw e}return r.status===204?null:r.json()}
const LEIAME='# Fotografias cifradas\n\nFicheiros cifrados da app Dossier de Terrenos. Sem a chave não se conseguem ver.\n';
async function ghHead(){try{return (await gh('/git/ref/heads/main')).object.sha}catch(e){if(e.status!==409&&e.status!==404)throw e}
  // repositório ainda vazio: o primeiro ficheiro tem de ir pela API de conteúdos
  await gh('/contents/README.md',{method:'PUT',body:{message:'Início',content:await b64B(new TextEncoder().encode(LEIAME))}});
  return (await gh('/git/ref/heads/main')).object.sha}
async function fotosEnviar(){
  if(fEnvia||ver||!fotosK.length||!ghT()||navigator.onLine===false)return;
  fFila=await filaLer();if(!fFila.length)return;
  fEnvia=true;fErro='';fEst();let feitas=0;
  try{
    while(fFila.length){
      const adds=fFila.filter(x=>x.op==='add').slice(0,6),lote=[...adds,...fFila.filter(x=>x.op!=='add')];let ok=false;
      for(let tent=0;tent<3&&!ok;tent++){
        const head=await ghHead(),com=await gh('/git/commits/'+head);
        let idx={v:1,rev:0,fotos:[]};const ri=await gh('/contents/i.enc?ref='+head,{raw:1});
        if(ri.ok)idx=await idxDecifra(await ri.text());else if(ri.status!==404){const e=new Error('lista');e.status=ri.status;throw e}
        const m=new Map(idx.fotos.map(r=>[r.id,r])),arv=[];
        for(const q of lote){
          if(q.op==='add'){m.set(q.fid,q.rec);q.sha=q.sha||{};
            for(const[s,b]of[['',q.full],['.p',q.thumb]]){if(!q.sha[s])q.sha[s]=(await gh('/git/blobs',{method:'POST',body:{content:await b64B(b),encoding:'base64'}})).sha;arv.push({path:`f/${q.fid}${s}.enc`,mode:'100644',type:'blob',sha:q.sha[s]})}}
          else if(q.op==='edit'){const r=m.get(q.fid);if(r){Object.assign(r,q.campos);for(const k in q.campos)if(q.campos[k]==='')delete r[k]}}
          else if(q.op==='del'&&m.has(q.fid)){m.delete(q.fid);for(const s of['','.p'])arv.push({path:`f/${q.fid}${s}.enc`,mode:'100644',type:'blob',sha:null})}}
        const novo={v:1,rev:idx.rev+1,fotos:[...m.values()].map(fRec).filter(Boolean)},env=await idxCifra(novo);
        arv.push({path:'i.enc',mode:'100644',type:'blob',sha:(await gh('/git/blobs',{method:'POST',body:{content:env,encoding:'utf-8'}})).sha});
        const tr=await gh('/git/trees',{method:'POST',body:{base_tree:com.tree.sha,tree:arv}});
        const c=await gh('/git/commits',{method:'POST',body:{message:'Atualização',tree:tr.sha,parents:[head]}});
        try{await gh('/git/refs/heads/main',{method:'PATCH',body:{sha:c.sha}});ok=true}catch(e){if(e.status!==422)throw e;continue} // outro aparelho enviou entretanto: volta a tentar
        fIdx=novo;try{localStorage.setItem(KI,env)}catch(e){}
        if('caches' in window)try{const cc=await caches.open('dossier-fotos-v1');for(const q of adds){await cc.put(FRAW+'f/'+q.fid+'.enc',new Response(q.full));await cc.put(FRAW+'f/'+q.fid+'.p.enc',new Response(q.thumb))}}catch(e){}
        for(const q of lote)await filaTira(q.id);feitas+=adds.length}
      if(!ok){const e=new Error('conflito');e.status=409;throw e}
      fFila=await filaLer()}
    if(feitas)toast(feitas>1?feitas+' fotografias enviadas para o dossier.':'Fotografia enviada para o dossier.')}
  catch(e){fErro=e.status===401?'a chave de acesso do GitHub já não é válida (pode ter sido apagada).':e.status===403?'a chave de acesso não tem permissão para escrever no repositório das fotos.':e.status===404?'não encontrei o repositório dossier-fotos no GitHub.':navigator.onLine===false?'':'o GitHub não respondeu; a app volta a tentar mais tarde.';fFila=await filaLer()}
  finally{fEnvia=false;fRefaz()}}
addEventListener('online',()=>{fEst();fotosEnviar()});addEventListener('offline',fEst);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)fotosEnviar()});
// ligar este aparelho ao GitHub (uma vez): repositório dossier-fotos + chave de acesso só para ele
const NOVO_REPO=`https://github.com/new?owner=${DONO}&name=dossier-fotos&visibility=public&description=${encodeURIComponent('Fotografias cifradas do dossier de terrenos')}`;
const NOVA_CHAVE=`https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Fotos do dossier')}&description=${encodeURIComponent('A app Dossier de Terrenos guarda aqui as fotos cifradas, só no repositório dossier-fotos')}&expires_in=none&contents=write`;
async function ghLigar(tk){const J=(u,o={})=>fetch(u,{cache:'no-store',method:o.method||'GET',headers:{Authorization:'Bearer '+tk,Accept:'application/vnd.github+json',...(o.body?{'Content-Type':'application/json'}:{})},body:o.body?JSON.stringify(o.body):undefined});
  let r=await J(FAPI);
  if(r.status===401)return 'Esta chave não é válida. Confirme que a copiou inteira (começa por github_pat_).';
  if(r.status===404||r.status===403)return 'Não encontrei o repositório dossier-fotos na sua conta. Faça primeiro o passo 1.';
  if(!r.ok)return `O GitHub não respondeu como esperado (${r.status}). Tente de novo daqui a pouco.`;
  if((await r.json()).private)return 'O repositório dossier-fotos está privado. Tem de ser público para as fotos aparecerem nos outros telemóveis (vão cifradas: sem a chave ninguém as vê). Mude em Settings › Change repository visibility.';
  r=await J(APPAPI+'/git/blobs',{method:'POST',body:{content:'teste',encoding:'utf-8'}}); // a chave não pode servir para mexer na própria app
  if(r.status===201)return 'Esta chave também consegue alterar a própria app (o repositório dossier-terrenos). Por segurança, apague-a no GitHub e crie outra só para o dossier-fotos: no passo 2 escolha "Only select repositories" e só esse repositório.';
  const ref=await J(FAPI+'/git/ref/heads/main');
  r=ref.status===409||ref.status===404?await J(FAPI+'/contents/README.md',{method:'PUT',body:{message:'Início',content:await b64B(new TextEncoder().encode(LEIAME))}}):await J(FAPI+'/git/blobs',{method:'POST',body:{content:'teste',encoding:'utf-8'}});
  if(r.status===403||r.status===404)return 'A chave não tem permissão para guardar fotos no dossier-fotos. No passo 2, confirme que escolheu esse repositório em "Only select repositories" e que "Contents" está em "Read and write".';
  if(!r.ok)return `O GitHub não respondeu como esperado (${r.status}). Tente de novo daqui a pouco.`;
  try{await ghGuarda(tk)}catch(e){ghMem='';return 'Não foi possível guardar a chave neste aparelho.'}
  return ''}
function abreGh(){const q=$('quadro'),lig=!!ghT();
  q.innerHTML=`<div class="qtop"><h2>Guardar as fotos no GitHub</h2><button id="qFecha" type="button">Fechar</button></div>
  <p>As fotos vão cifradas para um repositório próprio no GitHub, o <b>dossier-fotos</b>, e aparecem em todos os telemóveis com a chave do dossier, tal como os terrenos. Sem a chave ninguém as vê.</p>
  ${lig?'<p><b>Este aparelho já está ligado.</b> As fotos novas são enviadas sozinhas quando há rede.</p><div class="row"><button type="button" id="ghSai">Desligar este aparelho</button></div>':`<p>Faz-se uma vez, neste aparelho:</p>
  <ol class="ghp"><li><a class="btn" href="${esc(NOVO_REPO)}" target="_blank" rel="noopener">1. Criar o repositório</a><span class="hint">O GitHub abre já preenchido (nome dossier-fotos, público). Carregue em <b>Create repository</b>.</span></li>
  <li><a class="btn" href="${esc(NOVA_CHAVE)}" target="_blank" rel="noopener">2. Criar a chave de acesso</a><span class="hint">Em <b>Repository access</b> escolha <b>Only select repositories</b> e selecione <b>dossier-fotos</b>. O resto já vem preenchido. Carregue em <b>Generate token</b> e copie a chave (começa por github_pat_).</span></li>
  <li><span>3. Cole aqui a chave e carregue em Ligar:</span><input id="ghTk" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" aria-label="Chave de acesso do GitHub"><div class="row"><button class="pri" type="button" id="ghOk">Ligar</button></div><p class="hint" id="ghR" role="status"></p></li></ol>`}
  <p class="hint">A chave de acesso fica só neste aparelho e só dá para o repositório das fotos: não mexe na app nem noutros repositórios. Não a envie a ninguém. Pode apagá-la quando quiser no GitHub, em Settings › Developer settings › Personal access tokens.</p>`;
  abreOv(q);
  if($('ghSai'))$('ghSai').onclick=()=>{ghMem='';try{localStorage.removeItem(KG)}catch(e){}history.back();fRefaz();toast('Este aparelho deixou de enviar fotos.')};
  if($('ghOk'))$('ghOk').onclick=async()=>{const tk=$('ghTk').value.trim(),R=$('ghR'),b=$('ghOk');
    if(!/^(github_pat_|ghp_)\w{20,}$/.test(tk)){R.textContent='Cole a chave inteira, que começa por github_pat_.';return}
    b.disabled=true;R.textContent='A confirmar a chave…';
    let m;try{m=await ghLigar(tk)}catch(e){m='Sem ligação ao GitHub. Confirme que tem rede e tente de novo.'}
    b.disabled=false;if(m){R.textContent=m;return}
    fErro='';history.back();toast('Ligado ao GitHub: as fotos vão para o dossier.',5000);fRefaz();fotosEnviar()}}
// ---- mapas sem rede: guardar a imagem aérea à volta de todos os terrenos (o sw.js usa-a quando não há rede) ----
// Fica numa cache própria, que o limite das imagens já vistas não apaga.
const CAMPO='dossier-campo-v1',KM='dossierTerrenos.campo',CAMPO_DIAS=90*864e5;
let cpo=null; // a guardar agora: {n,tot,falhas,para}
function campoURLs(){const S=new Map(),lay=dgt25,m0=lay._map;lay._map=map; // os mesmos endereços que o mapa pede, mesmo que esteja outra imagem à vista
  try{for(const t of db.terrenos){const P=t.polys.length?t.polys.flat():t.ponto?[t.ponto]:[];if(!P.length)continue;
    const b=L.latLngBounds(P);
    for(let z=12;z<=19;z++){const m=z>18?120:210; // margem em píxeis: o ecrã de um telemóvel com o terreno ao centro
      const a=map.project(b.getNorthWest(),z).subtract([m,m]).divideBy(256).floor(),c=map.project(b.getSouthEast(),z).add([m,m]).divideBy(256).floor();
      for(let x=a.x;x<=c.x;x++)for(let y=a.y;y<=c.y;y++){const k=z+'/'+x+'/'+y;if(!S.has(k)){const p=L.point(x,y);p.z=z;S.set(k,lay.getTileUrl(p))}}}}}
  finally{lay._map=m0}
  return [...S.values()]}
const campoG=()=>{try{return JSON.parse(localStorage.getItem(KM))||null}catch(e){return null}};
function campoEst(){const e=$('cpE');if(!e)return;const g=campoG();
  e.innerHTML=cpo?`<b>A guardar: ${cpo.n} de ${cpo.tot} imagens…</b><br><span class="hint">Pode fechar esta janela, mas deixe a app aberta.</span>`:
    g?`<b>${g.falhas?`Guardadas ${g.tot-g.falhas} de ${g.tot} imagens`:'Mapas guardados neste aparelho'}</b> (${dataPT(g.quando)}).${g.falhas?' Toque em Guardar para tentar as que faltam.':''}`:'Ainda não guardou os mapas neste aparelho.';
  const b=$('cpB');b.textContent=cpo?'Parar':g&&!g.falhas?'Atualizar os mapas':'Guardar os mapas';b.onclick=()=>{if(cpo)cpo.para=true;else campoGuarda()}}
function abreCampo(){const q=$('quadro');q.innerHTML=`<div class="qtop"><h2>Mapas sem rede</h2><button id="qFecha" type="button">Fechar</button></div>
  <p>Guarda neste aparelho a imagem aérea à volta de todos os terrenos, para os ver no campo mesmo sem rede. Ocupa cerca de 15 MB: de preferência, use Wi-Fi.</p>
  <p class="hint">Só guarda a imagem aérea. As camadas do PDM e do BUPi e as imagens de outros anos só ficam sem rede nas zonas que já viu.</p>
  <div class="art" id="cpE" role="status"></div><div class="row"><button class="pri" type="button" id="cpB"></button></div>`;abreOv(q);campoEst()}
async function campoGuarda(){if(cpo)return;
  if(!('caches' in window)){toast('Este navegador não consegue guardar os mapas.');return}
  if(navigator.onLine===false){toast('Sem rede: ligue-se à internet para guardar os mapas.');return}
  const eu=cpo={n:0,tot:0,falhas:0,para:false};let seg=0,ecra=null; // seg: falhas seguidas do servidor de 2025
  try{
    const us=campoURLs();eu.tot=us.length;campoEst();
    try{ecra=navigator.wakeLock&&await navigator.wakeLock.request('screen')}catch(e){}
    try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
    const c=await caches.open(CAMPO);
    const nova=async u=>{const m=await c.match(u);return !!m&&Date.now()-(+m.headers.get('x-guardado')||0)<CAMPO_DIAS};
    const traz=async u=>{const x=await fetchT(u,12000),b=await x.blob();if(!/^image\//.test(b.type))throw new Error('imagem');
      await c.put(u,new Response(b,{status:200,headers:{'content-type':b.type,'x-guardado':String(Date.now())}}))};
    await pool(us.map(u=>async()=>{if(eu.para)return;
      try{if(!await nova(u)){let ok=false;
        if(seg<4)try{await traz(u);seg=0;ok=true}catch(e){if(e&&e.name==='QuotaExceededError')throw e;seg++}
        if(!ok&&!await nova(url23(u)))await traz(url23(u))}} // a de 2025 não veio: guarda a de 2023, que o mapa usa em vez dela
      catch(e){eu.falhas++;if(e&&e.name==='QuotaExceededError')eu.para=eu.cheio=true}
      eu.n++;if(eu.n%10===0)campoEst()}),4);
    const falta=eu.falhas+(eu.tot-eu.n);
    try{localStorage.setItem(KM,JSON.stringify({quando:new Date().toISOString(),tot:eu.tot,falhas:falta}))}catch(e){}
    toast(eu.cheio?'Este aparelho não tem espaço para guardar todos os mapas.':eu.para?'Parou de guardar os mapas.':falta?`Faltaram ${falta} imagens. Tente de novo mais tarde.`:'Mapas guardados: já os pode ver sem rede.',6000)}
  catch(e){toast('Não foi possível guardar os mapas neste aparelho.',6000)}
  finally{cpo=null;try{if(ecra)await ecra.release()}catch(e){}campoEst()}}
// ---- exportação ----
function baixa(b,nome){const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=nome;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4)} // liberta a memória quando a transferência já acabou
const dl=(name,obj,type)=>baixa(new Blob([JSON.stringify(obj,null,1)],{type}),name);
const hoje=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
$('bGeo').onclick=()=>dl(`terrenos-${hoje()}.geojson`,{type:'FeatureCollection',features:db.terrenos.filter(t=>t.polys.length).map(t=>({type:'Feature',properties:{nome:t.nome,freguesia:t.freguesia,concelho:t.concelho,area_m2:Math.round(area(t.polys)),artigos:t.artigos.map(a=>`${a.tipo} ${a.numero}`).join('; ')},geometry:{type:'MultiPolygon',coordinates:t.polys.map(p=>[[...p,p[0]].map(([a,b])=>[b,a])])}}))},'application/geo+json');

// ---- quadro-resumo de todos os terrenos e Excel (só para o dono) ----
const vptN=v=>parseFloat(String(v||'').replace(/\./g,'').replace(',','.'))||0;
const avalR=s=>{const m=String(s||'').match(/([\d.]+)\s*a\s*([\d.]+)\s*€/);return m?[+m[1].replace(/\./g,''),+m[2].replace(/\./g,'')]:null};
// totais: um artigo que está em mais do que um terreno conta uma só vez; rep é o que as linhas repetem a mais
const quotaN=p=>{const m=/^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(p||'');return m&&+m[2]?m[1]/m[2]:p?null:1};
const chaveA=(t,a)=>[a.tipo,a.numero,a.freguesia||t.freguesia].map(sem).join('|');
function totaisA(){const m=new Map(),o={n:0,ar:0,vpt:0,arQ:0,vptQ:0,rep:{ar:0,vpt:0,arQ:0,vptQ:0},nomes:[]};
  for(const t of db.terrenos)for(const a of t.artigos){const k=chaveA(t,a),q=quotaN(a.parte)??1,v={ar:num(a.area),vpt:vptN(a.vpt)};v.arQ=v.ar*q;v.vptQ=v.vpt*q;
    if(m.has(k)){for(const x in v)o.rep[x]+=v[x];const n=`${(a.tipo||'?')[0]}-${a.numero}`;if(!o.nomes.includes(n))o.nomes.push(n)}else{m.set(k,1);o.n++;for(const x in v)o[x]+=v[x]}}
  return o}
const notaRep=T=>T.nomes.length?`${T.nomes.length>1?'Os artigos':'O artigo'} ${T.nomes.join(', ')} ${T.nomes.length>1?'estão':'está'} em mais do que um terreno e ${T.nomes.length>1?'contam':'conta'} uma só vez nos totais.`:'';
const linhasQ=()=>db.terrenos.map(t=>{const c=centro(t);return {id:t.id,nome:t.nome||'',tipo:CATS[cat(t)][0].split(' /')[0],freg:[...new Set([t.freguesia,t.concelho].filter(Boolean))].join(', '),
  art:t.artigos.map(a=>`${(a.tipo||'?')[0]}-${a.numero}${a.parte&&a.parte!=='1/1'?` (quota ${a.parte})`:''}`).join(' + '),ad:area(t.polys),ar:areaReg(t),vpt:Math.round(t.artigos.reduce((s,a)=>s+vptN(a.vpt),0)*100)/100,
  arQ:t.artigos.reduce((s,a)=>s+num(a.area)*(quotaN(a.parte)??1),0),vptQ:t.artigos.reduce((s,a)=>s+vptN(a.vpt)*(quotaN(a.parte)??1),0),
  pdm:t.pdm||'',aval:String(t.avaliacao||'').split(' (')[0],av:avalR(t.avaliacao),venda:vendaTxt(t),lat:c?+c[0].toFixed(6):null,lon:c?+c[1].toFixed(6):null}});
const milQ=v=>String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,'.'); // 483.000, como nos valores guardados
const m2Q=v=>v?Math.round(v).toLocaleString('pt-PT')+' m²':'—',eurQ=v=>v?v.toLocaleString('pt-PT',{minimumFractionDigits:2,maximumFractionDigits:2})+' €':'—';
function quadro(){const Q=linhasQ(),T=totaisA(),S=k=>Q.reduce((s,x)=>s+(x[k]||0),0),avs=Q.filter(x=>x.av),temA=Q.some(x=>x.aval),temV=Q.some(x=>x.venda);
  return `<div class="qtop"><h2>Quadro-resumo</h2><button id="qXls" class="pri" type="button">Descarregar Excel</button><button id="qFecha" type="button">Fechar</button></div>
  <p class="hint">${Q.length} terrenos. Toque num terreno para abrir a ficha.${temA?' O valor indicativo só aparece aqui e no Excel; nunca vai na partilha nem no PDF.':''}</p>
  <p><b>Contando só a sua quota em cada artigo:</b> ${m2Q(T.arQ)} de área nas cadernetas e ${eurQ(Math.round(T.vptQ*100)/100)} de VPT.</p>
  <div class="qw"><table><thead><tr><th>Terreno</th><th>Tipo</th><th>Artigos</th><th class="n">Área desenhada</th><th class="n">Área dos artigos</th><th class="n">VPT</th><th>PDM</th>${temA?'<th>Valor indicativo</th>':''}${temV?'<th>Venda</th>':''}</tr></thead><tbody>
  ${Q.map(x=>`<tr class="tr" data-id="${esc(x.id)}"><td class="qn">${esc(x.nome)}</td><td data-l="Tipo">${esc(x.tipo)}</td><td data-l="Artigos">${esc(x.art)}</td><td class="n" data-l="Área desenhada">${m2Q(x.ad)}</td><td class="n" data-l="Área dos artigos">${m2Q(x.ar)}</td><td class="n" data-l="VPT">${eurQ(x.vpt)}</td><td data-l="PDM">${esc(x.pdm.split(/[;.]/)[0])||'—'}</td>${temA?`<td data-l="Valor indicativo">${esc(x.aval)||'—'}</td>`:''}${temV?`<td data-l="Venda">${esc(x.venda)||'—'}</td>`:''}</tr>`).join('')}</tbody>
  <tfoot><tr><td class="qn">Total dos ${Q.length} terrenos</td><td></td><td></td><td class="n" data-l="Área desenhada">${m2Q(S('ad'))}</td><td class="n" data-l="Área dos artigos">${m2Q(T.ar)}</td><td class="n" data-l="VPT">${eurQ(T.vpt)}</td><td></td>${temA?`<td data-l="Valor indicativo">${avs.length?`${milQ(avs.reduce((s,x)=>s+x.av[0],0))} a ${milQ(avs.reduce((s,x)=>s+x.av[1],0))} €`:''}</td>`:''}${temV?'<td></td>':''}</tr></tfoot></table></div>
  <p class="hint">Área dos artigos: soma das áreas das cadernetas (artigos inteiros, mesmo quando a quota é só uma parte). VPT: soma dos valores patrimoniais dos artigos inteiros. ${esc(notaRep(T))}</p>`}
function abreQ(){const q=$('quadro');q.innerHTML=quadro();q.hidden=false;document.body.classList.add('q');history.pushState({q:1},'');scrollTo(0,0);
  $('qFecha').onclick=()=>history.back();$('qXls').onclick=xlsx;
  q.querySelectorAll('tr.tr').forEach(r=>r.onclick=()=>{fechaQ();selId=r.dataset.id;vista='t';history.replaceState({t:1},'');aplicar()})}
function fechaQ(){$('quadro').hidden=true;$('quadro').innerHTML='';document.body.classList.remove('q')}
addEventListener('popstate',()=>{if(!$('quadro').hidden)fechaQ()});
// Excel (.xlsx) feito aqui mesmo, sem bibliotecas de fora: um zip sem compressão com as folhas em XML
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zip(fs){const en=new TextEncoder(),out=[],cd=[];let off=0;
  for(const [n,txt] of fs){const nm=en.encode(n),d=en.encode(txt),c=crc32(d),h=new DataView(new ArrayBuffer(30)),e=new DataView(new ArrayBuffer(46));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nm.length,true);
    e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint16(14,33,true);e.setUint32(16,c,true);e.setUint32(20,d.length,true);e.setUint32(24,d.length,true);e.setUint16(28,nm.length,true);e.setUint32(42,off,true);
    out.push(new Uint8Array(h.buffer),nm,d);cd.push(new Uint8Array(e.buffer),nm);off+=30+nm.length+d.length}
  const len=cd.reduce((s,x)=>s+x.length,0),z=new DataView(new ArrayBuffer(22));
  z.setUint32(0,0x06054b50,true);z.setUint16(8,fs.length,true);z.setUint16(10,fs.length,true);z.setUint32(12,len,true);z.setUint32(16,off,true);
  return new Blob([...out,...cd,new Uint8Array(z.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function xlsx(){const Q=linhasQ(),T=totaisA(),X=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const H=['Terreno','Tipo','Freguesia','Artigos','Área desenhada (m²)','Área dos artigos (m²)','VPT (€)','Área, só a sua quota (m²)','VPT, só a sua quota (€)','PDM','Valor indicativo','Venda','Latitude','Longitude'],W=[26,10,18,34,13,13,12,15,15,70,20,22,11,11],ST=[0,0,0,0,2,2,3,2,3,0,0,0,0,0];
  const cel=(v,r,i,s)=>v==null||v===''?'':`<c r="${String.fromCharCode(65+i)}${r}"${s?` s="${s}"`:''}${typeof v==='number'?`><v>${v}</v>`:` t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is>`}</c>`;
  const rows=[`<row r="1">${H.map((h,i)=>cel(h,1,i,1)).join('')}</row>`,...Q.map((l,j)=>`<row r="${j+2}">${[l.nome,l.tipo,l.freg,l.art,Math.round(l.ad)||null,l.ar||null,l.vpt||null,Math.round(l.arQ*100)/100||null,Math.round(l.vptQ*100)/100||null,l.pdm,l.aval,l.venda,l.lat,l.lon].map((v,i)=>cel(v,j+2,i,ST[i])).join('')}</row>`)];
  const n=Q.length+1,t=n+1;
  const r2=x=>Math.round(x*100)/100,som=(c,k,st)=>{const d=r2(T.rep[k]);return `<c r="${c}${t}" s="${st}"><f>SUM(${c}2:${c}${n})${d?'-'+d:''}</f><v>${r2(T[k])}</v></c>`}; // sem os artigos repetidos
  rows.push(`<row r="${t}">${cel('Total',t,0,1)}<c r="E${t}" s="4"><f>SUM(E2:E${n})</f><v>${Q.reduce((s,x)=>s+Math.round(x.ad),0)}</v></c>${som('F','ar',4)}${som('G','vpt',5)}${som('H','arQ',4)}${som('I','vptQ',5)}</row>`);
  if(T.nomes.length)rows.push(`<row r="${t+2}">${cel(notaRep(T),t+2,0,0)}</row>`);
  const NS='http://schemas.openxmlformats.org/',X0='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const b=zip([
   ['[Content_Types].xml',`${X0}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
   ['_rels/.rels',`${X0}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
   ['xl/workbook.xml',`${X0}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets><sheet name="Terrenos" sheetId="1" r:id="rId1"/></sheets></workbook>`],
   ['xl/_rels/workbook.xml.rels',`${X0}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
   ['xl/styles.xml',`${X0}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="4" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
   ['xl/worksheets/sheet1.xml',`${X0}<worksheet xmlns="${NS}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${W.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData></worksheet>`]]);
  baixa(b,`terrenos-${hoje()}.xlsx`);toast('Excel descarregado.')}

function $(i){return document.getElementById(i)}
let tt;function toast(m,ms=3500){const e=$('toast');e.textContent=m;e.style.display='block';clearTimeout(tt);tt=setTimeout(()=>e.style.display='none',ms)}

// ---- segurança: PIN (ou impressão digital) ao abrir e link-chave com palavra-passe ----
// A chave do dossier não fica guardada às claras neste aparelho: fica cifrada com o PIN (PBKDF2) e, se a pessoa
// quiser, também com a impressão digital (passkey com a extensão PRF: o segredo só sai do telemóvel depois da
// impressão digital). A chave do GitHub e as atualizações verificadas ficam cifradas com a chave do dossier; a fila
// das fotos, com a chave das fotos. O link-chave (#p=) leva a chave cifrada com uma palavra-passe que se diz à parte:
// o link sozinho não abre nada. 10 PINs errados seguidos: este aparelho esquece a chave (abre-se de novo o link).
// A app bloqueia-se sozinha quando fica 5 minutos fora do ecrã.
const KC='dossierTerrenos.cofre',KB='dossierTerrenos.cofreBio',KE='dossierTerrenos.pinErros',KL='dossierTerrenos.link';
const IT_PIN=150000,IT_LINK=600000,MAX_ERR=10,BLOQ_MS=5*60e3;
const tE=s=>new TextEncoder().encode(s);
const lsG=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsP=(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}},lsT=k=>{try{localStorage.removeItem(k)}catch(e){}};
const ssG=k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},ssP=(k,v)=>{try{sessionStorage.setItem(k,v)}catch(e){}},ssT=k=>{try{sessionStorage.removeItem(k)}catch(e){}};
async function pbk(pw,s,it){const b=await crypto.subtle.importKey('raw',tE(pw),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:s,iterations:it},b,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function sela(key,u){const iv=crypto.getRandomValues(new Uint8Array(12));return {iv:b64u(iv),ct:b64u(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,u)))}}
const abre=async(key,e)=>new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bin(e.iv)},key,bin(e.ct)));
const selaJ=async(k,o)=>({v:1,...await sela(await aesK(k,['encrypt']),tE(JSON.stringify(o)))});
const abreJ=async(k,e)=>JSON.parse(new TextDecoder().decode(await abre(await aesK(k,['decrypt']),e)));
// cofre do PIN
const cofreG=()=>{try{const c=JSON.parse(lsG(KC));if(c&&c.v===1&&c.s&&c.iv&&c.ct)return c}catch(e){}return null};
async function cofrePor(k,pin){const s=crypto.getRandomValues(new Uint8Array(16));
  if(!lsP(KC,JSON.stringify({v:1,n:pin.length,s:b64u(s),i:IT_PIN,...await sela(await pbk('pin:'+pin,s,IT_PIN),bin(k))})))throw new Error('guardar');lsT(KE)}
async function cofreAbre(pin){const c=cofreG();if(!c)return null;
  try{return b64u(await abre(await pbk('pin:'+pin,bin(c.s),Math.min(Math.max(+c.i||IT_PIN,1e4),5e6)),c))}catch(e){return null}}
function pinFraco(p){if(!/^\d{6,8}$/.test(p))return 'O PIN tem de ter 6 a 8 algarismos.'; // só ao criar ou mudar: os PIN de 4 ou 5 que já existem continuam a abrir
  const d=[...p].map(Number),s=d.slice(1).map((x,i)=>x-d[i]);
  return s.every(x=>x===0)||s.every(x=>x===1)||s.every(x=>x===-1)?'Esse PIN é fácil de adivinhar (algarismos todos iguais ou seguidos). Escolha outro.':''}
function pinErrado(){const n=(+lsG(KE)||0)+1;lsP(KE,String(n));
  if(n>=MAX_ERR){lsT(KC);bioTira();lsT(KE);return ''} // o resto fica: está cifrado com a chave do dossier, que volta com o link
  return 'PIN errado.'+(n>=5?` Restam ${plT(MAX_ERR-n,'tentativa','tentativas')}; depois, este aparelho esquece a chave e terá de abrir de novo o link-chave.`:'')}
const MSG_10='Errou o PIN 10 vezes seguidas: por segurança, este aparelho esqueceu a chave do dossier. Para voltar a entrar, abra de novo o link-chave e escreva a palavra-passe.';
// impressão digital: passkey deste aparelho; o segredo dela (PRF) decifra a chave do dossier
const bioG=()=>{try{const c=JSON.parse(lsG(KB));if(c&&c.v===1&&c.id&&c.s&&c.iv&&c.ct)return c}catch(e){}return null};
let bioOk=null;
async function bioPode(){if(bioOk!==null)return bioOk;bioOk=false;
  try{if(window.PublicKeyCredential&&window.isSecureContext&&navigator.credentials){
    const c=PublicKeyCredential.getClientCapabilities?await PublicKeyCredential.getClientCapabilities():{};
    bioOk=c['extension:prf']!==false&&!!(c.userVerifyingPlatformAuthenticator??await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}}catch(e){}
  return bioOk}
const erroPrf=()=>{const e=new Error('prf');e.name='PrfError';return e};
async function prfK(out){const b=await crypto.subtle.importKey('raw',out,'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:tE('dossier-terrenos: cofre')},b,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function bioPrf(id,s){const a=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,allowCredentials:[{type:'public-key',id:bin(id)}],userVerification:'required',timeout:120000,extensions:{prf:{eval:{first:s}}}}});
  const r=a&&(a.getClientExtensionResults().prf||{}).results;if(!r||!r.first)throw erroPrf();return r.first}
async function bioLiga(k){const s=crypto.getRandomValues(new Uint8Array(32));
  const cr=await navigator.credentials.create({publicKey:{rp:{id:location.hostname,name:'Dossier de Terrenos'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'Dossier de Terrenos',displayName:'Dossier de Terrenos'},
    challenge:crypto.getRandomValues(new Uint8Array(32)),pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:120000,extensions:{prf:{eval:{first:s}}}}});
  const id=b64u(new Uint8Array(cr.rawId)),ex=cr.getClientExtensionResults().prf||{};let out=ex.results&&ex.results.first;
  try{if(!out){if(ex.enabled===false)throw erroPrf();out=await bioPrf(id,s)}
    if(!lsP(KB,JSON.stringify({v:1,id,s:b64u(s),...await sela(await prfK(out),bin(k))})))throw new Error('guardar')}
  catch(e){sinalTira(id);throw e}}
const sinalTira=id=>{try{if(PublicKeyCredential.signalUnknownCredential)PublicKeyCredential.signalUnknownCredential({rpId:location.hostname,credentialId:id}).catch(()=>{})}catch(e){}}; // a passkey sai também do gestor de palavras-passe
function bioTira(){const c=bioG();lsT(KB);if(c)sinalTira(c.id)}
async function bioAbre(){const c=bioG();if(!c)return null;const out=await bioPrf(c.id,bin(c.s));try{return b64u(await abre(await prfK(out),c))}catch(e){return null}}
const bioMsg=e=>e&&e.name==='PrfError'?'Este telemóvel não deixa usar a impressão digital nesta app. Use o PIN.':e&&e.name==='NotAllowedError'?'Cancelado. Pode tentar de novo ou continuar só com o PIN.':'Não foi possível ligar a impressão digital. Use o PIN.';
// link-chave com palavra-passe: #p= + [versão 1 | sal 16 | iv 12 | chave cifrada 32+16]; a palavra-passe não vai no link
const PW_ABC='abcdefghjkmnpqrstuvwxyz23456789'; // sem i, l, o, 0 e 1, que se confundem
function pwNova(){let s='';while(s.length<12)for(const x of crypto.getRandomValues(new Uint8Array(24)))if(x<248&&s.length<12)s+=PW_ABC[x%31];return s.match(/.{4}/g).join('-')}
const pwNorm=p=>String(p).normalize('NFKC').toLowerCase().replace(/[\s\-_.·]/g,'');
async function linkNovo(k,pw){const s=crypto.getRandomValues(new Uint8Array(16)),e=await sela(await pbk('dossier:'+pwNorm(pw),s,IT_LINK),bin(k)),iv=bin(e.iv),ct=bin(e.ct),u=new Uint8Array(29+ct.length);
  u[0]=1;u.set(s,1);u.set(iv,17);u.set(ct,29);return location.origin+location.pathname+'#p='+b64u(u)}
const linkOk=s=>/^[A-Za-z0-9_-]{103}$/.test(s||'')&&bin(s)[0]===1;
async function linkAbre(s,pw){const u=bin(s);
  try{return b64u(new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(17,29)},await pbk('dossier:'+pwNorm(pw),u.subarray(1,17),IT_LINK),u.subarray(29))))}catch(e){return null}}
// chave do GitHub e atualizações verificadas: cifradas com a chave do dossier
async function segredos(k){let s=lsG(KG);ghMem='';
  if(s&&s[0]!=='{'){ghMem=s;await ghGuarda(s).catch(()=>{})} // versão anterior: estava às claras
  else if(s)try{ghMem=S_((await abreJ(k,JSON.parse(s))).t)}catch(e){lsT(KG)} // cifrada com outra chave (a chave do dossier mudou)
  s=lsG(KA);atualMem={};
  if(s)try{const o=JSON.parse(s);if(o&&o.iv&&o.ct)atualMem=await abreJ(k,o)||{};else{atualMem=o||{};atualPor(atualMem)}}catch(e){atualMem={};lsT(KA)}}
// ecrã de entrada (por cima de tudo; o que está por baixo fica inerte)
const CAD='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const PININ=(id,l)=>`<label for="${id}">${l}</label><input id="${id}" class="pin" inputmode="numeric" maxlength="8" autocomplete="off" autocorrect="off" spellcheck="false">`;
const digitos=c=>c.querySelectorAll('input.pin').forEach(i=>i.addEventListener('input',()=>{const v=i.value.replace(/\D/g,'');if(v!==i.value)i.value=v}));
function cofreUI(modo,h){const c=$('cofre');c.dataset.modo=modo;c.innerHTML=`<div class="cx" role="dialog" aria-modal="true" aria-labelledby="cT">${h}</div>`;
  if(c.hidden){c.hidden=false;document.body.classList.add('bloq');for(const e of document.body.children)if(e!==c)e.inert=true}
  digitos(c);const i=c.querySelector('input');if(i)setTimeout(()=>i.focus(),60);return c}
function cofreFecha(){const c=$('cofre');c.hidden=true;c.innerHTML='';c.dataset.modo='';document.body.classList.remove('bloq');for(const e of document.body.children)e.inert=false}
const cR=(m,erro)=>{const r=$('cR');if(r){r.textContent=m;r.classList.toggle('err',!!erro)}};
const titC=t=>`<div class="ctop">${CAD}<h2 id="cT">${t}</h2></div>`;
let aberta=false,escondidaEm=0; // aberta: os terrenos já foram abertos nesta visita
function entrar(){if(linkMau)return ecraVMau();let L=LINK;LINK=null;const s=ssG(KL);if(!L&&s)L={t:'p',s};
  if(L&&L.t==='p')return ecraLink(L.s);
  if(L&&L.t==='k')return ecraChave(L.s,false);
  if(cofreG())return ecraPin(false);
  const kk=lsG(KK);if(kk)return ecraChave(kk,true); // aparelho da versão anterior (sem PIN): passa a PIN
  ecraSem('')}
function ecraVMau(){cofreUI('vmau',`${titC('Link incompleto')}<p>Este link de um terreno chegou cortado ou com erros. Abra-o de novo a partir da mensagem que recebeu (o link inteiro) ou peça que lho enviem outra vez.</p>`)}
function ecraSem(m){ssT(KL);const c=cofreG();
  cofreUI('sem',`${titC('Dossier de Terrenos')}${m?`<p class="err">${esc(m)}</p>`:''}
  <p>Este dossier é privado. Para ver os terrenos neste aparelho, abra o link-chave que recebeu e escreva a palavra-passe, que vem à parte (não está no link).</p>
  ${c?'<div class="row"><button type="button" id="cPinV">Entrar com o PIN deste aparelho</button></div>':''}`);
  if(c)$('cPinV').onclick=()=>ecraPin(false)}
function ecraLink(s){
  if(!linkOk(s))return ecraSem('Este link-chave está incompleto. Abra-o de novo a partir da mensagem que recebeu (o link inteiro).');
  ssP(KL,s);baixar(); // o dossier vai descarregando enquanto a pessoa escreve
  cofreUI('link',`${titC('Abrir o dossier')}
  <p>Escreva a palavra-passe que recebeu à parte (não vem no link).</p>
  <input id="cPw" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="xxxx-xxxx-xxxx" aria-label="Palavra-passe">
  <div class="row"><button class="pri" type="button" id="cOk">Abrir</button></div><p class="hint" id="cR" role="status"></p>
  ${cofreG()?'<button type="button" class="lnk" id="cPinV">Este aparelho já tem PIN: entrar com o PIN</button>':''}`);
  if($('cPinV'))$('cPinV').onclick=()=>{ssT(KL);ecraPin(false)};
  const vai=async()=>{const pw=$('cPw').value;if(pwNorm(pw).length<4)return cR('Escreva a palavra-passe.',1);
    $('cOk').disabled=true;cR('A confirmar a palavra-passe…');const k=await linkAbre(s,pw);
    if(!k){$('cOk').disabled=false;return cR('Palavra-passe errada. Confirme-a com quem lhe enviou o link.',1)}
    confirmaChave(k,false)};
  $('cOk').onclick=vai;$('cPw').onkeydown=e=>{if(e.key==='Enter')vai()}}
function ecraChave(k,antiga){
  if(!/^[A-Za-z0-9_-]{43}$/.test(k||'')){if(antiga){lsT(KK);return ecraSem('')}return ecraSem('Este link-chave está incompleto. Abra-o de novo a partir da mensagem que recebeu (o link inteiro).')}
  cofreUI('abrir',`${titC('Dossier de Terrenos')}<p class="hint" id="cR" role="status"></p>`);confirmaChave(k,antiga)}
async function confirmaChave(k,antiga){cR('A abrir o dossier…');const x=await provaChave(k);
  if(x.erro==='rede'){cofreUI('rede',`${titC('Sem ligação')}<p>${esc(msgRede())}</p><div class="row"><button class="pri" type="button" id="cOk">Tentar de novo</button></div><p class="hint" id="cR" role="status"></p>`);
    $('cOk').onclick=()=>{$('cOk').disabled=true;confirmaChave(k,antiga)};return}
  if(x.erro){if(antiga)lsT(KK);return ecraSem(antiga?'A chave do dossier mudou. Para continuar a ver os terrenos, abra o link-chave novo que recebeu.':'Este link-chave já não abre o dossier: a chave mudou. Peça um link novo.')}
  ecraCriaPin(k,x,antiga)}
function ecraCriaPin(k,x,antiga){
  cofreUI('cria',`${titC('Crie um PIN')}
  <p>${antiga?'Agora a app pede um PIN ao abrir, para ninguém ver os terrenos se pegar no seu telemóvel. ':''}Vai escrevê-lo sempre que abrir a app neste aparelho. Use 6 a 8 algarismos.</p>
  ${PININ('cP1','PIN novo')}${PININ('cP2','Repita o PIN')}
  <div class="row"><button class="pri" type="button" id="cOk">Guardar o PIN</button></div><p class="hint" id="cR" role="status"></p>`);
  const vai=async()=>{const a=$('cP1').value,b=$('cP2').value,f=pinFraco(a);
    if(f)return cR(f,1);if(a!==b){$('cP2').value='';$('cP2').focus();return cR('Os dois PIN não são iguais. Repita o PIN.',1)}
    $('cOk').disabled=true;cR('A guardar…');
    try{await cofrePor(k,a)}catch(e){$('cOk').disabled=false;return cR('Não foi possível guardar neste aparelho (o navegador pode estar em modo privado).',1)}
    bioTira();lsT(KK);ssT(KL);
    if(await bioPode())ecraBio(k,x);else desbloqueia(k,x)};
  $('cOk').onclick=vai;$('cP1').onkeydown=e=>{if(e.key==='Enter')$('cP2').focus()};$('cP2').onkeydown=e=>{if(e.key==='Enter')vai()}}
function ecraBio(k,x){
  cofreUI('bio',`${titC('Impressão digital')}
  <p>Quer abrir a app também com a impressão digital? O PIN continua a servir.</p>
  <p class="hint">O telemóvel vai pedir para criar uma chave de acesso (passkey) para esta app e confirmá-la com a impressão digital ou com o bloqueio do ecrã.</p>
  <div class="row"><button class="pri" type="button" id="cSim">Sim, usar a impressão digital</button><button type="button" id="cNao">Agora não</button></div><p class="hint" id="cR" role="status"></p>`);
  $('cNao').onclick=()=>desbloqueia(k,x);
  $('cSim').onclick=async()=>{$('cSim').disabled=true;cR('Siga as indicações do telemóvel…');
    try{await bioLiga(k);toast('Impressão digital ligada: da próxima vez pode abrir a app com ela.',5000);desbloqueia(k,x)}
    catch(e){$('cSim').disabled=false;cR(bioMsg(e),1)}}}
function ecraPin(bloq){const c=cofreG();if(!c)return ecraSem('');const bio=!!bioG();
  if(!aberta)baixar();
  cofreUI('pin',`${titC(bloq?'App bloqueada':'Dossier de Terrenos')}
  <p>Escreva o PIN para abrir${bio?', ou use a impressão digital':''}.</p>
  <input id="cP" class="pin" inputmode="numeric" maxlength="8" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="PIN">
  <div class="row"><button class="pri" type="button" id="cOk">Entrar</button>${bio?'<button type="button" id="cBio">Impressão digital</button>':''}</div>
  <p class="hint" id="cR" role="status"></p><button type="button" class="lnk" id="cEsq">Esqueci-me do PIN</button>`);
  let ocup=false;
  const vai=async()=>{if(ocup)return;const p=$('cP').value;if(!p)return cR('Escreva o PIN.',1);
    ocup=true;$('cOk').disabled=true;cR('A confirmar…');const k=await cofreAbre(p);ocup=false;
    if(!k){const m=pinErrado();if(!m){chaveMem=null;ghMem='';return ecraSem(MSG_10)}
      $('cOk').disabled=false;$('cP').value='';$('cP').focus();return cR(m,1)}
    lsT(KE);desbloqueia(k)};
  $('cOk').onclick=vai;$('cP').onkeydown=e=>{if(e.key==='Enter')vai()};
  $('cP').addEventListener('input',e=>{if(c.n&&e.target.value.length===c.n)vai()});
  $('cEsq').onclick=()=>cR('Para criar um PIN novo, abra outra vez neste aparelho o link-chave que recebeu e escreva a palavra-passe. Se já não o tiver, peça um link novo.');
  if(bio){const b=async()=>{cR('Toque no sensor de impressão digital…');
      try{const k=await bioAbre();if(k){lsT(KE);desbloqueia(k)}else cR('A impressão digital deste aparelho já não abre o dossier. Use o PIN.',1)}
      catch(e){cR(e&&e.name==='NotAllowedError'?'Escreva o PIN, ou toque em Impressão digital.':'Não foi possível usar a impressão digital. Use o PIN.',!(e&&e.name==='NotAllowedError'))}};
    $('cBio').onclick=b;if(!document.hidden)b()}}
async function desbloqueia(k,x){
  if(aberta&&k===chaveMem){cofreFecha();escondidaEm=0;return} // depois do bloqueio: fica tudo como estava
  cofreUI('abrir',`${titC('Dossier de Terrenos')}<p class="hint" id="cR" role="status">A abrir o dossier…</p>`);
  chaveMem=k;await segredos(k);if(!x)x=await provaChave(k);
  if(x.erro==='chave'){chaveMem=null;ghMem='';atualMem={};return ecraSem('A chave deste aparelho já não abre o dossier: a chave mudou. Abra o link-chave novo que recebeu.')}
  cofreFecha();aberta=true;escondidaEm=0;$('bBloq').hidden=false;
  if(x.erro){msg=msgRede();faltaD=true}else usaD(x);
  aplicar();fotosCarregar()}
function bloqueia(){if(!aberta||!cofreG()||$('cofre').dataset.modo==='pin')return;ecraPin(true)}
document.addEventListener('visibilitychange',()=>{if(!aberta)return;if(document.hidden)escondidaEm=Date.now();else if(escondidaEm&&Date.now()-escondidaEm>=BLOQ_MS)bloqueia()});
addEventListener('pageshow',e=>{if(e.persisted&&aberta&&escondidaEm&&Date.now()-escondidaEm>=BLOQ_MS)bloqueia()});
addEventListener('online',()=>{if(aberta&&chaveMem&&faltaD)deNovo()});
$('bBloq').onclick=()=>{if(!$('quadro').hidden)history.back();bloqueia()};
// painel Segurança (na lista)
function abreSeg(){const q=$('quadro'),bio=!!bioG();
  q.innerHTML=`<div class="qtop"><h2>Segurança</h2><button id="qFecha" type="button">Fechar</button></div>
  <p>A app pede o PIN${bio?' ou a impressão digital':''} ao abrir e bloqueia-se sozinha quando fica 5 minutos fora do ecrã. Neste aparelho, a chave do dossier só fica guardada cifrada com o PIN.</p>
  ${(cofreG()||{}).n<6?'<p><b>O seu PIN tem menos de 6 algarismos.</b> Continua a funcionar, mas um PIN de 6 é bem mais difícil de descobrir: toque em Mudar o PIN.</p>':''}
  <div class="sgl"><button type="button" id="sBloq">${CAD} Bloquear agora</button><button type="button" id="sPin">Mudar o PIN</button>
  <button type="button" id="sBio" hidden>${bio?'Deixar de usar a impressão digital':'Usar a impressão digital'}</button>
  <button type="button" id="sDar">Dar acesso a outra pessoa</button><button type="button" id="sEsq">Esquecer o dossier neste aparelho</button></div>
  <div id="sF"></div>`;
  abreOv(q);bioPode().then(p=>{if($('sBio'))$('sBio').hidden=!(p||bio)});
  const F=h=>{const f=$('sF');f.innerHTML=h;digitos(f);const i=f.querySelector('input');if(i)i.focus();f.scrollIntoView({block:'nearest'})},sR=(m,e)=>{const r=$('sR');if(r){r.textContent=m;r.classList.toggle('err',!!e)}};
  const pinOk=async p=>{const k=p&&await cofreAbre(p);if(k&&k===chaveMem){lsT(KE);return true}
    const m=pinErrado();if(!m){history.back();chaveMem=null;ghMem='';ecraSem(MSG_10)}else sR(m,1);return false};
  $('sBloq').onclick=()=>{history.back();bloqueia()};
  $('sPin').onclick=()=>{F(`<h3>Mudar o PIN</h3>${PININ('sP0','PIN atual')}${PININ('sP1','PIN novo (6 a 8 algarismos)')}${PININ('sP2','Repita o PIN novo')}
    <div class="row"><button class="pri" type="button" id="sOk">Guardar o PIN novo</button></div><p class="hint" id="sR" role="status"></p>`);
    $('sOk').onclick=async()=>{const a=$('sP1').value,b=$('sP2').value,f=pinFraco(a);
      if(f)return sR(f,1);if(a!==b)return sR('Os dois PIN novos não são iguais.',1);
      $('sOk').disabled=true;sR('A confirmar…');const ok=await pinOk($('sP0').value);if(!ok){if($('sOk'))$('sOk').disabled=false;return}
      try{await cofrePor(chaveMem,a)}catch(e){$('sOk').disabled=false;return sR('Não foi possível guardar neste aparelho.',1)}
      history.back();toast('PIN mudado.')}};
  $('sBio').onclick=async()=>{if(bioG()){bioTira();history.back();return toast('A impressão digital deixou de abrir a app neste aparelho.',4000)}
    F('<p class="hint" id="sR" role="status">Siga as indicações do telemóvel…</p>');
    try{await bioLiga(chaveMem);history.back();toast('Impressão digital ligada: da próxima vez pode abrir a app com ela.',5000)}catch(e){sR(bioMsg(e),1)}};
  $('sDar').onclick=()=>{F(`<h3>Dar acesso a outra pessoa</h3>
    <p>A app cria um link-chave e uma palavra-passe. A pessoa fica a ver o dossier todo (todos os terrenos, valores e notas) no telemóvel dela, com um PIN próprio.</p>
    ${PININ('sP0','Confirme com o seu PIN')}<div class="row"><button class="pri" type="button" id="sOk">Criar o link</button></div><p class="hint" id="sR" role="status"></p>`);
    $('sOk').onclick=async()=>{$('sOk').disabled=true;sR('A confirmar…');if(!await pinOk($('sP0').value)){if($('sOk'))$('sOk').disabled=false;return}
      sR('A criar o link…');const pw=pwNova(),l=await linkNovo(chaveMem,pw);
      F(`<h3>Dar acesso a outra pessoa</h3>
      <p><b>1. Envie-lhe este link</b> (WhatsApp, SMS ou email):</p><textarea id="sL" readonly rows="3" aria-label="Link-chave">${esc(l)}</textarea>
      <div class="row">${navigator.share?'<button type="button" class="pri" id="sSh">Enviar o link</button>':''}<button type="button" id="sCp">Copiar o link</button></div>
      <p><b>2. Diga-lhe a palavra-passe à parte</b>, por telefone ou noutra mensagem (nunca junto com o link):</p><p class="pw" id="sPw">${esc(pw)}</p>
      <p class="hint">Sem a palavra-passe o link não abre nada. A palavra-passe não fica guardada em lado nenhum: se a perder, crie outro link. Para tirar o acesso a alguém mais tarde, é preciso mudar a chave do dossier.</p>`);
      if($('sSh'))$('sSh').onclick=()=>navigator.share({title:'Dossier de Terrenos',text:'Link do dossier de terrenos (a palavra-passe digo-te à parte):',url:l}).catch(()=>{});
      $('sCp').onclick=async()=>{try{await navigator.clipboard.writeText(l)}catch(e){const t=$('sL');t.select();document.execCommand('copy')}toast('Link copiado.')}}};
  $('sEsq').onclick=()=>{const n=fFila.filter(x=>x.op==='add').length;
    F(`<h3>Esquecer o dossier neste aparelho</h3><p>Apaga deste aparelho a chave do dossier, o PIN${bioG()?', a impressão digital':''}${ghT()?', a ligação ao GitHub':''} e as cópias guardadas para usar sem rede.${n?` <b>Atenção: ${plT(n,'fotografia ainda não foi enviada e perde-se','fotografias ainda não foram enviadas e perdem-se')}.</b>`:''} Para voltar a ver os terrenos é preciso abrir de novo o link-chave e escrever a palavra-passe.</p>
    <div class="row"><button type="button" class="pri" id="sOk">Apagar deste aparelho</button></div>`);
    $('sOk').onclick=esqueceTudo}}
async function esqueceTudo(){bioTira();
  try{for(const k of Object.keys(localStorage))if(k.startsWith('dossierTerrenos.'))localStorage.removeItem(k)}catch(e){}
  ssT(KL);
  await new Promise(ok=>{try{const q=indexedDB.deleteDatabase('dossierFotos');q.onsuccess=q.onerror=q.onblocked=()=>ok()}catch(e){ok()}});
  try{for(const n of await caches.keys())if(n.startsWith('dossier-'))await caches.delete(n)}catch(e){}
  location.replace(location.pathname)}

// ---- instalar no ecrã inicial e abrir sem rede (sw.js); só para o dono, não nos links de partilha ----
let instE=null;
const temChave=()=>!!chaveMem||!!cofreG();
addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(ver||!temChave())return;instE=e;$('bInst').hidden=false});
$('bInst').onclick=async()=>{if(!instE)return;const e=instE;instE=null;$('bInst').hidden=true;e.prompt();const r=await e.userChoice.catch(()=>null);if(r&&r.outcome==='accepted')toast('App instalada: abra-a pelo ícone "Terrenos" no ecrã inicial.',6000)};
addEventListener('appinstalled',()=>{instE=null;$('bInst').hidden=true});
if(!ver&&'serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
if(ver){document.querySelector('h1').textContent='Ficha de terreno';document.title='Terreno '+ver.nome}
addEventListener('hashchange',()=>location.reload());
aplicar();
if(!ver)entrar();
}

