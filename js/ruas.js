/* Lista de ruas da cidade guardada no celular, com busca que perdoa erro de escrita.
   Fonte: OpenStreetMap, baixada uma vez por cidade pelo Overpass. */
import{codifica,decodifica}from'./contas.js';
import{reta}from'./rotas.js';
const SERVIDORES=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'];
const VALE=60*864e5,GAVETA='ruas-v1';

/* ---------- comparar nomes ---------- */
const semAcento=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const TIPO=new Set('rua r avenida av alameda al travessa tv trav praca pca pc estrada estr est rodovia rod viela passagem largo via'.split(' '));
const LIGA=new Set('de da do das dos e di del'.split(' '));
const TITULO=new Set('doutor doutora dr dra professor professora prof profa padre pe coronel cel capitao cap tenente ten sargento sgt vereador ver engenheiro eng dona comendador prefeito pracinha major maj general gen marechal mal'.split(' '));
const TROCA={sta:'santa',sto:'santo',s:'sao',jd:'jardim',vl:'vila',pq:'parque',prq:'parque',res:'residencial',cond:'condominio',conj:'conjunto',ch:'chacara',n:'nossa',sra:'senhora',
  1:'primeiro',2:'dois',3:'tres',4:'quatro',5:'cinco',6:'seis',7:'sete',8:'oito',9:'nove',10:'dez',11:'onze',12:'doze',13:'treze',14:'quatorze',15:'quinze',16:'dezesseis',17:'dezessete',18:'dezoito',19:'dezenove',20:'vinte',xi:'onze',xiii:'treze',xv:'quinze',um:'primeiro',catorze:'quatorze'};
const som=t=>t.replace(/ph/g,'f').replace(/[ckq]u?(?=[aou])/g,'k').replace(/[cç](?=[ei])/g,'s').replace(/[ck]/g,'k').replace(/ç|z|ss/g,'s').replace(/y/g,'i').replace(/w/g,'v').replace(/g(?=[ei])/g,'j').replace(/n(?=[pb])/g,'m').replace(/(?<![cln])h/g,'').replace(/(.)\1+/g,'$1');
function palavras(t){
  let p=semAcento(t).replace(/[^a-z0-9ç\s]/g,' ').split(/\s+/).filter(Boolean);
  while(p.length>1&&TIPO.has(p[0]))p=p.slice(1);
  p=p.filter(x=>!LIGA.has(x));
  const s=p.filter(x=>!TITULO.has(x));if(s.length)p=s;
  return p.map(x=>som(TROCA[x]||x));
}
function letras(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let l=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){let d=l[0];l[0]=i;for(let j=1;j<=b.length;j++){const t=l[j];l[j]=Math.min(l[j]+1,l[j-1]+1,d+(a[i-1]===b[j-1]?0:1));d=t}}return l[b.length]}
function igual(a,b){
  if(a===b)return 1;const m=Math.min(a.length,b.length);
  if(m===1)return a[0]===b[0]?.6:0;
  if(m>=3&&(a.startsWith(b)||b.startsWith(a)))return .75;
  if(m>=4&&letras(a,b,1)<=1)return .9;
  if(m>=7&&letras(a,b,2)<=2)return .8;
  return 0;
}
const deFora=t=>/^(estrada|estr|est|rodovia|rod)\b/.test(semAcento(t).trim());
/* 0 a 1, respeitando a ordem das palavras */
function nota(A,B){
  if(!A.length||!B.length)return 0;
  const n=A.length,k=B.length,T=Array.from({length:n+1},()=>Array(k+1).fill(null).map(()=>[0,0]));
  for(let i=1;i<=n;i++)for(let j=1;j<=k;j++){
    let m=T[i-1][j][0]+T[i-1][j][1]>=T[i][j-1][0]+T[i][j-1][1]?T[i-1][j]:T[i][j-1];const s=igual(A[i-1],B[j-1]);
    if(s){const d=T[i-1][j-1],c=[d[0]+s*A[i-1].length,d[1]+s*B[j-1].length];if(c[0]+c[1]>m[0]+m[1])m=c}
    T[i][j]=m}
  const a=T[n][k][0]/A.join('').length,b=T[n][k][1]/B.join('').length;
  /* nome completo da rua dentro de uma fala maior (rua + bairro), ou só parte do nome */
  return Math.max((a+b)/2,b>=.95?(k>1?.93:.66):0,a>=.95?(n>1?.84:.72):0);
}
export const parecido=(a,b)=>nota(palavras(a),palavras(b));

