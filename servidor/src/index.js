/* Contas e dados do Minhas Entregas. Cada pessoa só alcança o que é dela.
   A senha nunca chega aqui: o aparelho manda uma chave derivada dela (PBKDF2), e só o resumo dessa chave fica guardado. */
const TABELAS=[
  `CREATE TABLE IF NOT EXISTS contas(id INTEGER PRIMARY KEY AUTOINCREMENT,u TEXT NOT NULL UNIQUE,sal TEXT NOT NULL,k TEXT NOT NULL,rec TEXT NOT NULL,seq INTEGER NOT NULL DEFAULT 0,ativa INTEGER NOT NULL DEFAULT 1,criada INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessoes(h TEXT PRIMARY KEY,conta INTEGER NOT NULL,vista INTEGER NOT NULL) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS sessoes_conta ON sessoes(conta)`,
  `CREATE TABLE IF NOT EXISTS docs(conta INTEGER NOT NULL,c TEXT NOT NULL,v INTEGER NOT NULL,j TEXT,PRIMARY KEY(conta,c)) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS docs_v ON docs(conta,v,c)`,
  `CREATE TABLE IF NOT EXISTS tentativas(k TEXT PRIMARY KEY,n INTEGER NOT NULL,ate INTEGER NOT NULL) WITHOUT ROWID`];
const DIA=864e5,SESSAO=90*DIA,MIN=6e4;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const resumo=async t=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)));
const sorteio=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
/* compara sem revelar em que letra errou */
const igual=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
class Erro extends Error{constructor(st,cod){super(cod);this.st=st}}
const nomeDe=u=>{u=String(u??'').normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();if(u.length<3||u.length>60||/[\x00-\x1f<>]/.test(u))throw new Erro(400,'usuario');return u};
const chave=k=>{if(!/^[0-9a-f]{64}$/.test(k))throw new Erro(400,'dados');return k};

/* freio contra quem fica tentando adivinhar */
async function freio(db,chaves){
  const t=Date.now(),r=await db.batch(chaves.map(([k])=>db.prepare('SELECT n,ate FROM tentativas WHERE k=?').bind(k)));
  r.forEach((x,i)=>{const l=x.results[0];if(l&&l.ate>t&&l.n>=chaves[i][1])throw new Erro(429,'espere')})}
const conta1=(db,chaves)=>db.batch(chaves.map(([k,,ms])=>db.prepare('INSERT INTO tentativas(k,n,ate) VALUES(?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN ate<?3 THEN 1 ELSE n+1 END,ate=CASE WHEN ate<?3 THEN ?2 ELSE ate END').bind(k,Date.now()+ms,Date.now())));

async function abrir(db,id){const t=sorteio(32);await db.prepare('INSERT INTO sessoes(h,conta,vista) VALUES(?,?,?)').bind(await resumo(t),id,Date.now()).run();return t}
async function quem(req,db){
  const t=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');if(!/^[0-9a-f]{64}$/.test(t))throw new Erro(401,'entrar');
  const h=await resumo(t),s=await db.prepare('SELECT s.vista,c.id,c.u,c.sal,c.k,c.seq,c.ativa FROM sessoes s JOIN contas c ON c.id=s.conta WHERE s.h=?').bind(h).first();
  if(!s||s.vista<Date.now()-SESSAO)throw new Erro(401,'entrar');
  if(!s.ativa)throw new Erro(403,'parada');
  if(s.vista<Date.now()-DIA)await db.prepare('UPDATE sessoes SET vista=? WHERE h=?').bind(Date.now(),h).run();
  return{...s,h}}
const freiosDe=(ip,u)=>[[`e:${ip}:${u}`,8,15*MIN],[`i:${ip}`,40,15*MIN],[`u:${u}`,60,60*MIN]];
async function confere(db,c,k,ip){const f=freiosDe(ip,c.u);await freio(db,f);if(!igual(await resumo(c.sal+chave(k)),c.k)){await conta1(db,f);throw new Erro(401,'senha')}}

