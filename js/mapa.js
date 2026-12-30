/* Mapa com a rota. Se o mapa não carregar, desenha um croqui do percurso. */
const ESTILO='https://tiles.openfreemap.org/styles/liberty';
let gl,mapa,marcas=[],pronto=false,ultimo,falhou=false;
const caixa=()=>document.getElementById('mapa');
const no=(c,h='')=>{const e=document.createElement('div');e.className=c;e.innerHTML=h;return e};
const lar='<svg class="ic"><use href="#i-casa"/></svg>';

function limites(d){const p=[...d.linha,...d.pontos.map(x=>x.at)];return[[Math.min(...p.map(c=>c[0])),Math.min(...p.map(c=>c[1]))],[Math.max(...p.map(c=>c[0])),Math.max(...p.map(c=>c[1]))]]}

function croqui(d){
  const w=400,h=300,m=44,[[x0,y0],[x1,y1]]=limites(d),kx=Math.cos((y0+y1)*Math.PI/360);
  const e=Math.min((w-2*m)/Math.max((x1-x0)*kx,1e-4),(h-2*m)/Math.max(y1-y0,1e-4));
  const q=([x,y])=>[(w-(x1-x0)*kx*e)/2+(x-x0)*kx*e,(h+(y1-y0)*e)/2-(y-y0)*e];
  const l=d.linha.map(c=>q(c).map(n=>n.toFixed(1)).join()).join(' ');
  const cor={prox:'#ffc400',ok:'#08724a',nao:'#b92d1b'};
  caixa().innerHTML=`<svg id="croqui" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Desenho da rota"><polyline points="${l}" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round"/><polyline points="${l}" fill="none" stroke="#123f9c" stroke-width="5" stroke-linejoin="round"/>${d.pontos.map(p=>{const[x,y]=q(p.at);return p.tipo==='eu'?`<circle cx="${x}" cy="${y}" r="8" fill="#1f7bff" stroke="#fff" stroke-width="3"/>`:p.tipo==='casa'?`<rect x="${x-8}" y="${y-8}" width="16" height="16" rx="4" fill="#1a2433" stroke="#fff" stroke-width="2"/>`:`<circle cx="${x}" cy="${y}" r="13" fill="${cor[p.tipo]||'#123f9c'}" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="13" font-weight="800" fill="${p.tipo==='prox'?'#1d1700':'#fff'}">${p.n}</text>`}).join('')}</svg>`;
}
function pinta(){
  const d=ultimo;if(!d||!pronto)return;
  const g={type:'Feature',properties:{},geometry:{type:'LineString',coordinates:d.linha}};
  if(mapa.getSource('rota'))mapa.getSource('rota').setData(g);
  else{
    mapa.addSource('rota',{type:'geojson',data:g});
    const lj={'line-join':'round','line-cap':'round'};
    mapa.addLayer({id:'rota-borda',type:'line',source:'rota',layout:lj,paint:{'line-color':'#fff','line-width':9}});
    mapa.addLayer({id:'rota-linha',type:'line',source:'rota',layout:lj,paint:{'line-color':'#123f9c','line-width':5}});
  }
  marcas.forEach(m=>m.remove());
  marcas=[...d.pontos].reverse().map(p=>{
    const e=p.tipo==='eu'?no('eu'):p.tipo==='casa'?no('lar',lar):no('','<div class="pino '+(p.tipo||'')+'"><span>'+p.n+'</span></div>');
    return new gl.Marker({element:e,anchor:p.tipo==='eu'||p.tipo==='casa'?'center':'bottom'}).setLngLat(p.at).addTo(mapa)});
  mapa.resize();
  if(d.foco)mapa.easeTo({center:d.foco,zoom:15.5,duration:500});
  else mapa.fitBounds(limites(d),{padding:{top:50,bottom:50,left:36,right:36},maxZoom:16,duration:0});
}
export async function mostrar(d){
  ultimo=d;
  if(falhou)return croqui(d);
  if(mapa)return pinta();
  croqui(d);
  try{
    gl=gl||await import('../vendor/maplibre-gl.mjs');
    if(mapa)return pinta();
    if(!document.querySelector('link[data-gl]')){const l=document.createElement('link');l.rel='stylesheet';l.href='vendor/maplibre-gl.css';l.dataset.gl=1;document.head.prepend(l);await new Promise(r=>{l.onload=l.onerror=r})}
    if(mapa)return pinta();
    const alvo=no('');alvo.id='gl';caixa().append(alvo);
    mapa=new gl.Map({container:alvo,style:ESTILO,bounds:limites(d),fitBoundsOptions:{padding:40,maxZoom:16},attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false});
    const desiste=()=>{if(pronto||falhou)return;falhou=true;try{mapa.remove()}catch{}mapa=null;croqui(ultimo)};
    const relogio=setTimeout(desiste,15000);
    mapa.once('style.load',()=>{clearTimeout(relogio);if(falhou)return;pronto=true;document.getElementById('croqui')?.remove();pinta()});
    mapa.on('error',e=>console.warn('mapa',e.error?.message));
  }catch(e){console.warn(e);falhou=true;mapa=null;croqui(ultimo)}
}
