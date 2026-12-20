{
const DIRS=[['n','Norte'],['s','Sul'],['e','Nascente'],['w','Poente']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));


const b64e=o=>{const u=new TextEncoder().encode(JSON.stringify(o));let b='';u.forEach(c=>b+=String.fromCharCode(c));return btoa(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const b64d=s=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
let db,ver=null;
// Links de partilha (#v=): os dados vêm de fora, por isso só se aceitam os campos conhecidos, com o tipo certo.
const S_=v=>v==null?'':String(v),N_=v=>{const n=Number(v);return Number.isFinite(n)?n:null};
const PT_=p=>Array.isArray(p)&&N_(p[0])!==null&&N_(p[1])!==null?[N_(p[0]),N_(p[1])]:null;
const RING_=r=>Array.isArray(r)?r.map(PT_).filter(Boolean):[];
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
  return t;
}
if(location.hash.startsWith('#v=')){try{ver=limpa(b64d(location.hash.slice(3)))}catch(e){ver=null}}
if(ver){db={terrenos:[ver]};document.body.classList.add('ver')}
if(!db)db={terrenos:[]};
let msg='A carregar os terrenos…';
const KK='dossierTerrenos.chave';
if(location.hash.startsWith('#k=')){try{localStorage.setItem(KK,location.hash.slice(3))}catch(e){}history.replaceState(null,'',location.pathname)}
const bin=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function carregar(){
  let k=null;try{k=localStorage.getItem(KK)}catch(e){}
  if(!k){msg='Este dossier é privado. Abra uma vez neste dispositivo o link-chave que recebeu; depois os terrenos aparecem sempre.';return}
  try{
    let f,copia=false;
    try{const r=await fetch('dados.enc',{cache:'no-cache'});if(!r.ok)throw new Error('HTTP '+r.status);f=await r.json();copia=!!r.headers.get('x-copia-guardada')}
    catch(e){msg=navigator.onLine===false?'Sem ligação à internet: não foi possível descarregar os terrenos. Tente de novo quando tiver rede.':'Não foi possível descarregar os terrenos agora. Recarregue a página daqui a pouco.';return}
    const key=await crypto.subtle.importKey('raw',bin(k),'AES-GCM',false,['decrypt']);
    const d=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bin(f.iv)},key,bin(f.ct))));
    db={terrenos:d.terrenos||[]};msg='Ainda não há terrenos.';selId=db.terrenos[0]?.id||null;aplicaAtual();
    if(copia||navigator.onLine===false)toast('Sem rede: está a ver a última versão guardada neste dispositivo.',6000);
  }catch(e){msg='Não foi possível abrir os dados. A chave deste dispositivo pode estar errada: abra de novo o link-chave.'}
}

