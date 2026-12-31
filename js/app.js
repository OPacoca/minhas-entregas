import{diaDeTrabalho,reais,virgula,numero,iso,dia,porExtenso,tempo,hora,quilometros,soma,periodo,semana,faixa,partes,codifica,decodifica,gasto,separaComplemento,soComplemento,base,porNumero,encaixar,etiqueta,medias}from'./contas.js';
import*as R from'./rotas.js';
import{mostrar,enquadrar,seguir,mostrarRadares,trocaModo,aoMudarModo,modoAtual}from'./mapa.js';
import{proxima,medir,projeta,rumoEm,rumoEntre,giro,metros}from'./navega.js';
import*as G from'./gravador.js';
import*as Rd from'./radares.js';
import{juntaDias,somaDias,rendimento,temAB}from'./financas.js';
import{escolherLugar,cepDe,correio}from'./busca.js';
import{localizar,lerLink,enderecoPerto}from'./lugares.js';
import{ruasDe,parecido,procurarRua}from'./ruas.js';
import{criarPC,ehPC}from'./pc.js';
import{abrirCamera,acertos}from'./camera.js';
import*as Nv from'./nuvem.js';
import{criarDelivery}from'./delivery.js';
import{cor,temNome,empresaDita,conhecidas,appDe,pacoteDoLink,linkDoApp}from'./empresas.js';

