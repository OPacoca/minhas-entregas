/* Lista de ruas da cidade guardada no celular, com busca que perdoa erro de escrita.
   Fontes: Censo 2022 do IBGE (casas com número) e OpenStreetMap (nomes e ruas novas). */
import{codifica,decodifica}from'./contas.js';
import{reta}from'./rotas.js';
import{baixarCenso}from'./censo.js';
const SERVIDORES=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'];
const VALE=60*864e5,GAVETA='ruas-v2';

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
const memoria={};globalThis.caches?.delete('ruas-v1').catch(()=>{});
const flex=t=>semAcento(t).replace(/[^a-z0-9 '-]/g,'.').replace(/a/g,'[aáâãà]').replace(/e/g,'[eéê]').replace(/i/g,'[ií]').replace(/o/g,'[oóôõ]').replace(/u/g,'[uúü]').replace(/c/g,'[cç]');
export async function pergunta(q){
  for(const h of SERVIDORES)try{const r=await fetch(h,{method:'POST',body:'data='+encodeURIComponent(q),signal:AbortSignal.timeout?.(40000)});if(r.ok)return(await r.json()).elements}catch{}
  throw new Error('lista de ruas indisponível');
}
async function baixar(nome,uf){
  const area=`area["ISO3166-2"="BR-${uf}"]->.e;rel(area.e)["boundary"="administrative"]["admin_level"="8"]["name"~"^${flex(nome)}$",i];map_to_area->.c;`;
  const conta=await pergunta(`[out:json][timeout:30];${area}way(area.c)["highway"]["name"];out count;`),total=+conta[0]?.tags?.total||0;
  if(!total||total>20000)return{ruas:[],nums:[],bairros:[],lojas:[]}; /* cidade desconhecida ou grande demais para o celular */
  const el=await pergunta(`[out:json][timeout:60];${area}way(area.c)["highway"]["name"];out tags geom qt;nwr(area.c)["addr:housenumber"]["addr:street"];out tags center qt;node(area.c)["place"~"suburb|neighbourhood|quarter|village|hamlet"]["name"];out qt;nwr(area.c)["name"][~"^(shop|amenity|craft|office|healthcare|tourism|leisure)$"~"."];out tags center qt;`);
  const d={ruas:[],nums:[],bairros:[],lojas:[]};
  for(const e of el){const t=e.tags||{};
    if(t.name&&(t.shop||t.amenity||t.craft||t.office||t.healthcare||t.tourism||t.leisure)&&!t.highway){const c=e.center||e;if(c.lat&&!/^(parking|school|bench)$/.test(t.amenity||''))d.lojas.push([t.name,t['addr:street']||'',t['addr:housenumber']||'',[+c.lon.toFixed(5),+c.lat.toFixed(5)]])}
    if(e.geometry&&t.highway&&t.name)d.ruas.push([t.name,codifica(e.geometry.map(p=>[p.lon,p.lat]))]);
    else if(t.place)d.bairros.push([t.name,[+e.lon.toFixed(5),+e.lat.toFixed(5)]]);
    else if(t['addr:housenumber']){const c=e.center||e;if(c.lat)d.nums.push([t['addr:street'],t['addr:housenumber'],[+c.lon.toFixed(5),+c.lat.toFixed(5)]])}}
  return d;
}
/* separa pontos em grupos: quem está a menos de `raio` km de alguém do grupo fica junto */
function grupos(l,pos,raio){const falta=[...l],r=[];while(falta.length){const g=[falta.pop()];for(let i=0;i<g.length;i++){const p=pos(g[i]);for(let j=falta.length;j--;)if(reta(p,pos(falta[j]))<raio){g.push(falta[j]);falta[j]=falta.at(-1);falta.pop()}}r.push(g)}return r}
const meio=p=>{const x=p.map(a=>a[0]).sort((a,b)=>a-b),y=p.map(a=>a[1]).sort((a,b)=>a-b),h=p.length>>1,m=[x[h],y[h]];return p.reduce((a,b)=>reta(b,m)<reta(a,m)?b:a)};
function montar(d){
  const ruas=[],bairros=d.bairros.map(([nome,at])=>({nome,at,p:palavras(nome)}));
  /* 1. casas do Censo, juntando grafias iguais; mesmo nome em lugares distantes vira outra rua */
  if(d.censo){const{b,c,r}=d.censo,por=new Map(),pb=b.map(()=>[]);
    for(const[nome,l]of r){const p=palavras(nome),k=p.join(' ')+(deFora(nome)?'*':'');let g=por.get(k);if(!g)por.set(k,g={nome,p,l:[]});if(nome.length>g.nome.length)g.nome=nome;
      for(let i=0;i<l.length;i+=5){const at=[l[i+1]/1e5,l[i+2]/1e5];g.l.push({n:l[i],at,b:l[i+3],c:l[i+4]});pb[l[i+3]].push(at)}}
    for(const g of por.values())for(const x of grupos(g.l,q=>q.at,deFora(g.nome)?3:.45)){
      const ct=new Map();x.forEach(q=>ct.set(q.b,(ct.get(q.b)||0)+1));const bs=[...ct].sort((p,q)=>q[1]-p[1]).map(q=>q[0]);
      ruas.push({nome:g.nome,p:g.p,pts:x.map(q=>q.at),at:meio(x.map(q=>q.at)),casas:x.filter(q=>q.n),bairro:b[bs[0]],perto:bs.slice(0,6).map(i=>({nome:b[i],p:palavras(b[i])})),cep:c[x[0].c]})}
    b.forEach((nome,i)=>{if(pb[i].length)bairros.push({nome,at:meio(pb[i].length>400?pb[i].filter((_,k)=>k%Math.ceil(pb[i].length/400)===0):pb[i]),p:palavras(nome)})});
  }
  /* 2. ruas do mapa que o Censo não tem */
  const tem=new Map();for(const r of ruas){const k=r.p.join(' ');(tem.get(k)||tem.set(k,[]).get(k)).push(r)}
  const mapa=new Map();for(const[n,l]of d.ruas){const k=palavras(n).join(' ');(mapa.get(k)||mapa.set(k,[]).get(k)).push({n,l:decodifica(l)})}
  for(const[k,g]of mapa){
    const falta=[...g];
    while(falta.length){const c=[falta.pop()];for(let i=0;i<c.length;i++)for(let j=falta.length;j--;)if([c[i].l[0],c[i].l.at(-1)].some(a=>falta[j].l.some(b=>reta(a,b)<.5))||[falta[j].l[0],falta[j].l.at(-1)].some(a=>c[i].l.some(b=>reta(a,b)<.5)))c.push(falta.splice(j,1)[0]);
      const pts=c.flatMap(x=>x.l),nome=c.map(x=>x.n).sort((a,b)=>b.length-a.length)[0],at=meio(pts);
      const igual=(tem.get(k)||[]).find(r=>r.pts.some(p=>reta(p,at)<.6));if(igual){if(nome.length>=igual.nome.length)igual.nome=nome;continue} /* fica o nome com acento */
      const v=bairros.map(b=>({b,d:reta(b.at,at)})).sort((x,y)=>x.d-y.d);
      ruas.push({nome,p:palavras(nome),at,pts,casas:[],perto:v.filter(x=>x.d<1.5).slice(0,6).map(x=>x.b),bairro:v[0]?.d<1.2?v[0].b.nome:''})}
  }
  /* 3. números que só o mapa tem */
  for(const[rua,n,at]of d.nums){const p=palavras(rua),r=ruas.find(r=>nota(p,r.p)>=.95&&r.pts.some(q=>reta(q,at)<.2)),v=parseInt(n);if(r&&v&&!r.casas.some(c=>c.n===v))r.casas.push({n:v,at})}
  /* 4. comércios: os do mapa primeiro, que são mais novos, depois os do Censo */
  const lojas=[],poe=l=>{if(!lojas.some(x=>x.k===l.k&&reta(x.at,l.at)<.08))lojas.push(l)};
  for(const[nome,rua,n,at]of d.lojas||[])poe({nome,rua,n,at,p:palavras(nome),k:palavras(nome).join(' '),bairro:''});
  if(d.censo?.e){const m=new Map();lojas.forEach(l=>m.set(l.k,l.at));for(const[nome,rua,n,x,y,b]of d.censo.e){const p=palavras(nome),k=p.join(' '),at=[x/1e5,y/1e5];if(m.has(k)&&reta(m.get(k),at)<.08)continue;m.set(k,at);lojas.push({nome,rua,n:n||'',at,p,k,bairro:d.censo.b[b]||''})}}
  return{ruas,bairros,lojas,censo:!!d.censo,casas:ruas.reduce((t,r)=>t+r.casas.length,0),centro:ruas.length?meio(ruas.filter((_,i)=>i%Math.ceil(ruas.length/500)===0).map(r=>r.at)):null};
}
/* onde fica o número: a própria casa, ou entre as vizinhas do mesmo lado */
export function acharNumero(casas,n){
  if(!n||!casas.length)return null;
  const outros=casas.filter(c=>c.n!==n),viz=lado=>outros.filter(c=>(!lado||c.n%2===n%2)).map(c=>({c,d:c.n-n}));
  const entre=lado=>{const v=viz(lado),a=v.filter(x=>x.d<0).sort((x,y)=>y.d-x.d)[0],b=v.filter(x=>x.d>0).sort((x,y)=>x.d-y.d)[0];
    if(a&&b&&b.d-a.d<=120&&reta(a.c.at,b.c.at)<.2){const f=-a.d/(b.d-a.d);return[a.c.at[0]+(b.c.at[0]-a.c.at[0])*f,a.c.at[1]+(b.c.at[1]-a.c.at[1])*f]}
    const p=[a,b].filter(x=>x&&Math.abs(x.d)<=20).sort((x,y)=>Math.abs(x.d)-Math.abs(y.d))[0];return p?p.c.at:null};
  const prev=entre(true)||entre(false),i=casas.filter(c=>c.n===n);
  if(i.length)return{at:(prev?i.reduce((a,b)=>reta(b.at,prev)<reta(a.at,prev)?b:a):i[0]).at,prec:'numero'};
  return prev?{at:prev,prec:'perto'}:null;
}
export function ruasDe(cidade){
  const[nome,uf]=cidade.split(',').map(s=>s.trim()),k=semAcento(nome||'')+'-'+semAcento(uf||'');
  if(!nome||!/^[a-z]{2}$/i.test(uf||''))return Promise.resolve(null);
  return memoria[k]??=(async()=>{
    const url=location.origin+'/ruas/'+encodeURIComponent(k)+'.json',cx=await globalThis.caches?.open(GAVETA).catch(()=>null);
    const velho=await(await cx?.match(url))?.json().catch(()=>null);
    if(velho&&!velho.falta&&Date.now()-velho.em<VALE&&(!velho.censo||velho.censo.e))return montar(velho);
    const U=uf.toUpperCase(),[m,c]=await Promise.allSettled([baixar(nome,U),baixarCenso(nome,U)]);
    const d={em:Date.now(),...(m.value||{ruas:velho?.ruas||[],nums:velho?.nums||[],bairros:velho?.bairros||[],lojas:velho?.lojas||[]}),censo:c.status==='fulfilled'?c.value:velho?.censo||null,falta:m.status==='rejected'||c.status==='rejected'};
    if(!d.ruas.length&&!d.censo){delete memoria[k];return null}
    await cx?.put(url,new Response(JSON.stringify(d))).catch(()=>{});
    if(d.falta)setTimeout(()=>delete memoria[k],60000); /* faltou uma fonte: tenta de novo depois */
    return montar(d);
  })();
}

/* ---------- procurar ---------- */
/* ruas parecidas, da melhor para a pior; prec: 'numero', 'perto' ou 'rua' */
export function procurarRua(base,rua,n,bairro){
  if(!base)return[];const q=palavras(rua),fora=deFora(rua),qb=bairro?palavras(bairro):null,num=parseInt(n)||0;
  return base.ruas.map(r=>({r,s:nota(q,r.p)-(fora!==deFora(r.nome)?.12:0)})).filter(x=>x.s>=.6).map(({r,s})=>{
    const b=qb?Math.max(0,...r.perto.map(b=>nota(qb,b.p))):0,a=acharNumero(r.casas,num);
    return{nome:r.nome,bairro:r.bairro,cep:r.cep,at:a?.at||r.at,prec:a?.prec||'rua',exato:a?.prec==='numero',s,ordem:s+(b>=.8?.06:0)+(a?.prec==='numero'?.05:a?.02:0)+Math.min(r.casas.length,50)/5000};
  }).sort((a,b)=>b.ordem-a.ordem);
}
export function procurarBairro(base,bairro){
  if(!base||!bairro)return null;const q=palavras(bairro),b=base.bairros.map(b=>({b,s:nota(q,b.p)})).sort((x,y)=>y.s-x.s)[0];
  return b?.s>=.85?b.b:null;
}

/* comércios pelo nome: "Drogão", "Drogão da Comendador" (nome e rua). Devolve [{nome, end, at, bairro, s}] */
export function procurarLoja(base,texto,max=5){
  if(!base?.lojas?.length)return[];const t=texto.trim(),m=t.match(/^(.+)\s(?:da|do|na|no|em|de)\s(.+)$/i);
  const notaLoja=(q,l)=>{if(!q.length||!l.p.length)return 0;let s=nota(q,l.p);
    /* todas as palavras ditas estão no nome da loja */
    if(q.every(x=>l.p.some(y=>y===x||(x.length>=4&&(y.startsWith(x)||igual(x,y)>=.8)))))s=Math.max(s,.8+.15*q.length/l.p.length);return s};
  const q=palavras(t),qa=m?palavras(m[1]):null,dica=m?palavras(m[2]):null,r=[];
  for(const l of base.lojas){let s=notaLoja(q,l);
    if(qa){const d=Math.max(nota(dica,palavras(l.rua||'')),nota(dica,palavras(l.bairro||'')));if(d>=.7)s=Math.max(s,Math.min(1.05,notaLoja(qa,l)+.1))}
    if(s>=.74)r.push({l,s})}
  return r.sort((a,b)=>b.s-a.s).slice(0,max).map(({l,s})=>{
    let rua=l.rua,b=l.bairro;if(!rua||!b){let d=.12,z=null;for(const x of base.ruas)for(const p of x.pts){const y=reta(p,l.at);if(y<d){d=y;z=x}}if(z){rua=rua||z.nome;b=b||z.bairro}}
    return{nome:l.nome,rua:rua||'',n:String(l.n||''),bairro:b||'',end:[rua,l.n].filter(Boolean).join(', '),at:l.at,s}});
}