let selId=db.terrenos[0]?.id||null, q='', vista=ver?'t':'l';
function aplicar(){document.body.classList.toggle('vl',vista==='l');render();map.invalidateSize();draw(true);scrollTo(0,0);$('side').scrollTop=0}
function abrir(id){selId=id;if(vista!=='t')history.pushState({t:1},'');vista='t';aplicar()}
let rzT;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if(!pr){map.invalidateSize();if(vista==='l'&&gpsW===null)draw(true)}},300)});
addEventListener('popstate',()=>{if(vista==='t'&&!ver){vista='l';aplicar()}});
const cur=()=>db.terrenos.find(t=>t.id===selId);
const centro=t=>t.polys.length?(c=>[c.lat,c.lng])(L.latLngBounds(t.polys.flat()).getCenter()):t.ponto||null;
const CATS={florestal:['Pinhal / florestal','#7bc96f'],agricola:['Cultura / agrícola','#f4d35e'],urbano:['Urbano / casa','#c77dff']};
const cat=t=>t.cat||(t.artigos.some(a=>/urbano/i.test(a.tipo))?'urbano':/pinhal|eucal|mato|florest/i.test(t.nome+' '+t.artigos.map(a=>a.desc||'').join(' '))?'florestal':'agricola');
// trajeto de carro até ao terreno: Google Maps (direções a partir de onde a pessoa está) e Waze (navegação)
const navU=c=>{const ll=`${c[0].toFixed(6)},${c[1].toFixed(6)}`;return {gm:`https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=driving`,wz:`https://waze.com/ul?ll=${ll}&navigate=yes`}};
const PIN='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z" fill="#d7263d"/><circle cx="12" cy="9" r="2.6" fill="#fff"/></svg>';
const navF=t=>{const c=centro(t);if(!c||ver&&(t.ocultar||[]).includes('chegar'))return '';const u=navU(c);return `<div class="row navf"><a class="btn" href="${esc(u.gm)}" target="_blank" rel="noopener">${PIN} Ir de carro: Google Maps</a><a class="btn" href="${esc(u.wz)}" target="_blank" rel="noopener">Waze</a></div>`};
const fmtEur=v=>Number(v).toLocaleString('pt-PT',{maximumFractionDigits:0})+' €';
const vendaTxt=t=>{const v=t.venda;if(!v||!v.estado)return '';let s=v.estado;if(v.preco)s+=' · '+fmtEur(v.preco);const a=area(t.polys);if(v.preco&&a)s+=` (${(v.preco/a).toLocaleString('pt-PT',{maximumFractionDigits:2})} €/m²)`;return s};
let fc='';
const sem=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const textoT=t=>t._q||(t._q=sem([t.nome,t.freguesia,t.concelho,t.notas,t.pdm,...t.artigos.flatMap(a=>[a.tipo,a.numero,a.local,a.desc,a.n,a.s,a.e,a.w])].filter(Boolean).join(' ')));
const OPC=[['mapa','Mapa de pormenor (satélite)'],['medidas','Vértices e medidas no mapa'],['loc','Mapa de localização'],['bupi','Limite BUPi'],['pdm','Enquadramento no PDM'],['acesso','Acessos'],['relevo','Relevo'],['vegetacao','Árvores / vegetação'],['fogo','Risco de incêndio'],['venda','Preço / estado de venda'],['artigos','Artigos matriciais'],['vpt','Valor patrimonial (VPT)'],['viz','Nomes dos vizinhos'],['vert','Tabelas de vértices e lados'],['chegar','Coordenadas / como chegar'],['notas','Notas']];
const ESSENC=['mapa','medidas','loc','pdm','acesso','artigos'];
const KO='dossierTerrenos.pdfOff';
const offG=()=>{try{const v=JSON.parse(localStorage.getItem(KO));if(Array.isArray(v))return v}catch(e){}return ['notas']};
const temOpc=(t,k)=>({mapa:t.polys.length||t.ponto,medidas:t.polys.length,loc:t.polys.length||t.ponto,bupi:t.artigos.some(a=>a.bupi),pdm:t.pdm,acesso:t.acesso,relevo:t.relevo,vegetacao:t.vegetacao,fogo:t.fogo,venda:t.venda&&t.venda.estado,artigos:t.artigos.length,vpt:t.artigos.some(a=>a.vpt),viz:t.artigos.some(a=>DIRS.some(([d])=>a[d])),vert:t.polys.length,chegar:t.polys.length,notas:t.notas})[k];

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
const D25=()=>dgt('https://geo.dgterritorio.gov.pt/wms/ortos2025/service','Ortos2025-RGB','Ortofotomapa 2025');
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
  d.innerHTML=`<select id="selAno" aria-label="Imagem de outro ano"><option value="">Imagem atual (2025)</option>${ver?'':'<optgroup label="Relevo"><option value="lidar">Relevo LiDAR 2024 (curvas)</option></optgroup>'}<optgroup label="DGT (nacional)">${ANOS.filter(a=>a[0][0]==='d').map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</optgroup><optgroup label="Ortofotos da Câmara">${ANOS.filter(a=>a[0][0]==='c').map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</optgroup><optgroup label="Arquivo Esri (fim de cada ano)">${ANOS.filter(a=>a[0][0]==='w').map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</optgroup></select><input id="opAno" type="range" min="0" max="100" value="100" aria-label="Transparência da imagem antiga" hidden>`;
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
  if(t){h+=SW('#ff6f59',0,'Terreno (levantamento)');if(t.artigos.some(a=>a.bupi))h+=SW('#ffd166',1,'Limite do artigo no BUPi');}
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

function render(){
  const s=document.getElementById('side');
  const tot=db.terrenos.reduce((a,t)=>a+area(t.polys),0);
  const nArt=db.terrenos.reduce((a,t)=>a+t.artigos.length,0);
  const lista=db.terrenos.filter(t=>(!q||textoT(t).includes(sem(q)))&&(!fc||(fc==='venda'?t.venda&&/venda/i.test(t.venda.estado||''):cat(t)===fc)));
  const t=cur();
  if(vista==='t'&&t){
    s.innerHTML=`${ver?'':`<div class="row" style="margin-top:0"><button id="bVolt">← Todos os terrenos</button>${db.terrenos.length>1?`<select id="selT" aria-label="Escolher terreno" style="flex:1;width:auto">${db.terrenos.map(x=>`<option value="${esc(x.id)}"${x.id===selId?' selected':''}>${esc(x.nome)}</option>`).join('')}</select>`:''}</div>`}
    <div id="det">${ficha(t)}</div>`;
    if(!ver){$('bVolt').onclick=()=>history.back();if($('selT'))$('selT').onchange=e=>{selId=e.target.value;aplicar()}}
    bindFicha(t);return;
  }
  s.innerHTML=`
  <div class="tot"><div><b>${db.terrenos.length}</b><span>terrenos</span></div><div><b>${fmtA(tot)}</b><span>área desenhada</span></div><div><b>${nArt}</b><span>artigos</span></div></div>
  ${db.terrenos.length?`<div class="row lbt"><button id="bQuadro" type="button">Quadro-resumo e Excel</button><button id="bAtz" type="button">Verificar atualizações</button></div>${atualG().quando?`<p class="hint lbh">Última verificação do BUPi e do PDM: ${dataPT(atualG().quando)}</p>`:''}`:''}
  <input id="q" placeholder="Procurar por nome, artigo, vizinho…" value="${esc(q)}" aria-label="Procurar">
  <div class="chips">${[['','Todos'],...Object.entries(CATS).map(([k,[n]])=>[k,n.split(' /')[0]]),...(db.terrenos.some(t=>t.venda&&t.venda.estado)?[['venda','À venda']]:[])].map(([k,n])=>`<button data-f="${k}" class="${fc===k?'on':''}">${k&&k!=='venda'?`<i style="background:${CATS[k][1]}"></i>`:''}${n}</button>`).join('')}<button id="bMapa" class="mapa">${document.body.classList.contains('vm')?'Esconder mapa':'Ver no mapa'}</button><button id="bGps" class="mapa">Onde estou</button></div>
  <div id="lst">${lista.map(x=>`<button class="item" data-id="${esc(x.id)}"><strong><i class="dot" style="background:${CATS[cat(x)][1]}"></i>${esc(x.nome||'Sem nome')}${vendaTxt(x)?` <span class="badge">${esc(vendaTxt(x).split(' (')[0])}</span>`:''}</strong><small>${esc([...new Set([x.freguesia,x.concelho].filter(Boolean))].join(', '))} · ${x.polys.length?fmtA(area(x.polys)):x.ponto?'localização no mapa':'sem polígono'} · ${x.artigos.length} artigo(s)</small></button>`).join('')||`<p class="hint">${esc(msg)}</p>`}</div>
`;
  s.querySelector('#q').oninput=e=>{q=e.target.value;const p=e.target.selectionStart;render();const i=document.getElementById('q');i.focus();i.setSelectionRange(p,p)};
  s.querySelectorAll('.item').forEach(b=>b.onclick=()=>abrir(b.dataset.id));
  if($('bQuadro'))$('bQuadro').onclick=abreQ;
  if($('bAtz'))$('bAtz').onclick=abreAtz;
  s.querySelectorAll('.chips [data-f]').forEach(b=>b.onclick=()=>{fc=b.dataset.f;render();draw(true)});
  $('bMapa').onclick=()=>{document.body.classList.toggle('vm');if(!document.body.classList.contains('vm'))gpsDesliga();render();map.invalidateSize();draw(true)};
  $('bGps').onclick=()=>{if(!document.body.classList.contains('vm')){document.body.classList.add('vm');render();map.invalidateSize();draw(true)}gpsLiga()};
}

