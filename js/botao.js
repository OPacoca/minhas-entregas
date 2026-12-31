/* Página que roda dentro do aplicativo do botão flutuante. O aplicativo tira a foto, lê as letras e chama window.tela();
   aqui a leitura vira corrida e vai para a caixa da conta. A foto não sai do celular. */
import*as Nv from'./nuvem.js';
import{lerGrupo,lerIfood,pareceIfood}from'./tela.js';
import{lerMensagem}from'./corridas.js';
const $=s=>document.querySelector(s),B=window.Botao,HIST='entregas.botao',FUNDO=location.search.includes('fundo');
const ler=()=>{try{return{vistos:[],ult:[],fila:[],...JSON.parse(localStorage.getItem(HIST))}}catch{return{vistos:[],ult:[],fila:[]}}},grava=x=>localStorage.setItem(HIST,JSON.stringify(x));
const liso=t=>String(t||'').normalize('NFD').replace(/[^a-z0-9]/gi,'').toLowerCase();
const diz=(t,tipo)=>B?B.aviso(t,tipo):console.log(tipo,t);
const hojeDe=hora=>{const d=new Date(),[h]=(hora||'').split(':').map(Number);if(h>d.getHours()+1)d.setDate(d.getDate()-1);return d.toLocaleDateString('sv')};
/* sem sinal na hora: guarda e manda depois */
async function esvazia(){const e=ler();while(e.fila.length){await Nv.caixa(e.fila[0]);e.fila.shift();grava(e)}}
async function manda(l){const e=ler();e.fila.push(...l);grava(e);await esvazia()}
const curto=x=>`${x.ret||'Sem retirada'} para ${x.ent||'sem destino'}`;

window.tela=async j=>{
  const x=typeof j==='string'?JSON.parse(j):j;
  try{
    if(!Nv.ligada())return diz('Entre na sua conta no aplicativo do botão.','nao');
    const i=new Image();i.src=x.foto;await i.decode();const c=document.createElement('canvas');c.width=x.w;c.height=x.h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0,x.w,x.h);const d=g.getImageData(0,0,x.w,x.h).data;
    const e=ler();e.leitura={em:Date.now(),w:x.w,h:x.h,linhas:x.linhas};
    let l=[],r=null;const fo=pareceIfood(x.linhas)?lerIfood(x):null;
    if(fo){const hora=new Date().toTimeString().slice(0,5);l=[{cat:'ifood',...fo,dia:hojeDe(''),hora:'',k:'ifood|'+hojeDe('')+'|'+hora.slice(0,4)+'|'+liso(fo.ret+fo.ent)}]}
    else{r=lerGrupo(x,(a,b)=>{const o=(b*x.w+a)*4;return[d[o],d[o+1],d[o+2]]});
      l=r.corridas.map(z=>{const m=lerMensagem((z.quem?`[${z.hora||'00:00'}, 01/01/2026] ${z.quem}: `:'')+z.txt);return{cat:'grupo',ret:m.ret,ent:m.ent,val:m.val,txt:z.txt.slice(0,300),hora:z.hora,dia:hojeDe(z.hora),k:hojeDe(z.hora)+'|'+z.hora+'|'+liso(z.txt)}})}
    const novas=l.filter(z=>!e.vistos.includes(z.k)&&(z.ret||z.ent)),ja=l.length-novas.length;
    if(!novas.length){grava(e);return diz(ja?ja===1?'Essa corrida já foi.':'Essas corridas já foram.':r?.semJoia?'Seu “Eu” ainda está sem joinha.':r?.eus?'Não achei a corrida acima do seu “Eu”.':'Não achei corrida nesta tela.',ja?'ja':'nao')}
    e.vistos=[...novas.map(z=>z.k),...e.vistos].slice(0,120);e.ult=[...novas.map(({k,...z})=>({...z,em:Date.now()})),...e.ult].slice(0,15);grava(e);
    let ok=true;try{await manda(novas.map(({k,...z})=>z))}catch(y){console.warn(y);ok=false}
    diz((novas.length>1?`${novas.length} corridas: `:'')+novas.map(curto).join('. ')+(ok?'':'. Sem internet, mando depois.'),'ok');
  }catch(y){console.warn(y);diz('Não consegui ler esta tela.','nao')}};

function mostra(){
  const on=Nv.ligada();$('#entrar').hidden=on;$('#dentro').hidden=!on;if(!on)return;
  $('#oi').textContent=`Conta: ${Nv.usuario()}.`;const e=ler();
  $('#ultimas').replaceChildren(...(e.ult.length?e.ult:[null]).map(x=>{const l=document.createElement('li');l.textContent=x?`${x.cat==='ifood'?'iFood':'Grupo'}${x.hora?', '+x.hora:''}: ${curto(x)}`:'Nenhuma ainda.';return l}));$('#mandar').hidden=!e.leitura}
$('#entrar').onsubmit=async e=>{e.preventDefault();const u=$('#u').value.trim(),s=$('#s').value,er=t=>$('#erro').textContent=t;if(!u||!s)return er('Preencha usuário e senha.');const b=$('#entrar button');b.disabled=true;er('');
  try{await Nv.entrar(u,await Nv.chave(u,s));$('#s').value='';mostra()}catch(x){er({senha:'Usuário ou senha não conferem.','sem-conta':'Essa conta não existe. Crie no Minhas Entregas.','sem-internet':'Sem internet.',espere:'Muitas tentativas. Espere 15 minutos.'}[x.cod]||'O servidor não respondeu. Tente de novo.')}b.disabled=false};
$('#liga').onclick=()=>B?B.ligar():alert('Abra pelo aplicativo do botão.');$('#desliga').onclick=()=>B?.desligar();
$('#sair').onclick=async()=>{B?.desligar();await Nv.sair();mostra()};
$('#mandar').onclick=async()=>{const t=ler().leitura.linhas.map(l=>[l.t,l.x,l.y,l.x2,l.y2].join('\t')).join('\n');try{await navigator.clipboard.writeText(t);alert('Leitura copiada. Tire os dados do cliente antes de mandar.')}catch{prompt('Copie o texto:',t)}};
mostra();addEventListener('storage',mostra);document.addEventListener('visibilitychange',()=>{if(!document.hidden)mostra()});
if(Nv.ligada())esvazia().catch(()=>{});addEventListener('online',()=>esvazia().catch(()=>{}));
B?.pronto?.(FUNDO);
