/* Leitor de texto em segundo plano: recebe um quadro da câmera e devolve as linhas escritas nele.
   Tudo roda no próprio celular. Modelos do PaddleOCR (veja leitor/LEIAME.md). */
import*as ort from'../leitor/ort.mjs';
import{jaBasta,doEndereco}from'./etiqueta.js';
const RAIZ=new URL('../leitor/',import.meta.url);
const ABRE=1.3;
let linhas;const MOD={}; /* t: leitor rápido; s: conferente, maior */
const AJUDA=new URL(self.location).searchParams.has('ajuda');
/* baixa contando quanto já veio */
const TOTAL=14848852+1780590+4462639;let veio=0;
async function pega(n,conta=true){
  const r=await fetch(new URL(n,RAIZ));if(!r.ok)throw new Error('leitor '+r.status);
  const l=r.body.getReader(),p=[];let t=0;for(;;){const{done,value}=await l.read();if(done)break;p.push(value);t+=value.length;if(conta){veio+=value.length;postMessage({parte:Math.min(1,veio/TOTAL)})}}
  const u=new Uint8Array(t);let i=0;for(const x of p){u.set(x,i);i+=x.length}return u;
}
const tabela=async n=>{const l=(await(await fetch(new URL(n,RAIZ))).text()).replace(/\r/g,'').split('\n');l[0]='';l[l.length-1]=' ';l.push(' ');return l};
const sessao=(m,w)=>{ort.env.wasm.numThreads=1;ort.env.wasm.wasmBinary??=w;ort.env.logLevel='error';return ort.InferenceSession.create(m,{executionProviders:['wasm'],graphOptimizationLevel:'all'})};
/* ajudantes: um em cada núcleo do celular. Leem as linhas juntos e depois conferem as que têm número */
let ajuda=[],confere=0,fases=()=>[];
function contrata(w){return new Promise(ok=>{let k;try{k=new Worker(new URL('./leitor.js?ajuda',import.meta.url),{type:'module'})}catch{return ok(null)}
  const espera=new Map();let n=0;const pede=(m,t)=>new Promise(r=>{const id=++n;espera.set(id,r);k.postMessage({id,...m},t||[])});
  k.onerror=()=>{ajuda=ajuda.filter(x=>x!==eu);confere=Math.min(confere,ajuda.length);espera.forEach(f=>f(null));espera.clear()};
  k.onmessage=({data:d})=>{espera.get(d.id)?.(d);espera.delete(d.id)};
  const eu={ler:(x,w,m)=>pede({x,w,m},[x.buffer]),aprende:(m,b,abc)=>pede({m,b,abc,wasm:w}).then(r=>!!r?.ok)};ok(eu)})}
