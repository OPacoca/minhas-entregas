/* Junta as fontes para achar um endereço: primeiro a lista de ruas da cidade, depois o openrouteservice. */
import*as R from'./rotas.js';
import{partes}from'./contas.js';
import{ruasDe,procurarRua,procurarBairro,procurarLoja,parecido}from'./ruas.js';
/* devolve {at, achou, prec, duvida, online}; prec: 'numero', 'perto', 'rua' ou 'bairro' ou null */
export async function localizar(texto,{cidade,perto,temChave}){
  const m=texto.match(/^(.*?),\s*([^,]+?)\s*,\s*([A-Za-z]{2})$/);let resto=texto;
  if(m){resto=m[1];cidade=`${m[2]}, ${m[3].toUpperCase()}`}
  const p=partes(resto);let rua=p.rua,bairro=p.bairro;
  if(!p.n&&rua.includes(',')){const[a,...b]=rua.split(',');rua=a;bairro=b.join(' ')}
  const base=await ruasDe(cidade),l=procurarRua(base,rua,p.n,bairro),a=l[0];
  const daLista=(x,duvida)=>({at:x.at,achou:[x.nome,x.bairro].filter(Boolean).join(', '),exato:x.exato,prec:x.prec,cidade:false,duvida});
  if(a?.s>=.82)return daLista(a,a.s<.86?a.nome:'');
  let g=null,erro=null;
  if(temChave)try{g=await R.achar(`${resto}, ${cidade}`,perto||base?.centro)}catch(e){erro=e}
  if(g&&!g.cidade){const s=parecido(rua,g.achou.split(',')[0].replace(/\s\d+$/,''));if(s>=.7)return{...g,prec:g.exato?'numero':'rua',duvida:s<.86?g.achou.split(',')[0]:'',online:true}}
  if(a?.s>=.68)return{...daLista(a,a.nome),online:!!g};
  const b=procurarBairro(base,bairro);
  if(b)return{at:b.at,achou:b.nome,exato:false,cidade:false,soBairro:true,prec:'bairro',duvida:b.nome,online:!!g};
  if(erro)throw erro;
  return null;
}
export async function sugestoes(texto,cidade){
  const p=partes(texto),base=await ruasDe(cidade),[,uf]=cidade.split(',').map(s=>s.trim());
  return procurarRua(base,p.rua,p.n,p.bairro).slice(0,6).map(x=>({rua:x.nome,n:p.n,bairro:x.bairro,cidade:cidade.split(',')[0].trim(),uf,at:x.at,exato:x.exato,prec:x.prec,cep:x.cep?.replace(/^(\d{5})(\d{3})$/,'$1-$2'),s:x.s}));
}
/* comércios pelo nome, no formato da lista de busca */
export async function lojasPorNome(texto,cidade,max=4){
  if(/\d{2,}/.test(texto))return[];const base=await ruasDe(cidade),[c,uf]=cidade.split(',').map(s=>s.trim());
  return procurarLoja(base,texto,max).map(x=>({loja:x.nome,rua:x.rua||x.nome,n:x.n,bairro:x.bairro,cidade:c,uf,at:x.at,exato:true,prec:'numero'}))}

/* link do mapa (Google, Waze, localização do WhatsApp) ou coordenada colada: {at} | {curto:true, texto} | null */
export function lerLink(t){
  const P='(-?\\d{1,2}\\.\\d{3,})',S='\\s*(?:,|%2C)\\s*(?:\\+|%20)?';let u=t;try{u=decodeURIComponent(t)}catch{}
  const ok=(a,b)=>Math.abs(a)<=90&&Math.abs(b)<=180?{at:[+(+b).toFixed(6),+(+a).toFixed(6)]}:null;
  let m=u.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)||u.match(new RegExp(`(?:[?&](?:q|query|ll|destination|daddr|center|to)=|loc:|to=ll\\.)\\s*(?:ll\\.)?${P}${S}(-?\\d{1,3}\\.\\d{3,})`))||u.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)||u.trim().match(/^\(?(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})\)?$/);
  if(m)return ok(m[1],m[2]);
  if(!/https?:\/\/\S*(?:maps|goo\.gl|waze)/i.test(t))return null;
  /* endereço escrito dentro do próprio link */
  m=u.match(/\/maps\/(?:place|search)\/([^/@?]+)/)||u.match(/[?&](?:q|query|destination)=([^&]+)/);
  const fora=t.replace(/https?:\/\/\S+/g,' ').replace(/\s*\n+\s*/g,', ').replace(/^[\s,]+|[\s,]+$/g,'');
  /* do texto compartilhado pelo Google fica só "rua, número, bairro" */
  let x=fora||(m?m[1].replace(/\+/g,' ').trim():'');const rua=x.match(/(?:^|[\s,])((?:rua|r\.|av\.?|avenida|travessa|estrada|rodovia|alameda|pra[cç]a|largo)\s.*)$/i);
  if(rua)x=rua[1];x=x.replace(/,?\s*\d{5}-?\d{3}.*$/,'').replace(/,\s*[^,]+\s-\s*[A-Z]{2}\b.*$/,'').replace(/\s+-\s+/g,', ').trim();
  return{curto:true,texto:x}}
/* casa ou rua mais perto de um ponto: {txt, bairro} */
export async function enderecoPerto(at,cidade){
  const base=await ruasDe(cidade).catch(()=>null);if(!base)return{txt:'',bairro:''};let c=null,dc=.035,r=null,dr=.09;
  for(const x of base.ruas){for(const h of x.casas){if(Math.abs(h.at[0]-at[0])>.001||Math.abs(h.at[1]-at[1])>.001)continue;const d=R.reta(h.at,at);if(d<dc){dc=d;c=[x,h.n]}}
    if(!c)for(const p of x.pts){if(Math.abs(p[0]-at[0])>.0015||Math.abs(p[1]-at[1])>.0015)continue;const d=R.reta(p,at);if(d<dr){dr=d;r=x}}}
  const x=c?.[0]||r;return{txt:x?x.nome+(c?', '+c[1]:''):'',rua:x?.nome||'',n:c?String(c[1]):'',bairro:x?.bairro||base.bairros.map(b=>({b,d:R.reta(b.at,at)})).sort((a,b)=>a.d-b.d).find(b=>b.d<1.2)?.b.nome||''}}