const CHAVE='entregas.v1',LOGIN=CHAVE+'.login',SESSAO=CHAVE+'.ate';
const $=s=>document.querySelector(s);
const ic=n=>`<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NOME={moto:'moto',carro:'carro'};

/* ---------- dados ---------- */
const PADRAO={radar:true,som:true,key:'',city:'Amparo, SP',home:'',homeAt:null,depot:'',depotAt:null,dep:true,back:false,val:0,tipo:'',valores:[],use:'moto',pick:'carro',stop:3,cut:15,pay1:20,pay2:5,payIfood:'3',payGrupo:'0',
  moto:{kml:35,fuel:'gasolina',price:6},carro:{kml:10,fuel:'gasolina',price:6}};
function carregar(d){
  d=d||{};const c=d.cfg||{};
  const s={cfg:{...PADRAO,...c,moto:{...PADRAO.moto,...c.moto},carro:{...PADRAO.carro,...c.carro}},items:d.items||[],days:d.days||[],run:d.run||null,pagos:d.pagos||{},lugares:d.lugares||{},turno:d.turno||null,turnos:d.turnos||[],precos:(d.precos||[]).filter(p=>p.b&&!p.a).map(p=>({b:p.b,v:p.v})),comercios:d.comercios||[],radares:d.radares||[],radaresFora:d.radaresFora||[],ultCat:d.ultCat||'',chegou:d.chegou||[],vistos:d.vistos||[]};
  if(!s.cfg.valores.length&&s.cfg.val>0)s.cfg.valores=[{n:'Pacote',v:s.cfg.val}];
  /* dados da primeira versão */
  s.days=s.days.map(x=>/^\d\d\/\d\d\/\d{4}$/.test(x.date)?{...x,date:x.date.split('/').reverse().join('-')}:x);
  if(s.turno)s.turno.veh='moto'; /* Delivery é só de moto */
  if(s.run&&!s.run.ordem)s.run=null;
  if(s.run)s.items.forEach((i,k)=>{if(!i.num&&(i.st!=='pend'||s.run.ordem.includes(i.id)))i.num=String(k+1)});
  return s;
}
let S;try{S=carregar(JSON.parse(localStorage.getItem(CHAVE)))}catch{S=carregar()}
const salvar=()=>{try{localStorage.setItem(CHAVE,JSON.stringify(S));Nv.mexeu()}catch{
  /* sem espaço: solta o desenho das rotas mais antigas, os valores ficam */
  const velho=[...S.days].reverse().find(d=>d.rotas?.some(r=>r.linha.length));if(velho){velho.rotas.forEach(r=>r.linha=[]);return salvar()}
  const vt=[...S.turnos].reverse().find(t=>t.linha);if(vt){vt.linha='';return salvar()}
  aviso('O celular não deixou salvar. Libere espaço e tente de novo.')}};
const item=id=>S.items.find(i=>String(i.id)===String(id));
const pendentes=()=>S.items.filter(i=>i.st==='pend');
const porKm=v=>{const x=S.cfg[v];return x&&x.kml>0?x.price/x.kml:0};
const comCidade=a=>{const c=S.cfg.city.split(',')[0].trim().toLowerCase();return !c||a.toLowerCase().includes(c)?a:a+', '+S.cfg.city};

/* ---------- avisos e folhas ---------- */
let tAviso;function aviso(t){const e=$('#toast');e.textContent=t;
  /* por cima de qualquer ficha aberta */
  try{e.popover='manual';if(e.matches(':popover-open'))e.hidePopover();e.showPopover()}catch{}
  e.classList.add('on');clearTimeout(tAviso);tAviso=setTimeout(()=>e.classList.remove('on'),4500)}
const espera=t=>{$('#espera').classList.toggle('on',!!t);if(t)$('#espera-txt').textContent=t};
const folha=$('#folha');
function abrirFolha(html){folha.innerHTML=html;mascara(folha);const h=folha.querySelector('h2');h.tabIndex=-1;h.autofocus=true;folha.showModal();folha.scrollTop=0}
folha.onclick=e=>{if(e.target===folha)folha.close()};
function perguntar(titulo,texto,sim,perigo,nao='Voltar'){return new Promise(res=>{
  abrirFolha(`<h2>${titulo}</h2><p>${texto}</p><div class="passos"><button class="bt ${perigo?'perigo':'faixa'}" value="s">${sim}</button><button class="bt" value="n">${nao}</button></div>`);
  let r=false;folha.querySelectorAll('button').forEach(b=>b.onclick=()=>{r=b.value==='s';folha.close()});
  /* o aviso de fechamento da folha anterior pode chegar com esta já aberta: ignora */
  const fim=()=>{if(folha.open)return;folha.removeEventListener('close',fim);res(r)};folha.addEventListener('close',fim)})}
/* valor em reais: digita só os números, a vírgula entra sozinha */
function mascara(raiz){raiz.querySelectorAll('[data-reais]').forEach(e=>{e.placeholder='0,00';e.oninput=()=>{const d=e.value.replace(/\D/g,'').slice(0,7);e.value=d?virgula(d/100):''}})}

/* ---------- navegação ---------- */
let pagina='';
/* o botão voltar do celular leva para Pacotes, em vez de sair do app */
addEventListener('popstate',e=>ir(e.state?.pg||'pacotes',true));
function ir(p,voltou){
  /* no computador as duas telas ficam juntas, sem histórico nem edição */
  if(ehPC){pagina=p==='dia'?'dia':'ganhos';telaGanhos();if(p==='dia'){pc.abaDia();telaDia()}return}
  if(pagina==='ajustes'&&p!=='ajustes')lerAjustes();
  if(!voltou&&p!==pagina){const f=history.state?.f||0;
    if(p==='pacotes'){if(f)return history.go(-f)}
    else if((p==='ganhos'&&pagina==='dia')||(p==='rota'&&pagina==='separar'))return history.back();
    else if(p==='dia'||p==='separar'||!f)history.pushState({pg:p,f:f+1},'');
    else history.replaceState({pg:p,f},'')}
  pagina=p;document.querySelectorAll('.pg').forEach(e=>e.classList.toggle('on',e.id==='pg-'+p));
  document.querySelectorAll('.barra button').forEach(b=>b.dataset.pg===(p==='dia'?'ganhos':p==='separar'||p==='rota'?'pacotes':p)?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(p!=='pacotes')pararDitado();
  if(p!=='separar'&&ouveSep){ouveSep=false;vozSep?.stop()}
  if(p==='ajustes')preencher();
  desenhar();scrollTo(0,0);
}
function desenhar(){({pacotes:telaPacotes,rota:telaRota,ganhos:telaGanhos,delivery:()=>D.tela(),dia:telaDia,separar:telaSeparar})[pagina]?.()}

/* ---------- pacotes ---------- */
function novo(texto,at,fixo,prec,mais){
  texto=texto.trim().replace(/[.]$/,'');if(!texto)return;
  let comp=mais?.comp||'';if(!mais){const q=separaComplemento(texto);texto=q.texto;comp=q.comp;if(!texto)return}
  texto=texto[0].toUpperCase()+texto.slice(1);
  S.items.push({id:Date.now()+'-'+Math.random().toString(36).slice(2,7),addr:texto,val:mais?.val??S.cfg.val,tipo:mais?mais.tipo||'':S.cfg.tipo,...(comp?{comp}:{}),...(mais?.cod?{cod:mais.cod}:{}),st:'pend',...(at?{at,exato:true,...(fixo?{fixo:true}:{}),prec:prec||'rua'}:{})});
  if(S.run)S.run.velha=true;
  salvar();
}
const legenda=i=>i.st==='done'?'Entregue':i.st==='fail'?'Não entregue':i.at===null?'Não achei no mapa. Toque para corrigir':i.at&&i.cidade?'O mapa só achou a cidade. Toque para corrigir':i.at&&i.duvida?(i.soBairro?`Só achei o bairro, ${esc(i.duvida)}. Toque para acertar`:`Confira: no mapa é ${esc(i.duvida)}`):i.at&&!i.fixo&&i.prec==='rua'?'Só a rua. Não achei esse número':i.at&&!i.fixo&&i.prec==='perto'?'Aproximado pelos números vizinhos':'';
const certeza=i=>i.fixo?'Ponto marcado por você':i.prec==='numero'?'Casa localizada':'';
/* selo da empresa, para saber em qual aplicativo dar baixa */
const selo=n=>temNome(n)?`<span class="empresa" style="--c:${cor(n,S.cfg.valores)}">${esc(n)}</span>`:'';
const porEmpresa=l=>{const m=new Map();for(const i of l)if(temNome(i.tipo??i.t)){const k=i.tipo??i.t,x=m.get(k)||{n:0,v:0};x.n++;x.v+=i.val??i.v;m.set(k,x)}return[...m]};
const rotulo=x=>`${esc(x.n)}${x.v?` <b>${reais(x.v)}</b>`:''}`;
/* assim que o endereço entra na lista, já procura a casa (lista de ruas guardada no celular, sem gastar o mapa) */
const vistos=new Map();let vendo=false;
async function verCasas(){
  if(vendo||ehPC)return;vendo=true;let mudou=false;
  try{for(let i;(i=pendentes().find(i=>i.at===undefined&&vistos.get(i.id)!==i.addr));){
      const a=i.addr;vistos.set(i.id,a);const g=await localizar(a,{cidade:S.cfg.city,temChave:false}).catch(()=>null);
      if(item(i.id)!==i||i.addr!==a||i.at!==undefined)continue;mudou=true;
      if(g&&!g.soBairro&&!g.duvida)Object.assign(i,{achou:'',exato:false,cidade:false,duvida:'',soBairro:false},g);
      if(pagina==='pacotes'&&!document.querySelector('dialog[open]')){salvar();telaPacotes()}}
  }finally{vendo=false;if(mudou){salvar();if(pagina==='pacotes'&&!document.querySelector('dialog[open]'))telaPacotes()}}}
const procurando=i=>i.st!=='pend'||i.at!==undefined?'':vistos.get(i.id)===i.addr&&!vendo?'Ainda não achei. Procuro no mapa ao abrir a rota':'Procurando a casa';
function linhaParada(i,n,extra=''){
  const p=partes(i.addr),l=legenda(i),alerta=i.st==='pend'&&l;
  const bola=`<span class="num ${i.st==='done'?'ok':i.st==='fail'?'nao':i.num?extra:'cinza'}">${i.num?etiqueta(i):S.run?'novo':n}</span>`;
  return`<li class="${i.st==='pend'?'':'feita'}">${bola}<button class="par" data-act="abrir" data-id="${i.id}"><span><span class="rua">${esc(p.rua)}${p.n?', '+esc(p.n):''}</span>${selo(i.tipo)}${i.comp?`<small class="comp">${esc(i.comp)}</small>`:''}${p.bairro?`<small>${esc(p.bairro)}</small>`:''}${l?`<small class="${alerta?'aviso':''}">${l}</small>`:i.st==='pend'&&certeza(i)?`<small class="verde">${certeza(i)}</small>`:pagina==='pacotes'&&procurando(i)?`<small>${procurando(i)}</small>`:''}</span><span class="lado">${i.prev&&i.st==='pend'&&pagina==='rota'?`${hora(i.prev)}<small>${reais(i.val)}</small>`:reais(i.val)}</span></button></li>`;
}
let ouvindo=false,ouvido='',convite=null;
const recadoConta=()=>Nv.ligada()?Nv.fora()?`<div class="recado">Tem uma rota aberta no seu outro celular.<button class="link" data-act="assumir">Continuar neste celular</button></div>`:''
  :`<div class="recado">${Nv.usuario()?'Sua conta saiu da internet neste celular. Entre de novo para continuar guardando.':'Agora a conta é a mesma no celular e no computador. Entre com o usuário e a senha que você já usa.'}<button class="link" data-act="conta">Entrar na conta</button></div>`;
/* dentro de Pacotes: a lista de hoje e a rota */
const caminhos=at=>`<div class="troca caminhos" role="group" aria-label="Pacotes">${[['pacotes','pacote','Lista'],['rota','mapa','Rota']].map(([p,i,t])=>`<button data-pg="${p}" aria-pressed="${p===at}">${ic(i)}${t}</button>`).join('')}</div>`;
function telaPacotes(){
  const n=S.items.length,pend=pendentes().length,el=$('#pg-pacotes');el.classList.toggle('tem',pend>0);
  const falta=!S.cfg.key?'Falta a chave do mapa. Sem ela o app não calcula rota nem tempo.':S.cfg.dep&&!(S.cfg.home&&S.cfg.depot)?'Falta o endereço de casa e do depósito para descontar o combustível da busca.':'';
  el.innerHTML=`
    <div class="topo"><div><h1>Pacotes</h1><p class="apoio">${new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</p></div>
      ${n?`<div><div class="soma">${reais(soma(S.items.filter(i=>i.st!=='fail'),i=>i.val))}</div><p class="apoio" style="text-align:right">${n} ${n===1?'pacote':'pacotes'}</p></div>`:''}</div>
    ${caminhos('pacotes')}${recadoConta()}
    ${falta?`<div class="recado">${falta}<button class="link" data-act="ajustes">Abrir ajustes</button></div>`:''}
    ${!falta&&convite&&!S.semConvite?`<div class="recado">Instale o app para abrir direto pela tela inicial, sem a barra do Chrome.<div class="dupla"><button class="link" data-act="instalar">Instalar</button><button class="link" data-act="depois">Agora não</button></div></div>`:''}
    ${porEmpresa(S.items).length>1?`<p class="contagem">${porEmpresa(S.items).map(([k,x])=>`<span>${selo(k)} ${x.n}</span>`).join('')}</p>`:''}
    <div class="ditado ${ouvindo?'ouvindo':''}">
      <p class="fala ${ouvido?'':'vazia'}" id="fala">${ouvido?esc(ouvido):ouvindo?(temNome(S.cfg.tipo)?`Pode falar os endereços da ${esc(S.cfg.tipo)}. Para trocar, diga “usar” e o nome da empresa.`:'Pode falar. Um endereço por vez.'):'Tire a foto da etiqueta, ou fale o endereço: rua, número, bairro e, se tiver, apartamento ou fundos.'}</p>
      ${ouvindo?'':`<button class="bt faixa bipar" data-act="bipar">${ic('camera')}Foto da etiqueta</button>`}
      <div class="acoes"><button class="bt ${ouvindo?'faixa':'liso'}" data-act="ditar">${ouvindo?ic('parar')+'Parar':ic('mic')+'Ditar endereços'}</button><button class="bt liso" data-act="digitar" aria-label="Digitar endereço">${ic('teclado')}</button></div>
      ${S.cfg.valores.length>1?`<div class="valor-lista"><span>Próximos pacotes são da</span><div class="chips">${S.cfg.valores.map((x,k)=>`<button data-act="usar-valor" data-k="${k}" style="--c:${cor(x.n,S.cfg.valores)}" aria-pressed="${x.n===S.cfg.tipo}">${rotulo(x)}</button>`).join('')}</div></div>`:`<button class="valor" data-act="valor"><span>Recebo por pacote</span><b>${reais(S.cfg.val)}</b></button>`}
    </div>
    ${n?`<ol class="paradas">${S.items.map((i,k)=>linhaParada(i,k+1)).join('')}</ol>${n>1&&!S.run?.saiu?'<button class="link vermelho" data-act="limpar-lista">Apagar todos os pacotes</button>':''}`:''}
    ${pend?`<div class="fixo"><button class="bt azul" data-act="ver-rota">${ic('rota')}Ver rota com ${pend} ${pend===1?'entrega':'entregas'}</button></div>`:''}`;
  verCasas();
}
function usarEmpresa(n){let x=S.cfg.valores.find(x=>x.n===n);const nova=!x;
  if(nova){x={n,v:S.cfg.val};if(S.cfg.valores.length===1&&S.cfg.valores[0].n==='Pacote')S.cfg.valores=[];S.cfg.valores.push(x)}
  S.cfg.val=x.v;S.cfg.tipo=x.n;salvar();aviso(nova?`${n} criada com ${reais(x.v)} por pacote. Confira o valor em Ajustes.`:`Agora: pacotes da ${n}.`)}
const Voz=window.SpeechRecognition||window.webkitSpeechRecognition;let voz;
function escutar(){
  let pegou=false;voz=new Voz();voz.lang='pt-BR';voz.interimResults=true;
  voz.onresult=e=>{const r=e.results[e.results.length-1];ouvido=r[0].transcript;const f=$('#fala');if(f){f.textContent=ouvido;f.classList.remove('vazia')}
    if(r.isFinal&&!pegou&&ouvido.trim()){pegou=true;const cep=cepDe(ouvido);if(cep){pararDitado();return novaBusca(cep)}
      const em=empresaDita(ouvido,S.cfg.valores);
      if(em){navigator.vibrate?.(em.erro?300:[60,60,60]);if(em.erro!==undefined)aviso(`Não conheço a empresa “${em.erro}”. Cadastre em Ajustes ou toque no botão dela.`);else{usarEmpresa(em.n);if(em.resto)novo(em.resto)}ouvido='';return telaPacotes()}
      const so=soComplemento(ouvido),ult=S.items.findLast(i=>i.st==='pend');
      if(so&&ult){ult.comp=[ult.comp,so].filter(Boolean).join(', ');salvar();aviso('Complemento colocado na última entrega: '+so)}else novo(ouvido);navigator.vibrate?.(80);telaPacotes()}};
  voz.onerror=e=>{const m={'not-allowed':'Libere o microfone para este site nas permissões do Chrome.','service-not-allowed':'O ditado está bloqueado neste navegador. Use o Chrome.','audio-capture':'Não encontrei o microfone.',network:'O ditado precisa de internet.'}[e.error];if(m){ouvindo=false;aviso(m)}};
  voz.onend=()=>{if(ouvindo)setTimeout(()=>ouvindo&&escutar(),250);else{ouvido='';if(pagina==='pacotes')telaPacotes()}};
  try{voz.start()}catch{ouvindo=false}
}
/* câmera das etiquetas */
function bipar(){
  const base=ruasDe(S.cfg.city).catch(()=>null),jaJa=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
  const doTipo=n=>S.cfg.valores.find(x=>x.n===n)||(empresaDita('usar '+n,S.cfg.valores)?.n&&S.cfg.valores.find(x=>x.n===empresaDita('usar '+n,S.cfg.valores).n));
  let avisar='';
  abrirCamera({cidade:S.cfg.city,correio:c=>jaJa(correio(c).then(l=>l.length?l:null).catch(()=>null),2500),
    cepDaqui:async c=>{const m=await jaJa(base,600);if(!m)return false;m.ceps??=new Set(m.ruas.map(r=>String(r.cep||'').replace(/\D/g,'')));return m.ceps.has(c)},
    procurar:async(rua,n,b)=>{const m=await jaJa(base,1500);return m?procurarRua(m,rua,n,b).slice(0,3):[]},
    empresas:()=>[...new Set([...S.cfg.valores.map(x=>x.n).filter(temNome),'J&T','Loggi'].map(n=>doTipo(n)?.n||n))].map(n=>({n,cor:cor(n,S.cfg.valores)})),
    atual:()=>S.cfg.tipo,cor:n=>temNome(n)?cor(n,S.cfg.valores):'#2c3a4e',itens:()=>S.items,
    iguais:x=>pendentes().filter(i=>mesmaCasa(i,x)).length,
    poe(x){let v=doTipo(x.tipo);if(!v&&temNome(x.tipo)){v={n:x.tipo,v:S.cfg.val};if(S.cfg.valores.length===1&&S.cfg.valores[0].n==='Pacote')S.cfg.valores=[];S.cfg.valores.push(v);avisar=`${v.n} criada com ${reais(v.v)} por pacote. Confira o valor em Ajustes.`}
      novo(x.addr,x.at,false,x.prec,{comp:x.comp,val:v?.v??S.cfg.val,tipo:v?.n||x.tipo||S.cfg.tipo,cod:x.cod})},
    fim(n){desenhar();if(avisar)aviso(avisar);else if(n)aviso(`${n} ${n===1?'pacote colocado':'pacotes colocados'} na lista. ${acertos()}`.trim())}});
}
function pararDitado(){if(ouvindo){ouvindo=false;ouvido='';voz?.stop()}}

function folhaEndereco(i){
  abrirFolha(`<h2>${i?'Entrega'+(i.num?' '+etiqueta(i):''):'Nova entrega'}</h2><form>
    ${i&&i.achou&&i.duvida&&i.st==='pend'?`<p class="apoio">O mapa achou: ${esc(i.achou)}</p>`:''}
    <label class="campo"><span>Endereço</span><input id="e-addr" value="${esc(i?.addr||'')}" placeholder="Rua, número, bairro" autocomplete="off"></label>
    <label class="campo"><span>Complemento</span><input id="e-comp" value="${esc(i?.comp||'')}" placeholder="Apartamento, bloco, fundos, referência" autocomplete="off"></label>
    ${campoValor(i?i.val:S.cfg.val,i?i.tipo:S.cfg.tipo)}
    ${i&&i.st==='pend'&&S.run?.bags>1&&i.num?`<div class="campo"><span>Vai em qual bag?</span><div class="troca">${Array.from({length:S.run.bags},(_,k)=>k+1).filter(k=>k>=bagAgora()).map(k=>`<button type="button" data-bag="${k}" aria-pressed="${k===bagDe(i)}">Bag ${k}</button>`).join('')}</div></div>`:''}
    ${i&&i.st==='pend'?`<button type="button" class="bt" data-f="mapa" style="margin-bottom:20px">${ic('pino')}${i.fixo?'Mudar o ponto no mapa':'Achar no mapa'}</button>`:''}
    <div class="passos"><button class="bt faixa">${i?'Salvar entrega':'Adicionar entrega'}</button>
    ${i&&i.st!=='pend'?'<button type="button" class="bt" data-f="volta">Voltar para pendente</button>':''}
    ${i&&i.st==='pend'&&S.run?.saiu?'<button type="button" class="bt" data-f="agora">Fazer esta agora</button>':''}
    ${i?'<button type="button" class="bt perigo" data-f="apaga">Apagar entrega</button>':''}</div></form>`);
  folha.querySelector('form').onsubmit=e=>{e.preventDefault();const q=separaComplemento($('#e-addr').value.trim()),a=q.texto,v=leValor(folha);if(!a)return $('#e-addr').focus();
    if(i){if(a!==i.addr){i.addr=a;delete i.at;delete i.achou;delete i.prev;delete i.fixo;delete i.prec;delete i.duvida;if(S.run)S.run.velha=true}i.val=v.val;i.tipo=v.tipo;i.comp=[$('#e-comp').value.trim(),q.comp].filter(Boolean).join(', ')}
    salvar();folha.close();desenhar()};
  folha.querySelectorAll('[data-bag]').forEach(b=>b.onclick=()=>{const k=+b.dataset.bag,l=destaCasa(i,pendentes());if(k===bagDe(i))return;folha.close();l.forEach(x=>x.vg=k);salvar();calcular(S.run.numerado||S.run.saiu?'ordem':'bags')});
  folha.querySelectorAll('[data-f]').forEach(b=>b.onclick=async()=>{const f=b.dataset.f,txt=$('#e-addr').value.trim();folha.close();
    if(f==='mapa'){const l=await lugarNoMapa('Achar esta entrega',txt||i.addr,txt===i.addr&&i.at&&!i.cidade&&!i.soBairro?i.at:null,true,i.fixo,i.prec,i);if(!l)return;i.addr=l.texto;i.comp=l.comp;i.val=l.val;i.tipo=l.tipo;for(const k of['prev','achou','fixo','at','duvida','soBairro','prec'])delete i[k];if(l.at)Object.assign(i,{at:l.at,exato:true,cidade:false,fixo:l.fixo,prec:l.prec});if(S.run)S.run.velha=true}
    if(f==='apaga'){S.items.splice(S.items.indexOf(i),1);if(S.run)S.run.velha=true}
    if(f==='volta'){i.st='pend';delete i.em}
    if(f==='agora'){S.items.splice(S.items.indexOf(i),1);const k=S.items.findIndex(x=>x.st==='pend');S.items.splice(k<0?S.items.length:k,0,i);if(S.run.bags>1)i.vg=bagAgora();salvar();return calcular(true)}
    salvar();desenhar()});
}
/* valor do pacote: botões com os valores de Ajustes, ou digita outro */
const campoValor=(val,tipo)=>{const l=S.cfg.valores,k=tipo?l.findIndex(x=>x.n===tipo):l.findIndex(x=>x.v===val),igual=k>=0&&l[k].v===val;
  return`<div class="campo"><span>${l.some(x=>temNome(x.n))?'Empresa':'Valor do pacote'}</span>${l.length?`<div class="chips">${l.map((x,i)=>`<button type="button" data-act="por-valor" data-k="${i}" style="--c:${cor(x.n,l)}" aria-pressed="${i===k}">${rotulo(x)}</button>`).join('')}</div>${igual?'<button type="button" class="link" data-act="outro-valor">Este pacote paga outro valor</button>':''}`:''}<input inputmode="numeric" enterkeyhint="done" data-reais data-valor data-tipo="${esc(tipo||l[k]?.n||'')}" value="${virgula(val)}" aria-label="Valor deste pacote" ${igual?'hidden':''}></div>`};
const leValor=raiz=>{const e=raiz.querySelector('[data-valor]');return{val:numero(e.value),tipo:e.dataset.tipo}};
function folhaValor(){
  abrirFolha(`<h2>Quanto recebo por pacote</h2><form><label class="campo"><span>Valor</span><input id="v-val" inputmode="numeric" data-reais value="${S.cfg.val?virgula(S.cfg.val):''}"><small>Vale para os próximos. Paga valores diferentes? Cadastre todos em Ajustes.</small></label>
    <div class="passos"><button class="bt faixa">Usar nos próximos</button>${pendentes().length?`<button class="bt" value="todos">Usar também nos ${pendentes().length} da lista</button>`:''}</div></form>`);
  folha.querySelector('form').onsubmit=e=>{e.preventDefault();const v=numero($('#v-val').value),c=S.cfg;c.val=v;if(c.valores.length)c.valores[0].v=v;else if(v)c.valores=[{n:'Pacote',v}];c.tipo=c.valores[0]?.n||'';if(e.submitter?.value==='todos')pendentes().forEach(i=>{i.val=v;i.tipo=c.tipo});salvar();folha.close();desenhar()};
  $('#v-val').select();
}

/* ---------- rota ----------
   run: {data, saiu, veh, pick, ordem:[ids], trechos:{id:{km,seg,pts}}, volta, ini, casa, aprox, semMapa, kmAntes, custoAntes, linhasAntes, inicio, gps:{km,est,pts,ult}, depKm, velha} */
const gps=(idade=20000)=>new Promise(ok=>{if(!navigator.geolocation)return ok(null);navigator.geolocation.getCurrentPosition(p=>ok([p.coords.longitude,p.coords.latitude]),()=>ok(null),{enableHighAccuracy:true,timeout:15000,maximumAge:idade})});
async function lugar(endereco,perto,at){
  if(at)return at;if(!endereco)return null;const k=comCidade(endereco);
  if(!S.lugares[k]){const g=await localizar(endereco,{cidade:S.cfg.city,perto,temChave:!!S.cfg.key});if(!g||g.soBairro)return null;S.lugares[k]=g.at}
  return S.lugares[k];
}
/* o que já rodou no plano atual, antes de refazer a rota */
/* bags: a rota em viagens. i.vg é a bag do pacote, r.voltas[k] o caminho de volta para casa depois da bag k */
const CASA=300; /* segundos em casa para trocar de bag */
const bagDe=i=>i.vg||1,bagAgora=()=>S.run?.bagAt||1;
const voltasFeitas=r=>Object.entries(r.voltas||{}).filter(([k])=>+k<(r.bagAt||1)).map(x=>x[1]);
const voltasFalta=r=>Object.entries(r.voltas||{}).filter(([k])=>+k>=(r.bagAt||1)&&pendentes().some(i=>bagDe(i)>+k)).map(x=>x[1]);
/* o que ainda sai nesta viagem */
const daVez=()=>S.run?.bags>1?pendentes().filter(i=>bagDe(i)<=bagAgora()):pendentes();
function rodado(r){
  if(!r)return{km:0,custo:0};
  const feitas=r.ordem.filter(id=>{const i=item(id);return i&&i.st!=='pend'});
  const km=soma(feitas,id=>r.trechos[id]?.km||0)+(r.saiu&&!pendentes().length&&r.volta?r.volta.km:0)+soma(voltasFeitas(r),t=>t.km);
  const plano=r.kmAntes+km;
  if(r.gps?.km>0){
    let real=r.gps.km;
    /* terminou longe de casa e a volta entra na conta: soma o que falta */
    if(r.saiu&&!pendentes().length&&r.volta&&r.casa){const f=R.reta(r.gps.ult.at,r.casa);if(f>.3)real+=Math.min(r.volta.km,f*1.35)}
    return{km:real,custo:real*porKm(r.veh),plano,est:r.gps.est,real:true};
  }
  return{km:plano,custo:r.custoAntes+km*porKm(r.veh),plano};
}
const linhasFeitas=r=>[...(r.linhasAntes||[]),...r.ordem.filter(id=>{const i=item(id);return i&&i.st!=='pend'&&r.trechos[id]?.pts}).map(id=>codifica(r.trechos[id].pts)),...voltasFeitas(r).map(t=>codifica(t.pts)),...(r.saiu&&!pendentes().length&&r.volta?.pts?[codifica(r.volta.pts)]:[])];
/* mesma casa: mesmo número na mesma rua, ainda que o apartamento seja outro ou um deles não tenha sido achado no mapa */
const nomeRua=i=>i.achou&&!i.soBairro&&!i.cidade?i.achou.split(',')[0]:partes(i.addr).rua;
function mesmaCasa(a,b){const p=partes(a.addr),q=partes(b.addr),d=a.at&&b.at?R.reta(a.at,b.at):null;if(liso(p.n)!==liso(q.n))return false;
  if(!p.n)return liso(a.addr)===liso(b.addr)||(d!==null&&d<.01&&!a.soBairro&&!b.soBairro&&!!a.fixo&&!!b.fixo);
  if(!(parecido(nomeRua(a),nomeRua(b))>=.9||parecido(p.rua,q.rua)>=.9||(d!==null&&d<.012)))return false;
  if(d===null||d<.15||a.soBairro||b.soBairro||a.cidade||b.cidade)return true;
  return!p.bairro||!q.bairro||parecido(p.bairro,q.bairro)>=.6}
/* junta os pacotes da mesma casa e passa para todos o ponto de quem foi mais bem localizado */
const certezaPonto=i=>!i.at||i.cidade?0:i.fixo?5:({numero:4,perto:3,rua:2,bairro:1})[i.prec]??(i.soBairro?1:2);
function unirCasas(l){const g=[];
  for(const i of l){const x=g.find(c=>c.some(y=>mesmaCasa(y,i)));x?x.push(i):g.push([i])}
  for(const c of g)if(c.length>1){const m=c.reduce((a,b)=>certezaPonto(b)>certezaPonto(a)?b:a);if(!certezaPonto(m))continue;
    for(const i of c)if(i!==m)for(const k of['at','achou','exato','cidade','duvida','soBairro','prec','fixo'])m[k]===undefined?delete i[k]:i[k]=m[k]}
  g.forEach(c=>c.sort((a,b)=>parseInt(a.id)-parseInt(b.id)));return g}
/* dá número a quem não tem; pacotes da mesma casa dividem o número e ganham 1, 2, 3 em cima */
function numerar(){
  let u=Math.max(0,...S.items.map(i=>base(i.num)));const l=pendentes();
  for(const i of l){if(i.num)continue;const g=l.filter(x=>x.num&&mesmaCasa(x,i));if(g.length)juntar1(i,g);else i.num=String(++u)}
}
function juntar1(i,g){i.num=g[0].num;if(g.length===1&&!g[0].sub)g[0].sub=1;i.sub=Math.max(...g.map(x=>x.sub||1))+1}
/* novos numa fila já numerada: na mesma casa entram junto, os outros como 5A */
function encaixarNovos(fila,novos){let l=[...fila];
  for(const x of novos){const g=l.filter(y=>mesmaCasa(x,y));if(g.length){juntar1(x,g);l.splice(l.indexOf(g.at(-1))+1,0,x)}else l=encaixar(l,[x],R.reta)}
  return l}
const daCasa=i=>S.items.filter(x=>x.num===i.num);
/* número grande, com a posição na casa em cima */
const etq=i=>`<b class="etq">${etiqueta(i)}${i.sub?`<small>${i.sub} de ${daCasa(i).length}</small>`:''}</b>`;
/* caminho inteiro, passando em casa quando muda de bag */
async function caminhar({ini,casa},ordem,fim){
  const pts=[ini],de=[];ordem.forEach((i,k)=>{const a=ordem[k-1];if(a&&bagDe(a)!==bagDe(i)&&casa){pts.push(casa);de.push(t=>x.voltas[bagDe(a)]=t)}pts.push(i.at);de.push(t=>x.trechos[i.id]=t)});
  const x={trechos:{},voltas:{},volta:null,aprox:false};if(fim){pts.push(fim);de.push(t=>x.volta=t)}
  const c=await R.caminho(pts);de.forEach((f,k)=>f(c.trechos[k]));x.aprox=c.aprox;return x}
/* compara: tudo de uma vez, 2 ou 3 bags */
async function verBags(){
  const r=S.run,pend=pendentes(),bons=pend.filter(i=>r.trechos[i.id]);
  if(!r.casa){aviso('Preencha o endereço da sua casa em Ajustes. É para lá que você volta entre uma bag e outra.');return}
  const casas=[];for(const i of bons){const g=casas.find(c=>c[0].num&&c[0].num===i.num&&bagDe(c[0])===bagDe(i));g?g.push(i):casas.push([i])}
  if(casas.length<2)return aviso('Só tem uma parada. Não dá para dividir.');
  const fim=S.cfg.back?r.casa:null,planos={},max=Math.min(3,casas.length);R.usarChave(S.cfg.key);
  try{for(let n=1;n<=max;n++){
      const atual=(r.bags||1)===n;espera(n===1?'Vendo a viagem única':`Dividindo em ${n} bags`);
      let l;if(atual)l=bons.map(i=>[i,bagDe(i)]);
      else l=(await R.dividir(r.ini,r.casa,casas.map(c=>({at:c[0].at,q:c.length,c})),n,fim)).flatMap((b,k)=>b.flatMap(x=>x.c.map(i=>[i,k+1])));
      let x={trechos:r.trechos,voltas:r.voltas||{},volta:r.volta,aprox:r.aprox};
      if(!atual){const antes=l.map(([i])=>i.vg);l.forEach(([i,k])=>i.vg=k);try{x=await caminhar(r,l.map(y=>y[0]),fim)}finally{l.forEach(([i],k)=>{if(antes[k])i.vg=antes[k];else delete i.vg})}}
      const t=[...l.map(([i])=>x.trechos[i.id]),...Object.values(x.voltas),...(x.volta?[x.volta]:[])];
      planos[n]={...x,ordem:l.map(([i,k])=>[i.id,k]),km:soma(t,y=>y.km),seg:soma(t,y=>y.seg)+casas.length*S.cfg.stop*60+(n-1)*CASA}}
    if(S.run===r){r.planos=planos;salvar();telaRota()}
  }catch(e){console.warn(e);aviso(e.message)}finally{espera()}}
async function usarPlano(n,veh){
  const r=S.run,p=r.planos?.[n];if(!p)return;
  if((r.bags||1)!==n){
    if(r.numerado&&!await perguntar('Os números mudam','Você já numerou os pacotes. Nesta divisão a ordem é outra e os números são novos.','Mudar mesmo assim'))return;
    const pend=pendentes(),resto=pend.filter(i=>!p.ordem.some(([id])=>id===i.id)),l=p.ordem.map(([id,k])=>{const i=item(id);if(n>1)i.vg=k;else delete i.vg;return i});
    resto.forEach(i=>{if(n>1)i.vg=n;else delete i.vg});S.items=[...S.items.filter(i=>i.st!=='pend'),...l,...resto];
    [...l,...resto].forEach(i=>{delete i.num;delete i.sub;delete i.marc;delete i.bag});r.numerado=false;
    Object.assign(r,{trechos:p.trechos,voltas:p.voltas,volta:p.volta,aprox:p.aprox,bags:n,bagAt:1});numerar();r.ordem=pendentes().map(i=>i.id)}
  r.veh=veh;horarios();salvar();const y=scrollY;telaRota();scrollTo(0,y)}
function quadroBags(){
  const r=S.run;if(r.semMapa||pendentes().length<2)return'';const n=r.bags||1,ps=r.planos;
  if(!ps)return`<button class="bt" data-act="ver-bags" style="margin-bottom:18px">${ic('pacote')}${n>1?'Comparar as viagens de novo':'Não coube tudo na bag?'}</button>`;
  const ganho=soma(S.items.filter(i=>i.st!=='fail'),i=>i.val),dep=r.depKm*porKm(r.pick),l=[...Object.keys(ps).map(k=>({n:+k,v:'moto'})),{n:1,v:'carro'}].map(o=>({...o,...ps[o.n],gas:ps[o.n].km*porKm(o.v)}));
  l.forEach(o=>o.limpo=ganho-o.gas-dep);const eu=l.find(o=>o.n===n&&o.v===r.veh)||l[0],carro=l.at(-1),moto=eu.v==='moto'&&eu.n>1?eu:l[Math.min(1,l.length-2)],d=moto.limpo-carro.limpo,t=moto.seg-carro.seg;
  return`<section class="viagens"><h2>Em quantas viagens?</h2>${l.map(o=>`<button data-act="usar-plano" data-n="${o.n}" data-v="${o.v}" aria-pressed="${o===eu}">${ic(o.v)}<span><strong>${o.v==='moto'?'Moto':'Carro'}, ${o.n===1?'uma viagem':o.n+' bags'}</strong><small>${tempo(o.seg)}, ${quilometros(o.km)}</small></span><span class="lado"><b>${reais(o.limpo)}</b><small>gasta ${reais(o.gas)}</small></span></button>`).join('')}
    <p class="compara">De moto em ${moto.n===1?'uma viagem':moto.n+' bags'} ${Math.abs(d)<.01?'sobra o mesmo que de carro':`sobram <strong class="${d>0?'verde':'vermelho'}">${reais(Math.abs(d))} a ${d>0?'mais':'menos'}</strong> que de carro`}${Math.abs(t)<60?', no mesmo tempo':`, e leva <strong>${tempo(Math.abs(t))} a ${t>0?'mais':'menos'}</strong>`}.</p><p class="apoio">Conta a volta para casa entre as bags e 5 minutos para trocar. O tempo de rua é o mesmo para moto e carro.</p></section>`}
async function calcular(manter){
  if(!pendentes().length)return aviso('Adicione os pacotes primeiro.');
  const antes=S.run,saiu=!!antes?.saiu,veh=antes?.veh||S.cfg.use;
  const ja=saiu?rodado(antes):{km:0,custo:0};
  const run={data:saiu?antes.data:iso(),saiu,veh,pick:S.cfg.pick,ordem:[],trechos:{},volta:null,ini:null,casa:null,aprox:false,kmAntes:ja.km,custoAntes:ja.custo,linhasAntes:saiu?linhasFeitas(antes):[],inicio:saiu?antes.inicio:0,prevSeg:saiu?antes.prevSeg:0,gps:saiu?antes.gps:null,depKm:saiu?antes.depKm:0,numerado:manter!=='tudo'&&manter!=='bags'&&!!antes?.numerado};
  /* a divisão em bags continua valendo, menos quando a pessoa pede números novos antes de sair */
  const emBags=antes?.bags>1&&(saiu||manter!=='tudo');if(emBags){run.bags=antes.bags;run.bagAt=saiu?bagAgora():1}else for(const i of pendentes())delete i.vg;
  /* manter: true = mesma ordem; 'ordem' = refaz a ordem com os números já escritos; 'tudo' = ordem e números novos */
  /* números já escritos nos pacotes não mudam */
  const travado=manter!=='tudo'&&manter!=='ordem'&&manter!=='bags'&&(saiu||run.numerado)&&pendentes().some(i=>i.num);
  try{
    if(!S.cfg.key)run.semMapa=true;
    else{
      R.usarChave(S.cfg.key);
      espera('Vendo onde você está');
      const aqui=await gps();
      espera('Procurando os endereços');
      const casa=await lugar(S.cfg.home,aqui,S.cfg.homeAt),dep=S.cfg.dep?await lugar(S.cfg.depot,aqui||casa,S.cfg.depotAt):null;
      run.ini=aqui||casa;run.casa=casa;run.semDep=S.cfg.dep&&!!(S.cfg.home||S.cfg.depot)&&!(casa&&dep);
      if(!run.ini)throw new Error('Preciso saber de onde você sai. Libere a localização ou preencha o endereço de casa em Ajustes.');
      const pend=pendentes();
      for(let n=0;n<pend.length;n++){
        if(pend[n].at)continue;
        espera(`Procurando endereço ${n+1} de ${pend.length}`);
        const g=await localizar(pend[n].addr,{cidade:S.cfg.city,perto:run.ini,temChave:true});
        Object.assign(pend[n],{achou:'',exato:false,cidade:false,duvida:'',soBairro:false},g||{at:null});salvar();
        if(!g||g.online)await new Promise(r=>setTimeout(r,650)); /* limite do serviço por minuto */
      }
      espera('Montando a melhor ordem');
      const casas=unirCasas(pend),bom=i=>i.at&&!i.cidade,fim=S.cfg.back?casa:null,bons=pend.filter(bom),ruins=casas.filter(c=>!bom(c[0])).flat();
      let ordem;
      if(manter===true)ordem=bons;
      else if(travado)ordem=encaixarNovos(bons.filter(i=>i.num),bons.filter(i=>!i.num));
      else if(emBags){const g=casas.filter(c=>bom(c[0]));ordem=[];let p=run.ini;const ks=[...new Set(g.map(c=>bagDe(c[0])))].sort((a,b)=>a-b);
        for(const k of ks){const l=g.filter(c=>bagDe(c[0])===k).map(c=>({at:c[0].at,c}));ordem.push(...(await R.melhorOrdem(p,l,k===ks.at(-1)?fim:casa)).flatMap(x=>x.c));p=casa}}
      else{const g=casas.filter(c=>bom(c[0]));ordem=(await R.melhorOrdem(run.ini,g.map(c=>({at:c[0].at,c})),fim)).flatMap(x=>x.c)}
      if(emBags){ordem.forEach((i,k)=>i.vg=i.vg||ordem[k-1]?.vg||run.bagAt);ordem=[...ordem].sort((a,b)=>bagDe(a)-bagDe(b));ruins.forEach(i=>i.vg=i.vg||run.bags)}
      if(ordem.length)Object.assign(run,await caminhar(run,ordem,fim));
      if(!saiu&&dep&&casa&&!S.days.some(d=>d.date===run.data&&d.depGas>0)){
        const k='dep|'+casa+'|'+dep;
        if(!S.lugares[k]){const c=await R.caminho([casa,dep,casa]);const km=soma(c.trechos,t=>t.km);if(c.aprox)run.depKm=km;else S.lugares[k]=km}
        run.depKm=S.lugares[k]||run.depKm;
      }
      S.items=[...S.items.filter(i=>i.st!=='pend'),...ordem,...ruins];
    }
    if(manter!==true&&manter!=='ordem'&&!travado||manter==='bags')pendentes().forEach(i=>{delete i.num;delete i.sub;delete i.marc;delete i.bag});
    numerar();
    run.ordem=pendentes().map(i=>i.id);S.run=run;horarios();salvar();ir('rota');
  }catch(e){console.warn(e);aviso(e.message)}
  finally{espera()}
}
function horarios(){const r=S.run;let t=Date.now();for(const id of r.ordem){const i=item(id);if(!i||i.st!=='pend')continue;const x=r.trechos[id];if(!x){delete i.prev;continue}t+=x.seg*1000;i.prev=t;const px=item(r.ordem[r.ordem.indexOf(id)+1]);if(!px||px.num!==i.num)t+=S.cfg.stop*60000;if(px&&bagDe(px)>bagDe(i)&&r.voltas?.[bagDe(i)])t+=(r.voltas[bagDe(i)].seg+CASA)*1000}}
function numeros(){
  const r=S.run,pend=pendentes(),falta=pend.filter(i=>r.trechos[i.id]);
  const volta=pend.length&&r.volta?r.volta:{km:0,seg:0};
  const vs=voltasFalta(r),kmFalta=soma(falta,i=>r.trechos[i.id].km)+volta.km+soma(vs,t=>t.km),ja=rodado(r);
  const custo=ja.custo+kmFalta*porKm(r.veh),dep=r.depKm*porKm(r.pick);
  const ganho=soma(S.items.filter(i=>i.st!=='fail'),i=>i.val),feito=soma(S.items.filter(i=>i.st==='done'),i=>i.val);
  const seg=soma(falta,i=>r.trechos[i.id].seg)+volta.seg+soma(vs,t=>t.seg+CASA)+new Set(falta.map(i=>i.num||i.id)).size*S.cfg.stop*60;
  return{km:ja.km+kmFalta,kmFalta,seg,custo,dep,ganho,feito,limpo:ganho-custo-dep,ja};
}
/* endereço não achado vai para o fim e bagunça a ordem: avisa antes de escrever os números */
async function semPerdidos(){const l=S.run.semMapa?[]:pendentes().filter(i=>!S.run.trechos[i.id]);if(!l.length)return true;
  if(!await perguntar(l.length===1?'1 endereço não foi achado':`${l.length} endereços não foram achados`,`${l.slice(0,6).map(i=>esc(i.addr)).join('<br>')}${l.length>6?'<br>e outros':''}<br><br>Eles ficaram no fim, fora da ordem. Corrija agora para a rota sair certa.`,'Corrigir agora',false,'Seguir assim mesmo'))return true;
  ir('rota');folhaEndereco(l[0]);return false}
/* ---------- numerar os pacotes para a bag ---------- */
let ordemSep='fala',buscaSep='',vozSep=null,ouveSep=false,soFalta=false;
const liso=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* procura por rua, número da casa, bairro, complemento, empresa ou #número */
function acharPacotes(l,q){
  q=liso(q).replace(/[^a-z0-9#\s&]/g,' ').trim();if(!q)return l;
  if(q[0]==='#'){const n=q.slice(1).trim();return n?l.filter(i=>liso(String(i.num)).startsWith(n)):l}
  const pal=q.split(/\s+/).filter(x=>!/^(rua|r|avenida|av|de|da|do|das|dos|e|numero|n)$/.test(x));if(!pal.length)return l;
  const r=l.filter(i=>{const w=liso([i.addr,i.comp,i.tipo].filter(Boolean).join(' ')).split(/[^a-z0-9&]+/);return pal.every(x=>w.some(y=>y.startsWith(x)))});
  if(r.length)return r;
  const p=partes(q);return l.filter(i=>{const e=partes(i.addr);return parecido(p.rua,e.rua)>=.7&&(!p.n||e.n.startsWith(p.n))});
}
let bagSep=1;
function listaSep(){
  const bag=ordemSep==='bag',muitas=S.run?.bags>1,l=S.items.filter(i=>i.st==='pend'&&i.num&&(!bag||!muitas||bagDe(i)===bagSep)).sort(porNumero),campo=bag?'bag':'marc',n=l.filter(i=>i[campo]).length,ini=l[0]?.num,ult=l.at(-1)?.num,todos=l.length&&n===l.length;
  const v=acharPacotes(ordemSep==='fala'?[...l].sort((a,b)=>parseInt(a.id)-parseInt(b.id)):bag?[...l].reverse():l,buscaSep).filter(i=>!soFalta||!i[campo]);
  const f=l.length-n;$('#sep-n').innerHTML=todos?`${ic('ok')}<span>Todos os ${n} ${bag?'guardados':'numerados'}</span>`:`<span><b>${n}</b> de ${l.length}</span><span>${f===1?'falta 1':'faltam '+f}</span>`;
  $('#sep-n').classList.toggle('fim',!!todos);$('#sep-barra').style.width=`${l.length?n/l.length*100:0}%`;
  $('#sep-falta').setAttribute('aria-pressed',soFalta);$('#sep-falta').hidden=!n||(todos&&!soFalta);$('#sep-tit').textContent=bag?(todos?(muitas?`Bag ${bagSep} pronta`:'Bag pronta'):muitas?`Guardar na bag ${bagSep}`:'Guardar na bag'):todos?'Tudo numerado':'Numerar pacotes';
  $('#sep-dica').textContent={fala:`Na ordem em que você adicionou. Escreva o número e toque para marcar.${l.some(i=>i.sub)?' Mesma casa, mesmo número: *1, *2, *3 são os pacotes dela.':''}`,rota:`O #${ini} é a primeira entrega e o #${ult} é a última.${l.some(i=>i.sub)?' Mesma casa, mesmo número: *1, *2, *3 são os pacotes dela.':''}`,bag:`O #${ult} vai no fundo e o #${ini} por cima. Toque quando guardar.`}[ordemSep];
  /* lugar na pilha, olhando o que já foi guardado */
  const pilha=i=>{if(!bag||i.bag)return'';const k=l.indexOf(i),baixo=l.slice(k+1).find(x=>x.bag),cima=l.slice(0,k).findLast(x=>x.bag);
    const t=!baixo&&!cima?'Pode ser o primeiro a guardar':[baixo?`em cima do ${etiqueta(baixo)}`:'no fundo de tudo',cima?`embaixo do ${etiqueta(cima)}`:baixo?'por cima de todos':''].filter(Boolean).join(', ');return`<small class="pilha">${t[0].toUpperCase()+t.slice(1)}</small>`};
  $('#sep-lista').innerHTML=(todos&&!bag&&!buscaSep?'<div class="recado">Todos os pacotes estão numerados.<button class="link" data-act="ordem-sep" data-v="bag">Guardar na bag</button></div>':'')
    +(v.length?`<ul class="etiquetas">${v.map(i=>{const p=partes(i.addr);return`<li><button data-act="marcar" data-id="${i.id}" aria-pressed="${!!i[campo]}">${etq(i)}<span><span class="rua">${esc(p.rua)}${p.n?', '+esc(p.n):''}</span>${selo(i.tipo)}<small>${[!bag&&muitas?`<strong>Bag ${bagDe(i)}</strong>`:'',esc(i.comp||''),esc(p.bairro)].filter(Boolean).join(', ')}</small>${pilha(i)}</span><i>${ic('ok')}</i></button></li>`}).join('')}</ul>`
    :!buscaSep?'':`<p class="dica">Nenhum pacote com “${esc(buscaSep)}”. ${soFalta?'Pode ser que ele já esteja marcado.':'Tente só o número da casa ou um pedaço do nome da rua.'}</p>`);
  $('#sep-limpa').hidden=!buscaSep;
}
/* fica ouvindo até desligar: fala a rua, aparece o pacote, "ok" marca */
function ouvirSep(){
  const v=vozSep=new Voz();v.lang='pt-BR';v.interimResults=true;let fim=false;
  v.onresult=e=>{const r=e.results[e.results.length-1],t=r[0].transcript.trim(),q=$('#sep-q');if(!q||!t||fim)return;
    const ok=/^(ok|okay|okey|check|cheque|checar|chegue|marca|marcar|marcado|guarda|guardar|guardado|certo|pronto|feito|isso)[.!]?$/i.test(t);
    if(ok){if(!r.isFinal)return;fim=true;const l=document.querySelectorAll('.etiquetas button');if(buscaSep&&l.length===1)l[0].click();else aviso(buscaSep?'Tem mais de um na tela. Toque no certo.':'Fale primeiro a rua ou o número.');return}
    buscaSep=q.value=t.replace(/[.]$/,'');if(r.isFinal){fim=true;navigator.vibrate?.(40)}listaSep()};
  v.onerror=e=>{if(['not-allowed','service-not-allowed','audio-capture','network'].includes(e.error)){ouveSep=false;aviso(e.error==='network'?'A busca por voz precisa de internet.':'Libere o microfone para este site nas permissões do Chrome.')}};
  v.onend=()=>{vozSep=null;if(ouveSep&&pagina==='separar')setTimeout(()=>ouveSep&&pagina==='separar'&&!vozSep&&ouvirSep(),250);else{ouveSep=false;document.querySelector('.fale')?.setAttribute('aria-pressed','false')}};
  try{v.start()}catch{ouveSep=false}
}
function telaSeparar(){
  if(!S.run)return ir('rota');
  if(S.run.bags>1&&!S.items.some(i=>i.st==='pend'&&bagDe(i)===bagSep))bagSep=Math.min(...pendentes().map(bagDe),S.run.bags);
  $('#separar-txt').innerHTML=`<div class="topo"><h1 id="sep-tit"></h1></div>
  <div class="troca tres" role="group" aria-label="Ordem da lista">${[['fala','Como falei'],['rota','Da rota'],['bag','Para a bag']].map(([k,t])=>`<button data-act="ordem-sep" data-v="${k}" aria-pressed="${ordemSep===k}">${t}</button>`).join('')}</div>
  ${S.run.bags>1&&ordemSep==='bag'?`<div class="troca" role="group" aria-label="Qual bag">${Array.from({length:S.run.bags},(_,k)=>k+1).filter(k=>S.items.some(i=>i.st==='pend'&&bagDe(i)===k)).map(k=>`<button data-act="bag-sep" data-n="${k}" aria-pressed="${bagSep===k}">Bag ${k}</button>`).join('')}</div>`:''}
  <div class="procura"><div class="linha"><label>${ic('lupa')}<input id="sep-q" type="text" enterkeyhint="search" autocomplete="off" placeholder="Rua, número ou #" aria-label="Procurar pacote" value="${esc(buscaSep)}"></label><button id="sep-limpa" class="limpa" data-act="limpa-sep" aria-label="Limpar busca">${ic('x')}</button>${Voz?`<button class="fale" data-act="fala-sep" aria-label="Procurar falando" aria-pressed="${ouveSep}">${ic('mic')}</button>`:''}</div>
    <div class="placar"><div id="sep-n" role="status"></div><button id="sep-falta" data-act="so-falta">Só os que faltam</button></div><div class="trilho"><i id="sep-barra"></i></div></div>
  <p class="dica" id="sep-dica"></p><div id="sep-lista"></div>
  <div class="fixo"><button class="bt azul" data-act="volta-rota">Voltar para a rota</button></div>`;
  $('#sep-q').oninput=e=>{buscaSep=e.target.value;listaSep()};
  $('#sep-q').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
  listaSep();
}
/* pacotes desta casa: todos marcados; dá para tirar um que não vai ser entregue */
let fora=new Set();
const destaCasa=(a,pend)=>pend.filter(i=>i===a||i.num===a.num||mesmaCasa(i,a));
function juntos(l){return l.length<2?'':`<section class="casa"><h2>${l.length} pacotes nesta casa</h2><ul>${l.map(i=>`<li><button data-act="da-casa" data-id="${i.id}" aria-pressed="${!fora.has(i.id)}"><i>${ic('ok')}</i><b>${etiqueta(i)}</b><span>${selo(i.tipo)} ${esc(i.comp||'')}</span></button></li>`).join('')}</ul><p class="apoio">Desmarque o que não for entregar agora.</p></section>`}
function textoEntreguei(l){const v=l.filter(i=>!fora.has(i.id)),e=[...new Set(v.map(i=>i.tipo).filter(temNome))];
  if(!v.length)return'Marque um pacote';
  if(l.length>1)return v.length===l.length?`Entreguei os ${v.length}`:`Entreguei ${v.length} de ${l.length}`;
  return e.length?`Entreguei, baixa na ${esc(e[0])}`:'Entreguei'}