async function abre(){
  const[w,a,b,t]=await Promise.all([pega('ort.wasm'),pega('linhas.onnx'),pega('letras6.onnx'),tabela('alfabeto6.txt')]),h=navigator.hardwareConcurrency||2;
  linhas=await sessao(a,w.buffer);MOD.t={s:await sessao(b,w.buffer),abc:t};
  /* o resto carrega depois, sem segurar a câmera */
  setTimeout(async()=>{try{const g=(await Promise.all(Array.from({length:h>=6?3:h>1?2:1},()=>contrata(w.buffer)))).filter(Boolean),q=await Promise.all(g.map(x=>x.aprende('t',b,t)));ajuda=g.filter((x,i)=>q[i]);
    const[c,tc]=await Promise.all([pega('confere6.onnx',false),tabela('alfabeto6c.txt')]),z=await Promise.all(ajuda.map(x=>x.aprende('s',c,tc)));if(z.every(Boolean))confere=ajuda.length;postMessage({conferente:confere})}catch(e){console.warn(e)}},0);
}
/* uma linha já preparada -> texto e certeza */
async function letrasDe(x,w,m='t'){
  const{s:letras,abc}=MOD[m],r=await letras.run({[letras.inputNames[0]]:new ort.Tensor('float32',x,[1,3,48,w])}),o=r[letras.outputNames[0]],[,T,C]=o.dims,y=o.data;let t='',s=0,q=0,ant=0;
  for(let i=0;i<T;i++){let m=0,v=-1;for(let j=i*C,e=j+C,z=0;j<e;j++,z++)if(y[j]>v){v=y[j];m=z}if(m&&m!==ant){t+=abc[m]??'';s+=v;q++}ant=m}
  return{t:t.replace(/[\uff01-\uff5e]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0)).replace(/ö/g,'õ').trim(),s:q?s/q:0};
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
let tela;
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
/* direto nos pontos da foto: bem mais rápido que desenhar a foto inteira para cada linha */
function recorta(f,c,a){
  const k=c.h/48,w=Math.max(48,Math.min(1800,Math.round(c.w/k))),n=w*48,x=new Float32Array(3*n),{d,W,H}=f,C=Math.cos(a)*k,S=Math.sin(a)*k;
  const inv=c.curva&&Math.abs(a-c.a)>1,v=c.curva?inv?[...c.curva].reverse().map(y=>-y):c.curva:null,m=v?.length||0,passo=k>1.5?2:1,peso=1/(127.5*passo*passo);
  for(let i=0;i<w;i++){let sobe=0;if(v){const t=Math.max(0,Math.min(m-1,i/w*m-.5)),q=Math.floor(t),r=t-q;sobe=(v[q]*(1-r)+v[Math.min(m-1,q+1)]*r)/k}
    const u=i+.5-w/2;for(let j=0;j<48;j++){let A=0,B=0,D=0;
      for(let p=0;p<passo;p++)for(let q=0;q<passo;q++){const U=u+(passo>1?p*.5-.25:0),V=j+.5-24+sobe+(passo>1?q*.5-.25:0);let X=c.cx+U*C-V*S-.5,Y=c.cy+U*S+V*C-.5;X=X<0?0:X>W-1.001?W-1.001:X;Y=Y<0?0:Y>H-1.001?H-1.001:Y;
        const xi=X|0,yi=Y|0,fx=X-xi,fy=Y-yi,o=(yi*W+xi)*4,e=o+W*4,g=(1-fx)*(1-fy),h=fx*(1-fy),l=(1-fx)*fy,r=fx*fy;
        A+=d[o+2]*g+d[o+6]*h+d[e+2]*l+d[e+6]*r;B+=d[o+1]*g+d[o+5]*h+d[e+1]*l+d[e+5]*r;D+=d[o]*g+d[o+4]*h+d[e]*l+d[e+4]*r}
      const z=j*w+i;x[z]=A*peso-1;x[n+z]=B*peso-1;x[2*n+z]=D*peso-1}}
  return[x,w];
}
/* k: qual ajudante; sem ajudante, lê aqui mesmo */
const prazo=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(r,ms))]);
async function ler(f,c,a,k=-1){const g=a.toFixed(3);if(c.lida?.g===g)return c.lida.z;const[x,w]=recorta(f,c,a),j=ajuda[k],z=(j&&await prazo(j.ler(x,w,'t'),4000))||await letrasDe(...(j?recorta(f,c,a):[x,w]));c.lida={g,z};return z}
/* várias ao mesmo tempo, na ordem; para quando "chega" disser */
async function lerTodas(f,l,chega){const r=[];let i=0,fim=false;await Promise.all((ajuda.length?ajuda.map((_,k)=>k):[-1]).map(async k=>{while(!fim&&i<l.length){const n=i++;r[n]=await ler(f,l[n].c,l[n].a,k);let j=0;while(r[j])j++;if(chega?.(r,j))fim=true}}));return r}
/* linhas na ordem de leitura, já endireitadas: {t, s, x0, x1, y, h} */
async function tudo(im,lado){
  const T=[performance.now()],marca=()=>T.push(performance.now());fases=()=>T.slice(1).map((t,i)=>Math.round(t-T[i]));
  let l=await achar(im,lado);marca();
  /* etiqueta longe: recorta só a parte escrita e olha de novo, maior */
  const g=l.filter(c=>c.w>c.h*3);if(g.length>5){let x0=1e9,x1=0,y0=1e9,y1=0;for(const c of g){const a=Math.abs(Math.cos(c.a)),b=Math.abs(Math.sin(c.a)),X=(c.w*a+c.h*b)/2,Y=(c.w*b+c.h*a)/2;x0=Math.min(x0,c.cx-X);x1=Math.max(x1,c.cx+X);y0=Math.min(y0,c.cy-Y);y1=Math.max(y1,c.cy+Y)}
    const m=.03*Math.max(im.width,im.height);x0=Math.max(0,x0-m);y0=Math.max(0,y0-m);x1=Math.min(im.width,x1+m);y1=Math.min(im.height,y1+m);
    if(Math.max(x1-x0,y1-y0)<.72*Math.max(im.width,im.height)){const n=await createImageBitmap(im,Math.round(x0),Math.round(y0),Math.round(x1-x0),Math.round(y1-y0));im.close();im=n;l=await achar(im,lado)}}
  const cv=new OffscreenCanvas(im.width,im.height),cg=cv.getContext('2d',{willReadFrequently:true});cg.drawImage(im,0,0);const foto={d:cg.getImageData(0,0,im.width,im.height).data,W:im.width,H:im.height};
  const longas=l.filter(c=>c.w>c.h*3);if(longas.length<3)return[];
  const deita=c=>Math.abs(c.a)<Math.PI/4,emPe=longas.filter(c=>!deita(c)).length>longas.length/2,boas=l.filter(c=>c.w<c.h*1.6||deita(c)!==emPe);
  if(emPe)boas.forEach(c=>{if(c.a<0){c.a+=Math.PI;if(c.curva)c.curva=c.curva.reverse().map(y=>-y)}});
  const as=boas.filter(c=>c.w>c.h*3).map(c=>c.a).sort((a,b)=>a-b);let eixo=as[as.length>>1]||0,vira=0;
  /* de cabeça para baixo? compara a leitura das maiores linhas */
  const prova=boas.filter(c=>c.w>c.h*4).sort((a,b)=>b.w-a.w).slice(0,3),media=async v=>(await lerTodas(foto,prova.map(c=>({c,a:c.a+v})))).reduce((s,z)=>s+z.s,0)/Math.max(1,prova.length);
  const m=await media(0);if(m<.88&&await media(Math.PI)>m)vira=Math.PI;
  eixo+=vira;const C=Math.cos(eixo),S=Math.sin(eixo),r=[];
  const fila=boas.map(c=>({c,x:c.cx*C+c.cy*S,y:-c.cx*S+c.cy*C})).sort((a,b)=>a.y-b.y);
  const jogo=fila.map(({c,x,y})=>({c,x,y,a:c.w<c.h*1.6?eixo:c.a+vira})),junta=(z,q)=>jogo.slice(0,q).map((l,i)=>({...z[i],x0:l.x-l.c.w/2,x1:l.x+l.c.w/2,y:l.y,h:l.c.h,l})).filter(l=>l.t&&l.s>.5);
  const lidas=await lerTodas(foto,jogo,(z,q)=>jaBasta(junta(z,q)));let q=0;while(lidas[q])q++;r.push(...junta(lidas,q));
  marca();
  if(confere){const alvo=doEndereco(r).filter(l=>/\d/.test(l.t));await Promise.all(alvo.map(async(l,k)=>{const z=await prazo(ajuda[k%confere].ler(...recorta(foto,l.l.c,l.l.a),'s'),2500);if(z?.t&&z.s>.5){l.t2=l.t;l.t=z.t;l.s=z.s}}))}
  marca();im.close();r.forEach(l=>{delete l.l});
  return r;
}
if(AJUDA)onmessage=async({data:d})=>{
  try{if(d.b){MOD[d.m]={s:await sessao(d.b,d.wasm),abc:d.abc};postMessage({id:d.id,ok:true})}else postMessage({id:d.id,...await letrasDe(d.x,d.w,d.m)})}
  catch(e){postMessage({id:d.id,t:'',s:0,ok:false})}};
else{
  const pronto=abre().then(()=>postMessage({pronto:true}),e=>postMessage({falha:String(e?.message||e)}));let vez=pronto;
  onmessage=({data})=>{vez=vez.then(async()=>{let l=[];try{l=await tudo(data.im,data.lado||800)}catch(e){console.warn(e)}postMessage({id:data.id,linhas:l,fases:fases()})})};
}
