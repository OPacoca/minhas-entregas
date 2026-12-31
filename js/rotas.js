/* Conversa com o openrouteservice: achar endereço, melhor ordem e caminho. */
const API='https://api.heigit.org';
let chave='';
export const usarChave=k=>chave=k;
async function chama(caminho,corpo){
  let r;
  try{r=await fetch(API+caminho,{method:corpo?'POST':'GET',headers:{Authorization:chave,...(corpo?{'Content-Type':'application/json'}:{})},body:corpo&&JSON.stringify(corpo)})}
  catch{throw new Error('Sem internet para falar com o mapa. Tente de novo.')}
  if(r.ok)return r.json();
  const e=new Error(r.status===401||r.status===403?'A chave do mapa não foi aceita. Confira em Ajustes.':r.status===429?'O mapa pediu uma pausa. Espere 1 minuto e tente de novo.':`O mapa respondeu com erro ${r.status}. Tente de novo.`);
  e.fatal=[401,403,429].includes(r.status);throw e;
}
/* distância em linha reta, km */
export const reta=(a,b)=>{const x=(b[0]-a[0])*Math.cos((a[1]+b[1])*Math.PI/360),y=b[1]-a[1];return Math.hypot(x,y)*111.32};

export async function achar(texto,perto){
  let q='/pelias/v1/search?size=1&boundary.country=BR&text='+encodeURIComponent(texto);
  if(perto)q+=`&focus.point.lon=${perto[0].toFixed(4)}&focus.point.lat=${perto[1].toFixed(4)}`;
  const f=(await chama(q)).features?.[0];
  if(!f)return null;
  const at=f.geometry.coordinates,l=f.properties.layer;
  if(perto&&reta(perto,at)>120)return null; /* caiu em outra região: melhor avisar do que errar */
  return{at,achou:f.properties.label,exato:l==='address'||l==='venue',cidade:!['address','venue','street'].includes(l),camada:l};
}
function ordemLocal(ini,lista,fim){
  const falta=[...lista],o=[];let p=ini;
  while(falta.length){let k=0;falta.forEach((s,i)=>{if(reta(p,s.at)<reta(p,falta[k].at))k=i});const[n]=falta.splice(k,1);o.push(n);p=n.at}
  const comp=l=>{const pts=[ini,...l.map(s=>s.at),...(fim?[fim]:[])];return pts.slice(1).reduce((t,q,i)=>t+reta(pts[i],q),0)};
  let melhor=comp(o),mudou=true;
  for(let v=0;mudou&&v<6;v++){mudou=false;
    for(let i=0;i<o.length-1;i++)for(let j=i+1;j<o.length;j++){
      const t=[...o.slice(0,i),...o.slice(i,j+1).reverse(),...o.slice(j+1)],c=comp(t);
      if(c<melhor-1e-6){o.splice(0,o.length,...t);melhor=c;mudou=true}}}
  return o;
}
export async function melhorOrdem(ini,lista,fim){
  if(lista.length<2)return[...lista];
  if(lista.length<=50)try{
    const r=await chama('/vroom/v0',{jobs:lista.map((s,i)=>({id:i+1,location:s.at})),vehicles:[{id:1,profile:'driving-car',start:ini,...(fim?{end:fim}:{})}]});
    const o=r.routes[0].steps.filter(s=>s.type==='job').map(s=>lista[(s.id??s.job)-1]);
    /* o serviço pode deixar alguém de fora: encaixa no ponto que menos desvia, nunca no fim por padrão */
    for(const x of lista)if(!o.includes(x)){let m=o.length,c=Infinity;
      for(let i=0;i<=o.length;i++){const a=i?o[i-1].at:ini,b=o[i]?.at||fim,d=reta(a,x.at)+(b?reta(x.at,b)-reta(a,b):0);if(d<c){c=d;m=i}}
      o.splice(m,0,x)}
    return o;
  }catch(e){if(e.fatal)throw e}
  return ordemLocal(ini,lista,fim);
}
/* divide as paradas em n viagens, cada uma saindo de casa e voltando, com mais ou menos a mesma quantidade.
   lista: [{at,q}]; devolve n listas na ordem de entrega */
