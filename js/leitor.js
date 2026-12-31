/* Leitor de texto em segundo plano: recebe um quadro da câmera e devolve as linhas escritas nele.
   Tudo roda no próprio celular. Modelos do PaddleOCR (veja leitor/LEIAME.md). */
import*as ort from'../leitor/ort.mjs';
import{jaBasta}from'./etiqueta.js';
const RAIZ=new URL('../leitor/',import.meta.url);
const ABRE=1.3;
let linhas,letras,abc;
/* baixa contando quanto já veio */
const PESO={'ort.wasm':14848852,'letras.onnx':8066518,'linhas.onnx':1780590};let veio=0;const TOTAL=Object.values(PESO).reduce((a,b)=>a+b);
async function pega(n){
  const r=await fetch(new URL(n,RAIZ));if(!r.ok)throw new Error('leitor '+r.status);
  const l=r.body.getReader(),p=[];let t=0;for(;;){const{done,value}=await l.read();if(done)break;p.push(value);t+=value.length;veio+=value.length;postMessage({parte:Math.min(1,veio/TOTAL)})}
  const u=new Uint8Array(t);let i=0;for(const x of p){u.set(x,i);i+=x.length}return u;
}
const AJUDA=new URL(self.location).searchParams.has('ajuda');
/* ajudantes: leem várias linhas ao mesmo tempo, um em cada núcleo do celular */
let ajuda=[];
const sessao=(m,w)=>{ort.env.wasm.numThreads=1;ort.env.wasm.wasmBinary??=w;ort.env.logLevel='error';return ort.InferenceSession.create(m,{executionProviders:['wasm'],graphOptimizationLevel:'all'})};
function contrata(w,b){return new Promise(ok=>{let k;try{k=new Worker(new URL('./leitor.js?ajuda',import.meta.url),{type:'module'})}catch{return ok(null)}
  const espera=new Map();let n=0;k.onerror=()=>{espera.forEach(f=>f(null));ok(null)};
  k.onmessage=({data:d})=>{if(d.pronto)return ok({ler:(x,w)=>new Promise(r=>{const id=++n;espera.set(id,r);k.postMessage({id,x,w},[x.buffer])})});if(d.falha)return ok(null);espera.get(d.id)?.(d);espera.delete(d.id)};k.postMessage({w,b,abc})})}
async function abre(){
  const[w,a,b,t]=await Promise.all([pega('ort.wasm'),pega('linhas.onnx'),pega('letras.onnx'),fetch(new URL('alfabeto.txt',RAIZ)).then(r=>r.text())]);
  abc=t.replace(/\r/g,'').split('\n');abc[0]='';abc[abc.length-1]=' ';abc.push(' ');
  linhas=await sessao(a,w.buffer);const h=navigator.hardwareConcurrency||2,q=h>=6?4:h>=4?3:h>1?2:0;
  ajuda=(await Promise.all(Array.from({length:q},()=>contrata(w.buffer,b)))).filter(Boolean);
  if(!ajuda.length){letras=await sessao(b,w.buffer);ajuda=[{ler:letrasDe}]}
}
/* uma linha já preparada -> texto e certeza */
async function letrasDe(x,w){
  const r=await letras.run({[letras.inputNames[0]]:new ort.Tensor('float32',x,[1,3,48,w])}),o=r[letras.outputNames[0]],[,T,C]=o.dims,y=o.data;let t='',s=0,q=0,ant=0;
  for(let i=0;i<T;i++){let m=0,v=-1;for(let j=i*C,e=j+C,z=0;j<e;j++,z++)if(y[j]>v){v=y[j];m=z}if(m&&m!==ant){t+=abc[m]??'';s+=v;q++}ant=m}
  return{t:t.trim(),s:q?s/q:0};
}

