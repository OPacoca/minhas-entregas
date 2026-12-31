/* Entende o que está escrito na etiqueta: empresa, código, CEP, rua, número e complemento.
   O nome do cliente é lido junto, mas é descartado aqui e não fica guardado. */
import{separaComplemento}from'./contas.js';
const liso=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const so=t=>liso(t).replace(/[^a-z]/g,'');
function dif(a,b){let l=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let d=l[0];l[0]=i;for(let j=1;j<=b.length;j++){const t=l[j];l[j]=Math.min(t+1,l[j-1]+1,d+(a[i-1]===b[j-1]?0:1));d=t}}return l[b.length]}
const ehDest=t=>{const s=so(t);return s.length>7&&s.length<16&&dif(s,'destinatario')<=4||s.length>5&&s.length<9&&dif(s,'destinatario'.slice(0,s.length))<=1},ehRem=t=>{const s=so(t);return s.length>5&&s.length<13&&dif(s,'remetente')<=3};
export const empresaDe=t=>/\bl[o0]gg?i\b/i.test(t)?'Loggi':/[JI1]\s?&\s?T(?![a-z])|\b(888|999)\d{12}\b/.test(t)?'J&T':/shopee|\bspx\b/i.test(t)?'Shopee':/mercado\s?(livre|envios)/i.test(t)?'Mercado Livre':'';
/* o endereço de quem recebe já passou inteiro e a empresa é conhecida: não precisa ler o resto */
export function jaBasta(l){const d=l.findIndex(x=>ehDest(x.t));if(d<0)return false;const r=l.findIndex((x,i)=>i>d+1&&ehRem(x.t));return r>0&&!!empresaDe(l.map(x=>x.t).join('\n'))}

/* as linhas que têm o endereço de quem recebe, para ler com mais cuidado */
export function doEndereco(l){const d=l.findIndex(x=>ehDest(x.t));
  if(d>=0){const D=l[d],r=l.findIndex((x,i)=>i>d+1&&ehRem(x.t)),b=l.slice(d+1,r>0?r:d+9).filter(x=>x.x0<D.x0+(D.x1-D.x0)*1.6),c=b.findIndex(x=>CEP.test(arrumaCep(x.t)));return(c>=0?b.slice(0,c+1):b).slice(0,7)}
  const s=new Set();l.forEach((x,i)=>{if(CEP.test(arrumaCep(x.t)))for(let k=Math.max(0,i-3);k<=i;k++)s.add(k)});return[...s].slice(0,8).map(i=>l[i])}

/* pedaços da mesma linha viram uma linha só */
function fileiras(l){const f=[];for(const x of[...l].sort((a,b)=>a.y-b.y)){const g=f.findLast(g=>Math.abs(g.y-x.y)<.55*Math.min(g.h,x.h)&&(x.x0>=g.x1-g.h?x.x0-g.x1<3*g.h:x.x1<=g.x0+g.h&&g.x0-x.x1<3*g.h));
    if(!g){f.push({...x});continue}if(x.x0>g.x0)g.t+=' '+x.t;else g.t=x.t+' '+g.t;g.x0=Math.min(g.x0,x.x0);g.x1=Math.max(g.x1,x.x1);g.s=Math.min(g.s,x.s)}return f}
const LIGA=/^(de|da|do|das|dos|e|em|na|no)\s/;
/* algumas etiquetas quebram a linha no meio da palavra: "Ampar" + "o, SP" */
const emenda=(a,b,meio)=>/\d$/.test(a)&&/^\d/.test(b)?(meio||/(^|\D)\d{1,7}$/.test(a)&&(a.match(/\d+$/)[0].length+b.match(/^\d+/)[0].length===8)?a+b:a+' '+b)
  :meio&&/[\p{L}]$/u.test(a)&&(/^\p{Ll}/u.test(b)&&!LIGA.test(b)||/^0[.,]/.test(b))?a+b.replace(/^0(?=[.,])/,'o'):a+' '+b;