function ficha(t){
  const v=vizinhos(t),ad=area(t.polys),ar=areaReg(t);
  return `<h2>${esc(t.nome||'Sem nome')}</h2>
  <dl>
   <dt>Localização</dt><dd>${esc([...new Set([t.freguesia,t.concelho,t.distrito].filter(Boolean))].join(', ')||'—')}</dd>
   <dt>Área desenhada</dt><dd>${t.polys.length?fmtA(ad):t.ponto?'— (só a localização, assinalada no mapa)':'— (sem polígono)'}</dd>
   ${t.polys.length?`<dt>Perímetro</dt><dd>${fmtM(perim(t))}</dd>`:''}
   <dt>Área total dos artigos</dt><dd>${ar?fmtA(ar)+' <span class="hint">(na caderneta)</span>':'—'}</dd>
   ${t.descricao?`<dt>Registo predial</dt><dd>${esc(t.descricao)}</dd>`:''}
   ${t.pdm?`<dt>PDM</dt><dd>${esc(t.pdm)}</dd>`:''}
   ${vendaTxt(t)?`<dt>Venda</dt><dd><b>${esc(vendaTxt(t))}</b>${t.venda.obs?'<br>'+esc(t.venda.obs):''}</dd>`:''}
   ${t.avaliacao&&!ver?`<dt>Valor indicativo</dt><dd>${esc(t.avaliacao)} <span class="hint">(só aqui, não vai na partilha nem no PDF)</span></dd>`:''}
   ${t.acesso?`<dt>Acessos</dt><dd>${esc(t.acesso)}</dd>`:''}
   ${t.relevo?`<dt>Relevo</dt><dd>${esc(t.relevo)}</dd>`:''}${t.vegetacao?`<dt>Vegetação</dt><dd>${esc(t.vegetacao)}</dd>`:''}
   ${t.fogo?`<dt>Incêndio</dt><dd>${esc(t.fogo)}</dd>`:''}
  </dl>
  <h3>Artigos matriciais</h3>
  ${t.artigos.map(a=>`<div class="art"><strong>${esc(a.tipo)} ${esc(a.numero)}${a.seccao?' · secção '+esc(a.seccao):''}</strong><div class="hint">${esc([a.local,a.freguesia&&'freguesia '+a.freguesia].filter(Boolean).join(' · '))}${a.area?' · artigo com '+fmtA(num(a.area)):''}${a.parte?' · quota '+esc(a.parte):''}</div>
   ${a.bupi?`<div class="hint"><span style="color:#ffd166">┅</span> BUPi: processo n.º ${esc(a.bupi.proc)}, limite do artigo com ${fmtA(a.bupi.area)} (tracejado amarelo no mapa)${t.verif?`, confirmado a ${dataPT(t.verif)}`:''}</div>`:''}
   ${a.desc||a.vpt?`<div class="hint">${esc([a.desc,a.ano&&'inscrito em '+a.ano,a.vpt&&'VPT '+a.vpt+' €'].filter(Boolean).join(' · '))}</div>`:''}
   ${(t.semViz||pr&&!pr.viz)?'':`<dl style="margin-top:6px">${DIRS.map(([k,n])=>`<dt>${n}</dt><dd>${esc(a[k]||'—')}</dd>`).join('')}</dl>`}</div>`).join('')||'<p class="hint">Sem artigos.</p>'}
  ${(t.semViz||pr&&!pr.viz)?'':`<h3>Vizinhos (confrontações)</h3>
  <ul class="viz">${DIRS.map(([k,n])=>`<li><strong>${n}:</strong> ${v[k].map(esc).join(', ')||'—'}</li>`).join('')}</ul>`}
  ${t.notas&&(!pr||pr.notas)?`<h3>Notas</h3><p style="white-space:pre-wrap">${esc(t.notas)}</p>`:''}
  <div class="row">${ver?`<button class="pri" id="bPdf">Guardar em PDF</button><button id="bZoom">Ver no mapa</button></div>${navF(t)}<p class="hint">Ficha partilhada por link. <a href="${esc(location.pathname)}">Abrir o meu próprio dossier</a></p>`:`<button class="pri" id="bShare">Partilhar</button><button id="bZoom">Ver no mapa</button></div>${navF(t)}
  ${centro(t)?`<div class="row"><a class="btn" target="_blank" rel="noopener" href="https://earth.google.com/web/@${centro(t)[0].toFixed(6)},${centro(t)[1].toFixed(6)},150a,400d,35y,0h,0t,0r">Ver no Google Earth</a>${t.polys.length?'<button id="bKml">KML para o Google Earth</button>':''}</div><p class="hint">No Google Earth (app ou computador) há imagens de outros anos: no Google Earth Pro, botão do relógio "Imagens históricas". O ficheiro KML abre o terreno desenhado no Google Earth.</p>`:''}
  <div id="cShare" hidden class="art"><strong>Partilhar esta ficha</strong>
   <p class="hint">Quem abrir o link vê só este terreno: mapa, área e artigos. Os dados vão dentro do próprio link e não ficam guardados em lado nenhum.</p>
   <p style="margin:8px 0 2px;font-weight:600">O que incluir</p><p class="hint" style="margin:0 0 4px">Vale para o PDF e para o link (no link o mapa aparece sempre). O valor indicativo nunca vai.</p>
   <div class="opc">${OPC.filter(([k])=>temOpc(t,k)).map(([k,n])=>`<label><input type="checkbox" data-o="${k}" ${offG().includes(k)?'':'checked'}> ${n}</label>`).join('')}</div>
   <div class="row" style="margin:2px 0 0"><button id="shTodos" type="button">Marcar tudo</button><button id="shMin" type="button">Só o essencial</button></div>
   <input id="shLink" readonly style="margin-top:8px;font-size:13px" aria-label="Link de partilha">
   <div class="row"><button class="pri" id="shCopy">Copiar link</button><a class="btn" id="shWa" target="_blank" rel="noopener" style="text-decoration:none;display:inline-flex;align-items:center">Enviar por WhatsApp</a><button id="shPdf">Ficha em PDF</button></div>
   ${location.protocol==='file:'?'<p class="hint">Atenção: o link só funciona para outras pessoas quando a app estiver aberta a partir do endereço online.</p>':''}</div>`}
`;
}
function bindFicha(t){
  $('bZoom').onclick=()=>{draw(true);scrollTo({top:0,behavior:'smooth'})};
  if($('bKml'))$('bKml').onclick=()=>{const k=`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(t.nome)}</name><Style id="s"><LineStyle><color>ff596fff</color><width>3</width></LineStyle><PolyStyle><color>33596fff</color></PolyStyle></Style>${t.polys.map((p,i)=>`<Placemark><name>${esc(t.nome)}${t.polys.length>1?' '+(i+1):''}</name><styleUrl>#s</styleUrl><Polygon><outerBoundaryIs><LinearRing><coordinates>${[...p,p[0]].map(v=>v[1]+','+v[0]+',0').join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`).join('')}${t.artigos.filter(a=>a.bupi).map(a=>`<Placemark><name>BUPi ${esc(a.numero)}</name><Style><LineStyle><color>ff66d1ff</color><width>2</width></LineStyle><PolyStyle><fill>0</fill></PolyStyle></Style><Polygon><outerBoundaryIs><LinearRing><coordinates>${[...a.bupi.anel,a.bupi.anel[0]].map(v=>v[1]+','+v[0]+',0').join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`).join('')}</Document></kml>`;
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([k],{type:'application/vnd.google-earth.kml+xml'}));a.download=(t.nome||'terreno').replace(/[^\w\-À-ú ]+/g,'')+'.kml';document.body.append(a);a.click();a.remove()};
  if(ver){$('bPdf').onclick=()=>{const off=t.ocultar||[];imprimir({off,viz:!off.includes('viz'),notas:1})};
    return}
  const cx=[...document.querySelectorAll('#cShare [data-o]')];
  const off=()=>cx.filter(c=>!c.checked).map(c=>c.dataset.o);
  const S=k=>!off().includes(k);
  $('shPdf').onclick=()=>imprimir({off:off(),viz:S('viz'),notas:S('notas')});
  const link=()=>{try{localStorage.setItem(KO,JSON.stringify(off()))}catch(e){}
    const o={nome:t.nome,freguesia:t.freguesia,concelho:t.concelho,distrito:t.distrito,descricao:t.descricao,polys:t.polys,ponto:t.ponto,cat:cat(t)};
    for(const k of ['pdm','acesso','relevo','vegetacao','fogo','venda'])if(S(k))o[k]=t[k];
    o.artigos=S('artigos')?t.artigos.map(({id,n,s,e,w,vpt,bupi,...a})=>({...a,...(S('viz')?{n,s,e,w}:{}),...(S('vpt')?{vpt}:{}),...(S('bupi')?{bupi}:{})})):[];
    if(!S('viz'))o.semViz=1;
    if(S('notas'))o.notas=t.notas;
    const oc=off().filter(k=>['mapa','medidas','loc','vert','chegar','vpt','bupi'].includes(k));if(oc.length)o.ocultar=oc;
    const u=location.href.split('#')[0]+'#v='+b64e(o);$('shLink').value=u;$('shWa').href='https://wa.me/?text='+encodeURIComponent(`Terreno ${t.nome}: ${u}`)};
  $('bShare').onclick=()=>{$('cShare').hidden=!$('cShare').hidden;link()};
  cx.forEach(c=>c.onchange=link);
  $('shTodos').onclick=()=>{cx.forEach(c=>c.checked=true);link()};
  $('shMin').onclick=()=>{cx.forEach(c=>c.checked=ESSENC.includes(c.dataset.o));link()};
  $('shCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('shLink').value);toast('Link copiado.')}catch(e){$('shLink').select();toast('Selecione o link e copie.')}};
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
  await Promise.all(espere);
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
gpsC.onAdd=()=>{const d=L.DomUtil.create('div','gpsb');d.innerHTML='<div class="gtx"></div><div class="gbt"><span class="gac"></span><button type="button" class="gab" hidden>Abrir ficha</button><button type="button" class="gx">Desligar</button></div>';
  L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);
  d.querySelector('.gab').onclick=()=>{if(gpsAlvo)abrir(gpsAlvo)};d.querySelector('.gx').onclick=gpsDesliga;return d};