/* botão para abrir o aplicativo onde dá baixa */
const botoesApp=l=>[...new Set(l.map(i=>i.tipo).filter(temNome))].map(n=>{const p=appDe(S.cfg.valores.find(x=>x.n===n)||{n});
  return p?`<a class="bt" style="--c:${cor(n,S.cfg.valores)}" href="${esc(linkDoApp(p))}">Abrir o app da ${esc(n)}</a>`:`<button class="bt" data-act="ligar-app" data-n="${esc(n)}">Ligar o app da ${esc(n)}</button>`}).join('');
function folhaApp(n){
  const x=S.cfg.valores.find(x=>x.n===n);if(!x)return;
  abrirFolha(`<h2>App da ${esc(n)}</h2><p>Na Play Store, abra o app que você usa para dar baixa, toque nos três pontinhos, em <strong>Compartilhar</strong> e em <strong>Copiar</strong>. Depois cole aqui.</p><form><label class="campo"><span>Link do app</span><input id="a-link" autocomplete="off" enterkeyhint="done" placeholder="https://play.google.com/..." value="${esc(x.app||appDe(x))}"></label><div class="passos"><button class="bt faixa">Salvar</button>${x.app?'<button type="button" class="bt perigo" id="a-tira">Tirar o app</button>':''}</div></form>`);
  folha.querySelector('form').onsubmit=e=>{e.preventDefault();const p=pacoteDoLink($('#a-link').value);if(!p)return aviso('Esse link não é de um app da Play Store. Copie de novo pelo Compartilhar.');x.app=p;salvar();folha.close();aviso(`App da ${n} ligado.`);pagina==='ajustes'?preencher():desenhar()};
  const t=$('#a-tira');if(t)t.onclick=()=>{delete x.app;salvar();folha.close();pagina==='ajustes'?preencher():desenhar()};
}
const paradasN=(l,a='')=>{const c=new Set(l.map(i=>i.num||i.id)).size;return`${a}${c} ${c===1?'parada':'paradas'}, ${l.length} ${l.length===1?'pacote':'pacotes'}`};
/* quantos endereços estão na porta, para saber no que confiar */
function confianca(){const p=pendentes(),b=p.filter(i=>i.fixo||i.prec==='numero').length;if(!p.some(i=>i.prec||i.fixo))return'';
  return b===p.length?`<p class="confia verde">${ic('ok')}${b===1?'Casa localizada':`As ${b} casas foram localizadas`} pelo número</p>`:`<p class="confia">${ic('alerta')}${b} de ${p.length} ${b===1?'casa localizada':'casas localizadas'}. As outras estão marcadas na lista.</p>`}