export async function dividir(ini,casa,lista,n,fim){
  if(n<2)return[await melhorOrdem(ini,lista,fim)];
  const Q=lista.reduce((t,x)=>t+x.q,0),cabe=Math.max(Math.ceil(Q/n*1.1),...lista.map(x=>x.q)),de=k=>k?casa:ini,ate=k=>k<n-1?casa:fim;
  if(lista.length<=50&&n<=3)try{
    const r=await chama('/vroom/v0',{jobs:lista.map((s,i)=>({id:i+1,location:s.at,delivery:[s.q]})),vehicles:Array.from({length:n},(_,k)=>({id:k+1,profile:'driving-car',start:de(k),...(ate(k)?{end:ate(k)}:{}),capacity:[cabe]}))});
    const b=Array.from({length:n},()=>[]);for(const x of r.routes)b[x.vehicle-1].push(...x.steps.filter(s=>s.type==='job').map(s=>lista[(s.id??s.job)-1]));
    for(const x of lista)if(!b.some(l=>l.includes(x))){let m=null;b.forEach((l,k)=>{const cheia=l.reduce((t,y)=>t+y.q,0)+x.q>cabe?1e3:0;for(let i=0;i<=l.length;i++){const a=i?l[i-1].at:de(k),z=l[i]?.at||ate(k),d=cheia+reta(a,x.at)+(z?reta(x.at,z)-reta(a,z):0);if(!m||d<m.d)m={d,l,i}}});m.l.splice(m.i,0,x)}
    if(b.every(l=>l.length))return b;
  }catch(e){if(e.fatal)throw e}
  /* sem o serviço: corta em fatias, girando em volta de casa */
  const g=[...lista].sort((a,b)=>Math.atan2(a.at[1]-casa[1],a.at[0]-casa[0])-Math.atan2(b.at[1]-casa[1],b.at[0]-casa[0])),b=[];let u=0;
  for(let k=0;k<n;k++){const l=[];let q=0;const meta=(Q-b.flat().reduce((t,x)=>t+x.q,0))/(n-k);while(u<g.length&&(!l.length||q+g[u].q/2<=meta)&&g.length-u>n-k-1){l.push(g[u]);q+=g[u++].q}b.push(l)}
  b.at(-1).push(...g.slice(u));return b.map((l,k)=>ordemLocal(de(k),l,ate(k)));
}
/* devolve o desenho e um trecho {km,seg,pts} entre cada par de pontos */
export async function caminho(pontos){
  const trechos=[];let aprox=false;const curto=l=>l.map(([x,y])=>[+x.toFixed(5),+y.toFixed(5)]);
  for(let i=0;i<pontos.length-1;i+=49){
    const p=pontos.slice(i,i+50);
    try{
      const f=(await chama('/openrouteservice/v2/directions/driving-car/geojson',{coordinates:p,radiuses:p.map(()=>-1)})).features[0];
      const s=f.properties.segments||[],l=f.geometry.coordinates,w=f.properties.way_points||[];
      for(let k=0;k<p.length-1;k++){const t=l.slice(w[k],w[k+1]+1);trechos.push({km:(s[k]?.distance||0)/1000,seg:s[k]?.duration||0,pts:curto(t.length>1?t:[p[k],p[k+1]]),
        /* curvas: [posição na linha, tipo, rua, saída da rotatória] */
        curvas:t.length>1?(s[k]?.steps||[]).filter(c=>![6,11].includes(c.type)).map(c=>[c.way_points[0]-w[k],c.type,c.name&&c.name!=='-'?c.name:'',c.exit_number||0]):[]})}
    }catch(e){
      if(e.fatal)throw e;
      aprox=true;
      for(let k=0;k<p.length-1;k++){const km=reta(p[k],p[k+1])*1.35;trechos.push({km,seg:km/28*3600,pts:curto([p[k],p[k+1]])})}
    }
  }
  return{trechos,aprox};
}
/* lista de sugestões enquanto digita */
export async function sugerir(texto,perto){
  let q='/pelias/v1/autocomplete?size=8&boundary.country=BR&layers=address,street,venue,neighbourhood,locality&text='+encodeURIComponent(texto);
  if(perto)q+=`&focus.point.lon=${perto[0].toFixed(4)}&focus.point.lat=${perto[1].toFixed(4)}`;
  return((await chama(q)).features||[]).map(f=>{const p=f.properties;return{
    rua:p.layer==='address'?p.street||p.name:p.name,n:p.housenumber||'',bairro:p.neighbourhood||p.borough||'',cidade:p.locality||p.localadmin||p.county||'',uf:p.region_a||'',
    at:f.geometry.coordinates,exato:p.layer==='address'||p.layer==='venue'}});
}

/* tempo de carro entre todos os pontos, em segundos; null se o serviço falhar */
export async function matriz(pts){try{const d=(await chama('/openrouteservice/v2/matrix/driving-car',{locations:pts,metrics:['duration']})).durations;return d?.length===pts.length&&d.every(l=>l.every(v=>v!==null))?d:null}catch(e){console.warn(e.message);return null}}