/* letra no lugar de número dentro do CEP */
const TROCA={O:'0',o:'0',D:'0',Z:'2',z:'2',I:'1',l:'1','|':'1',S:'5',s:'5',B:'8',G:'6'};
const arrumaCep=t=>t.replace(/(?<![\p{L}\d])[\dOoDZzIl|SsBG]{5}-?[\dOoDZzIl|SsBG]{3}(?![\p{L}\d])/gu,m=>(m.match(/\d/g)||[]).length>=6?m.replace(/[^\d-]/g,c=>TROCA[c]||c):m);
const CEP=/(?<!\d)(\d{5})[-.\s]?(\d{3})(?!\d)/;
const PECAS='apartamento|apto?|bloco|bl|casa|lote|lt|quadra|qd|sala|andar|torre|fundos';
const TIPO=/(?<![\p{L}])(rua|r\.|avenida|av\.?|alameda|al\.|travessa|trav\.?|tv\.|pra[cç]a|p[cç]a\.?|estrada|estr\.?|rodovia|rod\.?|viela|largo|passagem)\s+(?=\S)/iu;
const limpaPonta=t=>t.replace(/^[\s,;.:/-]+|[\s,;:/-]+$/g,'').replace(/\s+/g,' ').trim();

function abreBloco(ls,meio){
  let t='',quebra=-1;for(const x of ls){const antes=t;t=t?emenda(t,x,meio):x;if(antes&&/\d$/.test(antes)&&/^\d/.test(x))quebra=antes.length;const u=arrumaCep(t);if(CEP.test(u)){t=u;break}}
  const m=t.match(CEP),cep=m?m[1]+m[2]:'';let corpo=m?t.slice(0,m.index):t;
  corpo=corpo.replace(/(\p{Ll})(\p{Lu}\p{Ll})/gu,'$1 $2');
  /* cidade e estado no fim */
  corpo=limpaPonta(corpo).replace(/(?:^|[,;-])\s*[^,;1-9]{2,30}?\s*[,./-]\s*[A-Z]{2}[\s,.]*$/,'');
  const k=corpo.match(TIPO);let pre=k?corpo.slice(0,k.index):'',resto=k?corpo.slice(k.index+k[0].length):corpo,rua='',n='',cauda='';
  let q=resto.match(/^(\d{1,2}\s*(?:de|º|ª)\s[^\d,;]+|[^\d,;]+)[\s,;:-]*(?:n[º°o.]{1,2}\s*|n[uú]mero\s*)?(\d{1,5})(?!\d)(?:\s?([A-F])(?=\s*(?:[,;-]|$)))?/iu),duvida='';
  if(q&&new RegExp(`(^|\\s)(${PECAS})\\.?\\s*$`,'i').test(q[1]))q=null; /* "Apartamento 96" não é o número da casa */
  if(q){rua=q[1];n=q[2]+(q[3]&&!/^e$/i.test(q[3])?q[3].toUpperCase():'');cauda=resto.slice(q[0].length)}
  else{rua=resto.split(/[,;\d]/)[0].replace(new RegExp(`\\s(${PECAS})\\.?\\s*$`,'i'),'');cauda=resto.slice(rua.length);const z=cauda.replace(new RegExp(`(${PECAS})\\.?\\s*\\d+`,'gi'),' ').match(/(?<![\p{L}\d]\s?)(\d{1,5})(?!\d)/u);if(z&&!/s\s?\/\s?n/i.test(cauda)){n=z[1];duvida='numero'}}
  rua=limpaPonta(rua);if(k&&rua)rua=k[1][0].toUpperCase()+k[1].slice(1).toLowerCase()+' '+rua;
  const peca=t=>separaComplemento('0 '+t).comp,ps=pre.split(/[,;]/).map(limpaPonta).filter(Boolean),bairro=ps.pop()||'';
  const comp=[...ps.filter(x=>!/^casas?$/i.test(x)),peca(cauda)].filter(Boolean);
  if(quebra>0&&n&&t.slice(Math.max(0,quebra-n.length),quebra+n.length).includes(n)&&!cep.includes(n))duvida='numero'; /* o número ficou partido em duas linhas */
  if(!k&&!q)return cep?{cep,rua:'',n:'',bairro:'',comp:[],cauda:'',duvida:'rua'}:null;
  return{cep,rua,n,bairro,comp,cauda:limpaPonta(cauda),duvida,semTipo:!k};
}
/* linhas do leitor + códigos de barras -> {empresa, cod, blocos:[...]} ou null se não parece etiqueta */
export function lerEtiqueta(linhas,barras=[]){
  const a=entende(linhas,barras);if(!a||!linhas.some(l=>l.t2))return a;
  /* dois leitores: se o número não bate, avisa; o CEP que faltou em um vem do outro */
  const b=entende(linhas.map(l=>l.t2?{...l,t:l.t2}:l),barras);
  if(!b)return a;if(!a.blocos[0].cep&&b.blocos[0].cep)a.blocos[0].cep=b.blocos[0].cep;
  const x=a.blocos[0],y=b.blocos.find(z=>z.cep===x.cep)||b.blocos[0];x.outraRua=y.rua;if(x.n!==y.n){x.outroN=y.n;if(!x.n){x.n=y.n;if(!x.rua)x.rua=y.rua}x.duvida=x.duvida||'numero'}
  a.cod||=b.cod;a.empresa||=b.empresa;return a}