function telaRota(){
  const r=S.run,pg=$('#pg-rota'),el=$('#painel'),pend=pendentes();
  pg.classList.toggle('semrota',!r||r.semMapa||!Object.keys(r.trechos).length);pg.classList.toggle('guiando',!!r?.saiu);pg.classList.toggle('previa',!!r&&!r.saiu);
  if(!r){el.innerHTML=`<div class="topo"><h1>Pacotes</h1></div>${caminhos('rota')}<p class="apoio" style="margin-bottom:18px">${pend.length?'Os pacotes estão na lista. Falta calcular o caminho.':'Adicione os pacotes e o app monta o caminho, com tempo e ganho.'}</p><button class="bt azul" data-act="${pend.length?'ver-rota':'pacotes'}">${pend.length?ic('rota')+'Ver rota':ic('pacote')+'Adicionar pacotes'}</button>`;return}
  const x=numeros(),feitos=S.items.filter(i=>i.st==='done').length,vez=daVez(),atual=r.saiu?vez[0]:null,emBags=r.bags>1;
  const semLugar=pend.filter(i=>!r.trechos[i.id]).length;
  const perdidos=semLugar&&!r.velha?`<div class="recado"><strong>${semLugar===1?'1 endereço não foi achado':semLugar+' endereços não foram achados'} no mapa.</strong> Por isso ${semLugar===1?'ficou':'ficaram'} no fim, fora da ordem. Toque para corrigir:${pend.filter(i=>!r.trechos[i.id]).slice(0,12).map(i=>`<button class="link" data-act="abrir" data-id="${i.id}">${i.num?etiqueta(i)+' ':''}${esc(i.addr)}</button>`).join('')}</div>`:'';
  const recados=(r.velha&&pend.length?`<div class="recado">A lista de pacotes mudou.${r.saiu||r.numerado?' Os números que você já escreveu não mudam. Pacote novo entra no meio, como #5A.':''}<button class="link" data-act="ver-rota">Calcular rota de novo</button></div>`:'')
    +(r.semMapa?`<div class="recado">Sem a chave do mapa, a ordem é a que você ditou e não há tempo nem combustível.<button class="link" data-act="ajustes">Colocar a chave</button></div>`:'')
    +(r.semDep?`<div class="recado">Não achei no mapa ${r.casa?'o depósito':'o endereço de casa'}, então a ida para buscar ficou fora da conta.<button class="link" data-act="ajustes">Confirmar em Ajustes</button></div>`:'')
    +(r.aprox?'<div class="recado">O mapa falhou em parte do caminho. Tempo e km estão estimados.</div>':'');
  const contas=r.semMapa?`<dl class="conta"><div class="total"><dt>Ganho</dt><dd class="verde">${reais(x.ganho)}</dd></div></dl>`:`<dl class="conta">
      <div><dt>Ganho com ${(q=>q===1?'1 pacote':q+' pacotes')(S.items.filter(i=>i.st!=='fail').length)}</dt><dd>${reais(x.ganho)}</dd></div>
      <div><dt>${S.cfg[r.veh].fuel==='etanol'?'Álcool':'Gasolina'} da rota (${NOME[r.veh]})</dt><dd>− ${reais(x.custo)}</dd></div>
      ${x.dep?`<div><dt>Depósito, ida e volta (${NOME[r.pick]}, ${quilometros(r.depKm)})</dt><dd>− ${reais(x.dep)}</dd></div>`:''}
      <div class="total"><dt>Limpo</dt><dd class="${x.limpo<0?'vermelho':'verde'}">${reais(x.limpo)}</dd></div></dl>`;
  const outro=r.veh==='moto'?'carro':'moto',dif=x.kmFalta*(porKm(outro)-porKm(r.veh)),compara=`<p class="compara">${Math.abs(dif)<.01?`De ${outro} daria o mesmo.`:`De ${outro} sobrariam <strong class="${dif>0?'vermelho':'verde'}">${reais(Math.abs(dif))} a ${dif>0?'menos':'mais'}</strong>.`}</p>`;
  let bagV=0;const lista=`<ol class="paradas">${S.items.map((i,k)=>{let t='';if(emBags&&bagDe(i)!==bagV){bagV=bagDe(i);const q=S.items.filter(x=>bagDe(x)===bagV);t=`<li class="bag-tit"><strong>Bag ${bagV}</strong><span>${plural(q.length,'pacote','pacotes')}${q.every(x=>x.st!=='pend')?', terminada':''}</span></li>`}return t+linhaParada(i,k+1,i===atual?'prox':'')}).join('')}</ol>`;
  if(!r.saiu)el.innerHTML=`${caminhos('rota')}${recados}${perdidos}
    ${r.semMapa?`<h1>${pend.length} entregas</h1>`:`<div class="tempo"><div><b>${tempo(x.seg)}</b></div><div><strong>${quilometros(x.kmFalta)}</strong><p class="apoio">Termina às ${hora(Date.now()+x.seg*1000)}</p></div></div>`}
    ${r.semMapa?'':confianca()}
    <div class="paradas-n"><span>${paradasN(pend)}</span><button class="refaz" data-act="refazer">${ic('refaz')}Refazer rota</button></div>
    <div class="troca" role="group" aria-label="Veículo">${['moto','carro'].map(v=>`<button data-act="veiculo" data-v="${v}" aria-pressed="${r.veh===v}">${ic(v)}${v==='moto'?'Moto':'Carro'}</button>`).join('')}</div>
    ${quadroBags()}${r.semMapa||r.planos?'':compara}${contas}<h2 style="margin-top:26px">Ordem das entregas</h2>${lista}<button class="link vermelho" data-act="excluir-rota">Excluir esta rota</button><div class="fixo"><div class="dupla"><button class="bt" data-act="numerar">${r.numerado&&pend.every(i=>i.marc)?ic('ok')+'Numerados':'Numerar pacotes'}</button><button class="bt faixa" data-act="iniciar">${ic('navegar')}Iniciar</button></div></div>`;
  else if(atual){
    const p=partes(atual.addr),modo=r.veh==='carro'?'driving':'two-wheeler',casa=destaCasa(atual,vez),varios=casa.length>1,emps=[...new Set(casa.map(i=>i.tipo).filter(temNome))];
    const gm=d=>`https://www.google.com/maps/dir/?api=1&travelmode=${modo}&dir_action=navigate&destination=${d}`;
    el.innerHTML=`${caminhos('rota')}${recados}<div class="andamento"><span>${emBags?`Bag ${bagAgora()} de ${r.bags}, ${(q=>`${q.filter(i=>i.st==='done').length} de ${q.length}`)(S.items.filter(i=>bagDe(i)===bagAgora()))} entregues`:`${feitos} de ${S.items.length} entregues`}</span><span class="verde">${reais(x.feito)}</span></div><div class="trilho"><i style="width:${(S.items.length-pend.length)/S.items.length*100}%"></i></div>
    <div class="faixa-empresa" style="--c:${emps.length===1?cor(emps[0],S.cfg.valores):'var(--asfalto)'}">${varios&&casa.every(i=>i.num===atual.num)?`<b class="etq">#${atual.num}</b>`:etq(atual)}${varios?`<strong>${casa.length} pacotes</strong>${emps.length===1?`<span>da ${esc(emps[0])}</span>`:''}`:emps.length?`<span>Pacote da</span><strong>${esc(emps[0])}</strong>`:'<span>Pega este pacote na bag</span>'}</div>
    <div class="placa"><div><span class="rua">${esc(p.rua)}</span><span class="n">${esc(p.n)}</span>${p.bairro||legenda(atual)?`<span class="bairro">${esc(p.bairro||legenda(atual))}</span>`:''}${!varios&&atual.comp?`<span class="comp">${esc(atual.comp)}</span>`:''}</div></div>
    ${juntos(casa)}
    <div class="passos">${botoesApp(casa)}
      <button class="bt perigo" data-act="nao-deu" data-id="${atual.id}">Não consegui entregar${varios?' os marcados':''}</button>
      ${!atual.fixo&&atual.prec==='numero'?`<a class="link meio" target="_blank" rel="noopener" href="${gm(atual.at[1]+','+atual.at[0])}">O Google errou a casa? Ir pelo ponto do IBGE</a>`:''}</div>
    <div class="fixo"><div class="agir"><a class="bt faixa" target="_blank" rel="noopener" href="${gm(encodeURIComponent(atual.fixo?atual.at[1]+','+atual.at[0]:comCidade(atual.addr)))}">${ic('navegar')}Maps</a><button class="bt verdao" id="bt-entreguei" data-act="entreguei" data-id="${atual.id}">${ic('ok')}<span>${textoEntreguei(casa)}</span></button></div></div>
    <p class="gravando" id="ao-vivo">${aoVivo()}</p>
    ${r.semMapa?'':`<p style="margin-bottom:18px"><strong>Faltam ${tempo(x.seg)} e ${quilometros(x.kmFalta)}.</strong> Termina às ${hora(Date.now()+x.seg*1000)}.</p>`}
    ${medRota(x)}${perdidos}<h2>Todas as paradas</h2>${lista}<button class="link" data-act="faltou-rota">Colocar entrega que faltou</button><br><button class="link" data-act="numerar">Ver números dos pacotes</button><br><button class="link" data-act="encerrar">Encerrar o dia agora</button><br><button class="link vermelho" data-act="excluir-rota">Excluir esta rota</button>`;
  }else if(pend.length){
    const k=bagAgora(),prox=Math.min(...pend.map(bagDe)),q=pend.filter(i=>bagDe(i)===prox),v=r.voltas?.[k],gc=`https://www.google.com/maps/dir/?api=1&travelmode=${r.veh==='carro'?'driving':'two-wheeler'}&dir_action=navigate&destination=${r.casa?r.casa[1]+','+r.casa[0]:encodeURIComponent(S.cfg.home)}`;
    el.innerHTML=`${caminhos('rota')}${recados}<div class="andamento"><span>Bag ${k} terminada</span><span class="verde">${reais(x.feito)}</span></div><div class="trilho"><i style="width:${(S.items.length-pend.length)/S.items.length*100}%"></i></div>
    <div class="faixa-empresa" style="--c:var(--asfalto)"><span>Agora volte para casa e pegue a</span><strong>Bag ${prox}</strong></div>
    <div class="placa"><div><span class="rua">Sua casa</span><span class="bairro">${esc(S.cfg.home)}</span></div></div>
    <p style="margin-bottom:18px"><strong>${plural(q.length,'pacote','pacotes')} na bag ${prox}</strong>, do ${etiqueta(q[0])} ao ${etiqueta(q.at(-1))}.${v?` Até em casa são ${quilometros(v.km)}, uns ${tempo(v.seg)}.`:''}</p>
    <div class="fixo"><div class="agir"><a class="bt faixa" target="_blank" rel="noopener" href="${gc}">${ic('navegar')}Maps</a><button class="bt verdao" data-act="proxima-bag" data-n="${prox}">${ic('ok')}<span>Peguei a bag ${prox}</span></button></div></div>
    <p class="gravando" id="ao-vivo">${aoVivo()}</p><p style="margin-bottom:18px"><strong>Faltam ${tempo(x.seg)} e ${quilometros(x.kmFalta)}.</strong> Termina às ${hora(Date.now()+x.seg*1000)}.</p>
    ${medRota(x)}<h2>Todas as paradas</h2>${lista}<button class="link" data-act="encerrar">Encerrar o dia agora</button>`;
  }else{
    const f=S.items.length-feitos,l=x.feito-x.custo-x.dep;
    el.innerHTML=`<h1 style="margin-bottom:6px">Rota terminada</h1><p class="apoio" style="margin-bottom:18px">${feitos} ${feitos===1?'entregue':'entregues'}${f?`, ${f} para tentar de novo`:''}</p>${levou(r)}
    ${r.gps?`<p class="gravando" id="ao-vivo">${aoVivo()}</p><p class="apoio" style="margin-bottom:16px">O GPS grava até você encerrar. Se for contar a volta, encerre quando chegar em casa.</p>`:''}
    ${r.semMapa?'<div class="recado">Rota sem a chave do mapa: o combustível não foi descontado.</div>':''}<dl class="conta"><div><dt>Ganho</dt><dd>${reais(x.feito)}</dd></div><div><dt>Combustível da rota</dt><dd>− ${reais(x.custo)}</dd></div>${x.dep?`<div><dt>Depósito, ida e volta (${quilometros(r.depKm)})</dt><dd>− ${reais(x.dep)}</dd></div>`:''}<div class="total"><dt>Limpo</dt><dd class="${l<0?'vermelho':'verde'}">${reais(l)}</dd></div></dl>
    ${medRota(x)}<button class="bt faixa" data-act="encerrar">Encerrar o dia</button><h2 style="margin-top:26px">Paradas</h2>${lista}<button class="link" data-act="faltou-rota">Colocar entrega que faltou</button><br><button class="link vermelho" data-act="excluir-rota">Excluir esta rota</button>`;
  }
  $('#pg-rota').prepend($('#mapa'));$('#curva').hidden=$('#modo-mapa').hidden=true;
  if(!r.semMapa&&Object.keys(r.trechos).length){
    const fase=id=>!r.saiu?'agora':item(id)?.st!=='pend'?'feito':atual&&id===atual.id?'agora':'depois';
    /* andando, o mapa mostra só a bag da vez */
    const naVez=i=>!r.saiu||!emBags||bagDe(i)<=bagAgora(),k0=bagAgora();
    const trechos=r.ordem.filter(id=>r.trechos[id]&&item(id)&&naVez(item(id))).map(id=>({fase:fase(id),pts:r.trechos[id].pts}));
    if(emBags)for(const[k,t]of Object.entries(r.voltas||{}))if(!r.saiu||(+k===k0&&pend.some(i=>bagDe(i)>k0)))trechos.push({fase:!r.saiu||!atual?'agora':'depois',pts:t.pts});
    if(r.volta&&(!emBags||!r.saiu||!pend.some(i=>bagDe(i)>k0)))trechos.push({fase:r.saiu?(pend.length?'depois':'agora'):'agora',pts:r.volta.pts});
    if(r.gps?.pts.length>1){for(let k=trechos.length;k--;)if(trechos[k].fase==='feito')trechos.splice(k,1);trechos.unshift({fase:'feito',pts:r.gps.pts})}
    if(!trechos.length)return;
    const pontos=[{at:r.gps?.ult?.at||r.ini,tipo:'eu'},...[...S.items.reduce((m,i,k)=>{if(!i.at||i.cidade||!naVez(i))return m;const c=i.num||'x'+k,j=m.get(c);if(!j||(j.i.st!=='pend'&&i.st==='pend')||i===atual)m.set(c,{i,k});return m},new Map()).values()].map(({i,k})=>({at:i.at,n:i.num||k+1,tipo:i===atual?'prox':i.st==='done'?'ok':i.st==='fail'?'nao':''})),...((r.volta||emBags)&&r.casa?[{at:r.casa,tipo:'casa'}]:[])];
    mostrar({trechos,pontos,foco:atual?r.trechos[atual.id]?atual.at:null:r.saiu&&pend.length?r.casa:null,chave:atual?atual.num||atual.id:r.saiu&&pend.length?'casa'+k0:null});
    painelNav()
  }
}
/* médias da rota aberta, até a última baixa */
function medRota(x){const r=S.run,f=S.items.filter(i=>i.st==='done'),u=Math.max(0,...f.map(i=>i.em||0));if(!f.length||!r.inicio)return'';
  const ja=x.ja,g=soma(f,i=>i.val);return medias({ganho:g,limpo:g-ja.custo,km:ja.km,seg:(u-r.inicio)/1000,n:f.length},'entrega',x.dep?'Sem contar a ida ao depósito.':'')}
/* quanto tempo levou: do iniciar até a última baixa */
function levou(r){const u=Math.max(0,...S.items.filter(i=>i.st!=='pend').map(i=>i.em||0)),s=(u-r.inicio)/1000;return r.inicio&&s>30?`<p style="margin-bottom:16px;font-size:18px"><strong>A rota levou ${tempo(s)}</strong>, das ${hora(r.inicio)} às ${hora(u)}.${r.prevSeg?` A previsão era ${tempo(r.prevSeg)}.`:''}</p>`:''}
/* o dia como fica guardado: valores, paradas com horário e a rota com os preços daquele dia */
function diaDaRota(r){
  const ja=rodado(r),feitas=S.items.filter(i=>i.st==='done'),depGas=r.depKm*porKm(r.pick),paradas=S.items.filter(i=>i.st!=='pend').sort((a,b)=>(a.em||0)-(b.em||0));
  return{date:r.data,n:feitas.length,earned:soma(feitas,i=>i.val),km:ja.km+r.depKm,routeGas:ja.custo,depGas,gas:ja.custo+depGas,
    list:paradas.map(i=>({a:i.addr,v:i.val,...(i.num?{o:etiqueta(i).slice(1)}:{}),...(i.comp?{c:i.comp}:{}),...(i.tipo?{t:i.tipo}:{}),...(i.st==='fail'?{falhou:1}:{}),...(i.esq?{esq:1}:{}),...(i.em?{em:i.em}:{}),...(i.at&&!i.cidade?{at:i.at.map(v=>+v.toFixed(5))}:{})})),
    rotas:r.semMapa&&!ja.real?[]:[{veh:r.veh,pick:r.pick,km:+ja.km.toFixed(3),depKm:+r.depKm.toFixed(3),precos:{moto:{...S.cfg.moto},carro:{...S.cfg.carro}},linha:ja.real?[codifica(r.gps.pts)]:linhasFeitas(r),ini:ja.real?r.gps.pts[0]:r.ini,...(ja.real?{plano:+ja.plano.toFixed(3),est:+ja.est.toFixed(3)}:{}),inicio:r.inicio||0,fim:paradas.at(-1)?.em||0}]};
}
function juntar(a,b){const t={...a};for(const k of['n','earned','km','routeGas','depGas','gas'])t[k]=(a[k]||0)+b[k];t.list=[...(a.list||[]),...b.list];t.rotas=[...(a.rotas||[]),...b.rotas];return t}
/* dias encerrados mais o que está em andamento */
function todosOsDias(){
  const dias=[...S.days];if(!S.run?.saiu||!S.items.some(i=>i.st==='done'))return dias;
  const h={...diaDaRota(S.run),aberto:true},k=dias.findIndex(d=>d.date===h.date);
  if(k<0)dias.unshift(h);else dias[k]={...juntar(dias[k],h),aberto:true};
  return dias;
}
async function encerrar(){
  await G.agora();const r=S.run,falta=S.items.filter(i=>i.st!=='done').length;
  if(!await perguntar('Encerrar o dia?',falta?`Os entregues vão para Ganhos. ${falta===1?'1 pacote continua':falta+' pacotes continuam'} na lista para a próxima rota.`:'Os pacotes entregues vão para Ganhos.','Encerrar o dia'))return;
  const novoDia=diaDaRota(r),k=S.days.findIndex(d=>d.date===r.data);
  if(k<0)S.days.unshift(novoDia);else S.days[k]=juntar(S.days[k],novoDia);
  S.days.sort((a,b)=>b.date.localeCompare(a.date));
  S.items=S.items.filter(i=>i.st!=='done').map(({em,num,sub,marc,bag,vg,...i})=>({...i,st:'pend'}));S.run=null;G.parar();apaga();salvar();ir('ganhos');
}

/* ---------- um dia guardado ---------- */
let diaAberto=null,sim={};
const divisao=l=>porEmpresa((l||[]).filter(i=>!i.falhou)).map(([k,x])=>`<div><dt>${selo(k)} ${x.n} ${x.n===1?'entrega':'entregas'}</dt><dd>${reais(x.v)}</dd></div>`).join('');
const troca=(ato,atual)=>`<div class="troca" role="group">${['moto','carro'].map(v=>`<button data-act="${ato}" data-v="${v}" aria-pressed="${atual===v}">${ic(v)}${v==='moto'?'Moto':'Carro'}</button>`).join('')}</div>`;
const todosJuntos=()=>juntaDias(todosOsDias(),D.turnos());
const plural=(n,u,m)=>`${n} ${n===1?u:m}`;
/* conta completa de um dia ou período */
const contaTotal=(x,det)=>`<dl class="conta">
  ${x.nP?`<div><dt>Pacotes, ${plural(x.nP,'entrega','entregas')}</dt><dd>${reais(x.gP)}</dd></div>`:''}
  ${x.grupo.length?`<div><dt>Grupo, ${plural(x.grupo.length,'corrida','corridas')}</dt><dd>${reais(x.gG)}</dd></div>`:''}
  ${x.ifood.length?`<div><dt>iFood, ${plural(x.ifood.length,'corrida','corridas')}</dt><dd>${reais(x.gI)}</dd></div>`:''}
  <div class="meio"><dt>Ganho</dt><dd>${reais(x.ganho)}</dd></div>
  ${det&&x.rota?`<div><dt>Combustível dos pacotes${x.kmP?`, ${quilometros(x.kmP)}`:''}</dt><dd>− ${reais(x.rota)}</dd></div>`:''}
  ${det&&x.busca?`<div><dt>Depósito, ida e volta, ${quilometros(x.kmB)}</dt><dd>− ${reais(x.busca)}</dd></div>`:''}
  ${det&&x.dl?`<div><dt>Combustível do Delivery, ${quilometros(x.kmD)}</dt><dd>− ${reais(x.dl)}</dd></div>`:''}
  ${det&&[x.rota,x.busca,x.dl].filter(Boolean).length<2?'':`<div class="meio"><dt>${det?'Gasto total':'Combustível'}</dt><dd>− ${reais(x.gasto)}</dd></div>`}
  <div class="total"><dt>Limpo</dt><dd class="${x.limpo<0?'vermelho':'verde'}">${reais(x.limpo)}</dd></div></dl>`;
/* quadro por km e por hora, somando tudo */
function quadro(x){const h=x.seg/3600,okKm=x.km>.5&&x.ganhoKm>0,okH=x.seg>120&&x.ganhoSeg>0,c=(v,t)=>`<div><b>${v}</b><span>${t}</span></div>`;if(!okKm&&!okH)return'';
  return`<div class="placar-dl">${okKm?c(reais(x.ganhoKm/x.km),'média por km'):''}${okH?c(reais(x.ganhoSeg/h),'média por hora'):''}${okKm&&x.ganhoKm===x.ganho?c(reais(x.limpo/x.km),'média limpa por km'):''}${okH&&x.ganhoSeg===x.ganho?c(reais(x.limpo/h),'média limpa por hora'):''}${c(quilometros(x.km),'rodados')}${x.seg>60?c(tempo(x.seg),'trabalhando'):''}</div>`}
/* qual fonte rende mais */
function rende(x){const l=rendimento(x);if(!l.some(y=>y.porKm))return'';const m=l.length>1?Math.max(...l.map(y=>y.porKm)):0,fora=soma(l,y=>y.fora);
  return`<div class="sec"><h2>O que rendeu mais</h2></div><table class="rende"><thead><tr><th></th><th>Distância</th><th>Média<br>por km</th><th>Média<br>de cada</th></tr></thead><tbody>${l.map(y=>`<tr class="${y.porKm===m&&m?'campeao':''}"><th>${y.nome}<small>${y.dl?plural(y.n,'corrida','corridas'):plural(y.n,'entregue','entregues')}</small></th><td>${y.km?quilometros(y.km):'–'}</td><td>${y.porKm?reais(y.porKm):'–'}</td><td>${reais(y.media)}</td></tr>`).join('')}</tbody></table><p class="apoio" style="margin-bottom:18px">${l.some(y=>y.dl)?'No Delivery, a distância é só da retirada até a entrega.':''}${l.some(y=>!y.dl)?' Nos pacotes, é a rota inteira.':''}${fora?` ${plural(fora,'corrida ficou','corridas ficaram')} de fora, sem os dois endereços no mapa.`:''}</p>`}
