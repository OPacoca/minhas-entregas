/* Radares e limite de velocidade.
   Fontes: Prefeitura de Amparo (pontos de fiscalização), DER-SP (rodovias, por km) e OpenStreetMap (região e limites das ruas).
   Além delas, os que a pessoa marcar. */
import{reta}from'./rotas.js';
import{pergunta}from'./ruas.js';
import{rumoEntre,giro,projeta}from'./navega.js';
/* [lat, lon, limite (0 = não informado), nome, aproximado] */
const OFICIAIS=[
  [-22.70948,-46.77853,50,'Av. Dr. Carlos Burgos, 2900'],[-22.69691,-46.76479,50,'Av. Dr. Carlos Burgos, 1139'],[-22.71541,-46.78668,40,'Av. Dr. Carlos Burgos, 4120'],
  [-22.7163,-46.7959,40,'Av. Dr. Carlos Burgos, perto da Marilande Catanese',1],[-22.71136,-46.7792,40,'Av. Bernardino de Campos, 1340'],[-22.70978,-46.7753,40,'Av. Bernardino de Campos, 730'],
  [-22.71873,-46.77168,50,'Rua Dr. Coriolano Burgos, 901'],[-22.71022,-46.81433,40,'Av. Orlando Audrá de Barros Bueno, 395'],[-22.7144,-46.80193,40,'Rua Arlindo Fava, 131'],
  [-22.69742,-46.76813,40,'Rua Anna Cintra, 332'],[-22.71419,-46.78923,40,'Av. Europa, 891'],[-22.70923,-46.77415,40,'Bernardino de Campos com Gustavo de Souza'],
  [-22.70302,-46.76904,40,'José Fontana com Comendador Guimarães'],[-22.69848,-46.7684,40,'Anna Cintra com Carlos Burgos'],[-22.69773,-46.75656,50,'Rotatória da Praça Lions'],
  [-22.70739,-46.77446,40,'Av. da Saudade com Raul Fagundes'],[-22.71646,-46.81274,40,'João Alexandre Bispo com Fachini'],[-22.71328,-46.8137,40,'Rua Maria Rosa Federicci',1],
  /* rodovias: o DER dá o km, o ponto no mapa pode errar algumas centenas de metros */
  [-22.72149,-46.80401,50,'SP-095, km 44',1],[-22.71168,-46.81906,70,'SP-095, km 46',1],[-22.71939,-46.84235,60,'SP-095, km 49',1],[-22.73502,-46.871,60,'SP-095, km 53',1],[-22.73325,-46.88414,70,'SP-095, km 54',1],
  [-22.87477,-46.79296,0,'SP-360, km 106',1],[-22.78932,-46.75537,60,'SP-360, km 118',1],[-22.68461,-46.74116,60,'SP-360, km 137',1],[-22.64017,-46.72995,60,'SP-360, km 145',1],[-22.62583,-46.72127,80,'SP-360, km 147',1],[-22.57286,-46.66981,40,'SP-360, km 157',1],[-22.46097,-46.59204,0,'SP-360, km 176',1],
  [-22.69242,-46.77091,60,'SP-352, km 135',1]
].map(([y,x,v,nome,aprox])=>({id:'o'+y+x,at:[x,y],v,nome,aprox:!!aprox}));
const GAVETA='radares-v1',VALE=30*864e5;
let mapa=[],ruas=new Map(),meio=null,pedindo=false,proxTenta=0;
const CEL=.003,cel=(x,y)=>Math.floor(x/CEL)+'|'+Math.floor(y/CEL);
function montar(d){
  mapa=d.r.map(([x,y,v])=>({id:'m'+y+x,at:[x,y],v,nome:'',aprox:false}));ruas=new Map();
  for(const[v,...l]of d.v)for(let i=0;i<l.length-3;i+=2){const s=[[l[i],l[i+1]],[l[i+2],l[i+3]],v],n=Math.max(1,Math.ceil(reta(s[0],s[1])/.2)),vi=new Set();
    for(let k=0;k<=n;k++){const c=cel(s[0][0]+(s[1][0]-s[0][0])*k/n,s[0][1]+(s[1][1]-s[0][1])*k/n);if(!vi.has(c)){vi.add(c);(ruas.get(c)||ruas.set(c,[]).get(c)).push(s)}}}}