function entende(linhas,barras){
  if(linhas.length<3)return null;const f=fileiras(linhas),todo=f.map(x=>x.t).join('\n'),meio=/tik\s?tok|pedido\s?:/i.test(todo);
  const nums=[...barras.map(b=>b.replace(/\s/g,'')),...(todo.match(/(?<!\d)(?:888|999)\d{12}(?!\d)/g)||[])].filter(c=>/^[\w-]{8,30}$/.test(c)),cod=nums.find(c=>/^(888|999)\d{12}$/.test(c))||nums[0]||'';
  const empresa=empresaDe(todo+'\n'+cod),blocos=[],d=f.findIndex(x=>ehDest(x.t));
  if(d>=0){const D=f[d];let b=f.slice(d+1).filter(x=>x.x0<D.x0+(D.x1-D.x0)*.8&&x.x1>D.x0);const r=b.findIndex((x,i)=>i&&ehRem(x.t));if(r>0)b=b.slice(0,r);b=b.slice(0,9).map(x=>x.t);
    if(b[0]&&!/\d|,/.test(b[0])&&!TIPO.test(b[0]))b=b.slice(1); /* nome do cliente */
    const x=abreBloco(b,meio);if(x){if(meio)x.outra=abreBloco(b,false)?.rua;blocos.push(x)}}
  if(!blocos.some(b=>b.cep)){ /* sem a palavra "destinatário": tenta as linhas antes de cada CEP */
    f.forEach((x,i)=>{if(!CEP.test(arrumaCep(x.t)))return;let a=i;for(let k=i;k>=Math.max(0,i-5);k--){if(k<i&&(CEP.test(f[k].t)||ehRem(f[k].t)||ehDest(f[k].t)))break;if(TIPO.test(f[k].t))a=k}const y=abreBloco(f.slice(a,i+1).map(z=>z.t),meio);if(y?.cep&&!blocos.some(b=>b.cep===y.cep))blocos.push(y)})}
  return blocos.length?{empresa,cod,blocos}:null;
}
/* confere com o CEP dos Correios e com as casas do Censo.
   o: {cidade:"Amparo, SP", correio(cep) -> [{rua,bairro,cidade,uf}] ou null, procurar(rua,n,bairro) -> [{nome,bairro,at,prec,s}], parecido} */