/* ---------- achar as linhas ---------- */
function casca(p){ /* contorno convexo */
  p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const v=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),m=l=>{const h=[];for(const q of l){while(h.length>1&&v(h.at(-2),h.at(-1),q)<=0)h.pop();h.push(q)}h.pop();return h};
  return p.length<3?p:[...m(p),...m([...p].reverse())];
}
function caixa(p){ /* menor retângulo, mesmo torto */
  const h=casca(p);let m=null;
  for(let i=0;i<h.length;i++){const a=h[i],b=h[(i+1)%h.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!d)continue;const c=(b[0]-a[0])/d,s=(b[1]-a[1])/d;
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of h){const x=q[0]*c+q[1]*s,y=-q[0]*s+q[1]*c;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
    const w=x1-x0+.5,k=y1-y0+.5;if(!m||w*k<m.w*m.h){const x=(x0+x1)/2,y=(y0+y1)/2;m={cx:x*c-y*s,cy:x*s+y*c,w,h:k,a:Math.atan2(s,c)}}}
  if(!m)return null;if(m.w<m.h)[m.w,m.h,m.a]=[m.h,m.w,m.a+Math.PI/2];
  while(m.a>Math.PI/2)m.a-=Math.PI;while(m.a<=-Math.PI/2)m.a+=Math.PI;return m;
}
let tela,tira,meio;
function pixels(cv,w,h){return cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data}
async function achar(im,LADO){
  const W=im.width,H=im.height,k=Math.min(1,LADO/Math.max(W,H)),w=Math.max(32,Math.round(W*k/32)*32),h=Math.max(32,Math.round(H*k/32)*32);
  tela??=new OffscreenCanvas(w,h);if(tela.width!==w||tela.height!==h){tela.width=w;tela.height=h}
  tela.getContext('2d',{willReadFrequently:true}).drawImage(im,0,0,w,h);const d=pixels(tela,w,h),n=w*h,x=new Float32Array(3*n);
  for(let i=0;i<n;i++){x[i]=(d[i*4+2]/255-.485)/.229;x[n+i]=(d[i*4+1]/255-.456)/.224;x[2*n+i]=(d[i*4]/255-.406)/.225}
  const r=await linhas.run({[linhas.inputNames[0]]:new ort.Tensor('float32',x,[1,3,h,w])}),p=r[linhas.outputNames[0]].data,visto=new Uint8Array(n),fila=new Int32Array(n),out=[];
  for(let i=0;i<n;i++){if(visto[i]||p[i]<=.3)continue;let a=0,b=0,s=0;fila[b++]=i;visto[i]=1;const borda=[];
    while(a<b){const j=fila[a++],X=j%w,Y=(j-X)/w;s+=p[j];let beira=false;
      for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){if(!dx&&!dy)continue;const u=X+dx,v=Y+dy;if(u<0||v<0||u>=w||v>=h){beira=true;continue}const q=v*w+u;if(p[q]<=.3){beira=true;continue}if(!visto[q]){visto[q]=1;fila[b++]=q}}
      if(beira)borda.push([X,Y])}
    if(b<12||s/b<.5)continue;const c=caixa(borda);if(!c||c.h<3)continue;
    /* plástico amassado entorta a linha: guarda a altura do meio dela em cada pedaço */
    const C=Math.cos(c.a),S=Math.sin(c.a),N=Math.max(1,Math.min(24,Math.round(c.w/(c.h*1.5)))),sy=new Float64Array(N),q=new Float64Array(N);
    for(let z=0;z<b;z++){const j=fila[z],X=j%w-c.cx,Y=(j-j%w)/w-c.cy,v=Math.min(N-1,Math.max(0,Math.floor(((X*C+Y*S)/c.w+.5)*N)));sy[v]+=-X*S+Y*C;q[v]++}
    const cheio=c.h,fino=Math.min(cheio,Math.max(3,b/c.w)),curva=N>3&&cheio>fino*1.3?Array.from(sy,(v,z)=>q[z]?v/q[z]*H/h:0):null,alt=curva?fino*1.12:cheio;
    const f=c.w*alt*ABRE/(2*(c.w+alt));c.w+=2*f;c.h=alt+2*f;out.push({cx:c.cx*W/w,cy:c.cy*H/h,w:c.w*W/w,h:c.h*H/h,a:c.a,curva})}
  return out;
}
/* ---------- recortar e endireitar uma linha ---------- */
function recorta(im,c,a){
  const k=48/c.h,w=Math.max(48,Math.min(1800,Math.round(c.w*k)));
  tira??=new OffscreenCanvas(1800,48);const g=tira.getContext('2d',{willReadFrequently:true}),poe=(g,alt)=>{g.setTransform(1,0,0,1,0,0);g.fillStyle='#888';g.fillRect(0,0,w,alt);g.imageSmoothingQuality='high';g.translate(w/2,alt/2);g.scale(k,k);g.rotate(-a);g.drawImage(im,-c.cx,-c.cy);g.setTransform(1,0,0,1,0,0)};
  if(!c.curva)poe(g,48);
  else{ /* endireita fatia por fatia */
    meio??=new OffscreenCanvas(1800,192);poe(meio.getContext('2d',{willReadFrequently:true}),192);
    const inv=Math.abs(a-c.a)>1,v=inv?[...c.curva].reverse().map(y=>-y):c.curva,n=v.length,em=x=>{const t=Math.max(0,Math.min(n-1,x/w*n-.5)),i=Math.floor(t),f=t-i;return v[i]*(1-f)+v[Math.min(n-1,i+1)]*f};
    g.setTransform(1,0,0,1,0,0);g.fillStyle='#888';g.fillRect(0,0,w,48);for(let x=0;x<w;x+=6)g.drawImage(meio,x,Math.max(0,Math.min(144,72+em(x+3)*k)),6,48,x,0,6,48)}
  const d=pixels(tira,w,48),n=w*48,x=new Float32Array(3*n);for(let i=0;i<n;i++){x[i]=d[i*4+2]/127.5-1;x[n+i]=d[i*4+1]/127.5-1;x[2*n+i]=d[i*4]/127.5-1}
  return[x,w];
}
const ler=async(im,c,a,k=0)=>await ajuda[k%ajuda.length].ler(...recorta(im,c,a))||{t:'',s:0};
/* linhas na ordem de leitura, já endireitadas: {t, s, x0, x1, y, h} */
async function tudo(im,lado){
  let l=await achar(im,lado);
  /* etiqueta longe: recorta só a parte escrita e olha de novo, maior */
  const g=l.filter(c=>c.w>c.h*3);if(g.length>5){let x0=1e9,x1=0,y0=1e9,y1=0;for(const c of g){const a=Math.abs(Math.cos(c.a)),b=Math.abs(Math.sin(c.a)),X=(c.w*a+c.h*b)/2,Y=(c.w*b+c.h*a)/2;x0=Math.min(x0,c.cx-X);x1=Math.max(x1,c.cx+X);y0=Math.min(y0,c.cy-Y);y1=Math.max(y1,c.cy+Y)}
    const m=.03*Math.max(im.width,im.height);x0=Math.max(0,x0-m);y0=Math.max(0,y0-m);x1=Math.min(im.width,x1+m);y1=Math.min(im.height,y1+m);
    if(Math.max(x1-x0,y1-y0)<.72*Math.max(im.width,im.height)){const n=await createImageBitmap(im,Math.round(x0),Math.round(y0),Math.round(x1-x0),Math.round(y1-y0));im.close();im=n;l=await achar(im,lado)}}
  const longas=l.filter(c=>c.w>c.h*3);if(longas.length<3)return[];
  const deita=c=>Math.abs(c.a)<Math.PI/4,emPe=longas.filter(c=>!deita(c)).length>longas.length/2,boas=l.filter(c=>c.w<c.h*1.6||deita(c)!==emPe);
  if(emPe)boas.forEach(c=>{if(c.a<0){c.a+=Math.PI;if(c.curva)c.curva=c.curva.reverse().map(y=>-y)}});
  const as=boas.filter(c=>c.w>c.h*3).map(c=>c.a).sort((a,b)=>a-b);let eixo=as[as.length>>1]||0,vira=0;
  /* de cabeça para baixo? compara a leitura das maiores linhas */
  const prova=boas.filter(c=>c.w>c.h*4).sort((a,b)=>b.w-a.w).slice(0,3),media=async v=>(await Promise.all(prova.map((c,k)=>ler(im,c,c.a+v,k)))).reduce((s,z)=>s+z.s,0)/Math.max(1,prova.length);
  const m=await media(0);if(m<.88&&await media(Math.PI)>m)vira=Math.PI;
  eixo+=vira;const C=Math.cos(eixo),S=Math.sin(eixo),r=[];
  const fila=boas.map(c=>({c,x:c.cx*C+c.cy*S,y:-c.cx*S+c.cy*C})).sort((a,b)=>a.y-b.y);
  const lido=[];let prox=0,chega=false;
  await Promise.all(ajuda.map(async(_,k)=>{while(!chega&&prox<fila.length){const i=prox++,{c,x,y}=fila[i],z=await ler(im,c,c.w<c.h*1.6?eixo:c.a+vira,k);lido[i]=z.t&&z.s>.55?{...z,x0:x-c.w/2,x1:x+c.w/2,y,h:c.h}:null;
    let j=0;while(lido[j]!==undefined)j++;if(jaBasta(lido.slice(0,j).filter(Boolean)))chega=true}}));
  im.close();r.push(...lido.filter(Boolean));
  return r;
}
if(AJUDA)onmessage=async({data:d})=>{
  if(d.b){abc=d.abc;try{letras=await sessao(d.b,d.w);postMessage({pronto:true})}catch(e){postMessage({falha:String(e)})}return}
  try{postMessage({id:d.id,...await letrasDe(d.x,d.w)})}catch{postMessage({id:d.id,t:'',s:0})}};
else{
  const pronto=abre().then(()=>postMessage({pronto:true}),e=>postMessage({falha:String(e?.message||e)}));let vez=pronto;
  onmessage=({data})=>{vez=vez.then(async()=>{let l=[];try{l=await tudo(data.im,data.lado||800)}catch(e){console.warn(e)}postMessage({id:data.id,linhas:l})})};
}
