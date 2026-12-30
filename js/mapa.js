/* Mapa com a rota. Se o mapa não carregar, desenha um croqui do percurso. */
import{reta}from'./rotas.js';
const ESTILO='https://tiles.openfreemap.org/styles/liberty';
let gl,mapa,marcas=[],pronto=false,ultimo,falhou=false,eu=null;
/* câmera na entrega: 'longe' mostra o caminho, 'perto' segue a pessoa, 'livre' é quando ela mexeu no mapa */
let modo='longe',chave=null,partida=null,rumo=0,mexeuEm=0,pos=null,avisa=()=>{};
export const aoMudarModo=f=>avisa=f;
export const modoAtual=()=>modo;
function muda(m){if(m===modo)return;modo=m;avisa(m)}
const caixa=()=>document.getElementById('mapa');
const no=(c,h='')=>{const e=document.createElement('div');e.className=c;e.innerHTML=h;return e};
const lar='<svg class="ic"><use href="#i-casa"/></svg>';
const COR={agora:'#1d4fd8',borda:'#0c2f78',depois:'#7f9fe6',depoisBorda:'#5b7bc4',feito:'#9aa7b8',feitoBorda:'#7e8b9c'};

function limites(pts){return[[Math.min(...pts.map(c=>c[0])),Math.min(...pts.map(c=>c[1]))],[Math.max(...pts.map(c=>c[0])),Math.max(...pts.map(c=>c[1]))]]}
/* no resumo mostra tudo; entregando, só o trecho até a próxima parada */
const enquadra=d=>{const t=d.foco&&!caixa().classList.contains('grande')&&d.trechos.find(t=>t.fase==='agora');return limites(t?[...t.pts,...(pos?[pos]:[]),d.foco]:[...d.trechos.flatMap(t=>t.pts),...d.pontos.map(p=>p.at)])};