const ROTAS={
  async 'POST /criar'({db,b,ip,env}){
    const u=nomeDe(b.u),k=chave(b.k),rec=chave(b.rec),f=[[`c:${ip}`,10,DIA]];await freio(db,f);
    if(await db.prepare('SELECT 1 FROM contas WHERE u=?').bind(u).first())throw new Erro(409,'existe');
    const max=+env.MAX_CONTAS||20;if((await db.prepare('SELECT count(*) n FROM contas').first()).n>=max)throw new Erro(403,'cheio');
    await conta1(db,f);const sal=sorteio(16);let id;
    try{id=(await db.prepare('INSERT INTO contas(u,sal,k,rec,criada) VALUES(?,?,?,?,?) RETURNING id').bind(u,sal,await resumo(sal+k),await resumo(sal+rec),Date.now()).first()).id}
    catch(e){if(/UNIQUE/.test(e.message))throw new Erro(409,'existe');throw e}
    return{t:await abrir(db,id),u}},
  async 'POST /entrar'({db,b,ip}){
    const u=nomeDe(b.u),k=chave(b.k),f=freiosDe(ip,u);await freio(db,f);
    const c=await db.prepare('SELECT id,sal,k,ativa FROM contas WHERE u=?').bind(u).first();
    if(!c){await conta1(db,f.slice(1,2));throw new Erro(404,'sem-conta')}
    if(!igual(await resumo(c.sal+k),c.k)){await conta1(db,f);throw new Erro(401,'senha')}
    if(!c.ativa)throw new Erro(403,'parada');
    return{t:await abrir(db,c.id),u}},
  /* esqueci a senha: o código guardado na criação troca a senha e derruba os outros aparelhos */
  async 'POST /recuperar'({db,b,ip}){
    const u=nomeDe(b.u),rec=chave(b.rec),k=chave(b.k),novo=chave(b.novo),f=freiosDe(ip,u);await freio(db,f);
    const c=await db.prepare('SELECT id,sal,rec,ativa FROM contas WHERE u=?').bind(u).first();
    if(!c||!igual(await resumo(c.sal+rec),c.rec)){await conta1(db,f);throw new Erro(401,'codigo')}
    if(!c.ativa)throw new Erro(403,'parada');
    const sal=sorteio(16);
    await db.batch([db.prepare('UPDATE contas SET sal=?,k=?,rec=? WHERE id=?').bind(sal,await resumo(sal+k),await resumo(sal+novo),c.id),db.prepare('DELETE FROM sessoes WHERE conta=?').bind(c.id)]);
    return{t:await abrir(db,c.id),u}},
  /* código novo (ou senha nova), só com a senha atual */
  async 'POST /codigo'({db,b,ip,req}){
    const c=await quem(req,db),nk=chave(b.nk||b.k),rec=chave(b.rec);await confere(db,c,b.k,ip);const sal=sorteio(16);
    await db.batch([db.prepare('UPDATE contas SET sal=?,k=?,rec=? WHERE id=?').bind(sal,await resumo(sal+nk),await resumo(sal+rec),c.id),...(b.nk?[db.prepare('DELETE FROM sessoes WHERE conta=? AND h<>?').bind(c.id,c.h)]:[])]);return{}},
  async 'POST /sair'({db,req}){const c=await quem(req,db);await db.prepare('DELETE FROM sessoes WHERE h=?').bind(c.h).run();return{}},
  async 'POST /apagar-conta'({db,b,ip,req}){
    const c=await quem(req,db);await confere(db,c,b.k,ip);
    await db.batch(['docs','sessoes'].map(t=>db.prepare(`DELETE FROM ${t} WHERE conta=?`).bind(c.id)).concat(db.prepare('DELETE FROM contas WHERE id=?').bind(c.id)));return{}},
  /* o que mudou depois do ponto que o aparelho já tem ("versão:nome") */
  async 'GET /dados'({db,req,url}){
    const c=await quem(req,db),m=/^(\d{1,15}):(.{0,80})$/.exec(url.searchParams.get('desde')||'0:');if(!m)throw new Erro(400,'dados');
    if(+m[1]>c.seq)return{docs:[],ate:'0:',refaz:true};
    const r=(await db.prepare('SELECT c,v,j FROM docs WHERE conta=?1 AND v>=?2 AND (v>?2 OR c>?3) ORDER BY v,c LIMIT 41').bind(c.id,+m[1],m[2]).all()).results,l=r.slice(0,40),u=l[l.length-1];
    return{docs:l,ate:u?`${u.v}:${u.c}`:m[0],mais:r.length>40}},
  /* guarda; se outro aparelho mudou o mesmo pedaço antes, não passa por cima: devolve o que está lá */
  async 'POST /dados'({db,b,req}){
    const c=await quem(req,db),l=b.docs;if(!Array.isArray(l)||!l.length||l.length>20)throw new Erro(400,'dados');
    for(const d of l)if(!/^[a-z]{2,12}(:[\w.-]{1,60})?$/.test(d.c)||!Number.isInteger(d.base)||!(d.j===null||(typeof d.j==='string'&&d.j.length<=9e5)))throw new Erro(400,'dados');
    const r=await db.batch([db.prepare('UPDATE contas SET seq=seq+1 WHERE id=? RETURNING seq').bind(c.id),
      ...l.map(d=>db.prepare(`INSERT INTO docs(conta,c,v,j) SELECT ?1,?2,(SELECT seq FROM contas WHERE id=?1),?3 WHERE NOT EXISTS(SELECT 1 FROM docs WHERE conta=?1 AND c=?2 AND v<>?4) ON CONFLICT(conta,c) DO UPDATE SET v=excluded.v,j=excluded.j`).bind(c.id,d.c,d.j,d.base))]);
    const v=r[0].results[0].seq,ruins=l.filter((d,i)=>!r[i+1].meta.changes);
    const la=ruins.length?(await db.batch(ruins.map(d=>db.prepare('SELECT c,v,j FROM docs WHERE conta=? AND c=?').bind(c.id,d.c)))).map(x=>x.results[0]).filter(Boolean):[];
    return{v,ok:l.filter(d=>!ruins.includes(d)).map(d=>d.c),conflito:la}}
};

