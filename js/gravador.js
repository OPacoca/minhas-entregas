/* Grava o caminho real pelo GPS enquanto a rota está aberta.
   O navegador para o GPS quando outro app fica na frente. Na volta, o trecho que faltou
   é completado pelo caminho mais provável entre os dois pontos e contado como estimado. */
import{reta,caminho}from'./rotas.js';
let vigia=null,fila=Promise.resolve(),pega=()=>null,mudou=()=>{},cru=()=>{};
export const novaTrilha=()=>({km:0,est:0,pts:[],ult:null});

async function ponto(at,t,prec){
  const g=pega();if(!g)return;
  if(!g.ult){if(prec>60)return;g.ult={at,t};g.pts.push(at);return mudou(at)}
  const m=reta(g.ult.at,at)*1000,s=Math.max((t-g.ult.t)/1000,.5);
  if(t<=g.ult.t)return;
  const buraco=s>30&&m>200;
  if(prec>(buraco?100:40))return;
  if(m<Math.max(10,prec*.6)){g.ult.t=t;return mudou(at)} /* parado: o GPS balança sozinho */
  if(m/s>45)return; /* salto impossível */
  if(buraco){
    let km=m/1000*1.35,pts=[at];
    try{const c=await caminho([g.ult.at,at]),k=c.trechos[0];if(!c.aprox&&k.km>0&&k.km<m/1000*6){km=k.km;pts=[...k.pts,at]}}catch{}
    g.km+=km;g.est+=km;g.pts.push(...pts);
  }else{g.km+=m/1000;g.pts.push(at)}
  g.ult={at,t};mudou(at);
}
const recebe=p=>{try{cru({at:[p.coords.longitude,p.coords.latitude],rumo:p.coords.heading,vel:p.coords.speed,prec:p.coords.accuracy,t:p.timestamp})}catch(e){console.warn(e)}
  fila=fila.then(()=>ponto([+p.coords.longitude.toFixed(5),+p.coords.latitude.toFixed(5)],p.timestamp,p.coords.accuracy)).catch(()=>{});return fila};
const OP={enableHighAccuracy:true,maximumAge:0,timeout:20000};
export function gravar(estado,aviso,posicao=()=>{}){pega=estado;mudou=aviso;cru=posicao;parar();if(navigator.geolocation)vigia=navigator.geolocation.watchPosition(recebe,()=>{},OP)}
export function parar(){if(vigia!==null)navigator.geolocation.clearWatch(vigia);vigia=null}
/* posição na hora, para fechar o trecho ao entregar ou encerrar */
export const agora=()=>new Promise(ok=>{if(!navigator.geolocation||!pega())return ok();navigator.geolocation.getCurrentPosition(p=>recebe(p).then(ok),()=>ok(),{...OP,timeout:6000,maximumAge:3000})});
