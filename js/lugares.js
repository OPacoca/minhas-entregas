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