const secao=(tit,lado,html)=>`<details class="secao" open><summary><h2>${tit}</h2><span>${lado}</span></summary>${html}</details>`;
function telaDia(soConta){
  const x0=todosJuntos().find(x=>x.date===diaAberto),el=$('#dia-txt');if(!x0)return ir('ganhos');
  const x=Object.assign(somaDias([x0]),{date:x0.date,p:x0.p,ts:x0.ts,aberto:x0.aberto}),d=x0.p,y=scrollY,ini=Math.min(...(d?.rotas||[]).map(r=>r.inicio).filter(Boolean),...x.ts.map(t=>t.inicio)),fim=Math.max(...(d?.rotas||[]).map(r=>r.fim||0),...x.ts.map(t=>t.fim));
  const pg=d?.n?periodo(d.date,S.cfg):null;
  el.innerHTML=`<div class="topo"><div><h1>${nomeDia(x.date)}</h1><p class="apoio">${dia(x.date).toLocaleDateString('pt-BR',{weekday:'long'})}${x.aberto?', em andamento':isFinite(ini)&&fim>ini?`, das ${hora(ini)} às ${hora(fim)}`:''}</p></div><div><div class="soma ${x.limpo<0?'vermelho':'verde'}">${reais(x.limpo)}</div><p class="apoio" style="text-align:right">limpo</p></div></div>
  ${contaTotal(x,true)}${quadro(x)}${rende(x)}
  ${d?secao('Rota de pacotes',reais(d.earned),detalhePacotes(d,pg)):''}
  ${['grupo','ifood'].map(k=>x[k].length?secao(k==='grupo'?'Delivery do grupo':'Delivery do iFood',reais(k==='grupo'?x.gG:x.gI),detalheDl(k,x)):'').join('')}
  ${x.ts.length?secao(x.ts.length===1?'Turno do Delivery':'Turnos do Delivery',tempo(x.segD),x.ts.map(t=>{const g=soma(t.corridas,c=>c.val);return`<div class="turno"><p><strong>Das ${hora(t.inicio)} às ${t.aberto?'agora':hora(t.fim)}</strong></p><p>${tempo((t.fim-t.inicio)/1000)}, ${quilometros(t.km)}, ${plural(t.corridas.length,'corrida','corridas')}. Ganho ${reais(g)}, combustível ${reais(t.gas)}, <strong>limpo ${reais(g-t.gas)}</strong>.</p>${t.est>.1?`<p class="apoio">${quilometros(t.est)} foram completados pelo mapa, com o app em segundo plano.</p>`:''}${t.aberto?'':`<button class="link vermelho" data-act="apagar-turno" data-i="${t.inicio}">Apagar este turno</button>`}</div>`}).join('')):''}`;
  el.insertAdjacentHTML('beforeend','<button class="bt" data-act="faltou-dia" style="margin-top:8px">Lançar algo que faltou neste dia</button><button class="link" data-act="muda-data">A data está errada? Mudar</button>');
  if(soConta)return scrollTo(0,y);
  const rotas=d?.rotas||[],lp=rotas.flatMap(r=>r.linha).map(decodifica).filter(l=>l.length>1),ld=x.ts.filter(t=>t.linha).map(t=>decodifica(t.linha)).filter(l=>l.length>1),cx=$('#dia-mapa');cx.hidden=!(lp.length+ld.length);
  if(lp.length+ld.length){cx.append($('#mapa'));$('#curva').hidden=$('#modo-mapa').hidden=true;
    mostrar({trechos:[...lp.map(pts=>({fase:'agora',pts})),...ld.map(pts=>({fase:'dl',pts}))],pontos:[...(rotas[0]?.ini?[{at:rotas[0].ini,tipo:'eu'}]:[]),...(d?.list||[]).map((i,k)=>({at:i.at,n:i.o||k+1,tipo:i.falhou?'nao':''})).filter(q=>q.at),...x.ts.flatMap(t=>t.corridas).filter(c=>c.ea).map(c=>({at:c.ea,n:c.n||'•',tipo:'d'+c.cat}))],foco:null})}
}
/* tudo da rota de pacotes daquele dia */
function detalhePacotes(d,pg){
  const rotas=d.rotas||[],real=gasto(d),temRota=rotas.length>0,gas=temRota?real.rota+real.busca:d.gas||0,limpo=d.earned-gas;
  const igual=k=>rotas.every(r=>r[k]===rotas[0]?.[k])?rotas[0]?.[k]:null,veh=igual('veh'),pick=igual('pick');
  const km=soma(rotas,r=>r.km),dep=soma(rotas,r=>r.depKm),ini=rotas[0]?.inicio,fim=rotas.at(-1)?.fim,seg=soma(rotas,r=>r.inicio&&r.fim?Math.max(0,r.fim-r.inicio)/1000:0);
  const g=gasto(d,sim.veh,sim.pick),lim=d.earned-g.rota-g.busca,dif=lim-limpo,p=rotas.at(-1)?.precos,mexeu=(sim.veh&&sim.veh!==veh)||(sim.pick&&sim.pick!==pick);
  let ant=ini||0;
  return`${seg>60?`<p style="margin-bottom:14px"><strong>A rota levou ${tempo(seg)}</strong>, das ${hora(ini)} às ${hora(fim)}.</p>`:''}
  <dl class="conta">${divisao(d.list)}<div class="meio"><dt>Ganho</dt><dd>${reais(d.earned)}</dd></div>
    ${temRota?`<div><dt>Entregas${veh?` de ${veh}`:''}, ${quilometros(km)}</dt><dd>− ${reais(real.rota)}</dd></div>${dep?`<div><dt>Depósito, ida e volta${pick?` de ${pick}`:''}, ${quilometros(dep)}</dt><dd>− ${reais(real.busca)}</dd></div>`:''}`:`<div><dt>Combustível</dt><dd>− ${reais(gas)}</dd></div>`}
    <div class="total"><dt>Limpo</dt><dd class="${limpo<0?'vermelho':'verde'}">${reais(limpo)}</dd></div></dl>
  ${pg?`<p class="compara">Esse dinheiro cai em <strong>${porExtenso(pg.paga)}</strong>${S.pagos[pg.de]?', e você já marcou como recebido':''}.</p>`:''}
  ${medias({ganho:d.earned,limpo:d.earned-real.rota,km,seg,n:d.n},'entrega',dep?'Sem contar a ida ao depósito.':'')}
  ${rotas.some(r=>r.plano!=null)?`<p class="compara">Você rodou <strong>${quilometros(km)}</strong> nas entregas. O calculado era ${quilometros(soma(rotas,r=>r.plano??r.km))}.${soma(rotas,r=>r.est||0)>.1?` <span class="apoio">${quilometros(soma(rotas,r=>r.est||0))} foram completados pelo mapa, com o app fechado ou em segundo plano.</span>`:''}</p>`:''}
  ${temRota?`<section class="ese"><h2>E se fosse diferente?</h2>
    <p class="apoio">Entregar de</p>${troca('sim-veh',sim.veh||veh)}${dep?`<p class="apoio">Buscar no depósito de</p>${troca('sim-pick',sim.pick||pick)}`:''}
    <p class="resposta" role="status">${mexeu?`Limpo seria <strong>${reais(lim)}</strong>.<br>${Math.abs(dif)<.01?'Daria o mesmo que você fez.':`<strong class="${dif<0?'vermelho':'verde'}">${reais(Math.abs(dif))} a ${dif<0?'menos':'mais'}</strong> do que você fez.`}`:'Foi assim que você fez. Troque o veículo para comparar.'}</p>
    <p class="apoio">Com os preços desse dia: moto ${p.moto.kml.toLocaleString('pt-BR')} km/l a ${reais(p.moto.price)}, carro ${p.carro.kml.toLocaleString('pt-BR')} km/l a ${reais(p.carro.price)}. A conta é só de combustível.</p></section>`:'<p class="apoio" style="margin-bottom:18px">Esse dia foi guardado sem a rota, então não dá para mostrar o mapa nem comparar veículos.</p>'}
  <h2>Paradas</h2><ol class="paradas">${(d.list||[]).map((i,k)=>{const q=partes(i.a),t=i.em&&ant?(i.em-ant)/1000:0;if(i.em)ant=i.em;return`<li><span class="num ${i.falhou?'nao':''}">#${i.o||k+1}</span><button class="par" ${d.aberto?'disabled':`data-act="editar-parada" data-k="${k}"`}><span><span class="rua">${esc(q.rua)}${q.n?', '+esc(q.n):''}</span>${selo(i.t)}<small>${[esc(i.c||''),esc(q.bairro),i.falhou?'Não entregue':''].filter(Boolean).join(', ')}</small>${t>59?`<small>${tempo(t)} ${k?'depois da anterior':'depois de sair'}</small>`:''}${i.esq?'<small>Colocada depois</small>':''}</span><span class="lado">${i.em?hora(i.em):''}${i.falhou?'':i.em?`<small>${reais(i.v)}</small>`:reais(i.v)}</span></button></li>`}).join('')}</ol>
  <button class="link" data-act="faltou-dia" data-t="pacote">Colocar entrega que faltou</button><br>
  ${d.aberto?'':'<button class="link vermelho" data-act="apagar-dia">Apagar os pacotes deste dia</button>'}`}
/* corridas de uma fonte, uma por uma */
function detalheDl(k,x){
  const l=x[k].slice().sort((a,b)=>(a.n||0)-(b.n||0)||a.em-b.em),g=soma(l,c=>c.val),ab=l.filter(c=>temAB(c)&&c.val),km=soma(ab,c=>c.ab),falta=l.filter(c=>!c.val).length,cai=S.cfg[k==='ifood'?'payIfood':'payGrupo'],pg=+cai?semana(x.date,cai):null;
  return`<dl class="conta"><div><dt>${plural(l.length,'corrida','corridas')}</dt><dd>${reais(g)}</dd></div><div><dt>Média por corrida</dt><dd>${reais(g/(l.length-falta||1))}</dd></div>
    ${km?`<div><dt>Distância, da retirada até a entrega</dt><dd>${quilometros(km)}</dd></div><div><dt>Média por km</dt><dd>${reais(soma(ab,c=>c.val)/km)}</dd></div>`:''}</dl>
  <p class="compara">${pg?`Esse dinheiro cai na <strong>${diaSemana(pg.paga).toLowerCase()}, ${porExtenso(pg.paga)}</strong>${S.pagos[k+':'+pg.de]?', e você já marcou que recebeu':''}.`:'Pago na hora, no Pix ou em dinheiro.'}</p>
  ${falta?`<div class="recado">${plural(falta,'corrida está','corridas estão')} sem valor. Toque nela para colocar.</div>`:''}
  <ol class="paradas">${l.map((c,i)=>{const t=x.ts.find(t=>t.corridas.includes(c)),z=t.corridas.indexOf(c);return`<li><span class="num d${k}">#${c.n||i+1}</span><button class="par" data-act="valor-corrida" data-t="${t.inicio}" data-i="${z}"><span>${c.pin?`<span class="rua">${esc(c.e||'Corrida do iFood')}</span>${c.r&&c.r!=='aqui'?`<small>Pegou em ${esc(c.r)}</small>`:''}`:`${c.r?`<small>De ${esc(c.r)}${c.rb&&!c.r.includes(c.rb)?`, ${esc(c.rb)}`:''}</small>`:''}<span class="rua">${esc(c.e||(k==='ifood'?'Corrida do iFood':'Corrida do grupo'))}</span>${c.eb&&!c.e.includes(c.eb)?`<small>${esc(c.eb)}</small>`:''}`}
    <small>${c.esq?'Colocada depois':c.pegou?`Pegou ${hora(c.pegou)}, entregou ${hora(c.em)}`:`Entregou ${hora(c.em)}`}</small>${temAB(c)?`<small>${quilometros(c.ab)}${c.val?`, ${reais(c.val/c.ab)} por km`:''}</small>`:''}</span><span class="lado ${c.val?'':'aviso'}">${c.val?reais(c.val):'Pôr valor'}</span></button></li>`}).join('')}</ol><button class="link" data-act="faltou-dia" data-t="${k}">Colocar corrida que faltou</button>`}
function folhaValorCorrida(t,i){const c=t.corridas[i];
  abrirFolha(`<h2>Corrida #${c.n||i+1}</h2><form><label class="campo"><span>Retirou em</span><input id="vc-r" autocomplete="off" enterkeyhint="done" placeholder="Comércio ou rua e número" value="${esc(c.r||'')}"></label><label class="campo"><span>Entregou em</span><input id="vc-e" autocomplete="off" enterkeyhint="done" placeholder="Rua, número e bairro" value="${esc(c.e||'')}"></label><div class="campo"><span>Valor</span><input id="vc" class="grande" inputmode="numeric" enterkeyhint="done" data-reais value="${c.val?virgula(c.val):''}"></div>${D.campoPosicao(t,c)}<div class="passos"><button class="bt faixa">Salvar corrida</button><button type="button" class="bt perigo">Apagar esta corrida</button></div></form>`);
  D.ligaPosicao(t,c);
  folha.querySelector('form').onsubmit=async e=>{e.preventDefault();const val=numero($('#vc').value),pos=+$('#d-pos').value,novo={r:$('#vc-r').value.trim(),e:$('#vc-e').value.trim()};let perdeu='';
    /* endereço mudado: acha de novo no mapa, para a distância ficar certa */
    for(const k of['r','e'])if(novo[k]!==(c[k]||'')){espera('Procurando o endereço');const p=novo[k]?await D.achar(novo[k]).catch(()=>null):null;espera();
      c[k]=p?.txt?D.nomeLugar(p):novo[k];if(p?.at){c[k+'a']=D.ponto5(p);c[k+'b']=p.bairro||''}else{delete c[k+'a'];if(novo[k])perdeu=novo[k]}delete c.ab;delete c.abk}
    c.val=val;D.mover(t,c,pos);salvar();folha.close();telaDia(true);setTimeout(()=>D.distancias(),300);if(perdeu)aviso(`Salvo, mas não achei no mapa: ${perdeu}. A distância dela fica de fora.`)};
  folha.querySelector('.perigo').onclick=()=>{t.corridas.splice(t.corridas.indexOf(c),1);[...t.corridas].sort((a,b)=>a.n-b.n).forEach((x,k)=>x.n=k+1);salvar();folha.close();telaDia(true)}}

/* ---------- pacote entregue e não lançado, ou mudar um já guardado ---------- */
const baseO=(x,k)=>base(x.o)||k+1,porO=(a,b)=>base(a.o)-base(b.o)||String(a.o).localeCompare(String(b.o),'pt',{numeric:true});
/* todo mundo com número; duas rotas no mesmo dia repetem os números, então conta de novo na ordem da lista */
function numeraDia(l){l.forEach((y,k)=>{if(!y.o)y.o=String(k+1)});if(new Set(l.map(y=>String(y.o))).size===l.length)return;
  let u=0,ult=null;for(const y of l){const g=String(y.o).match(/^(\d+)(.*)$/)||[0,0,''],igual=g[1]===ult&&g[2];ult=g[1];if(!igual)u++;y.o=u+(g[2][0]==='*'?g[2]:'')}}
/* põe a parada no número n: as seguintes andam uma casa; pacotes da mesma casa (3*1, 3*2) andam juntos */
function porParada(d,x,n){
  const l=d.list;const muda=String(x.o||'')!==String(n);
  if(muda){for(const y of l)if(y!==x&&base(y.o)>=n)y.o=String(y.o).replace(/^\d+/,m=>+m+1);x.o=String(n)}
  const o=[...l.filter(y=>y!==x),x].sort((a,b)=>porO(a,b)),k=o.indexOf(x);
  /* fecha o buraco que ficou no número antigo */
  let u=0,ult=null;for(const y of o){const g=String(y.o).match(/^(\d+)(.*)$/)||[0,0,''];if(g[1]!==ult){ult=g[1];if(!/^[A-Z]/.test(g[2]))u++}y.o=u+g[2]}
  if(!x.em||(x.esq&&muda)){const a=o.slice(0,k).findLast(y=>y.em)?.em,b=o.slice(k+1).find(y=>y.em)?.em;const em=a&&b?(b>a?Math.round((a+b)/2):a+1000):a?a+60000:b?b-60000:0;if(em)x.em=em}
  d.list=o;contaDia(d)}
function contaDia(d){const f=d.list.filter(y=>!y.falhou);d.n=f.length;d.earned=soma(f,y=>y.v)}
function campoNumero(l,x){const r=l.filter(y=>y!==x),max=Math.max(0,...r.map((y,k)=>baseO(y,k)))+1;return`<div class="campo"><span>Que número ela foi?</span><div class="passo"><button type="button" class="bt" data-pos="-1" aria-label="Diminuir">−</button><input id="d-pos" inputmode="numeric" enterkeyhint="done" value="${x?base(x.o)||max:max}" aria-label="Número da entrega" data-max="${max}"><button type="button" class="bt" data-pos="1" aria-label="Aumentar">+</button></div><small id="d-pos-t" role="status"></small></div>`}
function ligaNumero(l,x,nomeDe,aviso2){const e=$('#d-pos'),max=+e.dataset.max,r=l.filter(y=>y!==x).sort(porO),v=()=>Math.max(1,Math.min(max,parseInt(e.value)||1)),
  mostra=()=>{const n=v(),a=r.filter((y,k)=>baseO(y,k)<n).at(-1),b=r.find((y,k)=>baseO(y,k)>=n);$('#d-pos-t').textContent=!r.length?'É a única.':`${a?`Depois de ${nomeDe(a)}`:''}${b?`${a?', antes':'Antes'} de ${nomeDe(b)}. ${aviso2}`:'. Fica por último.'}`;return n};
  folha.querySelectorAll('[data-pos]').forEach(b=>b.onclick=()=>{e.value=Math.max(1,Math.min(max,v()+ +b.dataset.pos));mostra()});e.oninput=mostra;e.onblur=()=>e.value=mostra();e.onkeydown=z=>{if(z.key==='Enter'){z.preventDefault();e.blur()}};mostra()}
const camposPacote=x=>`<div class="campo"><span>Endereço</span><input id="g-end" autocomplete="off" enterkeyhint="done" aria-label="Endereço" placeholder="Rua, número, bairro ou link" value="${esc(x?.a||'')}"></div><label class="campo"><span>Complemento</span><input id="g-comp" autocomplete="off" enterkeyhint="done" value="${esc(x?.c||'')}"></label>${campoValor(x?x.v:S.cfg.val,x?x.t:S.cfg.tipo)}`;
async function lePacote(x){let a=$('#g-end').value.trim();const lk=lerLink(a);let at=null;if(lk?.at){const e=await enderecoPerto(lk.at,S.cfg.city);a=e.txt||'Ponto no mapa';at=lk.at}else if(lk?.texto)a=lk.texto;
  if(!a){aviso('Coloque o endereço.');$('#g-end').focus();return null}
  const q=separaComplemento(a),v=leValor(folha),c=[$('#g-comp').value.trim(),q.comp].filter(Boolean).join(', ');
  if(!at&&(!x||x.a!==q.texto)){const g=await localizar(q.texto,{cidade:S.cfg.city,temChave:!!S.cfg.key}).catch(()=>null);if(g&&!g.cidade&&!g.soBairro)at=g.at}else if(!at)at=x?.at;
  return{a:q.texto[0].toUpperCase()+q.texto.slice(1),c,v:v.val,t:v.tipo,at:at?.map(n=>+n.toFixed(5))}}
/* dia já guardado */
function folhaPacoteDia(data,x){
  let d=S.days.find(y=>y.date===data);const l=d?.list||[];numeraDia(l);
  abrirFolha(`<h2>${x?'Entrega #'+x.o:'Entrega que faltou'}</h2><form>${camposPacote(x)}${campoNumero(l,x)}<div class="passos"><button class="bt faixa">${x?'Salvar entrega':'Colocar entrega'}</button>${x?'<button type="button" class="bt perigo" id="g-apaga">Apagar esta entrega</button>':''}</div></form>`);
  ligaNumero(l,x,y=>y.a.split(',').slice(0,2).join(','),'As seguintes mudam de número.');
  folha.querySelector('form').onsubmit=async e=>{e.preventDefault();const p=await lePacote(x);if(!p)return;const n=+$('#d-pos').value;
    if(!d){d={date:data,n:0,earned:0,km:0,routeGas:0,depGas:0,gas:0,list:[],rotas:[]};S.days.push(d);S.days.sort((a,b)=>b.date.localeCompare(a.date))}
    const y=x||{esq:1};for(const k of['a','c','v','t','at'])p[k]===undefined||p[k]===''?delete y[k]:y[k]=p[k];
    if(!x)d.list.push(y);porParada(d,y,n);salvar();folha.close();diaAberto=data;ir('dia');aviso(x?'Entrega salva.':`Colocada como #${y.o}.`)};
  if(x)$('#g-apaga').onclick=()=>{d.list.splice(d.list.indexOf(x),1);let u=0,ult=null;for(const y of d.list){const g=String(y.o||'').match(/^(\d+)(.*)$/);if(!g)continue;if(g[1]!==ult){ult=g[1];if(!/^[A-Z]/.test(g[2]))u++}y.o=u+g[2]}contaDia(d);salvar();folha.close();telaDia(true)}}
/* rota aberta: se ainda tem pacote numerado na bag, os números deles não mudam e a esquecida entra como 3A */
function folhaPacoteRota(){
  const l=S.items.filter(i=>i.num).sort(porNumero).map(i=>({o:i.num,a:i.addr,i})),naBag=l.some(x=>x.i.st==='pend');
  abrirFolha(`<h2>Entrega que faltou</h2><form>${camposPacote()}${campoNumero(l)}<div class="passos"><button class="bt faixa">Colocar entrega</button></div></form>`);
  ligaNumero(l,null,y=>y.a.split(',').slice(0,2).join(','),naBag?'Os números que estão na bag não mudam: ela entra com letra.':'As seguintes mudam de número.');
  folha.querySelector('form').onsubmit=async e=>{e.preventDefault();const p=await lePacote();if(!p||!S.run)return;const n=+$('#d-pos').value,dep=S.items.filter(i=>base(i.num)>=n&&i.num);let num=String(n);
    if(dep.some(i=>i.st==='pend')){let c=65;const b=n-1;while(S.items.some(i=>String(i.num)===b+String.fromCharCode(c)))c++;num=b+String.fromCharCode(c)}
    else dep.forEach(i=>i.num=String(i.num).replace(/^\d+/,m=>+m+1));
    const ord=S.items.filter(i=>i.num&&i.em).sort((a,b)=>a.em-b.em),a=ord.filter(i=>porNumero(i,{num})<0).at(-1)?.em,b=ord.find(i=>porNumero(i,{num})>0)?.em,em=a&&b?(b>a?Math.round((a+b)/2):a+1000):a?a+60000:b?b-60000:Date.now();
    const novoI={id:Date.now()+'-f',addr:p.a,val:p.v,tipo:p.t||'',...(p.c?{comp:p.c}:{}),st:'done',em:Math.min(em,Date.now()),num,...(p.at?{at:p.at,exato:true,prec:'rua'}:{at:null}),esq:1};
    const k=S.items.findIndex(i=>i.num&&porNumero(i,novoI)>0);S.items.splice(k<0?S.items.length:k,0,novoI);salvar();folha.close();telaRota();aviso(`Colocada como #${num}.`)}}
