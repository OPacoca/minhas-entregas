/* Conta na internet: a mesma em qualquer aparelho. Os dados continuam no aparelho e sobem em pedaços
   (um por dia, um por turno...), então tudo funciona sem sinal e só viaja o que mudou. Sem tela aqui. */
export const API='https://minhas-entregas.valter-henriq-93.workers.dev';
const GUARDA='entregas.v1.nuvem';
const novo=()=>({u:'',t:'',ate:'0:',v:{},h:{},hl:'',apar:Math.random().toString(36).slice(2,10)});
let N;try{N={...novo(),...JSON.parse(localStorage.getItem(GUARDA))}}catch{N=novo()}
const grava=()=>{try{localStorage.setItem(GUARDA,JSON.stringify(N))}catch{}};
export const usuario=()=>N.u,ligada=()=>!!N.t;

/* ---------- conversa com o servidor ---------- */
export class Falha extends Error{constructor(cod){super(cod);this.cod=cod}}
async function pede(m,c,b){
  let r;try{r=await fetch(API+c,{method:m,headers:{...(b?{'Content-Type':'application/json'}:{}),...(N.t?{Authorization:'Bearer '+N.t}:{})},body:b?JSON.stringify(b):undefined,cache:'no-store',signal:AbortSignal.timeout?.(25000)})}catch{throw new Falha('sem-internet')}
  let j={};try{j=await r.json()}catch{}
  if(!r.ok)throw new Falha(j.erro||'servidor');return j}
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),bytes=t=>new TextEncoder().encode(t);
export const nomeLimpo=u=>String(u).normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
/* a senha não sai do aparelho: vai só esta chave, demorada de propósito para quem tentar adivinhar */
export async function chave(u,s){const k=await crypto.subtle.importKey('raw',bytes(s.normalize('NFC')),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes('minhas-entregas:'+nomeLimpo(u)),iterations:600000},k,256))}
export const resumo=async t=>hex(await crypto.subtle.digest('SHA-256',bytes(t)));
/* código para voltar se esquecer a senha: 16 letras e números, sem os que confundem */
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const sorteiaCodigo=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(b=>ABC[b%32]).join('').replace(/(.{4})(?=.)/g,'$1-');
const chaveCodigo=(u,c)=>resumo('codigo:'+nomeLimpo(u)+':'+c.toUpperCase().replace(/[^A-Z0-9]/g,''));

function assume(r){if(N.u!==r.u)N={...novo(),apar:N.apar};N.u=r.u;N.t=r.t;grava()}
export async function entrar(u,k){assume(await pede('POST','/entrar',{u,k}))}
export async function criar(u,k){const c=sorteiaCodigo();assume(await pede('POST','/criar',{u,k,rec:await chaveCodigo(u,c)}));return c}
export async function recuperar(u,cod,k){const c=sorteiaCodigo();assume(await pede('POST','/recuperar',{u,rec:await chaveCodigo(u,cod),k,novo:await chaveCodigo(u,c)}));return c}
export async function codigoNovo(k,nk){const c=sorteiaCodigo();await pede('POST','/codigo',{k,...(nk?{nk}:{}),rec:await chaveCodigo(N.u,c)});return c}
export async function apagarConta(k){await pede('POST','/apagar-conta',{k});esquece()}
export async function sair(){try{await pede('POST','/sair',{})}catch{}N.t='';grava()}
export function esquece(){N={...novo(),apar:N.apar};localStorage.removeItem(GUARDA)}

/* ---------- pedaços ---------- */
const emOrdem=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((o,x)=>(o[x]=v[x],o),{}):v;
const txt=x=>JSON.stringify(x,emOrdem);
/* resumo curto, só para saber se mudou */
const marca=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
  a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return(b>>>0).toString(36)+(a>>>0).toString(36)};
const ativo=d=>!!(d&&(d.run?.saiu||d.turno));
export function partir(S){
  const{key,...cfg}=S.cfg,m={cfg:{...cfg,ultCat:S.ultCat},pagos:S.pagos,lugares:S.lugares,precos:S.precos,comercios:S.comercios,radares:{r:S.radares,f:S.radaresFora}};
  const at=ativo(S);m.agora={items:S.items,run:S.run?.planos?{...S.run,planos:undefined}:S.run,turno:S.turno,...(at?{apar:N.apar}:{})};
  for(const d of S.days)m['dia:'+d.date]=d;for(const t of S.turnos)m['turno:'+t.inicio]=t;
  return m}