function croqui(d){
  const w=400,h=300,m=44,[[x0,y0],[x1,y1]]=limites([...d.trechos.flatMap(t=>t.pts),...d.pontos.map(p=>p.at)]),kx=Math.cos((y0+y1)*Math.PI/360);
  const e=Math.min((w-2*m)/Math.max((x1-x0)*kx,1e-4),(h-2*m)/Math.max(y1-y0,1e-4));
  const q=([x,y])=>[(w-(x1-x0)*kx*e)/2+(x-x0)*kx*e,(h+(y1-y0)*e)/2-(y-y0)*e];
  const cor={prox:'#ffc400',ok:'#08724a',nao:'#b92d1b'};
  const linhas=d.trechos.map(t=>`<polyline points="${t.pts.map(c=>q(c).map(n=>n.toFixed(1)).join()).join(' ')}" fill="none" stroke="${COR[t.fase]}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  document.getElementById('croqui')?.remove();
  caixa().insertAdjacentHTML('afterbegin',`<svg id="croqui" viewBox="0 0 ${w} ${h}" role="img" aria-label="Desenho da rota">${linhas}${d.pontos.map(p=>{const[x,y]=q(p.at);return p.tipo==='eu'?`<circle cx="${x}" cy="${y}" r="8" fill="#1f7bff" stroke="#fff" stroke-width="3"/>`:p.tipo==='casa'?`<rect x="${x-8}" y="${y-8}" width="16" height="16" rx="4" fill="#1a2433" stroke="#fff" stroke-width="2"/>`:`<circle cx="${x}" cy="${y}" r="13" fill="${cor[p.tipo]||'#123f9c'}" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="13" font-weight="800" fill="${p.tipo==='prox'?'#1d1700':'#fff'}">${p.n}</text>`}).join('')}</svg>`);
}

/* limpa o mapa base: chão claro, ruas brancas, avenidas em amarelo suave, sem comércio e prédios 3D */
async function estilo(){
  const r=await fetch(ESTILO);if(!r.ok)throw new Error('mapa '+r.status);const s=await r.json();
  const some=/^(natural_earth|building-3d|poi_|road_area_pattern|landuse_(pitch|track|hospital|school|cemetery)|landcover_(sand|wetland|grass)|park$|park_outline|.*hatching|highway-name-path|highway-shield-us|road_shield_us|airport|boundary_)/;
  s.layers=s.layers.filter(l=>!some.test(l.id));
  for(const l of s.layers){const i=l.id,p=l.paint=l.paint||{};
    if(i==='background')p['background-color']='#e6ebf0';
    else if(i==='landuse_residential'){p['fill-color']='#dfe5ec';p['fill-opacity']=1}
    else if(i==='landcover_wood'){p['fill-color']='#cbe5c8';p['fill-opacity']=.5}
    else if(i==='water')p['fill-color']='#a8d0f2';
    else if(/^waterway_(river|other|tunnel)$/.test(i))p['line-color']='#a8d0f2';
    else if(i==='building'){p['fill-color']='#dde3ea';delete p['fill-outline-color']}
    else if(/^(road|bridge|tunnel)_/.test(i)&&l.type==='line'){
      const forte=/motorway|trunk_primary/.test(i),media=/secondary|link/.test(i),borda=/casing/.test(i);
      if(borda&&!forte&&!media)l.minzoom=14.5; /* de longe, a borda escurece as ruas pequenas */
      p['line-color']=/rail/.test(i)?'#c3cbd5':/path/.test(i)?'#d3dae2':borda?(forte?'#e3bf62':media?'#e2d3a3':'#d3dae3'):forte?'#ffe08f':media?'#fff3cb':'#ffffff';
      if(/^(road|tunnel)_minor$|^bridge_street$/.test(i)){p['line-width']=['interpolate',['exponential',1.4],['zoom'],11.5,.8,13,2.6,14.5,5,16,10,18,22];p['line-opacity']=1}
      delete p['line-dasharray'];
    }else if(l.type==='symbol'&&l.layout?.['text-field']&&!/shield/.test(i)){
      p['text-color']=/water/.test(i)?'#4a7fae':/^highway/.test(i)?'#56657a':'#2b3a4f';p['text-halo-color']='#ffffff';p['text-halo-width']=1.6;p['text-halo-blur']=0;
    }}
  return s;
}
/* seta branca que mostra o sentido da rota */
function seta(){const n=40,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d');x.strokeStyle='#fff';x.lineWidth=6;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(14,9);x.lineTo(27,20);x.lineTo(14,31);x.stroke();return x.getImageData(0,0,n,n)}

function pinta(){
  const d=ultimo;if(!d||!pronto)return;
  const ordem={feito:0,depois:1,agora:2};
  const g={type:'FeatureCollection',features:d.trechos.map(t=>({type:'Feature',properties:{fase:t.fase,o:ordem[t.fase]},geometry:{type:'LineString',coordinates:t.pts}}))};
  if(mapa.getSource('rota'))mapa.getSource('rota').setData(g);
  else{
    mapa.addSource('rota',{type:'geojson',data:g});mapa.addImage('seta',seta(),{pixelRatio:3});
    const antes=mapa.getStyle().layers.find(l=>l.type==='symbol'&&l.layout?.['text-field'])?.id,lj={'line-join':'round','line-cap':'round','line-sort-key':['get','o']};
    const cor=b=>['match',['get','fase'],'agora',b?COR.borda:COR.agora,'depois',b?COR.depoisBorda:COR.depois,b?COR.feitoBorda:COR.feito];
    const larg=(a,b)=>['interpolate',['linear'],['zoom'],11,a,16,b];
    mapa.addLayer({id:'rota-borda',type:'line',source:'rota',layout:lj,paint:{'line-color':cor(true),'line-width':larg(6,12)}},antes);
    mapa.addLayer({id:'rota-linha',type:'line',source:'rota',layout:lj,paint:{'line-color':cor(false),'line-width':larg(4,8.5)}},antes);
    mapa.addLayer({id:'rota-seta',type:'symbol',source:'rota',filter:['!=',['get','fase'],'feito'],layout:{'symbol-placement':'line','symbol-spacing':70,'icon-image':'seta','icon-size':['interpolate',['linear'],['zoom'],12,.55,16,.95],'icon-allow-overlap':true,'icon-ignore-placement':true,'icon-rotation-alignment':'map'}});
  }
  marcas.forEach(m=>m.remove());
  eu=null;
  marcas=[...d.pontos].reverse().map(p=>{
    const gota=p.tipo==='prox',e=p.tipo==='eu'?no('eu',d.foco?'<svg viewBox="0 0 24 24"><path d="M12 2 20 21 12 16.5 4 21Z"/></svg>':''):p.tipo==='casa'?no('lar',lar):no('',`<div class="pino ${p.tipo||''}"><span>${p.n}</span></div>`);
    if(gota)e.style.zIndex=5;
    if(p.tipo==='eu'&&d.foco)e.classList.add('indo');
    const m=new gl.Marker({element:e,anchor:gota?'bottom':'center',...(p.tipo==='eu'?{rotationAlignment:'map',pitchAlignment:'map',rotation:rumo}:{})}).setLngLat(p.at).addTo(mapa);if(p.tipo==='eu')eu=m;return m});
  /* mesma entrega na tela: não tira a câmera de onde está. Entrega nova: mostra de longe */
  if(d.foco){if(d.chave===chave&&modo!=='longe'){mapa.resize();return}if(d.chave!==chave){const primeira=chave===null;chave=d.chave;partida=pos;modo='longe';avisa(modo);return enquadrar(primeira?0:900)}}
  else{chave=null;modo='longe'}
  enquadrar(0);
}
export function enquadrar(duration=400){if(!pronto||!ultimo)return;mapa.resize();mapa.fitBounds(enquadra(ultimo),{padding:{top:ultimo.foco?134:70,bottom:ultimo.foco?64:46,left:44,right:44},maxZoom:16.2,bearing:0,pitch:0,duration})}
function deLado(d=900){const h=caixa().clientHeight;mapa.easeTo({center:pos,zoom:velo>14?16.3:17.4,bearing:rumo,pitch:45,offset:[0,h*.22],duration:d,easing:t=>t})}
let velo=0;
/* chega uma posição do GPS */
export function seguir(p){
  pos=p.at;if(p.rumo!==null&&p.rumo!==undefined)rumo=p.rumo;velo=p.vel||0;
  if(ultimo){const e=ultimo.pontos.find(x=>x.tipo==='eu');if(e)e.at=pos}
  if(!pronto||!ultimo?.foco)return;
  eu?.setLngLat(pos).setRotation(rumo);
  partida=partida||pos;
  if(modo==='longe'&&reta(partida,pos)>.025)muda('perto');
  if(modo==='livre'&&Date.now()-mexeuEm>12000&&(velo>2||reta(partida,pos)>.04))muda('perto');
  if(modo==='perto')deLado();
}
export function trocaModo(){if(!pronto||!ultimo?.foco)return;partida=pos;if(modo==='perto'){muda('longe');enquadrar(700)}else if(pos){muda('perto');deLado(600)}}

async function carregar(){
  gl=gl||await import('../vendor/maplibre-gl.mjs');
  if(!document.querySelector('link[data-gl]')){const l=document.createElement('link');l.rel='stylesheet';l.href='vendor/maplibre-gl.css';l.dataset.gl=1;document.head.prepend(l);await new Promise(r=>{l.onload=l.onerror=r})}
}
export async function mostrar(d){
  ultimo=d;
  if(falhou)return croqui(d);
  if(mapa)return pinta();
  croqui(d);
  try{
    await carregar();
    const st=await estilo();
    if(mapa)return pinta();
    const alvo=no('');alvo.id='gl';caixa().prepend(alvo);
    mapa=new gl.Map({container:alvo,style:st,bounds:enquadra(d),fitBoundsOptions:{padding:44,maxZoom:16},attributionControl:false,dragRotate:false,pitchWithRotate:false});
    mapa.touchZoomRotate.disableRotation();
    for(const ev of['dragstart','zoomstart'])mapa.on(ev,e=>{if(e.originalEvent&&ultimo?.foco){mexeuEm=Date.now();partida=pos;muda('livre')}});
    mapa.addControl(new gl.AttributionControl({compact:true}),'top-left');
    const desiste=()=>{if(pronto||falhou)return;falhou=true;try{mapa.remove()}catch{}mapa=null;alvo.remove();croqui(ultimo)};
    const relogio=setTimeout(desiste,15000);
    mapa.once('style.load',()=>{clearTimeout(relogio);if(falhou)return;pronto=true;pinta();
      mapa.once('idle',()=>document.getElementById('croqui')?.remove());setTimeout(()=>document.getElementById('croqui')?.remove(),4000);
      const a=caixa().querySelector('.maplibregl-ctrl-attrib');a?.classList.remove('maplibregl-compact-show');a?.removeAttribute('open')});
    mapa.on('error',e=>console.warn('mapa',e.error?.message));
  }catch(e){console.warn(e);falhou=true;mapa=null;croqui(ultimo)}
}

/* mapa para acertar um ponto: o pino fica parado no meio e a pessoa arrasta o mapa */
export async function mapaDeEscolha(alvo,at,zoom){
  await carregar();
  const m=new gl.Map({container:alvo,style:await estilo(),center:at,zoom,attributionControl:false,dragRotate:false,pitchWithRotate:false});
  m.touchZoomRotate.disableRotation();m.addControl(new gl.AttributionControl({compact:true}),'top-left');
  m.addControl(new gl.NavigationControl({showCompass:false}),'top-right');
  m.once('style.load',()=>{const a=alvo.querySelector('.maplibregl-ctrl-attrib');a?.classList.remove('maplibregl-compact-show');a?.removeAttribute('open')});
  let mexeu=false;m.on('dragstart',()=>mexeu=true);
  return{mexeu:()=>mexeu,centro:()=>{const c=m.getCenter();return[c.lng,c.lat]},ir:c=>m.easeTo({center:c,zoom:17}),fim:()=>m.remove()};
}