/* pela tela de Ganhos: escolhe o dia e o tipo */
function folhaFaltou(data){
  let tipo='grupo';abrirFolha(`<h2>O que faltou lançar?</h2><form><div class="troca tres" role="group">${[['pacote','Pacote'],['grupo','Grupo'],['ifood','iFood']].map(([k,t])=>`<button type="button" data-t="${k}" aria-pressed="${k===tipo}">${t}</button>`).join('')}</div><label class="campo"><span>Dia</span><input type="date" id="f-dia" value="${data}" max="${iso()}"></label><div class="passos"><button class="bt faixa">Continuar</button></div></form>`);
  folha.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tipo=b.dataset.t;folha.querySelectorAll('[data-t]').forEach(q=>q.setAttribute('aria-pressed',q===b))});
  folha.querySelector('form').onsubmit=e=>{e.preventDefault();const d=$('#f-dia').value;if(!d||d>iso())return aviso('Escolha o dia, até hoje.');folha.close();faltou(d,tipo)}}
function faltou(data,tipo){diaAberto=data;if(tipo!=='pacote')return D.esquecida(data,tipo);if(S.run?.saiu&&S.run.data===data){ir('rota');return folhaPacoteRota()}folhaPacoteDia(data)}

/* ---------- ganhos ---------- */
const diaSemana=s=>{const t=dia(s).toLocaleDateString('pt-BR',{weekday:'long'}).split('-')[0];return t[0].toUpperCase()+t.slice(1)};
const nomeDia=s=>{const h=dia(diaDeTrabalho()),n=Math.round((h-dia(s))/864e5);return(n===0?'Hoje, ':n===1?'Ontem, ':'')+porExtenso(s)};
/* app aberto de um dia para o outro: "hoje" muda sozinho */
let diaTela=diaDeTrabalho();
function virouDia(){if(document.hidden||diaDeTrabalho()===diaTela||document.querySelector('dialog[open]')||document.activeElement?.matches?.('input,textarea,select'))return;diaTela=diaDeTrabalho();if(ehPC)iniciaPC(true);else if(['ganhos','dia','delivery'].includes(pagina))desenhar()}
setInterval(virouDia,30000);document.addEventListener('visibilitychange',virouDia);addEventListener('pageshow',virouDia);addEventListener('focus',virouDia);
/* data errada: leva os pacotes e os turnos escolhidos para outro dia */
function folhaData(de){
  const d=S.days.find(x=>x.date===de),l=[...(d?[{t:`Pacotes, ${plural(d.n,'entrega','entregas')}`,v:n=>{const k=S.days.find(x=>x.date===n&&x!==d);S.days=S.days.filter(x=>x!==d&&x!==k);S.days.push({...(k?juntar(k,d):d),date:n});S.days.sort((a,b)=>b.date.localeCompare(a.date))}}]:[]),
    ...(S.run?.saiu&&S.run.data===de?[{t:'Rota de pacotes em andamento',v:n=>S.run.data=n}]:[]),
    ...(S.turno?.data===de?[{t:'Delivery em andamento',v:n=>S.turno.data=n}]:[]),
    ...S.turnos.filter(t=>t.data===de).map(t=>({t:`Delivery das ${hora(t.inicio)} às ${hora(t.fim)}, ${plural(t.corridas.length,'corrida','corridas')}`,v:n=>t.data=n}))];
  if(!l.length)return;const on=dia(de);on.setDate(on.getDate()-1);
  abrirFolha(`<h2>Mudar a data</h2><p>Está em <strong>${nomeDia(de)}</strong>. De que dia é de verdade?</p><form><label class="campo"><span>Dia certo</span><input type="date" id="m-dia" value="${iso(on)}" max="${iso()}"></label>${l.length>1?'<p style="margin-top:14px"><strong>O que muda de dia?</strong></p>':''}${l.map((x,k)=>`<label class="qual" ${l.length>1?'':'hidden'}><input type="checkbox" data-k="${k}" checked><span>${x.t}</span></label>`).join('')}<div class="passos"><button class="bt faixa">Mudar a data</button></div></form>`);
  folha.querySelector('form').onsubmit=e=>{e.preventDefault();const n=$('#m-dia').value,q=[...folha.querySelectorAll('[data-k]:checked')];if(!n||n>iso())return aviso('Escolha o dia, até hoje.');if(n===de)return aviso('Esse já é o dia de agora. Escolha outro.');if(!q.length)return aviso('Marque o que muda de dia.');
    q.forEach(c=>l[c.dataset.k].v(n));salvar();folha.close();diaAberto=n;telaDia();aviso(`Mudou para ${porExtenso(n)}.`)}}
let mostraDias=30,perGanho=ehPC?'mes':'hoje';
function telaGanhos(){
  const hoje=diaDeTrabalho(),real=iso(),dias=todosOsDias();diaTela=hoje;
  /* tudo o que ainda vai cair: pacotes por período, Delivery por semana quando não é pago na hora */
  const lotes={},lote=(k,fonte,p)=>lotes[k]??={k,fonte,...p,v:0,n:0,l:[]};
  dias.forEach(d=>{const q=periodo(d.date,S.cfg),p=lote(q.de,'pacotes',q);p.v+=d.earned;p.n+=d.n;p.l.push(...(d.list||[]))});
  const juntos=todosJuntos();
  for(const f of['ifood','grupo']){const cai=S.cfg[f==='ifood'?'payIfood':'payGrupo'];if(+cai)for(const x of juntos)for(const c of x[f]){const q=semana(x.date,cai),p=lote(f+':'+q.de,f,q);p.v+=c.val||0;p.n++}}
  const NF={pacotes:['Pacotes','#143d9b'],ifood:['iFood','#c3161c'],grupo:['Grupo','#5a3a9c']},etF=p=>`<span class="empresa" style="--c:${NF[p.fonte][1]}">${NF[p.fonte][0]}</span>`,qtd=p=>p.fonte==='pacotes'?plural(p.n,'entrega','entregas'):plural(p.n,'corrida','corridas');
  const todos=Object.values(lotes).filter(p=>p.v>0).sort((a,b)=>a.paga.localeCompare(b.paga)),chega=todos.filter(p=>!S.pagos[p.k]),pagos=todos.filter(p=>S.pagos[p.k]).reverse();
  const emp=p=>porEmpresa((p.l||[]).filter(i=>!i.falhou));
  const quando=p=>{const n=Math.round((dia(p.paga)-dia(real))/864e5);return n===0?'cai hoje':n===1?'cai amanhã':n>1?`em ${n} dias`:n===-1?'era ontem':`há ${-n} dias`};
  const receber=p=>p.v&&p.paga<=real,naHora=+S.cfg.payGrupo?0:soma(juntos.filter(x=>x.date.startsWith(hoje.slice(0,7))),x=>x.gG);
  const pagamentos=`<div class="sec"><h2>Próximos pagamentos</h2>${chega.length?`<span>${reais(soma(chega,p=>p.v))}</span>`:''}</div>
  ${chega.length?`<section class="holerite vem">${chega.map(p=>`<div class="cai"><div><strong class="${p.paga<real?'vermelho':''}">${diaSemana(p.paga)}, ${porExtenso(p.paga)}</strong> <small class="${p.paga<real?'vermelho':'apoio'}">${quando(p)}</small><p>${emp(p).length===1&&temNome(emp(p)[0][0])?selo(emp(p)[0][0]):etF(p)} ${qtd(p)}<br>de ${faixa(p)}</p></div><b>${reais(p.v)}</b>${emp(p).length>1?`<dl class="conta sub">${divisao(p.l)}</dl>`:''}${receber(p)?`<button class="bt verdao" data-act="recebi" data-p="${p.k}">${ic('ok')}Já recebi</button>`:''}</div>`).join('')}</section>`:'<p class="apoio" style="margin-bottom:14px">Nada para receber por enquanto.</p>'}
  ${naHora?`<p class="compara">${etF({fonte:'grupo'})} você recebe na hora, no Pix ou em dinheiro. Neste mês já foram <strong>${reais(naHora)}</strong>.</p>`:''}`;
  const tudo=juntos,mes=hoje.slice(0,7),d6=dia(hoje);d6.setDate(d6.getDate()-6);const sem0=iso(d6);
  const noPer={hoje:x=>x.date===hoje,semana:x=>x.date>=sem0,mes:x=>x.date.startsWith(mes),tudo:()=>true}[perGanho],per=somaDias(tudo.filter(noPer));
  const comRota=dias.filter(d=>d.date.startsWith(mes)&&d.rotas?.length),kmV=v=>soma(comRota,d=>soma(d.rotas.filter(r=>r.veh===v),r=>r.km)),usa=kmV('moto')>=kmV('carro')?'moto':'carro',outro=usa==='moto'?'carro':'moto';
  const dM=comRota.length?soma(comRota,d=>gasto(d,outro).rota-gasto(d).rota):0;
  const seMes=perGanho==='mes'&&Math.abs(dM)>=.01?`<p class="compara">Se tivesse entregado os pacotes sempre de ${outro}, sobrariam <strong class="${dM>0?'vermelho':'verde'}">${reais(Math.abs(dM))} a ${dM>0?'menos':'mais'}</strong> neste mês.</p>`:'';
  const sem=[...Array(7)].map((_,k)=>{const x=dia(hoje);x.setDate(x.getDate()-6+k);const s=iso(x),d=tudo.find(q=>q.date===s);return{s,p:d?.gP||0,g:d?.gG||0,i:d?.gI||0,v:d?.ganho||0,l:x.toLocaleDateString('pt-BR',{weekday:'short'}).slice(0,3)}}),max=Math.max(...sem.map(d=>d.v),1);
  $('#pg-ganhos').innerHTML=`<div class="topo"><h1>Ganhos</h1></div>
  <div class="troca tres" role="group" aria-label="Período">${[['hoje','Hoje'],['semana','7 dias'],['mes','Este mês'],...(ehPC?[['tudo','Tudo']]:[])].map(([k,t])=>`<button data-act="per-ganho" data-v="${k}" aria-pressed="${perGanho===k}">${t}</button>`).join('')}</div>${perGanho==='hoje'?`<p class="apoio do-dia">${diaSemana(hoje)}, ${porExtenso(hoje)}</p>`:''}
  ${per.n||per.km>.2?`${contaTotal(per)}${perGanho==='hoje'?'':quadro(per)+rende(per)}${seMes}${perGanho==='hoje'?`<button class="bt azul" data-act="dia" data-d="${hoje}" style="margin-bottom:22px">Ver o dia detalhado</button>`:''}`:`<p class="apoio" style="margin:6px 0 24px">${perGanho==='hoje'?'Nada feito hoje ainda. Quando você entregar um pacote ou fizer uma corrida, aparece aqui.':'Nada guardado neste período.'}</p>`}
  ${pagamentos}
  ${tudo.length?`<div class="sec"><h2>Dia a dia</h2></div>
  <div class="semana">${sem.map(d=>`<button data-act="dia" data-d="${d.s}" ${d.v?'':'disabled'}>${d.v?`<b>${Math.round(d.v)}</b>`:''}${d.v?['i','g','p'].map(k=>d[k]?`<i class="${k}" style="height:${d[k]/max*66}%"></i>`:'').join(''):'<i class="zero"></i>'}${d.s===hoje?'hoje':d.l}</button>`).join('')}</div>
  <p class="cores"><span class="p">Pacotes</span><span class="g">Grupo</span><span class="i">iFood</span></p>
  ${tudo.slice(0,mostraDias).map(d=>`<button class="lote" data-act="dia" data-d="${d.date}"><span><strong>${nomeDia(d.date)}</strong>${d.aberto?' <span class="apoio">em andamento</span>':''}<br><span class="apoio">${[d.nP?plural(d.nP,'pacote','pacotes'):'',d.grupo.length?d.grupo.length+' grupo':'',d.ifood.length?d.ifood.length+' iFood':''].filter(Boolean).join(', ')||quilometros(d.km)}</span><br><span class="apoio">${[d.seg>120?`${reais(d.ganho/(d.seg/3600))}/h`:'',d.km>.5?`${reais(d.ganho/d.km)}/km`:''].filter(Boolean).join(', ')}</span></span><span class="v"><span>${reais(d.ganho)}<small class="apoio">gastou ${reais(d.gasto)}</small><small class="${d.limpo<0?'vermelho':'verde'}">limpo ${reais(d.limpo)}</small></span>${ic('seta')}</span></button>`).join('')}${tudo.length>mostraDias?'<button class="link" data-act="mais-dias">Mostrar mais dias</button>':''}`:''}
  <button class="link" data-act="faltou">Lançar entrega ou corrida que faltou</button>
  ${pagos.length?`<div class="sec"><h2>Já recebidos</h2></div>${pagos.slice(0,12).map(p=>`<div class="lote"><div><p class="d">${porExtenso(p.paga)} ${etF(p)}</p><p class="apoio">${faixa(p)}</p></div><div class="v">${reais(p.v)}<br><button class="link" data-act="desfaz" data-p="${p.k}">Desfazer</button></div></div>`).join('')}`:''}`;
}

/* ---------- ajustes ---------- */
const TXT=['key','city','use','pick','payIfood','payGrupo'],INT=['stop','cut','pay1','pay2'],VEI=['moto','carro'];
function preencher(){
  for(const k of[...TXT,...INT])$('#c-'+k).value=S.cfg[k];
  for(const k of['dep','back','radar','som'])$('#c-'+k).checked=S.cfg[k];
  for(const v of VEI){$(`#${v}-kml`).value=String(S.cfg[v].kml).replace('.',',');$(`#${v}-price`).value=virgula(S.cfg[v].price);$(`#${v}-fuel`).value=S.cfg[v].fuel}
  for(const k of['home','depot'])$('#c-'+k).innerHTML=S.cfg[k]?`<span><strong>${esc(S.cfg[k])}</strong><small class="${S.cfg[k+'At']?'verde':'aviso'}">${S.cfg[k+'At']?'Confirmado no mapa':'Toque para confirmar no mapa'}</small></span>${ic('pino')}`:`<span>${k==='home'?'Procurar o endereço de casa':'Procurar o endereço do depósito'}</span>${ic('lupa')}`;
  $('#sugestoes').innerHTML=conhecidas.filter(n=>!S.cfg.valores.some(x=>x.n===n)).map(n=>`<button type="button" data-act="mais-valor" data-n="${esc(n)}">+ ${esc(n)}</button>`).join('');
  $('#valores').innerHTML=S.cfg.valores.map(linhaValor).join('')||linhaValor({n:'',v:0});mascara($('#valores'));
  telaInstalar();explica();telaConta();
}
const linhaValor=x=>`<div class="linha-valor" data-o="${esc(x.n)}" data-v="${x.v}"><input data-nome value="${esc(x.n)}" placeholder="Nome da empresa" aria-label="Nome da empresa" enterkeyhint="done" autocomplete="off"><input data-reais inputmode="numeric" enterkeyhint="done" value="${x.v?virgula(x.v):''}" placeholder="0,00" aria-label="Valor em reais"><button type="button" class="redondo" data-act="tira-valor" aria-label="Tirar este valor">${ic('x')}</button>${temNome(x.n)?`<button type="button" class="link app" data-act="ligar-app" data-n="${esc(x.n)}">${appDe(x)?'App para dar baixa ligado':'Ligar o app para dar baixa'}</button>`:''}</div>`;
const lerInt=k=>Math.max(k==='stop'?0:1,Math.min(k==='stop'?60:k==='cut'?27:31,Math.round(numero($('#c-'+k).value))));
function explica(){const c={cut:lerInt('cut'),pay1:lerInt('pay1'),pay2:lerInt('pay2')},h=new Date(),a=periodo(iso(new Date(h.getFullYear(),h.getMonth(),1)),c),b=periodo(iso(new Date(h.getFullYear(),h.getMonth()+1,0)),c);
  $('#pay-txt').textContent=`Neste mês: entregas de ${faixa(a)} caem em ${porExtenso(a.paga)}, e de ${faixa(b)} caem em ${porExtenso(b.paga)}.`}
for(const k of['cut','pay1','pay2'])$('#c-'+k).addEventListener('input',explica);
/* cada mudança em Ajustes é salva na hora */
function lerAjustes(){const c=S.cfg,antes=JSON.stringify(c),rota=[c.use,c.pick,c.dep,c.back,c.key,c.city].join();
  for(const k of TXT)c[k]=$('#c-'+k).value.trim();for(const k of INT)c[k]=lerInt(k);
  for(const k of['dep','back','radar','som'])c[k]=$('#c-'+k).checked;
  const velhos=c.valores;
  c.valores=[...document.querySelectorAll('#valores .linha-valor')].map((l,k)=>({o:l.dataset.o,ov:+l.dataset.v,n:l.querySelector('[data-nome]').value.trim(),v:numero(l.querySelector('[data-reais]').value)})).filter(x=>x.n||x.v>0).map((x,k)=>{
    x.n=x.n||'Valor '+(k+1);
    /* mudou o nome ou o preço: acerta os pacotes que já estão na lista */
    if(x.o&&(x.o!==x.n||x.ov!==x.v))for(const i of S.items)if(i.tipo===x.o){if(i.val===x.ov)i.val=x.v;i.tipo=x.n}
    if(x.o&&c.tipo===x.o){c.tipo=x.n;c.val=x.v}
    const app=velhos.find(y=>y.n===x.o||y.n===x.n)?.app;return{n:x.n,v:x.v,...(app?{app}:{})}});
  document.querySelectorAll('#valores .linha-valor').forEach(l=>{const n=l.querySelector('[data-nome]').value.trim();if(n){l.dataset.o=n;l.dataset.v=numero(l.querySelector('[data-reais]').value)}});
  if(c.valores.length&&!c.valores.some(x=>x.v===c.val&&x.n===c.tipo)){const x=c.valores.find(x=>x.n===c.tipo)||c.valores[0];c.val=x.v;c.tipo=x.n}
  for(const v of VEI)c[v]={kml:numero($(`#${v}-kml`).value),price:numero($(`#${v}-price`).value),fuel:$(`#${v}-fuel`).value};
  if(JSON.stringify(c)===antes)return false;
  if(S.run&&rota!==[c.use,c.pick,c.dep,c.back,c.key,c.city].join()){S.run.velha=true;if(!S.run.saiu)S.run.veh=c.use}
  salvar();return true}
$('#f-ajustes').onsubmit=e=>{e.preventDefault();document.activeElement?.blur()};
$('#f-ajustes').addEventListener('change',async e=>{
  if(!lerAjustes())return;
  if(e.target.id!=='c-key'||!S.cfg.key)return aviso('Salvo.');
  R.usarChave(S.cfg.key);aviso('Conferindo a chave.');
  try{await R.achar('Amparo, SP');aviso('Chave aceita. O mapa está pronto.')}catch(x){aviso(x.message)}});

/* ---------- endereço no mapa ---------- */
async function centroDaCidade(){const k='@'+S.cfg.city;if(!S.lugares[k]){const b=await ruasDe(S.cfg.city);if(b?.centro){S.lugares[k]=b.centro;salvar();return b.centro}if(!S.cfg.key)return null;R.usarChave(S.cfg.key);const g=await R.achar(S.cfg.city);if(!g)return null;S.lugares[k]=g.at;salvar()}return S.lugares[k]}
const lugarNoMapa=(titulo,texto,at,livre,fixo,prec,i)=>{R.usarChave(S.cfg.key);return escolherLugar({titulo,texto,at,livre,fixo,prec,comp:i?.comp,entrega:livre?{campo:()=>campoValor(i?i.val:S.cfg.val,i?i.tipo:S.cfg.tipo),le:leValor,liga:mascara,padrao:()=>({val:i?i.val:S.cfg.val,tipo:i?i.tipo:S.cfg.tipo})}:null,cidade:S.cfg.city,temChave:!!S.cfg.key,centro:centroDaCidade,gps:()=>gps(3000)})};
async function novaBusca(t){const l=await lugarNoMapa('Nova entrega',t,null,true);if(!l)return;novo(l.texto,l.at,l.fixo,l.prec,l);telaPacotes();aviso('Entrega adicionada.')}

/* ---------- instalar como aplicativo ---------- */
const instalado=()=>matchMedia('(display-mode: standalone)').matches;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();convite=e;if(pagina==='pacotes'&&!ouvindo)telaPacotes();telaInstalar()});
addEventListener('appinstalled',()=>{convite=null;aviso('Instalado. Abra pelo ícone na tela inicial.');telaInstalar()});
function telaInstalar(){const e=$('#instalar');e.hidden=instalado();
  e.innerHTML=`<h2>${ic('baixar')}Instalar no celular</h2><p class="apoio" style="margin-bottom:14px">${convite?'Vira um aplicativo com ícone na tela inicial, sem a barra do Chrome. Seus dados continuam os mesmos.':'No Chrome, toque nos três pontinhos lá em cima e em Adicionar à tela inicial. Depois abra pelo ícone. Seus dados continuam os mesmos.'}</p>${convite?'<button type="button" class="bt azul" data-act="instalar">Instalar aplicativo</button>':''}`}

/* ---------- teclado ---------- */
const deTexto=e=>e?.matches?.('input:not([type=checkbox])');
document.addEventListener('focusin',e=>{if(!deTexto(e.target))return;document.body.classList.add('digitando');if(e.target.inputMode==='numeric'||e.target.inputMode==='decimal')setTimeout(()=>e.target.select?.(),30)});
document.addEventListener('focusout',()=>setTimeout(()=>{if(!deTexto(document.activeElement))document.body.classList.remove('digitando')},60));
/* se o teclado foi fechado pelo celular, solta o campo para a barra de baixo voltar */
let altura=innerHeight;addEventListener('resize',()=>{if(innerHeight-altura>120&&deTexto(document.activeElement))document.activeElement.blur();altura=innerHeight});
$('#fecha-teclado').onclick=()=>document.activeElement?.blur();
$('#f-ajustes').addEventListener('keydown',e=>{if(e.key==='Enter'&&deTexto(e.target)){e.preventDefault();e.target.blur()}});