function aplica(S,c,x){
  if(c==='cfg'){const{ultCat,...r}=x;S.cfg={...S.cfg,...r,moto:{...S.cfg.moto,...r.moto},carro:{...S.cfg.carro,...r.carro}};S.ultCat=ultCat||''}
  else if(c==='radares'){S.radares=x.r||[];S.radaresFora=x.f||[]}
  else if(c==='agora'){S.items=x.items||[];S.run=x.run||null;S.turno=x.turno||null}
  else if(c.startsWith('dia:')){S.days=S.days.filter(d=>d.date!==c.slice(4));if(x){S.days.push(x);S.days.sort((a,b)=>b.date.localeCompare(a.date))}}
  else if(c.startsWith('turno:')){S.turnos=S.turnos.filter(t=>String(t.inicio)!==c.slice(6));if(x){S.turnos.push(x);S.turnos.sort((a,b)=>b.inicio-a.inicio)}}
  else if(c in{pagos:1,lugares:1,precos:1,comercios:1})S[c]=x}
/* o mesmo pedaço mudou aqui e em outro aparelho: junta sem perder entrega */
const porChave=(a,b,k)=>{const t=new Set(a.map(k));return[...a,...b.filter(x=>!t.has(k(x)))]};
function mescla(c,meu,de,visto){
  if(!de)return meu;
  if(c==='pagos'||c==='lugares')return{...de,...meu};
  if(c==='precos')return porChave(meu,de,p=>String(p.b).toLowerCase());
  if(c==='comercios')return porChave(meu,de,p=>String(p.nome).toLowerCase());
  if(c==='radares')return{r:porChave(meu.r||[],de.r||[],x=>String(x.at)),f:[...new Set([...(meu.f||[]),...(de.f||[])])]};
  if(c==='cfg')return visto?meu:de;
  if(c==='agora')return{...(ativo(meu)||!ativo(de)&&visto?meu:de),items:porChave(meu.items.map(i=>{const o=de.items.find(x=>x.id===i.id);return o&&i.st==='pend'&&o.st!=='pend'?o:i}),de.items,i=>i.id)};
  if(c.startsWith('dia:'))return(de.list||[]).length>(meu.list||[]).length||de.n>meu.n?de:meu;
  return meu}
/* cópia em arquivo: soma o que falta, não apaga nada daqui */
export function juntaCopia(S,d){const a=partir(S),b=partir(d);delete b.agora;for(const c in b)aplica(S,c,c in a?mescla(c,a[c],b[c],true):b[c])}

/* ---------- vai e vem ---------- */
let op=null,rodando=null,timer=0,ultAgora=0,ultFim=0,erro='';
export const fora=()=>N.fora||null; /* rota aberta em outro celular; fica guardada para não ser apagada por este */
export const estado=()=>({ligada:!!N.t,u:N.u,em:ultFim,erro,pendente:!!op&&!op.pc&&!!N.u&&sujos(op.S()).length>0});
/* op: S(), vazio() = dados de um app novo, livre() = pode trocar os dados agora, mudou(o que veio), parou(), pc, caiu() */
export function ligar(o){op=o;
  const v=()=>{if(!document.hidden)sincroniza()};document.addEventListener('visibilitychange',()=>document.hidden?!op.pc&&sincroniza({so:'manda'}):v());addEventListener('online',v);
  setInterval(v,op.pc?45000:240000);sincroniza()}
function sujos(S){
  const m=partir(S),l=[];
  for(const c in m){if(c==='agora'&&N.fora)continue;const j=txt(m[c]);if(N.h[c]!==marca(j))l.push({c,j})}
  for(const c in N.h)if(!(c in m))l.push({c,j:null});
  return l}
const semGps=j=>{const a=JSON.parse(j);for(const x of[a.run,a.turno])if(x)delete x.gps;return marca(txt(a))};
/* chamado a cada gravação no aparelho */
export function mexeu(){if(!op||op.pc||!N.t)return;if(!timer)timer=setTimeout(()=>{timer=0;sincroniza({so:'manda'})},4000)}

