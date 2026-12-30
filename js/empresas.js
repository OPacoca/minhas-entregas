/* Empresas (Loggi, J&T...): cor, selo e troca por voz. */
const CONHECIDAS={
  loggi:{n:'Loggi',cor:'#00808f',app:'com.loggi.driverapp',fala:['log','logi','loggi','logui','logue','loguei','logy','loji','loje','logh'],solta:['logo','lodge','logic','logica','login','loja','lote','long']},
  jt:{n:'J&T',cor:'#c8102e',fala:['jt','jet','jit','jete','jotat','jotate','jotaet','jotaete','jeite','jotaeti','jti','gt','get','jeti','jeet','jntexpress','jtexpress'],solta:['jeito','jato','jota','git','get','dt','jotinha']},
  shopee:{n:'Shopee',cor:'#d9480f',fala:['shopee','shopi','shopping','chope','chopi','xopi','shop','shope'],solta:[]},
  tiktok:{n:'TikTok',cor:'#1a2433',fala:['tiktok','tictoc','tiquetoque','tiktoque','ticktock','tictac','tiquetaque'],solta:[]},
  mercadolivre:{n:'Mercado Livre',cor:'#7a5c00',fala:['mercadolivre','meli'],solta:['mercado']}
};
const RESERVA=['#7b2d8b','#2f6b2f','#8a4b12','#3a4a9f','#8c1c5a'];
const limpa=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const chave=n=>{const k=limpa(n);return Object.keys(CONHECIDAS).find(c=>k===c||(k.startsWith(c)&&k.length<c.length+12))||(k.startsWith('jet')&&k.length<5?'jt':null)};
export const conhecidas=Object.values(CONHECIDAS).map(c=>c.n);
export const temNome=n=>!!n&&n!=='Pacote';
export function cor(n,lista){const k=chave(n);if(k)return CONHECIDAS[k].cor;const i=lista.findIndex(x=>x.n===n);return RESERVA[(i<0?0:i)%RESERVA.length]}

const COMANDO=/^(usar|usa|use|uso|usando|mudar|muda|trocar|troca|agora|empresa|selecionar|seleciona|selecione|clicar|entrar)$/,LIGA=/^(para|pra|e|a|o|da|do|na|no|de|empresa|sistema|pacote|pacotes)$/;
/* "usar Loggi" -> {n:'Loggi', resto:''}; "J&T rua X 20" -> {n:'J&T', resto:'rua X 20'}; {erro} se mandou trocar e não entendi */
export function empresaDita(t,lista){
  const p=t.trim().split(/\s+/);let i=0,manda=false;
  if(COMANDO.test(limpa(p[0]||''))){manda=true;i=1;while(i<p.length-1&&LIGA.test(limpa(p[i])))i++}
  for(let k=Math.min(4,p.length-i);k>0;k--){
    const j=p.slice(i,i+k).map(limpa).join(''),resto=p.slice(i+k).join(' ').replace(/^[\s,.:-]+/,'');
    if(!j||(resto&&!/\d/.test(resto)))continue;
    const minha=lista.find(x=>limpa(x.n)===j);if(minha)return{n:minha.n,resto};
    for(const[c,v]of Object.entries(CONHECIDAS))if(v.fala.includes(j)||(manda&&!resto&&v.solta.includes(j)))return{n:lista.find(x=>chave(x.n)===c)?.n||v.n,resto};
  }
  return manda&&!/\d/.test(t)?{erro:p.slice(i).join(' ')}:null;
}

/* aplicativo da empresa. O navegador só abre direto o app que permite; senão cai na página dele na Play Store, que tem o botão Abrir */
export const appDe=x=>x?.app||CONHECIDAS[chave(x?.n||'')]?.app||'';
export const pacoteDoLink=t=>(t.match(/[?&]id=([A-Za-z][\w.]+)/)||t.trim().match(/^([A-Za-z]\w*(?:\.\w+)+)$/)||[])[1]||'';
export const linkDoApp=p=>`intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${p};end`;
