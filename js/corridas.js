/* Contas do Delivery: entende a corrida falada, guarda preço por bairro e acha a melhor ordem. Sem tela aqui. */
import{reta}from'./rotas.js';
import{parecido}from'./ruas.js';

/* ---------- fala ---------- */
const N={um:1,uma:1,dois:2,duas:2,'três':3,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,quatorze:14,catorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19,vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,setenta:70,oitenta:80,noventa:90};
const F='(?=[\\s,.:]|$)',NUM='(\\d+(?:[.,]\\d{1,2})?|'+Object.keys(N).join('|')+')';
const RETIRA=new RegExp(`(?:^|[\\s,.])(?:retirada|retirar|retira|retiro|coleta|coletar|coleto|buscar|busca|busco|pegar|pega|pego)${F}`,'i');
const ENTREGA=new RegExp(`(?:^|[\\s,.])(?:entregar|entrega|entrego|levar|leva|levo|destino|deixar|deixa|deixo)${F}`,'i');
const COMECO=new RegExp(`^(?:peguei|pego|pegar|coloquei|coloca|colocar|põe|por|pôr|tem|nova|novo|mais|uma|um|outra|outro|corrida|entrega|agora|então|aí|ai|ó|oi|depois|é|e)${F}[\\s,.:]*`,'i');
const PREPO=new RegExp(`^(?:é|na|no|nas|nos|em|da|do|das|dos|de|lá|a|o|ao|à|para|pra|pro)${F}[\\s,.:]*`,'i');
const tira=(t,re)=>{for(let k=0;k<8&&re.test(t);k++)t=t.replace(re,'');return t};
const limpo=t=>{t=tira(t.trim().replace(/^[\s,.:]+/,''),PREPO).replace(/(?:^|[\s,.]+)(?:e|valor|por|deu|de novo|também)?[\s,.:]*$/i,'').trim();return t?t[0].toUpperCase()+t.slice(1):''};
const CENT='(\\d{2}|dez|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa)';
const conta=(a,c)=>{let v=N[a.toLowerCase()]??parseFloat(a.replace(',','.'));if(c)v+=(N[c.toLowerCase()]||parseInt(c))/100;return v||0};
/* "retirada na Pizzaria do Zé, entrega na Rua X 20 São Dimas, 8 reais" ou "do Jardim Brasil pro Centro" -> {cat, ret, ent, val} */
export function entender(t){
  let cat='',val=0;t=' '+t.trim()+' ';
  if(/\bi\s?-?\s?food\b/i.test(t)){cat='ifood';t=t.replace(/(?:\s(?:d[oa]|no|pel[oa]))?\s+i\s?-?\s?food\b/gi,' ')}
  else if(/\bgrupo\b/i.test(t)){cat='grupo';t=t.replace(/(?:\s(?:d[oa]|no|pel[oa]))?\s+grupo\b/gi,' ')}
  const V=[new RegExp(`(?:\\s(?:valor|por|deu|paga|vale)(?:\\s+de)?)?\\s+R\\$\\s*(\\d+(?:[.,]\\d{1,2})?)(?:\\s+reais)?(?:\\s+e\\s+${CENT}\\s+centavos)?`,'i'),
    new RegExp(`(?:\\s(?:valor|por|deu|paga|vale)(?:\\s+de)?)?\\s+${NUM}\\s*(?:reais|real|contos?|pila)(?:\\s+e\\s+${CENT}(?:\\s+centavos)?)?${F}`,'i'),
    new RegExp(`[\\s,](?:valor|deu|paga)(?:\\s+de)?\\s+${NUM}(?:\\s+e\\s+${CENT})?${F}`,'i')];
  for(const re of V){const m=t.match(re);if(m){val=conta(m[1],m[2]);t=t.replace(m[0],' ');if(/\s+e\s+meio\b/i.test(t.slice(m.index,m.index+9))){val+=.5;t=t.replace(/\s+e\s+meio\b/i,' ')}break}}
  t=t.trim();let ret='',ent='';
  const r=t.match(RETIRA);
  if(r){const a=t.slice(0,r.index),b=t.slice(r.index+r[0].length),e=b.match(ENTREGA);
    if(e){ret=b.slice(0,e.index);ent=b.slice(e.index+e[0].length)}
    else{const x=a.match(ENTREGA),y=x?limpo(a.slice(x.index+x[0].length)):'';if(y){ent=y;ret=b}else[ret,ent]=dePara(b)}
  }else{const s=tira(t,COMECO),e=s.match(ENTREGA);
    if(e){ret=s.slice(0,e.index);ent=s.slice(e.index+e[0].length)}else if(new RegExp(`${ENTREGA.source}\\s+(?:na|no|em|para|pra|pro)\\s`,'i').test(t)&&!dePara(s)[1])ent=s;else[ret,ent]=dePara(s)}
  return{cat,val,ret:limpo(ret),ent:limpo(ent)};
}
function dePara(t){const m=t.match(/^(.+?)\s+(?:para|pra|pro|pros|pras|até)\s+(?:(?:o|a|os|as)\s+)?(.+)$/i);return m?[m[1],m[2]]:[t,'']}