/* ---------- toques ---------- */
const FAZ={
  ditar(){if(!Voz)return aviso('Este navegador não tem ditado. Abra no Chrome.');if(ouvindo)pararDitado();else{ouvindo=true;escutar()}telaPacotes()},
  radar(){if(radarAtual)folhaRadar(radarAtual.r)},'marcar-radar'(){folhaRadar(null)},
  'per-ganho'(b){perGanho=b.dataset.v;const y=scrollY;telaGanhos();scrollTo(0,y)},
  'faltou-dia'(b){b.dataset.t?faltou(diaAberto,b.dataset.t):folhaFaltou(diaAberto)},faltou(){folhaFaltou(diaDeTrabalho())},'faltou-rota'(){folhaPacoteRota()},
  'editar-parada'(b){const d=S.days.find(d=>d.date===diaAberto),x=d?.list?.[+b.dataset.k];if(x)folhaPacoteDia(diaAberto,x)},
  'valor-corrida'(b){const t=S.turnos.find(t=>t.inicio===+b.dataset.t);if(t)folhaValorCorrida(t,+b.dataset.i);else{ir('delivery');aviso('Essa corrida é do turno aberto. Toque nela aqui para mudar.')}},
  async 'apagar-turno'(b){if(!await perguntar('Apagar este turno?','O tempo, os km e as corridas dele somem. Não dá para desfazer.','Apagar turno',true))return;S.turnos=S.turnos.filter(t=>t.inicio!==+b.dataset.i);salvar();telaDia()},
  digitar(){pararDitado();novaBusca('')},bipar(){pararDitado();bipar()},valor(){pararDitado();folhaValor()},
  abrir(b){pararDitado();const i=item(b.dataset.id);if(i)folhaEndereco(i)},
  'ver-rota'(){pararDitado();if(S.run&&!S.run.velha&&!S.run.semMapa&&pendentes().every(i=>S.run.ordem.includes(i.id)))return ir('rota');calcular()},
  ampliar(b){const g=$('#mapa').classList.toggle('grande');b.setAttribute('aria-pressed',g);b.setAttribute('aria-label',g?'Diminuir o mapa':'Ampliar o mapa');enquadrar()},
  dia(b){diaAberto=b.dataset.d;sim={};ir('dia')},'mais-dias'(){mostraDias+=60;const y=scrollY;telaGanhos();scrollTo(0,y)},
  'sim-veh'(b){sim.veh=b.dataset.v;telaDia(true)},'sim-pick'(b){sim.pick=b.dataset.v;telaDia(true)},
  'muda-data'(){folhaData(diaAberto)},
  async 'apagar-dia'(){const d=diaAberto;if(!await perguntar('Apagar os pacotes deste dia?',`As entregas de pacotes de ${porExtenso(d)} e os valores delas somem dos seus ganhos. Não dá para desfazer.`,'Apagar dia',true))return;S.days=S.days.filter(x=>x.date!==d);salvar();ir('ganhos');aviso('Dia apagado.')},
  'por-valor'(b){const x=S.cfg.valores[b.dataset.k],e=b.closest('.campo').querySelector('[data-valor]');e.value=virgula(x.v);e.dataset.tipo=x.n;b.parentNode.querySelectorAll('button').forEach(q=>q.setAttribute('aria-pressed',q===b))},
  'outro-valor'(b){const e=b.parentNode.querySelector('[data-valor]');b.remove();e.hidden=false;e.focus()},
  'usar-valor'(b){const x=S.cfg.valores[b.dataset.k];S.cfg.val=x.v;S.cfg.tipo=x.n;salvar();const y=scrollY;telaPacotes();scrollTo(0,y)},
  'mais-valor'(b){const n=b.dataset.n||'',u=$('#valores').lastElementChild;if(u&&!u.querySelector('[data-nome]').value&&!u.querySelector('[data-reais]').value)u.remove();
    $('#valores').insertAdjacentHTML('beforeend',linhaValor({n:'',v:0}));mascara($('#valores'));const l=$('#valores').lastElementChild;l.querySelector('[data-nome]').value=n;if(n){b.remove();lerAjustes()}l.querySelector(n?'[data-reais]':'[data-nome]').focus()},
  'tira-valor'(b){b.closest('.linha-valor').remove();if(!$('#valores').children.length)$('#valores').innerHTML=linhaValor({n:'',v:0});mascara($('#valores'));if(lerAjustes())aviso('Salvo.')},
  async 'limpar-lista'(){if(!await perguntar('Apagar todos os pacotes?',`Os ${S.items.length} pacotes da lista somem. Seus ganhos guardados não mudam.`,'Apagar pacotes',true))return;S.items=[];S.run=null;G.parar();apaga();salvar();desenhar();aviso('Lista apagada.')},
  'excluir-rota'(){const f=S.items.filter(i=>i.st==='done').length;
    abrirFolha(`<h2>Excluir esta rota?</h2><p>${f?`<strong>${f===1?'1 entrega já feita não vai':f+' entregas já feitas não vão'} para Ganhos.</strong> Para guardar, volte e use Encerrar o dia.`:'O caminho calculado é apagado. Seus ganhos guardados não mudam.'}</p><div class="passos"><button class="bt" value="rota">Excluir a rota e manter os pacotes</button><button class="bt perigo" value="tudo">Excluir a rota e os pacotes</button><button class="bt" value="">Voltar</button></div>`);
    folha.querySelectorAll('button').forEach(b=>b.onclick=()=>{folha.close();if(!b.value)return;G.parar();apaga();S.run=null;S.items=b.value==='tudo'?[]:S.items.map(({em,prev,num,sub,marc,bag,vg,...i})=>({...i,st:'pend'}));salvar();ir('pacotes');aviso(b.value==='tudo'?'Rota e pacotes excluídos.':'Rota excluída. Os pacotes continuam na lista.')})},
  async numerar(){if(!S.run.numerado&&!await semPerdidos())return;S.run.numerado=true;salvar();ordemSep='fala';buscaSep='';soFalta=false;ir('separar')},'volta-rota'(){ir('rota')},
  'ordem-sep'(b){ordemSep=b.dataset.v;soFalta=false;telaSeparar();scrollTo(0,0)},
  'limpa-sep'(){buscaSep='';const q=$('#sep-q');q.value='';listaSep();q.focus()},
  'so-falta'(){soFalta=!soFalta;listaSep()},
  'fala-sep'(b){ouveSep=!ouveSep;b.setAttribute('aria-pressed',ouveSep);if(ouveSep){aviso('Fale a rua ou o número. Achou? Toque nele ou diga “ok” para marcar.');ouvirSep()}else vozSep?.stop()},
  marcar(b){const i=item(b.dataset.id),c=ordemSep==='bag'?'bag':'marc',achou=!!buscaSep,digitou=document.body.classList.contains('digitando')||document.activeElement===$('#sep-q');i[c]=!i[c];navigator.vibrate?.(40);salvar();
    /* achou e marcou: limpa a busca, pronto para o próximo pacote */
    if(achou&&i[c]){buscaSep=$('#sep-q').value='';if(digitou)$('#sep-q').focus();const t=S.items.filter(x=>x.st==='pend'&&x.num),n=t.filter(x=>x[c]).length;aviso(`${etiqueta(i)} ${c==='bag'?'guardado':'marcado'}. ${n===t.length?'Foi o último, terminou!':n+' de '+t.length+'.'}`)}
    if(S.items.filter(x=>x.st==='pend'&&x.num).every(x=>x[c])){soFalta=false;navigator.vibrate?.([80,60,80,60,200])}
    listaSep()},
  refazer(){const escrito=S.run?.numerado||S.run?.saiu;
    abrirFolha(`<h2>Refazer rota</h2><p>O app calcula a melhor ordem de novo, saindo de onde você está, e junta os pacotes da mesma casa.</p><div class="passos">
      <button class="bt ${escrito?'faixa':''}" value="ordem">Manter os números que já escrevi</button><p class="apoio">Só a ordem de entrega muda. O app diz qual número pegar em cada parada.</p>
      <button class="bt ${escrito?'':'faixa'}" value="tudo">Dar números novos</button><p class="apoio">Fica tudo em sequência, mas precisa escrever de novo nos pacotes.</p>
      <button class="bt" value="">Voltar</button></div>`);
    folha.querySelectorAll('button').forEach(b=>b.onclick=()=>{folha.close();if(b.value)calcular(b.value)})},
  'volta-ganhos'(){ir('ganhos')},
  async lugar(b){const k=b.dataset.k,l=await lugarNoMapa(k==='home'?'Endereço de casa':'Endereço do depósito',S.cfg[k],S.cfg[k+'At']);if(!l)return;S.cfg[k]=l.texto;S.cfg[k+'At']=l.at;if(S.run)S.run.velha=true;salvar();preencher();aviso(l.at?'Endereço confirmado e salvo.':'Endereço salvo, mas sem o ponto no mapa.')},
  async instalar(){if(!convite)return;convite.prompt();await convite.userChoice;convite=null;desenhar();telaInstalar()},
  depois(){S.semConvite=true;salvar();desenhar()},
  pacotes(){ir('pacotes')},ajustes(){ir('ajustes')},
  'ver-bags'(){verBags()},'usar-plano'(b){usarPlano(+b.dataset.n,b.dataset.v)},'bag-sep'(b){bagSep=+b.dataset.n;telaSeparar()},
  'proxima-bag'(b){S.run.bagAt=+b.dataset.n;G.agora();horarios();salvar();navigator.vibrate?.(120);ir('rota');aviso(`Bag ${b.dataset.n}. Boa rota!`)},
  veiculo(b){if(b.dataset.v==='carro'&&S.run.bags>1&&S.run.planos)return usarPlano(1,'carro');S.run.veh=b.dataset.v;salvar();const y=scrollY;telaRota();scrollTo(0,y)},
  async iniciar(){
    if(S.turno)return aviso('Pare de rodar no Delivery antes de iniciar a rota de pacotes.');
    if(!S.run.numerado&&!await semPerdidos())return;
    espera('Ligando o GPS');const at=await gps(2000);espera();
    if(at&&S.run.ini&&!S.run.semMapa&&R.reta(at,S.run.ini)>.3){
      const refaz=!S.run.numerado&&await perguntar('Você está em outro lugar','A ordem foi calculada de outro ponto. Se você já escreveu os números nos pacotes, mantenha.','Refazer a ordem (os números mudam)',false,'Manter os números');
      await calcular(refaz?'tudo':true);if(!S.run||(refaz&&R.reta(at,S.run.ini)>.5))return;
      if(refaz)return aviso('Ordem refeita daqui. Confira os números e toque em Iniciar.')}
    if(!at)aviso('Sem GPS, o app conta só os km calculados. Libere a localização nas permissões do Chrome.');
    S.run.gps=G.novaTrilha();S.run.saiu=true;delete S.run.planos;if(S.run.bags>1)S.run.bagAt=Math.min(...pendentes().map(bagDe));S.run.data=iso();S.run.inicio=Date.now();S.run.prevSeg=S.run.semMapa?0:numeros().seg-(S.run.volta?.seg||0);horarios();salvar();ligarGravador();G.agora();ir('rota')},
  entreguei(b){const a=item(b.dataset.id),l=destaCasa(a,daVez()).filter(i=>!fora.has(i.id));if(!l.length)return aviso('Marque pelo menos um pacote.');
    G.agora();l.forEach((i,k)=>Object.assign(i,{st:'done',em:Date.now()+k}));fora.clear();navigator.vibrate?.(120);horarios();salvar();ir('rota');if(l.length>1)aviso(`${l.length} pacotes entregues.`)},
  'da-casa'(b){const id=b.dataset.id;fora.has(id)?fora.delete(id):fora.add(id);b.setAttribute('aria-pressed',!fora.has(id));$('#bt-entreguei span').textContent=textoEntreguei(destaCasa(daVez()[0],daVez()))},
  'nao-deu'(b){const l=destaCasa(item(b.dataset.id),daVez()).filter(i=>!fora.has(i.id));if(!l.length)return aviso('Marque pelo menos um pacote.');
    G.agora();l.forEach((i,k)=>Object.assign(i,{st:'fail',em:Date.now()+k}));fora.clear();horarios();salvar();ir('rota');aviso(`${l.length>1?l.length+' marcados':'Marcado'}. No fim do dia ${l.length>1?'voltam':'ele volta'} para a lista.`)},
  'ligar-app'(b){folhaApp(b.dataset.n)},'modo-mapa'(){trocaModo()},
  encerrar,
  recebi(b){S.pagos[b.dataset.p]=iso();salvar();desenhar();aviso('Pagamento marcado como recebido.')},
  desfaz(b){delete S.pagos[b.dataset.p];salvar();desenhar()},
  async backup(){salvar();const txt=JSON.stringify({feita:Date.now(),...S,cfg:{...S.cfg,key:''}}),nome=`minhas-entregas-${iso()}.txt`,arq=new File([txt],nome,{type:'text/plain'});
    if(navigator.canShare?.({files:[arq]})&&matchMedia('(pointer:coarse)').matches)try{return await navigator.share({files:[arq]})}catch(e){if(e.name==='AbortError')return}
    const u=URL.createObjectURL(arq),l=document.createElement('a');l.href=u;l.download=nome;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),2e4);aviso('Arquivo salvo em Downloads.')},
  restaurar(){abrirFolha('<h2>Abrir uma cópia</h2><p>Escolha o arquivo que você mandou do outro aparelho. Ele começa com “minhas-entregas”.</p><form><label class="campo"><span>Arquivo</span><input type="file" id="r-arq" accept=".txt,.json,text/plain,application/json"></label><label class="campo"><span>Ou cole a cópia em texto</span><input id="r-txt" autocomplete="off"></label><button class="bt faixa">Abrir cópia</button></form>');
    folha.querySelector('form').onsubmit=async e=>{e.preventDefault();let d;
      try{const f=$('#r-arq').files[0];d=JSON.parse(f?await f.text():$('#r-txt').value);if(!Array.isArray(d.items)||!Array.isArray(d.days))throw 0}catch{return aviso('Essa cópia não está completa. Escolha o arquivo certo ou mande de novo.')}
      folha.close();
      const tem=S.days.length||S.turnos.length||S.items.length;
      if(tem){if(!await perguntar('Juntar com o que está aqui?','Entra o que está na cópia e falta neste aparelho. Nada daqui é apagado.','Juntar'))return;Nv.juntaCopia(S,carregar(d))}
      else{if((d.run?.saiu||d.turno)&&await perguntar('Tem uma rota aberta nessa cópia','Quer continuar ela neste aparelho? Se for só para olhar, ela fica no outro e aqui aparece o que já foi encerrado.','Só olhar aqui',false,'Continuar a rota aqui')){d.run=null;d.turno=null}
        const k=S.cfg.key;G.parar();S=carregar(d);S.cfg.key=k}
      salvar();preencher();if(gravando())ligarGravador();aviso('Cópia aberta.');ir('ganhos')}},
  conta(){mostraLogin(true)},assumir(){Nv.assumir()},
  async sincronizar(){const ok=await guardaTudo();telaConta();aviso(ok?'Tudo guardado na sua conta.':FALA[Nv.estado().erro]||FALA.servidor)},
  'codigo-novo'(){folhaSenha('Código novo','O código antigo deixa de valer.','Ver código novo',async k=>mostraCodigo(await Nv.codigoNovo(k)))},
  'trocar-senha'(){folhaSenha('Trocar a senha','Os outros aparelhos vão pedir a senha nova.','Trocar senha',async(k,nk)=>{const c=await Nv.codigoNovo(k,nk);guardaTrava(nk);mostraCodigo(c,'Senha trocada')},true)},
  'apagar-conta'(){folhaSenha('Apagar a conta','Apaga da internet e deste aparelho as entregas, os ganhos e os endereços. Não dá para desfazer.','Apagar tudo',async k=>{await Nv.apagarConta(k);G.parar();S=carregar();[CHAVE,LOGIN,SESSAO].forEach(x=>localStorage.removeItem(x));location.reload()})},
  async sair(){
    if(ehPC){espera('Saindo');await Nv.sair();Nv.esquece();[CHAVE,LOGIN,SESSAO,CHAVE+'.copia'].forEach(x=>localStorage.removeItem(x));return location.reload()}
    if(gravando())return aviso('Encerre a rota antes de sair.');
    if(Nv.ligada()){const ok=await guardaTudo();
      if(!ok&&Nv.estado().pendente&&!await perguntar('Sair sem guardar?','Sem internet, o que você fez por último ainda não subiu. Fica neste celular e sobe quando você entrar de novo.','Sair mesmo assim'))return;
      await Nv.sair()}
    localStorage.removeItem(SESSAO);trancar();desenhar()}
};
document.addEventListener('click',e=>{const p=e.target.closest('[data-pg]');if(p)return ir(p.dataset.pg==='pacotes'&&p.closest('.barra')&&S.run?.saiu&&!['rota','pacotes','separar'].includes(pagina)?'rota':p.dataset.pg);const b=e.target.closest('[data-act]');if(b)FAZ[b.dataset.act]?.(b)});

/* ---------- conta ---------- */
/* LOGIN guarda só a conferência da senha, para abrir o app sem internet */
const FALA={'sem-internet':'Sem internet. Tente de novo quando tiver sinal.',senha:'Usuário ou senha não conferem.',existe:'Esse usuário já existe. Se for você, toque em Já tenho conta. Se não, escolha outro nome.',usuario:'O usuário precisa ter de 3 a 60 letras.',espere:'Muitas tentativas. Espere 15 minutos e tente de novo.',cheio:'As contas novas estão fechadas por enquanto.',parada:'Esta conta está parada. Fale com quem cuida do app.',codigo:'Usuário ou código não conferem.',entrar:'Entre na conta de novo.',servidor:'O servidor não respondeu direito. Tente de novo daqui a pouco.'};
let modo='entrar',podeVoltar=false;
const guardaTrava=async k=>localStorage.setItem(LOGIN,'2:'+await Nv.resumo(k));
const velha=()=>{const t=localStorage.getItem(LOGIN);return t&&!t.startsWith('2:')?t:''};
/* a tela de espera é da própria conta: pode trocar os dados com ela aberta */
let esperaConta=false;
async function guardaTudo(){espera('Guardando na internet');esperaConta=true;try{return await Nv.sincroniza({tudo:true})}finally{esperaConta=false;espera()}}
const temDados=()=>S.days.length+S.turnos.length+S.items.length>0;
function telaLogin(m=modo,erro=''){
  modo=m;const criar=m==='criar',cod=m==='codigo';
  $('#l-tit').textContent=criar?'Criar conta':cod?'Esqueci a senha':'Minhas Entregas';
  $('#l-sub').textContent=criar?'A mesma conta vale no celular e no computador.':cod?'Use o código que apareceu quando você criou a conta e escolha uma senha nova.':'Entre para ver suas entregas.';
  $('#l-ok').textContent=criar?'Criar conta e entrar':cod?'Trocar senha e entrar':'Entrar';
  $('#l-de-novo').hidden=!criar&&!cod;$('#l-cod').hidden=!cod;$('#l-esqueci').hidden=m!=='entrar';$('#l-ou').hidden=m!=='entrar';
  $('#l-senha').textContent=cod?'Senha nova':'Senha';$('#l-troca').textContent=m==='entrar'?'Criar conta':'Já tenho conta, entrar';$('#l-volta').hidden=!podeVoltar;
  $('#l-pass').autocomplete=m==='entrar'?'current-password':'new-password';$('#l-pass').value=$('#l-pass2').value='';$('#l-erro').textContent=erro;$('#login').scrollTop=0;
}
const mostraLogin=volta=>{podeVoltar=!!volta;telaLogin('entrar');if(Nv.usuario()&&!$('#l-user').value)$('#l-user').value=Nv.usuario();$('#login').classList.add('on')};
/* quem já estava dentro continua dentro, mesmo sem internet; o computador só abre com a conta */
function trancar(){
  if(Nv.ligada()||(!ehPC&&localStorage.getItem(LOGIN)&&+localStorage.getItem(SESSAO)>Date.now()))$('#login').classList.remove('on');else mostraLogin()}