/* ---------- baixar e guardar ---------- */
const memoria={};
const flex=t=>semAcento(t).replace(/[^a-z0-9 '-]/g,'.').replace(/a/g,'[aáâãà]').replace(/e/g,'[eéê]').replace(/i/g,'[ií]').replace(/o/g,'[oóôõ]').replace(/u/g,'[uúü]').replace(/c/g,'[cç]');
async function pergunta(q){
  for(const h of SERVIDORES)try{const r=await fetch(h,{method:'POST',body:'data='+encodeURIComponent(q),signal:AbortSignal.timeout?.(40000)});if(r.ok)return(await r.json()).elements}catch{}
  throw new Error('lista de ruas indisponível');
}
async function baixar(nome,uf){
  const area=`area["ISO3166-2"="BR-${uf}"]->.e;rel(area.e)["boundary"="administrative"]["admin_level"="8"]["name"~"^${flex(nome)}$",i];map_to_area->.c;`;
  const conta=await pergunta(`[out:json][timeout:30];${area}way(area.c)["highway"]["name"];out count;`),total=+conta[0]?.tags?.total||0;
  if(!total||total>20000)return{ruas:[],nums:[],bairros:[]}; /* cidade desconhecida ou grande demais para o celular */
  const el=await pergunta(`[out:json][timeout:60];${area}way(area.c)["highway"]["name"];out tags geom qt;nwr(area.c)["addr:housenumber"]["addr:street"];out tags center qt;node(area.c)["place"~"suburb|neighbourhood|quarter|village|hamlet"]["name"];out qt;`);
  const d={ruas:[],nums:[],bairros:[]};
  for(const e of el){const t=e.tags||{};
    if(e.geometry&&t.highway&&t.name)d.ruas.push([t.name,codifica(e.geometry.map(p=>[p.lon,p.lat]))]);
    else if(t.place)d.bairros.push([t.name,[+e.lon.toFixed(5),+e.lat.toFixed(5)]]);
    else if(t['addr:housenumber']){const c=e.center||e;if(c.lat)d.nums.push([t['addr:street'],t['addr:housenumber'],[+c.lon.toFixed(5),+c.lat.toFixed(5)]])}}
  return d;
}
function montar(d){
  /* junta os pedaços da mesma rua; ruas de mesmo nome longe uma da outra ficam separadas */
  const grupos=new Map();for(const[n,l]of d.ruas){const k=palavras(n).join(' ');(grupos.get(k)||grupos.set(k,[]).get(k)).push({n,l:decodifica(l)})}
  const ruas=[];
  for(const g of grupos.values()){
    const falta=[...g];
    while(falta.length){const c=[falta.pop()];for(let i=0;i<c.length;i++)for(let j=falta.length;j--;)if([c[i].l[0],c[i].l.at(-1)].some(a=>falta[j].l.some(b=>reta(a,b)<.5))||[falta[j].l[0],falta[j].l.at(-1)].some(a=>c[i].l.some(b=>reta(a,b)<.5)))c.push(falta.splice(j,1)[0]);
      const pts=c.flatMap(x=>x.l),m=[pts.reduce((t,p)=>t+p[0],0)/pts.length,pts.reduce((t,p)=>t+p[1],0)/pts.length];
      const at=pts.reduce((a,b)=>reta(b,m)<reta(a,m)?b:a);
      ruas.push({nome:c.map(x=>x.n).sort((a,b)=>b.length-a.length)[0],p:palavras(c[0].n),at,pts})}
  }
  const bairros=d.bairros.map(([nome,at])=>({nome,at,p:palavras(nome)}));
  for(const r of ruas){const b=bairros.map(b=>({b,d:reta(b.at,r.at)})).sort((x,y)=>x.d-y.d);r.perto=b.filter(x=>x.d<1.5).slice(0,6).map(x=>x.b);r.bairro=b[0]?.d<1.2?b[0].b.nome:''}
  const nums=d.nums.map(([rua,n,at])=>({p:palavras(rua),n:parseInt(n),at})).filter(x=>x.n);
  const lx=ruas.map(r=>r.at[0]).sort((a,b)=>a-b),ly=ruas.map(r=>r.at[1]).sort((a,b)=>a-b),h=ruas.length>>1;
  return{ruas,bairros,nums,centro:ruas.length?[lx[h],ly[h]]:null};
}
export function ruasDe(cidade){
  const[nome,uf]=cidade.split(',').map(s=>s.trim()),k=semAcento(nome||'')+'-'+semAcento(uf||'');
  if(!nome||!/^[a-z]{2}$/i.test(uf||''))return Promise.resolve(null);
  return memoria[k]??=(async()=>{
    const url=location.origin+'/ruas/'+encodeURIComponent(k)+'.json',cx=await globalThis.caches?.open(GAVETA).catch(()=>null);
    const velho=await(await cx?.match(url))?.json().catch(()=>null);
    if(velho&&Date.now()-velho.em<VALE)return montar(velho);
    try{const d={em:Date.now(),...await baixar(nome,uf.toUpperCase())};await cx?.put(url,new Response(JSON.stringify(d))).catch(()=>{});return montar(d)}
    catch(e){if(velho)return montar(velho);delete memoria[k];return null}
  })();
}

/* ---------- procurar ---------- */
/* ruas parecidas, da melhor para a pior */
export function procurarRua(base,rua,n,bairro){
  if(!base)return[];const q=palavras(rua),fora=deFora(rua),qb=bairro?palavras(bairro):null,num=parseInt(n)||0;
  return base.ruas.map(r=>({r,s:nota(q,r.p)-(fora!==deFora(r.nome)?.12:0)})).filter(x=>x.s>=.6).map(({r,s})=>{
    const b=qb?Math.max(0,...r.perto.map(b=>nota(qb,b.p))):0;
    let at=r.at,exato=false;
    if(num){const v=base.nums.filter(x=>nota(x.p,r.p)>=.95&&r.pts.some(p=>reta(p,x.at)<.2)).sort((x,y)=>Math.abs(x.n-num)-Math.abs(y.n-num))[0];if(v&&Math.abs(v.n-num)<=40){at=v.at;exato=v.n===num}}
    return{nome:r.nome,bairro:r.bairro,at,exato,s,ordem:s+(b>=.8?.06:0)};
  }).sort((a,b)=>b.ordem-a.ordem);
}
export function procurarBairro(base,bairro){
  if(!base||!bairro)return null;const q=palavras(bairro),b=base.bairros.map(b=>({b,s:nota(q,b.p)})).sort((x,y)=>y.s-x.s)[0];
  return b?.s>=.85?b.b:null;
}