function recebe(docs){
  const S=op.S(),padrao=partir(op.vazio()),veio=[];let parou=false;
  for(const d of docs){
    const c=d.c,de=d.j===null?null:JSON.parse(d.j),aqui=partir(S)[c];
    if(N.v[c]===d.v)continue;N.v[c]=d.v;
    if(c.startsWith('caixa:')){if(de&&!op.pc){op.caixa?.(de);N.tira=[...(N.tira||[]),c]}else delete N.v[c];continue}
    if(op.pc){if(de||c.includes(':'))aplica(S,c,de);veio.push(c);continue}
    if(c==='agora'&&de){
      if(ativo(de)&&de.apar!==N.apar&&!(ativo(aqui)&&N.h.agora===undefined)){ /* outro celular está com a rota */
        N.fora=de;if(ativo(aqui)){S.run=null;S.turno=null;S.items=[];parou=true}veio.push(c);continue}
      if(N.fora){N.fora=null;aplica(S,c,{...de,items:porChave(de.items||[],S.items,i=>i.id)});N.h[c]=marca(txt(de));veio.push(c);continue}}
    const meu=aqui===undefined?null:txt(aqui),visto=N.h[c]!==undefined,sujo=meu!==null&&(visto?N.h[c]!==marca(meu):meu!==txt(padrao[c]));
    if(d.j!==null)N.h[c]=marca(txt(de));else delete N.h[c];
    const x=sujo?mescla(c,aqui,de,visto):de;
    if(x||c.includes(':')){if(x!==aqui){aplica(S,c,x);veio.push(c)}}
  }
  /* o que entrou vale como já visto, do jeito que este aparelho escreve */
  if(op.pc)N.h={};
  if(veio.length||parou)op.mudou(veio,parou)}

async function puxa(){
  for(let i=0;i<400;i++){
    const r=await pede('GET','/dados?desde='+encodeURIComponent(N.ate));
    if(r.refaz){N.ate='0:';N.v={};N.h={};grava();continue}
    while(r.docs.length&&!op.livre())await new Promise(o=>setTimeout(o,1500));
    recebe(r.docs);N.ate=r.ate;grava();if(!r.mais)return}}
async function manda(tudo){
  for(let volta=0;volta<60;volta++){
    let l=[...sujos(op.S()),...(N.tira||[]).map(c=>({c,j:null}))].map(d=>({...d,base:N.v[d.c]||0}));
    const ag=l.find(d=>d.c==='agora');
    /* só o GPS andou: sobe de tempos em tempos, para não gastar internet */
    if(ag&&!tudo&&semGps(ag.j)===N.hl&&Date.now()-ultAgora<180000)l=l.filter(d=>d!==ag);
    if(!l.length)return;
    const vai=[];let n=0;for(const d of l){const t=(d.j||'').length;if(t>9e5)continue;if(vai.length&&(vai.length>=20||n+t>4e5))break;vai.push(d);n+=t}
    if(!vai.length)return;
    const r=await pede('POST','/dados',{docs:vai});
    for(const d of vai)if(r.ok.includes(d.c)&&d.c.startsWith('caixa:')){N.tira=N.tira.filter(c=>c!==d.c);delete N.v[d.c]}else if(r.ok.includes(d.c)){N.v[d.c]=r.v;if(d.j===null)delete N.h[d.c];else N.h[d.c]=marca(d.j);if(d.c==='agora'){ultAgora=Date.now();N.hl=semGps(d.j)}}
    /* ninguém mais mexeu no meio: não precisa baixar de volta o que acabou de subir */
    if(!r.conflito.length&&+N.ate.split(':')[0]+1===r.v)N.ate=r.v+':~';
    if(r.conflito.length){while(!op.livre())await new Promise(o=>setTimeout(o,1500));recebe(r.conflito)}
    grava()}}
export function sincroniza({so,tudo}={}){
  if(!op||!N.t)return Promise.resolve(false);
  if(rodando)return rodando.then(()=>so||tudo?sincroniza({so,tudo}):true);
  rodando=(async()=>{try{if(so!=='manda')await puxa();if(!op.pc)await manda(tudo);erro='';ultFim=Date.now();return true}
    catch(e){erro=e.cod||'servidor';if(!e.cod)console.warn(e);if(erro==='entrar'||erro==='parada'){N.t='';grava();op.caiu(erro)}else if(erro==='sem-internet'&&!op.pc&&!timer)timer=setTimeout(()=>{timer=0;sincroniza()},60000);return false}
    finally{rodando=null;op.fim?.()}})();
  return rodando}
/* corrida lida pelo botão flutuante: fica na caixa da conta até o app do celular pegar */
export async function caixa(j){await pede('POST','/dados',{docs:[{c:'caixa:'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),base:0,j:JSON.stringify(j)}]})}
/* continuar neste celular a rota que está aberta no outro */
export function assumir(){if(!N.fora)return;const S=op.S(),{apar,...x}=N.fora;N.fora=null;aplica(S,'agora',x);N.h.agora='';op.mudou(['agora'],false);sincroniza({so:'manda',tudo:true})}