$('#l-troca').onclick=()=>{telaLogin(modo==='entrar'?'criar':'entrar');$('#l-user').focus()};
$('#l-esqueci').onclick=()=>{telaLogin('codigo');$('#l-user').focus()};
$('#l-volta').onclick=()=>$('#login').classList.remove('on');
$('#login form').onsubmit=async e=>{e.preventDefault();
  const u=$('#l-user').value.trim(),s=$('#l-pass').value,erro=t=>{$('#l-erro').textContent=t;$('#l-erro').scrollIntoView({block:'nearest'})};erro('');
  if(!u)return erro('Preencha o usuário.');if(!s)return erro('Preencha a senha.');
  if(modo!=='entrar'){if(s.length<8)return erro('A senha precisa de 8 letras ou números, ou mais.');if(s!==$('#l-pass2').value)return erro('As duas senhas estão diferentes.')}
  if(modo==='codigo'&&$('#l-codigo').value.replace(/[^a-z0-9]/gi,'').length!==16)return erro('O código tem 16 letras e números.');
  /* dados de outra conta neste aparelho: não mistura */
  const dono=Nv.usuario(),outro=dono&&dono!==Nv.nomeLimpo(u);
  if(outro&&!ehPC){
    if(Nv.estado().pendente||(!Nv.ligada()&&temDados()&&!await perguntar(`Trocar de conta?`,`Este celular tem as entregas de <strong>${esc(dono)}</strong>. Elas saem daqui e continuam guardadas na conta dela.`,'Trocar de conta')))return Nv.estado().pendente?erro(`Ainda tem entregas de ${dono} que não subiram. Entre com essa conta primeiro.`):0}
  const bt=$('#l-ok');bt.disabled=true;espera(modo==='entrar'?'Entrando':modo==='criar'?'Criando a conta':'Trocando a senha');
  let cod='';
  try{
    const k=await Nv.chave(u,s),era=velha()&&velha()===await Nv.resumo(u.toLowerCase()+':'+s);
    try{
      if(modo==='codigo')cod=await Nv.recuperar(u,$('#l-codigo').value,k);
      else if(modo==='criar')cod=await Nv.criar(u,k);
      else await Nv.entrar(u,k)}
    catch(x){
      const f=x.cod;if(!f)throw x;
      if(modo==='entrar'&&f==='sem-conta'){
        /* conta que só existia neste celular: sobe para a internet com o mesmo usuário e senha */
        if(!era||ehPC)return erro(ehPC?'Essa conta ainda não existe. Se você já usa o app no celular, entre primeiro por lá.':velha()?'Usuário ou senha diferentes dos que você usa neste celular. Confira. Se não lembrar, toque em Criar conta: suas entregas continuam.':'Essa conta não existe. Confira o usuário ou toque em Criar conta.');
        if(s.length<8)return telaLogin('criar','Sua conta agora fica na internet e precisa de uma senha com 8 letras ou números. Escolha uma nova aqui. Suas entregas continuam.');
        cod=await Nv.criar(u,k)}
      else if(modo==='entrar'&&f==='sem-internet'&&!ehPC&&(era||localStorage.getItem(LOGIN)==='2:'+await Nv.resumo(k))){localStorage.setItem(SESSAO,Date.now()+30*864e5);$('#login').classList.remove('on');desenhar();return aviso('Aberto sem internet. Seus dados sobem quando tiver sinal.')}
      else return erro(FALA[f]||FALA.servidor)}
    if((outro||ehPC)&&!gravando()){const c=S.cfg.key;S=carregar();if(!ehPC&&!outro)S.cfg.key=c;localStorage.setItem(CHAVE,JSON.stringify(S))}
    await guardaTrava(k);localStorage.setItem(SESSAO,Date.now()+30*864e5);
    espera(ehPC?'Buscando suas entregas':temDados()?'Guardando suas entregas na conta':'Buscando suas entregas');
    const ok=await Nv.sincroniza({tudo:true});
    $('#l-pass').value=$('#l-pass2').value=$('#l-codigo').value='';$('#login').classList.remove('on');
    if(ehPC)iniciaPC();else{preencher();desenhar()}
    if(!ok)aviso('Você entrou, mas os dados ainda não vieram. O app tenta de novo sozinho.');
  }catch(x){console.warn(x);erro(FALA[x.cod]||FALA.servidor)}
  finally{bt.disabled=false;espera();if(cod)mostraCodigo(cod)}};
/* aparece uma vez só */
function mostraCodigo(c,tit='Guarde este código'){
  abrirFolha(`<h2>${tit}</h2><p>${tit==='Guarde este código'?'':'<strong>Guarde este código novo.</strong> '}Se você esquecer a senha, só ele abre sua conta. Ele não aparece de novo.</p><p class="codigo">${c}</p><div class="passos"><button class="bt faixa" data-f="copia">Copiar código</button><button class="bt" data-f="ok">Já guardei</button></div>`);
  folha.querySelector('[data-f=ok]').onclick=()=>folha.close();
  folha.querySelector('[data-f=copia]').onclick=async e=>{try{await navigator.clipboard.writeText(`Código do Minhas Entregas (${Nv.usuario()}): ${c}`);e.target.textContent='Copiado. Cole num lugar seu'}catch{aviso('Não deu para copiar. Anote ou tire um print.')}}}
function folhaSenha(tit,txt,sim,faz,nova){
  abrirFolha(`<h2>${tit}</h2><p>${txt}</p><form><input type="text" autocomplete="username" value="${esc(Nv.usuario())}" hidden><label class="campo"><span>${nova?'Senha de agora':'Sua senha'}</span><input type="password" id="s-1" autocomplete="current-password"></label>${nova?'<label class="campo"><span>Senha nova</span><input type="password" id="s-2" autocomplete="new-password"></label><label class="campo"><span>Repita a senha nova</span><input type="password" id="s-3" autocomplete="new-password"></label>':''}<p class="vermelho" id="s-erro" role="alert"></p><button class="bt ${sim==='Apagar tudo'?'perigo':'faixa'}">${sim}</button></form>`);
  folha.querySelector('form').onsubmit=async e=>{e.preventDefault();const erro=t=>$('#s-erro').textContent=t,a=$('#s-1').value,b=$('#s-2')?.value;
    if(!a)return erro('Preencha a senha.');if(nova){if(b.length<8)return erro('A senha nova precisa de 8 letras ou números, ou mais.');if(b!==$('#s-3').value)return erro('As duas senhas novas estão diferentes.')}
    espera('Um instante');try{const u=Nv.usuario(),k=await Nv.chave(u,a),nk=nova?await Nv.chave(u,b):'';await faz(k,nk)}catch(x){if($('#s-erro'))erro(x.cod==='senha'?'Senha errada.':FALA[x.cod]||FALA.servidor)}finally{espera()}}}
function telaConta(){const e=$('#conta');if(!e)return;const x=Nv.estado();
  e.innerHTML=x.ligada?`<p><strong>${esc(x.u)}</strong><br><span class="apoio">${x.erro?(x.erro==='sem-internet'?'Sem internet agora. O que mudou sobe quando tiver sinal.':'Não deu para guardar agora. O app tenta de novo sozinho.'):x.pendente?'Tem coisa para guardar na internet.':x.em?`Tudo guardado na internet, ${hora(x.em)}.`:'Conferindo.'}</span></p>
    <div class="dupla" style="margin:14px 0"><button type="button" class="bt" data-act="sincronizar">Guardar agora</button><button type="button" class="bt" data-act="sair">Sair</button></div>
    <div class="links"><button type="button" class="link" data-act="trocar-senha">Trocar a senha</button><button type="button" class="link" data-act="codigo-novo">Código para recuperar a senha</button><button type="button" class="link vermelho" data-act="apagar-conta">Apagar a conta</button></div>`
  :`<p class="apoio">Entre para usar a mesma conta no celular e no computador, e não perder nada se trocar de celular.</p><button type="button" class="bt azul" style="margin-top:14px" data-act="conta">Entrar na conta</button>`}

/* ---------- delivery ---------- */
const D=criarDelivery({S:()=>S,$,ic,esc,salvar,aviso,espera,folha,abrirFolha,perguntar,gps,porKm,comCidade,lugarNoMapa,Voz,pagina:()=>pagina,ir,ligarGravador:()=>ligarGravador(),apaga:()=>apaga(),painelNav:()=>painelNav(),mascara});
Object.assign(FAZ,D.acoes);

/* ---------- navegação no mapa ---------- */
let ultPos=null,foraDesde=0,refez=0,refazendo=false,curva='';
/* quem está sendo guiado: a rota de pacotes ou o Delivery */
const guia=()=>{if(S.run?.saiu){const a=daVez()[0],r=S.run,k=bagAgora();if(!a&&pendentes().length&&r.casa)return{id:'casa'+k,at:r.casa,t:r.voltas?.[k],por:t=>(r.voltas??={})[k]=t,pg:'rota',desenha:telaRota,chega:'Sua casa à frente'};return a?{id:a.id,at:a.at,t:r.trechos[a.id],por:t=>r.trechos[a.id]=t,pg:'rota',desenha:telaRota}:null}return D.guia()};
const gravando=()=>S.run?.saiu?S.run.gps:S.turno?.gps||null;
/* linha medida de cada caminho, e quantos metros dela já andei */
const medidas=new WeakMap(),linhaDe=t=>{if(!t?.pts||t.pts.length<2)return null;let m=medidas.get(t);if(!m){m={L:medir(t.pts),s:null};medidas.set(t,m)}return m};
let ultFix=null,contra=0;
function andou(p){
  if(p.prec>60)return;
  const a=guia(),t=a?.t,m=linhaDe(t);let vel=p.vel;
  if((vel==null||isNaN(vel))&&ultFix){const dt=(p.t-ultFix.t)/1000;vel=dt>.3?Math.min(35,R.reta(ultFix.at,p.at)*1000/dt):ultFix.vel}
  vel=vel||0;let rumo=vel>1.2&&p.rumo!=null&&!isNaN(p.rumo)?p.rumo:null;
  if(rumo===null&&ultPos&&R.reta(ultPos,p.at)>.008)rumo=rumoEntre(ultPos,p.at);
  if(!ultPos||R.reta(ultPos,p.at)>.008)ultPos=p.at;
  ultFix={at:p.at,t:p.t,vel};
  let linha=null,s=null,curva=null;
  const noFim=()=>velocimetro(p,vel,rumo??rumoVel,linha,s);if(rumo!==null)rumoVel=rumo;
  if(m){const j=projeta(m.L,p.at,m.s),folga=Math.max(25,Math.min(45,p.prec*1.3));
    if(j.longe<=folga){
      linha=m.L;s=m.s=j.s;
      /* na linha, mas andando ao contrário */
      if(vel>3&&rumo!==null&&Math.abs(giro(rumoEm(m.L,s),rumo))>130)contra++;else contra=0;
      if(contra>=4){linha=null;desviou(a,p,true)}else foraDesde=0;
      curva=proxima(m.L,t.curvas,s,'').m;
    }else desviou(a,p)}
  noFim();
  if(pagina!==a?.pg)return;
  seguir({at:p.at,rumo,vel,t:p.t,linha,s,curva});painelNav(p.at)}
/* ---------- velocidade e radar ---------- */
let rumoVel=null,velMostra=0,velEm=0,radarAtual=null,falouRadar={},ultBipe=0,som=null;
const kmh=v=>Math.round(v*3.6);
function velocimetro(p,vel,rumo,linha,s){
  Rd.preparar(p.at);
  velMostra=vel<.7?0:vel;velEm=Date.now();
  const lim=Rd.limite(p.at,rumo),v=velMostra*3.6;
  const lista=S.cfg.radar?Rd.todos(S.radares,S.radaresFora).filter(r=>R.reta(r.at,p.at)<2):[];mostrarRadares(lista);
  let x=null;if(S.cfg.radar&&velMostra>1.5)x=Rd.aFrente(lista,p.at,rumo,velMostra,linha,s);else if(S.cfg.radar&&radarAtual&&velMostra<=1.5)x=radarAtual;
  const max=x?x.r.v||lim||0:0,alto=!!x&&max>0&&v>max+.5&&velMostra>1.5;
  radarAtual=x;
  document.body.classList.toggle('alerta',alto);
  document.querySelectorAll('.veloc').forEach(e=>{e.innerHTML=`<b>${kmh(velMostra)}</b><small>km/h</small>${lim?`<i>${lim}</i>`:''}`;e.classList.toggle('alta',alto||(lim>0&&v>lim+.5))});
  const e=$('#radar');e.hidden=!x;
  if(x){const t=x.r.aprox?(x.m<20?'Trecho com radar':`Trecho com radar em ${metros(x.m)}`):x.m<15?'Radar aqui':`Radar a ${metros(x.m)}`;
    const h=`<i>${x.r.v||'?'}</i><span><strong>${t}</strong><small>${alto?'Diminua agora':esc(x.r.nome||(x.r.v?`Limite ${x.r.v} km/h`:'Limite não informado'))}</small></span>`;if(e.dataset.h!==h){e.dataset.h=h;e.innerHTML=h}
    if(!falouRadar[x.r.id]||Date.now()-falouRadar[x.r.id]>12e4){navigator.vibrate?.([200,100,200]);falar(`${x.r.aprox?'Trecho com radar':'Radar a '+Math.max(50,Math.round(x.m/50)*50)+' metros'}.${x.r.v?` Limite ${x.r.v}.`:''}`)}
    falouRadar[x.r.id]=Date.now();
    if(alto&&Date.now()-ultBipe>1800){ultBipe=Date.now();navigator.vibrate?.([120,80,120]);bipe()}}
}
function falar(t){if(!S.cfg.som||!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';u.rate=1.1;speechSynthesis.speak(u)}catch{}}
function bipe(){if(!S.cfg.som)return;try{som=som||new(window.AudioContext||window.webkitAudioContext)();som.resume?.();for(const k of[0,.18]){const o=som.createOscillator(),g=som.createGain(),t=som.currentTime+k;o.frequency.value=1150;g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.13);o.connect(g).connect(som.destination);o.start(t);o.stop(t+.14)}}catch{}}
/* sem GPS há alguns segundos, ou GPS desligado: não deixa velocidade velha nem alerta aceso */
setInterval(()=>{if(velEm&&Date.now()-velEm>5000){velEm=0;radarAtual=null;document.body.classList.remove('alerta');$('#radar').hidden=true;document.querySelectorAll('.veloc').forEach(e=>{e.innerHTML='<b>–</b><small>km/h</small>';e.classList.remove('alta')})}},1500);
/* marcar, corrigir ou tirar um radar */
function folhaRadar(r){
  const at=r?.at||ultFix?.at;if(!at)return aviso('Espere o GPS achar você.');let v=r?.v||0;
  abrirFolha(`<h2>${r?'Este radar':'Marcar radar aqui'}</h2><p>${r?esc(r.nome||'Radar do mapa')+(r.aprox?'. O ponto é aproximado: se você estiver nele agora, toque em “O radar é aqui”.':'.'):'Marque quando estiver ao lado dele. Escolha o limite:'}</p>
    <div class="chips">${[30,40,50,60,70,80,90,100].map(n=>`<button type="button" data-v="${n}" aria-pressed="${n===v}">${n}</button>`).join('')}</div>
    <div class="passos"><button class="bt faixa" data-f="ok">${r?'Salvar limite':'Marcar radar'}</button>${r?'<button class="bt" data-f="aqui">O radar é aqui</button><button class="bt perigo" data-f="tira">Não tem radar aqui</button>':''}</div>`);
  folha.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{v=+b.dataset.v;folha.querySelectorAll('[data-v]').forEach(q=>q.setAttribute('aria-pressed',q===b))});
  folha.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{const f=b.dataset.f;
    if(f!=='tira'&&!v)return aviso('Escolha o limite de velocidade.');
    if(r)r.meu?S.radares=S.radares.filter(x=>'e'+x.at!==r.id):S.radaresFora.push(r.id);
    if(f!=='tira')S.radares.push({at:(f==='aqui'||!r?ultFix?.at||at:at).map(n=>+n.toFixed(5)),v,nome:r?.nome||'Marcado por você'});
    radarAtual=null;salvar();folha.close();aviso(f==='tira'?'Radar tirado.':'Radar guardado.')})}
/* saiu do caminho: em poucos segundos refaz o pedaço até a próxima parada, a partir de onde está */
async function desviou(a,p,ja){
  if(!foraDesde)foraDesde=Date.now();
  if(refazendo||(!ja&&Date.now()-foraDesde<2500)||Date.now()-refez<8000||!S.cfg.key||document.hidden)return;
  refazendo=true;refez=Date.now();
  try{const c=await R.caminho([p.at,a.at]);if(!c.aprox&&guia()?.id===a.id){a.por(c.trechos[0]);foraDesde=contra=0;salvar();if(pagina===a.pg&&!folha.open){const y=scrollY;a.desenha();scrollTo(0,y)}}}catch(e){console.warn(e)}
  refazendo=false}
/* faixa com a próxima curva, em cima do mapa */
function painelNav(at){
  const e=$('#curva'),b=$('#modo-mapa'),a=guia(),m=linhaDe(a?.t);at=at||ultPos||gravando()?.ult?.at||S.run?.ini;
  b.hidden=!m||pagina!==a.pg;
  if(!m||!at||pagina!==a.pg){e.hidden=true;return}
  const j=projeta(m.L,at,m.s),q=proxima(m.L,a.t.curvas,j.s,a.chega||'Entrega à frente');
  const h=j.longe>45||contra>=4?'<div><strong>Fora do caminho</strong><span>Recalculando</span></div>':`<svg class="ic ${q.lado}" aria-hidden="true"><use href="#i-${q.lado==='fim'?'pino':q.lado}"/></svg><b>${metros(q.m)}</b><div><strong>${q.txt}</strong>${q.rua?`<span>${esc(q.rua)}</span>`:''}</div>`;
  if(h!==curva){e.innerHTML=h;curva=h}
  e.hidden=false}
aoMudarModo(m=>{const b=$('#modo-mapa');b.innerHTML=m==='perto'?ic('rota')+'<span>Ver caminho</span>':ic('mira')+'<span>Seguir</span>'});
/* tela acesa durante a rota */
let luz=null;
async function acesa(){if(luz||!gravando()||document.hidden)return;try{luz=await navigator.wakeLock?.request('screen');luz?.addEventListener('release',()=>luz=null)}catch{luz=null}}
const apaga=()=>{luz?.release().catch(()=>{});luz=null;document.body.classList.remove('alerta');$('#radar').hidden=true;radarAtual=null};

/* ---------- gravação do caminho ---------- */
let gravou=0;
function aoVivo(){const r=S.run,g=r?.gps;if(!g)return'';
  if(!g.ult)return'<i></i><span>Esperando o sinal do GPS</span>';
  return`<i class="on"></i><span><strong>${quilometros(g.km)} rodados</strong> em ${tempo((Date.now()-r.inicio)/1000)}${g.est>.1?`, sendo ${quilometros(g.est)} completados pelo mapa`:''}</span>`}
function ligarGravador(){if(ehPC||!gravando())return;R.usarChave(S.cfg.key);
  G.gravar(gravando,at=>{const e=$('#ao-vivo');if(e)e.innerHTML=aoVivo();D.vivo();if(Date.now()-gravou>10000){gravou=Date.now();salvar()}},andou);acesa()}
document.addEventListener('visibilitychange',()=>{if(ehPC||!gravando())return;if(document.hidden)salvar();else{ligarGravador();G.agora().then(()=>{salvar();if((pagina==='rota'||pagina==='delivery')&&!document.querySelector('dialog[open]'))desenhar()})}});
addEventListener('pagehide',()=>{if(!ehPC&&gravando())salvar()});

let pc=null;
if(ehPC){
  pc=criarPC({$,ic,esc,dias:todosJuntos,cor:n=>temNome(n)?cor(n,S.cfg.valores):'#56657a',estado:Nv.estado,atualizar:()=>Nv.sincroniza()});
  pc.aoVerDia(d=>{diaAberto=d;sim={};ir('dia')});
  document.querySelector('[data-aba=dia]').addEventListener('click',()=>{const l=todosJuntos();if(l.length){diaAberto=l.some(x=>x.date===diaAberto)?diaAberto:l[0].date;ir('dia')}});
}
function iniciaPC(manter){const y=scrollY;if(pc.mostra(manter)){telaGanhos();if(pc.qual()==='dia'){const l=todosJuntos();diaAberto=manter&&l.some(x=>x.date===diaAberto)?diaAberto:l[0].date;ir('dia')}if(manter)scrollTo(0,y)}}
if(ehPC){history.replaceState(null,'');trancar();iniciaPC()}else{
mascara(document);trancar();preencher();history.replaceState(null,'');ir('pacotes');if(S.run?.saiu||S.turno){ir(S.run?.saiu?'rota':'delivery');ligarGravador();G.agora()}}
if(!ehPC)setTimeout(()=>D.distancias(),6000);
/* conta: o que muda aqui sobe, o que mudou em outro aparelho desce */
Nv.ligar({S:()=>S,vazio:()=>carregar(),pc:ehPC,
  livre:()=>!document.querySelector('dialog[open]')&&(esperaConta||!$('#espera').classList.contains('on')||$('#login').classList.contains('on'))&&!refazendo,
  mudou(veio,parou){salvar();
    if(parou){G.parar();apaga();aviso('Sua rota continuou no outro celular.')}
    if($('#login').classList.contains('on'))return;
    if(ehPC)return iniciaPC(true);
    const mexendo=document.activeElement?.matches?.('input,textarea,select');
    if(veio.includes('agora')&&gravando())ligarGravador();
    if(pagina==='ajustes'){if(!mexendo)preencher()}else{preencher();if(!mexendo&&!ouvindo){if((pagina==='rota'||pagina==='delivery')&&parou)ir('pacotes');else{const y=scrollY;desenhar();scrollTo(0,y)}}}},
  caixa:x=>D.receber(x),
  fim(){if(pagina==='ajustes')telaConta();pc?.quando()},
  caiu(){if(ehPC)mostraLogin();else{localStorage.setItem(SESSAO,Math.max(+localStorage.getItem(SESSAO)||0,Date.now()+3*864e5));aviso('Entre na conta de novo para continuar guardando na internet.');telaConta();if(pagina==='pacotes')desenhar()}}});
/* texto que veio de fora: Compartilhar do WhatsApp ou outro app abrindo ?corrida= */
{const q=new URLSearchParams(location.search),t=q.get('corrida')||q.get('texto');if(t&&!ehPC){history.replaceState(history.state,'',location.pathname);
  const abre=()=>D.mensagem(t);$('#login').classList.contains('on')?new MutationObserver((_,o)=>{if(!$('#login').classList.contains('on')){o.disconnect();abre()}}).observe($('#login'),{attributes:true}):abre()}}
navigator.storage?.persist?.();
setTimeout(()=>ruasDe(S.cfg.city),1500); /* deixa a lista de ruas pronta */
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