const gpsB=L.control({position:'topleft'});
gpsB.onAdd=()=>{const d=L.DomUtil.create('div','leaflet-bar gpsbt');d.innerHTML='<button type="button" title="Onde estou (GPS)" aria-label="Onde estou (GPS)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M12 1.5V5M12 19v3.5M1.5 12H5M19 12h3.5"/></svg></button>';
  L.DomEvent.disableClickPropagation(d);d.firstChild.onclick=gpsLiga;return d};
gpsB.addTo(map);
map.on('dragstart',()=>{gpsSeg=false}); // quem arrasta o mapa deixa de o ver seguir a posição
const gpsTx=(a,b)=>{const d=gpsC.getContainer();if(!d)return;if(a!=null)d.querySelector('.gtx').innerHTML=a;if(b!=null)d.querySelector('.gac').textContent=b};
function gpsLiga(){
  if(!navigator.geolocation||!window.isSecureContext){toast('Este navegador não dá acesso à localização.');return}
  gpsSeg=true;
  if(gpsW!==null){if(gpsP)map.setView(gpsP.p,Math.max(map.getZoom(),17));return}
  gpsPrim=true;document.body.classList.add('gps');gpsB.getContainer().classList.add('on');gpsC.addTo(map);
  gpsTx('A procurar a sua posição…','A localização é usada só neste dispositivo e não é enviada para lado nenhum.');
  gpsW=navigator.geolocation.watchPosition(gpsOk,gpsErro,GPSO);
}
function gpsDesliga(){if(typeof gpsW==='number')navigator.geolocation.clearWatch(gpsW);gpsW=gpsP=gpsAlvo=gpsDot=gpsAcc=gpsLin=null;gpsL.clearLayers();gpsC.remove();document.body.classList.remove('gps');gpsB.getContainer().classList.remove('on')}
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
  let h,ir=null;gpsAlvo=null;
  if(!alvo)h='Ainda não há terrenos com localização.';
  else{
    const nm=`<b>${esc(alvo.nome)}</b>`,este=alvo===sel;
    if(alvo.polys.length){const z=perto(p,alvo),inn=dentroT(p,alvo);
      if(inn)h=`Está dentro ${este?'deste terreno':'de '+nm}. O limite mais perto fica a ${fmtD(z.lim.d)}, para ${dirTxt(z.lim.b)}.`;
      else{h=(este?'Está fora deste terreno. O limite fica':`Terreno mais perto: ${nm}. O limite fica`)+` a ${fmtD(z.lim.d)}, para ${dirTxt(z.lim.b)}.`;ir=z.lim.ll}
      if(inn||z.lim.d<100)h+=` Vértice mais perto: ${z.vt.n}, a ${fmtD(z.vt.d)}, para ${dirTxt(z.vt.b)}.`;
      if(z.lim.d<acc)h+=' <i>Está mais perto do limite do que a precisão do GPS: pode estar do outro lado.</i>';
    }else{const d=dist(p,alvo.ponto);
      if(d<=Math.max(30,acc))h=`Está no local ${este?'deste terreno':'de '+nm}.`;
      else{h=(este?'Este terreno fica':`Terreno mais perto: ${nm}. Fica`)+` a ${fmtD(d)}, para ${dirTxt(rumo(p,alvo.ponto))}.`;ir=alvo.ponto}}
    if(!ver){if(!sel)gpsAlvo=alvo.id;else if(den&&den!==sel){h+=`<br>Está dentro de <b>${esc(den.nome)}</b>.`;gpsAlvo=den.id}}
  }
  gpsTx(h,`GPS ±${fmtD(acc)}${acc>30?': ainda pouco preciso, espere uns segundos ao ar livre':''}`);
  const ab=gpsC.getContainer()&&gpsC.getContainer().querySelector('.gab');if(ab)ab.hidden=!gpsAlvo;
  if(ir&&dist(p,ir)<5000){if(gpsLin)gpsLin.setLatLngs([p,ir]);else gpsLin=L.polyline([p,ir],{pane:'gps',color:'#4da3ff',weight:2.5,dashArray:'5 7',interactive:false}).addTo(gpsL)}
  else if(gpsLin){gpsL.removeLayer(gpsLin);gpsLin=null}
}
document.addEventListener('visibilitychange',()=>{if(gpsW===null)return;if(document.hidden){if(typeof gpsW==='number'){navigator.geolocation.clearWatch(gpsW);gpsW='pausa'}}else if(gpsW==='pausa')gpsW=navigator.geolocation.watchPosition(gpsOk,gpsErro,GPSO)});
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
async function pdmAgora(t){ // classes do PDM, RAN e REN que tocam o (primeiro) polígono do terreno
  const r=t.polys[0],lo=r.map(p=>p[1]),la=r.map(p=>p[0]);
  const ext=[Math.min(...lo)-.01,Math.min(...la)-.01,Math.max(...lo)+.01,Math.max(...la)+.01].join(',');
  const geom=JSON.stringify({rings:[[...r,r[0]].map(p=>[p[1],p[0]])],spatialReference:{wkid:4326}});
  const res={};for(const [s,svc,lay] of PDM_SV)res[s]=await idf(svc,lay,geom,'esriGeometryPolygon',ext);
  return {r,ext,res,sig:PDM_SV.map(([s])=>assin(s,res[s])).join('#')};
}
function amostraPts(r){ // grelha 7x7 dentro do polígono (como no estudo de 19-12-2026)
  const lo=r.map(p=>p[1]),la=r.map(p=>p[0]),x0=Math.min(...lo),x1=Math.max(...lo),y0=Math.min(...la),y1=Math.max(...la),pts=[];
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){const q=[y0+(j+.5)*(y1-y0)/7,x0+(i+.5)*(x1-x0)/7];if(dentro(q,r))pts.push(q)}
  if(pts.length<5){let b=null,bd=Infinity;const cy=(y0+y1)/2,cx=(x0+x1)/2;
    for(let i=0;i<21;i++)for(let j=0;j<21;j++){const q=[y0+(j+.5)*(y1-y0)/21,x0+(i+.5)*(x1-x0)/21],dd=(q[0]-cy)**2+(q[1]-cx)**2;if(dd<bd&&dentro(q,r)){bd=dd;b=q}}
    pts.push(b||r[0])}
  return pts;
}
async function pdmFracoes(c,n=6){ // percentagens por amostragem de pontos
  const o={};let pts=null;
  for(const [s,svc,lay] of PDM_SV){const cls=[...new Set(c.res[s].map(x=>chaveR(s,x)))].sort();
    if(!cls.length){o[s]={};continue}
    if(cls.length===1&&s==='solo'){o[s]={[cls[0]]:1};continue}
    pts=pts||amostraPts(c.r);const cnt={};
    await pool(pts.map(q=>async()=>{const rs=await idf(svc,lay,`${q[1]},${q[0]}`,'esriGeometryPoint',c.ext);const ks=[...new Set(rs.map(x=>chaveR(s,x)))];(ks.length?ks:['(nenhum)']).forEach(k=>cnt[k]=(cnt[k]||0)+1)}),n);
    o[s]={};for(const k of Object.keys(cnt).sort())o[s][k]=Math.round(cnt[k]/pts.length*100)/100;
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
const atualG=()=>{try{return JSON.parse(localStorage.getItem(KA))||{}}catch(e){return {}}};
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
  if(t.polys.length&&t.pdm)try{const c=await pdmAgora(t);
      if(c.sig===t.pdmSig)r.pdm={igual:true,sig:c.sig,txt:t.pdm.replace(/consultado a [\d-]+/,'consultado a '+hoje)};
      else{const txt=textoPDM(await pdmFracoes(c,4),hoje);r.pdm={igual:semData(txt)===semData(t.pdm),sig:c.sig,txt,antes:t.pdm}}}
    catch(e){r.ok=false}
  return r}
let atzCorre=false;
function abreAtz(){const q=$('quadro');q.innerHTML=`<div class="qtop"><h2>Verificar atualizações</h2><button id="qFecha" type="button">Fechar</button></div>
  <p class="hint">A app volta a consultar, para cada terreno, o BUPi (limites dos artigos) e a Câmara (PDM, RAN e REN), e compara com o que está no dossier. Também apaga as cópias dos mapas guardadas neste aparelho, para que os mapas da Câmara voltem a ser descarregados. Demora menos de um minuto.</p>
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
    try{localStorage.setItem(KA,JSON.stringify(g))}catch(e){}
    aplicaAtual();
    let mapas=false;if('caches' in window){try{mapas=await caches.delete('dossier-mapas-v1')}catch(e){}}
    map.eachLayer(l=>{if(l.redraw)l.redraw()});
    const pm=res.filter(r=>r.pdm&&!r.pdm.igual),bm=res.flatMap(r=>r.bupi.map(x=>({...x,t:r.t}))),falhas=res.filter(r=>!r.ok);
    const nB=res.reduce((s,r)=>s+r.t.artigos.filter(a=>a.bupi).length,0);
    const m2=v=>Math.round(ringArea(v.anel)).toLocaleString('pt-PT')+' m²';
    $('atzR')&&($('atzR').innerHTML=`<h3>Resultado de ${hoje}, ${new Date().toTimeString().slice(0,5)}</h3>
     <p><b>PDM, RAN e REN:</b> ${pm.length?`alterações em ${plT(pm.length,'terreno','terrenos')}:`:`sem alterações nos ${res.filter(r=>r.pdm).length} terrenos verificados.`}</p>
     ${pm.length?`<ul>${pm.map(r=>`<li><b>${esc(r.t.nome)}</b><br><span class="hint">Antes:</span> ${esc(semData(r.pdm.antes))}<br><span class="hint">Agora:</span> ${esc(semData(r.pdm.txt))}</li>`).join('')}</ul>`:''}
     <p><b>BUPi:</b> ${bm.length?`alterações em ${plT(bm.length,'artigo','artigos')}:`:`sem alterações (${nB} artigos com limite registado no BUPi).`}</p>
     ${bm.length?`<ul>${bm.map(x=>`<li><b>${esc(x.t.nome)}</b>, ${esc(x.k)}: ${x.tipo==='novo'?`passou a estar no BUPi (processo n.º ${esc(x.w.proc)}, ${m2(x.w)})`:x.tipo==='mudou'?`o limite mudou (${m2(x.v)} → ${m2(x.w)}${x.v.proc!==x.w.proc?`, processo n.º ${esc(x.w.proc)}`:''})`:'já não aparece no BUPi (fica o limite antigo no mapa)'}</li>`).join('')}</ul>`:''}
     <p><b>Mapas:</b> ${mapas?'as cópias guardadas neste aparelho foram apagadas; os mapas voltam a ser descarregados.':'os mapas da Câmara e do BUPi vêm sempre do servidor quando há rede.'}</p>
     ${falhas.length?`<p class="hint">Não foi possível verificar ${plT(falhas.length,'terreno','terrenos')}: ${falhas.map(r=>esc(r.t.nome)).join(', ')}. Tente de novo mais tarde.</p>`:''}
     ${pm.length||bm.length?'<p class="hint">O que mudou já aparece neste aparelho (mapa, ficha, PDF e links de partilha). Para passar também aos outros aparelhos com a chave, é preciso atualizar o dossier.</p>':''}`);
    P(`<b>Verificação concluída.</b> ${pm.length+bm.length?`Há ${plT(pm.length+bm.length,'alteração','alterações')}.`:'Não há alterações.'}`);
    toast(pm.length+bm.length?'Verificação concluída: há alterações.':'Verificação concluída: não há alterações.',5000);
    render();draw();
  }catch(e){P('<b>A verificação falhou.</b> Tente de novo daqui a pouco.')}
  finally{atzCorre=false}}
// ---- exportação ----
function dl(name,obj,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,1)],{type}));a.download=name;document.body.append(a);a.click();a.remove()}
const hoje=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
$('bGeo').onclick=()=>dl(`terrenos-${hoje()}.geojson`,{type:'FeatureCollection',features:db.terrenos.filter(t=>t.polys.length).map(t=>({type:'Feature',properties:{nome:t.nome,freguesia:t.freguesia,concelho:t.concelho,area_m2:Math.round(area(t.polys)),artigos:t.artigos.map(a=>`${a.tipo} ${a.numero}`).join('; ')},geometry:{type:'MultiPolygon',coordinates:t.polys.map(p=>[[...p,p[0]].map(([a,b])=>[b,a])])}}))},'application/geo+json');

// ---- quadro-resumo de todos os terrenos e Excel (só para o dono) ----
const vptN=v=>parseFloat(String(v||'').replace(/\./g,'').replace(',','.'))||0;
const avalR=s=>{const m=String(s||'').match(/([\d.]+)\s*a\s*([\d.]+)\s*€/);return m?[+m[1].replace(/\./g,''),+m[2].replace(/\./g,'')]:null};
const linhasQ=()=>db.terrenos.map(t=>{const c=centro(t);return {id:t.id,nome:t.nome||'',tipo:CATS[cat(t)][0].split(' /')[0],freg:[...new Set([t.freguesia,t.concelho].filter(Boolean))].join(', '),
  art:t.artigos.map(a=>`${(a.tipo||'?')[0]}-${a.numero}${a.parte&&a.parte!=='1/1'?` (quota ${a.parte})`:''}`).join(' + '),ad:area(t.polys),ar:areaReg(t),vpt:Math.round(t.artigos.reduce((s,a)=>s+vptN(a.vpt),0)*100)/100,
  pdm:t.pdm||'',aval:String(t.avaliacao||'').split(' (')[0],av:avalR(t.avaliacao),venda:vendaTxt(t),lat:c?+c[0].toFixed(6):null,lon:c?+c[1].toFixed(6):null}});
const milQ=v=>String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,'.'); // 483.000, como nos valores guardados
const m2Q=v=>v?Math.round(v).toLocaleString('pt-PT')+' m²':'—',eurQ=v=>v?v.toLocaleString('pt-PT',{minimumFractionDigits:2,maximumFractionDigits:2})+' €':'—';
function quadro(){const Q=linhasQ(),S=k=>Q.reduce((s,x)=>s+(x[k]||0),0),avs=Q.filter(x=>x.av),temA=Q.some(x=>x.aval),temV=Q.some(x=>x.venda);
  return `<div class="qtop"><h2>Quadro-resumo</h2><button id="qXls" class="pri" type="button">Descarregar Excel</button><button id="qFecha" type="button">Fechar</button></div>
  <p class="hint">${Q.length} terrenos. Toque num terreno para abrir a ficha.${temA?' O valor indicativo só aparece aqui e no Excel; nunca vai na partilha nem no PDF.':''}</p>
  <div class="qw"><table><thead><tr><th>Terreno</th><th>Tipo</th><th>Artigos</th><th class="n">Área desenhada</th><th class="n">Área dos artigos</th><th class="n">VPT</th><th>PDM</th>${temA?'<th>Valor indicativo</th>':''}${temV?'<th>Venda</th>':''}</tr></thead><tbody>
  ${Q.map(x=>`<tr class="tr" data-id="${esc(x.id)}"><td class="qn">${esc(x.nome)}</td><td data-l="Tipo">${esc(x.tipo)}</td><td data-l="Artigos">${esc(x.art)}</td><td class="n" data-l="Área desenhada">${m2Q(x.ad)}</td><td class="n" data-l="Área dos artigos">${m2Q(x.ar)}</td><td class="n" data-l="VPT">${eurQ(x.vpt)}</td><td data-l="PDM">${esc(x.pdm.split(/[;.]/)[0])||'—'}</td>${temA?`<td data-l="Valor indicativo">${esc(x.aval)||'—'}</td>`:''}${temV?`<td data-l="Venda">${esc(x.venda)||'—'}</td>`:''}</tr>`).join('')}</tbody>
  <tfoot><tr><td class="qn">Total dos ${Q.length} terrenos</td><td></td><td></td><td class="n" data-l="Área desenhada">${m2Q(S('ad'))}</td><td class="n" data-l="Área dos artigos">${m2Q(S('ar'))}</td><td class="n" data-l="VPT">${eurQ(S('vpt'))}</td><td></td>${temA?`<td data-l="Valor indicativo">${avs.length?`${milQ(avs.reduce((s,x)=>s+x.av[0],0))} a ${milQ(avs.reduce((s,x)=>s+x.av[1],0))} €`:''}</td>`:''}${temV?'<td></td>':''}</tr></tfoot></table></div>
  <p class="hint">Área dos artigos: soma das áreas das cadernetas (artigos inteiros, mesmo quando a quota é só uma parte). VPT: soma dos valores patrimoniais dos artigos.</p>`}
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
function xlsx(){const Q=linhasQ(),X=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const H=['Terreno','Tipo','Freguesia','Artigos','Área desenhada (m²)','Área dos artigos (m²)','VPT (€)','PDM','Valor indicativo','Venda','Latitude','Longitude'],W=[26,10,18,34,13,13,12,70,20,22,11,11],ST=[0,0,0,0,2,2,3,0,0,0,0,0];
  const cel=(v,r,i,s)=>v==null||v===''?'':`<c r="${String.fromCharCode(65+i)}${r}"${s?` s="${s}"`:''}${typeof v==='number'?`><v>${v}</v>`:` t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is>`}</c>`;
  const rows=[`<row r="1">${H.map((h,i)=>cel(h,1,i,1)).join('')}</row>`,...Q.map((l,j)=>`<row r="${j+2}">${[l.nome,l.tipo,l.freg,l.art,Math.round(l.ad)||null,l.ar||null,l.vpt||null,l.pdm,l.aval,l.venda,l.lat,l.lon].map((v,i)=>cel(v,j+2,i,ST[i])).join('')}</row>`)];
  const n=Q.length+1,t=n+1,sm=k=>Q.reduce((s,x)=>s+(x[k]||0),0);
  rows.push(`<row r="${t}">${cel('Total',t,0,1)}<c r="E${t}" s="4"><f>SUM(E2:E${n})</f><v>${Math.round(sm('ad'))}</v></c><c r="F${t}" s="4"><f>SUM(F2:F${n})</f><v>${sm('ar')}</v></c><c r="G${t}" s="5"><f>SUM(G2:G${n})</f><v>${Math.round(sm('vpt')*100)/100}</v></c></row>`);
  const NS='http://schemas.openxmlformats.org/',X0='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const b=zip([
   ['[Content_Types].xml',`${X0}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
   ['_rels/.rels',`${X0}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
   ['xl/workbook.xml',`${X0}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets><sheet name="Terrenos" sheetId="1" r:id="rId1"/></sheets></workbook>`],
   ['xl/_rels/workbook.xml.rels',`${X0}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
   ['xl/styles.xml',`${X0}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="4" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
   ['xl/worksheets/sheet1.xml',`${X0}<worksheet xmlns="${NS}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${W.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData></worksheet>`]]);
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`terrenos-${hoje()}.xlsx`;document.body.append(a);a.click();a.remove();toast('Excel descarregado.')}

function $(i){return document.getElementById(i)}
let tt;function toast(m,ms=3500){const e=$('toast');e.textContent=m;e.style.display='block';clearTimeout(tt);tt=setTimeout(()=>e.style.display='none',ms)}

// ---- instalar no ecrã inicial e abrir sem rede (sw.js); só para o dono, não nos links de partilha ----
let instE=null;
const temChave=()=>{try{return !!localStorage.getItem(KK)}catch(e){return false}};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(ver||!temChave())return;instE=e;$('bInst').hidden=false});
$('bInst').onclick=async()=>{if(!instE)return;const e=instE;instE=null;$('bInst').hidden=true;e.prompt();const r=await e.userChoice.catch(()=>null);if(r&&r.outcome==='accepted')toast('App instalada: abra-a pelo ícone "Terrenos" no ecrã inicial.',6000)};
addEventListener('appinstalled',()=>{instE=null;$('bInst').hidden=true});
if(!ver&&'serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
if(ver){document.querySelector('h1').textContent='Ficha de terreno';document.title='Terreno '+ver.nome}
addEventListener('hashchange',()=>location.reload());
aplicar();
if(!ver)carregar().then(aplicar);
}