/* baixa a região uma vez e guarda no celular; pede outra só quando anda para longe */
export async function preparar(at){
  if(pedindo||Date.now()<proxTenta||(meio&&reta(meio,at)<9))return;pedindo=true;
  try{
    const c=[Math.round(at[0]*10)/10,Math.round(at[1]*10)/10],url=location.origin+`/radares/${c}.json`,cx=await globalThis.caches?.open(GAVETA).catch(()=>null);
    let d=await(await cx?.match(url))?.json().catch(()=>null);
    if(!d||Date.now()-d.em>VALE){
      const a=`(around:20000,${c[1]},${c[0]})`;
      try{const[r,v]=[await pergunta(`[out:json][timeout:40];node(around:35000,${c[1]},${c[0]})["highway"="speed_camera"];out;`),await pergunta(`[out:json][timeout:60];way${a}["highway"]["maxspeed"];out tags geom qt 4000;`)];
        const f=n=>+n.toFixed(5);
        d={em:Date.now(),r:r.map(x=>[f(x.lon),f(x.lat),parseInt(x.tags?.maxspeed)||0]),v:v.map(w=>[parseInt(w.tags.maxspeed)||0,...(w.geometry||[]).flatMap(p=>[f(p.lon),f(p.lat)])]).filter(x=>x[0]>0)};
        await cx?.put(url,new Response(JSON.stringify(d))).catch(()=>{})}
      catch(e){console.warn('radares',e.message);proxTenta=Date.now()+6e4}}
    if(d){montar(d);meio=c}
  }finally{pedindo=false}}
/* todos os que valem: os da pessoa mandam nos oficiais, e os oficiais mandam nos do mapa */
export function todos(meus=[],fora=[]){
  const l=meus.map(m=>({...m,id:'e'+m.at,meu:true})),longe=(r,raio)=>!l.some(x=>reta(x.at,r.at)<raio);
  for(const r of OFICIAIS)if(!fora.includes(r.id)&&longe(r,r.aprox?1.2:.12))l.push(r);
  for(const r of mapa)if(!fora.includes(r.id)&&longe(r,.12))l.push(r);
  return l}
/* limite da rua onde estou, se o mapa souber */
export function limite(at,rumo){
  let m=null,d=.016;const k=Math.cos(at[1]*Math.PI/180);
  for(const[a,b,v]of ruas.get(cel(...at))||[]){const dx=(b[0]-a[0])*k,dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((at[0]-a[0])*k*dx+(at[1]-a[1])*dy)/l)):0,q=reta([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],at);
    if(q>=d)continue;if(rumo!=null){const g=Math.abs(giro(rumoEntre(a,b),rumo));if(Math.min(g,180-g)>35)continue}d=q;m=v}
  return m}
const ZONA=350; /* metros de folga para radar de rodovia, que só tem o km */
/* o radar mais perto à frente: {r, m}. linha e s: o caminho da rota, quando a pessoa está em cima dele */
export function aFrente(lista,at,rumo,vel,linha,s){
  const olha=vel>16?500:320;let m=null;
  for(const r of lista){
    const d=reta(at,r.at)*1000;if(d>olha+(r.aprox?ZONA:0)+150)continue;
    let f=null;
    if(linha){const p=projeta(linha,r.at);if(p.longe<(r.aprox?60:28))f=p.s-s}
    if(f===null){
      /* fora da rota: precisa estar no rumo, e o desvio de lado diminui conforme chega perto */
      if(linha&&d>70)continue;
      if(d<18)f=0;else{if(rumo==null)continue;const g=giro(rumo,rumoEntre(at,r.at)),lado=Math.abs(Math.sin(g*Math.PI/180))*d;f=Math.cos(g*Math.PI/180)*d;if(f>0&&lado>Math.max(r.aprox?45:22,d*.3))continue}}
    if(r.aprox){if(f<-ZONA)continue;f=Math.max(0,f-ZONA)}else if(f<-12)continue;
    f=Math.max(0,f);if(f<=olha&&(!m||f<m.m))m={r,m:f}}
  return m}