/* ---------- mensagem do grupo ----------
   Recebe o texto como veio do WhatsApp e os comércios guardados. Se o nome de um comércio aparece (no texto ou em quem mandou), ele é a retirada. */
const chao=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const SOBRA=/(?:^|[\s,.:;!?-])(?:bo[am]\s+(?:dia|tarde|noite)|algu[eé]m|motoboys?|motoca|moto|dispon[ií]vel|livre|urgente|r[aá]pido|agora|por\s+favor|pfv?r?|preciso|tem|tenho|quem|pode|pega|corrida|entregas?|entregar|levar|retirada|retirar|buscar|aqui|obrigad[oa]|pessoal|galera|para|pra|pro|na|no|de|do|da)(?=[\s,.:;!?-]|$)/gi;
/* "(Jd. Silmara) Jú Lanches" -> Jú Lanches; pessoa sem cara de comércio não vira retirada */
const deQuem=q=>q.replace(/^[~\s]+/,'').replace(/\([^)]*\)/g,' ').replace(/[^\p{L}\p{N}\s.&'-]/gu,' ').replace(/\s+/g,' ').trim();
const COMERCIO=/lanch|burg|pizz|past[eé]l|a[cç]a[ií]|restaur|bar\b|padaria|marmit|esfih|doce|bolo|farm|drog|mercad|sorvet|sushi|espet|caf[eé]|cozinh|hot\s?dog|dog\b|food|grill|churr|flor|pet|loja|salgad|delivery|gr[aá]fica|a[cç]ougue|adega|bebid|conveni/i;
const LUGAR=/^(?:r|rua|av|avenida|tv|travessa|estrada|estr|rod|rodovia|al|alameda|pra[cç]a|p[cç]a|viela|jd|jardim|vl|vila|pq|parque|bairro|centro|res|residencial|cond|condom[ií]nio|conj|conjunto|ch[aá]cara)\b/i;
const NADA=/^(?:eu+|eu\s+v[ou]+|mensagem apagada|esta mensagem foi apagada|<.*>|ok|blz|beleza|peguei|vou|\W*)$/i;
/* várias mensagens coladas juntas: fica a última corrida antes do "Eu" */
function ultima(t){
  const p=t.split(/^(?=\[?\d{1,2}[:/]\d{2}[^\n]{0,24}?\]?\s*(?:-\s*)?[^:\n]{2,60}:\s)/m).map(x=>x.trim()).filter(Boolean);if(p.length<2)return t;
  const corpo=x=>x.replace(/^\[?[\d:/,\s]+(?:[ap]\.?m\.?)?\]?\s*(?:-\s*)?[^:\n]{2,60}:\s*/i,'').trim();let fim=p.findLastIndex(x=>/^eu+\b/i.test(corpo(x)));if(fim<=0)fim=p.length;
  return p.slice(0,fim).filter(x=>!NADA.test(corpo(x))).at(-1)||t}
export function lerMensagem(t,comercios=[]){
  t=t.replace(/\b(retirar|entregar|buscar|levar)em\b/gi,'$1 em');t=ultima(t).replace(/\n\s*eu+\s*$/i,'');
  let quem='';t=t.replace(/^\[\d{1,2}:\d{2}(?::\d{2})?,?\s+(\d{1,2}\/[\d/]+)\]/gm,'[$1 00:00]').replace(/\bvalor\s*:\s*/gi,'valor ').replace(/^\[?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?,?\s+\d{1,2}:\d{2}(?::\d{2})?\]?\s*(?:-\s*)?([^:\n]{2,60}):\s*/gm,(m,q)=>{quem=quem||q.trim();return''}).trim();
  const x=entender(t.replace(/\s*\n+\s*/g,', ')),tem=(a,n)=>(' '+chao(a)+' ').includes(' '+chao(n)+' ');
  const lojas=[...comercios].filter(c=>chao(c.nome)).sort((a,b)=>b.nome.length-a.nome.length);
  const loja=lojas.find(c=>tem(x.ret,c.nome))||lojas.find(c=>tem(t,c.nome)&&(!tem(x.ent,c.nome)||!x.ret.replace(SOBRA,' ').replace(SOBRA,' ').trim()))||lojas.find(c=>quem&&(tem(quem,c.nome)||tem(c.nome,quem)));
  if(!loja){
    /* sem palavra de retirada: um endereço só é o destino, e quem mandou é a retirada */
    const nome=deQuem(quem);let{ret,ent}=x;
    if(ret&&!ent&&!new RegExp(RETIRA.source,'i').test(' '+t)&&(LUGAR.test(ret)||/\d/.test(ret))){ent=ret;ret=''}
    if(!ret&&nome&&COMERCIO.test(nome))ret=nome;
    return{...x,ret,ent,cat:'grupo'}}
  let ent=x.ent;
  if(!ent||tem(ent,loja.nome)){
    /* tira o nome do comércio, valor e palavras de conversa; o que sobra é o destino */
    const pal=chao(loja.nome).split(' ');let w=(x.ent||x.ret||t).split(/\s+/),k=w.findIndex((_,i)=>chao(w.slice(i,i+pal.length).join(' '))===pal.join(' '));if(k>=0)w.splice(k,pal.length);
    ent=w.join(' ');const nu=ent.replace(SOBRA,' ').replace(/^[\s,.:;!?-]+|[\s,.:;!?-]+$/g,'').replace(/\s+/g,' ');ent=limpo(nu)}
  ent=limpo(ent.replace(/^[re]\s*:\s*/i,'').replace(/[\s,.!-]+(?:urgente|r[aá]pido|agora|por\s+favor|pfv?r?|obrigad[oa])[\s,.!]*$/i,''));
  return{cat:'grupo',val:x.val,ret:loja.nome,ent}}

/* ---------- tabela do grupo: um valor por bairro, {b:'Jardim Brasil', v:8}. A corrida paga o maior entre retirada e entrega ---------- */
/* "São Dimas", "Sao Dimas" e "Jardim São Dimas" são o mesmo bairro; Silvestre II também vale por Silvestre */
const semAcento=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const nu=t=>{const x=semAcento(t).replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();let y=x;for(let k=0;k<3;k++)y=y.replace(/^(jardim|jd|vila|vl|parque|pq|bairro|conjunto|conj|habitacional|residencial|resid|condominio|distrito|loteamento|d[eao]s?)\s+(?=\S{2})/,'');return y.replace(/\s+([ivx]{1,4}|[a-d](\s[a-d])*)$/,'')||x};
export const mesmo=(x,y)=>{if(!x||!y)return false;const a=nu(x),b=nu(y);return a===b||a.split(' ').length===b.split(' ').length&&parecido(a,b)>=.9};
export const valorDo=(l,b)=>l.find(p=>mesmo(p.b,b))?.v||0;
export function guardarPreco(l,b,v){const p=l.find(p=>mesmo(p.b,b));if(p)p.v=v;else l.push({b,v})}
/* {v, de:'ret'|'ent'}; v = 0 enquanto faltar o valor de algum dos dois bairros */
export function precoGrupo(l,ret,ent){const a=valorDo(l,ret),b=valorDo(l,ent);return a&&b?{v:Math.max(a,b),de:a>b?'ret':'ent',a,b}:{v:0,a,b}}

/* ---------- melhor ordem ----------
   paradas: [{k, at, depois: k da retirada que precisa vir antes}]; T[i][j] em segundos, 0 = onde estou.
   Procura terminar logo, sem deixar comida parada na bag. */
const PESO=.25;
export function ordenar(paradas,T,primeira){
  const n=paradas.length;if(!n)return[];
  const pre=paradas.map(p=>p.depois?paradas.findIndex(q=>q.k===p.depois):-1),entrega=paradas.map(p=>!!p.entrega);
  const ini=primeira?paradas.findIndex(p=>p.k===primeira):-1;
  const custo=o=>{let t=0,c=0,a=0;for(const i of o){t+=T[a][i+1];if(entrega[i])c+=t*PESO;a=i+1}return t+c};
  /* começa por uma ordem razoável: sempre a mais perto que já pode */
  const usa=new Uint8Array(n),o=[];let a=0;
  if(ini>=0&&pre[ini]<0){o.push(ini);usa[ini]=1;a=ini+1}
  const travado=o.length;
  while(o.length<n){let m=-1;for(let i=0;i<n;i++)if(!usa[i]&&(pre[i]<0||usa[pre[i]])&&(m<0||T[a][i+1]<T[a][m+1]))m=i;usa[m]=1;o.push(m);a=m+1}
  let melhor=[...o],c=custo(o),passos=0;
  const v=new Uint8Array(n),q=o.slice(0,travado);q.forEach(i=>v[i]=1);
  const anda=(a,t,g)=>{
    if(++passos>400000)return;
    if(q.length===n){if(t+g<c-1e-6){c=t+g;melhor=[...q]}return}
    const l=[];for(let i=0;i<n;i++)if(!v[i]&&(pre[i]<0||v[pre[i]]))l.push(i);
    l.sort((x,y)=>T[a][x+1]-T[a][y+1]);
    for(const i of l){const t2=t+T[a][i+1],g2=g+(entrega[i]?t2*PESO:0);if(t2+g2>=c)continue;v[i]=1;q.push(i);anda(i+1,t2,g2);q.pop();v[i]=0}};
  let t=0,g=0,p=0;for(const i of q){t+=T[p][i+1];if(entrega[i])g+=t*PESO;p=i+1}
  anda(p,t,g);
  return melhor.map(i=>paradas[i]);
}
export const tabelaReta=pts=>pts.map(a=>pts.map(b=>reta(a,b)*1.35/28*3600));