export default{async fetch(req,env){
  const url=new URL(req.url),o=req.headers.get('Origin'),livre=(env.ORIGENS||'https://opacoca.github.io').split(',').includes(o);
  const cab={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',Vary:'Origin',...(livre?{'Access-Control-Allow-Origin':o,'Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'GET,POST','Access-Control-Max-Age':'86400'}:{})};
  const sai=(x,st=200)=>new Response(JSON.stringify(x),{status:st,headers:cab});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cab});
  if(url.pathname==='/')return sai({app:'Minhas Entregas'});
  const f=ROTAS[`${req.method} ${url.pathname}`];if(!f)return sai({erro:'nada'},404);
  const vai=async b=>f({db:env.DB,b,req,url,env,ip:req.headers.get('CF-Connecting-IP')||'?'});
  try{
    let b={};if(req.method==='POST'){const t=await req.text();if(t.length>4e6)throw new Erro(413,'grande');try{b=JSON.parse(t||'{}')}catch{throw new Erro(400,'dados')}if(!b||typeof b!=='object')throw new Erro(400,'dados')}
    try{return sai(await vai(b))}catch(e){
      /* primeira vez de todas: cria as tabelas e segue */
      if(!/no such table/.test(e.message))throw e;await env.DB.batch(TABELAS.map(t=>env.DB.prepare(t)));return sai(await vai(b))}
  }catch(e){if(e instanceof Erro)return sai({erro:e.message},e.st);console.error(e);return sai({erro:'servidor'},500)}
}};