export async function conferir(et,o){
  /* rápido: a rua e a casa existem no Censo e o CEP é desta cidade. Não precisa perguntar aos Correios */
  if(et.blocos.length===1&&!et.blocos[0].duvida){const b=et.blocos[0];if(b.rua&&b.n&&b.cep&&await o.cepDaqui?.(b.cep)){
    const l=(await o.procurar(b.rua,b.n,b.bairro)).filter(x=>x.s>=.93&&x.prec==='numero'),m=l.filter(x=>x.cep===b.cep),y=m.length===1?m[0]:l.length===1?l[0]:null;
    if(y&&(!y.cep||y.cep===b.cep||l.length===1&&o.parecido(b.bairro||y.bairro,y.bairro)>=.7)){const comp=[...b.comp];if(b.bairro&&/resid|condom|edif|pr[eé]dio|villag|bloco|torre/i.test(b.bairro)&&o.parecido(b.bairro,y.bairro)<.8)comp.unshift(b.bairro);
      return{addr:[y.nome,b.n,y.bairro].filter(Boolean).join(', '),comp:comp.join(', '),empresa:et.empresa,cod:et.cod,casa:true,onde:'numero',at:y.at,prec:'numero',duvida:'',certo:true}}}}
  const[minha]=o.cidade.split(',').map(s=>s.trim()),op=await Promise.all(et.blocos.slice(0,4).map(async b=>({b,c:b.cep?await o.correio(b.cep):null})));
  const{b,c}=op.find(x=>x.c?.[0]&&liso(x.c[0].cidade)===liso(minha))||op[0],x=c?.[0],fora=x&&liso(x.cidade)!==liso(minha);
  if(et.blocos.length>1&&!op.some(y=>y.c?.[0]&&liso(y.c[0].cidade)===liso(minha)))return null; /* não sei qual é o de quem recebe */
  let rua=b.rua,bairro=x?.bairro||'',ok=false,duvida=b.duvida;
  const nota=x?.rua&&b.rua?Math.max(o.parecido(b.rua,x.rua),...[b.outra,b.outraRua].filter(Boolean).map(r=>o.parecido(r,x.rua))):0,l=!fora&&b.rua?await o.procurar(b.rua,b.n,x?.bairro||b.bairro):[];
  if(nota>=.8){rua=x.rua;ok=true}
  else if(l[0]?.s>=.9){rua=l[0].nome;bairro=bairro||l[0].bairro;ok=!x?.rua;if(!ok){duvida='cep';bairro=l[0].bairro||b.bairro}}
  else if(!b.rua||b.semTipo){if(!x?.rua)return null;rua=x.rua;duvida='rua'}
  else duvida=x?.rua?'cep':'rua';
  if(!rua||so(rua).length<4)return null;
  const y=ok&&nota>=.8&&!fora?(await o.procurar(rua,b.n,bairro))[0]:l[0],casa=!!b.n&&y?.s>=.9&&y.prec==='numero'&&/^\d+$/.test(b.n);
  if(b.outroN&&!casa&&y?.s>=.9&&!fora){const z=(await o.procurar(rua,b.outroN,bairro))[0];if(z?.prec==='numero'&&z.s>=.9)b.n=b.outroN}
  if(!bairro)bairro=y?.bairro||b.bairro||'';
  const comp=[...b.comp];if(b.bairro&&/resid|condom|edif|pr[eé]dio|villag|bloco|torre/i.test(b.bairro)&&o.parecido(b.bairro,bairro)<.8)comp.unshift(b.bairro);
  if(!b.n)duvida='sem';
  return{addr:[rua,b.n,bairro,...(fora?[x.cidade,x.uf]:[])].filter(Boolean).join(', '),comp:comp.join(', '),empresa:et.empresa,cod:et.cod,casa,onde:casa?'numero':ok&&y?.s>=.82?y.prec:'',...(casa?{at:y.at,prec:'numero'}:{}),duvida:casa&&duvida==='numero'&&!b.outroN?'':duvida,certo:ok&&!!b.n&&casa};
}
