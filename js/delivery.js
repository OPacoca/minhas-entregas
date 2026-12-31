/* Delivery: corridas de grupo e de iFood. Um turno conta tempo e km desde que a pessoa começa a rodar;
   cada corrida tem retirada e entrega, e a ordem se refaz a cada corrida nova.
   turno: {data, inicio, veh, n, gps, corridas:[{id,n,cat,ret,ent,val,st:'ir|levar|feita',criada,pegou,em}], ordem:[k], trechos:{k:{km,seg,pts}}, fixa}
   iFood por pino (c.pin): começa onde a pessoa pegou, termina onde entregou, sem endereço; guarda km e pede o valor no fim.
   ponto (ret e ent): {txt, end, at, bairro, prec, aprox}; k = id+'r' (retirar) ou id+'e' (entregar) */
import{diaDeTrabalho,reais,virgula,numero,iso,porExtenso,dia,tempo,hora,quilometros,soma,partes,separaComplemento,medias,codifica}from'./contas.js';
import*as R from'./rotas.js';
import*as G from'./gravador.js';
import{mostrar}from'./mapa.js';
import{localizar,lerLink,enderecoPerto}from'./lugares.js';
import{ruasDe,procurarRua,procurarBairro,procurarLoja,parecido}from'./ruas.js';
import{entender,lerMensagem,valorDo,precoGrupo,guardarPreco,mesmo,ordenar,tabelaReta}from'./corridas.js';

const CAT={grupo:{n:'Grupo',cor:'#5a3a9c'},ifood:{n:'iFood',cor:'#c3161c'}};
export function criarDelivery({S:dados,$,ic,esc,salvar,aviso,espera,folha,abrirFolha,perguntar,gps,porKm,comCidade,lugarNoMapa,Voz,pagina,ir,ligarGravador,apaga,painelNav,mascara}){
  const T=()=>dados().turno,cfg=()=>dados().cfg;
  const SEM='Endereço a confirmar';
  const selo=c=>`<span class="empresa" style="--c:${CAT[c].cor}">${CAT[c].n}</span>`;
  const corrida=k=>T()?.corridas.find(c=>c.id===k.slice(0,-1)),ehRet=k=>k.endsWith('r'),ponto=k=>corrida(k)?.[ehRet(k)?'ret':'ent'],pino=()=>T()?.corridas.find(c=>c.pin&&c.st!=='feita');
  const abertas=()=>T().corridas.filter(c=>c.st!=='feita'),feitas=()=>T().corridas.filter(c=>c.st==='feita');
  const nome=p=>!p?'':p.txt+(p.end&&p.end!==p.txt?`, ${p.end}`:'');

  /* ---------- achar o lugar: comércio guardado, bairro, rua ---------- */
  async function achar(txt){
    txt=txt.trim();if(!txt)return null;
    const lk=lerLink(txt);
    if(lk?.at)return doPonto(lk.at);
    if(lk?.curto){if(!lk.texto){aviso('Esse link é curto e o app não consegue abrir. No Google Maps, toque no endereço do lugar, copie e cole aqui.');return{txt:'',at:null,bairro:''}}txt=lk.texto}
    const S=dados(),liso=txt.toLowerCase();
    const loja=S.comercios.find(c=>c.nome.toLowerCase()===liso)||S.comercios.map(c=>({c,s:parecido(c.nome,txt)})).filter(x=>x.s>=.9).sort((a,b)=>b.s-a.s)[0]?.c;
    if(loja)return{txt:loja.nome,end:loja.end,at:loja.at,bairro:loja.bairro,prec:'voce',loja:true};
    const q=separaComplemento(txt),base=await ruasDe(cfg().city).catch(()=>null),p=partes(q.texto);
    if(!p.n&&!/^(rua|r\.|av|avenida|travessa|estrada|rodovia|alameda|pra[cç]a|viela)\b/i.test(q.texto)){const b=procurarBairro(base,q.texto);if(b)return{txt,at:b.at,bairro:bonito(base,b.nome),prec:'bairro',aprox:true};
      /* comércio pelo nome: mostra o endereço para a pessoa confirmar */
      const op=procurarLoja(base,q.texto,4);if(op.length)return{txt,at:null,bairro:'',opcoes:op};
      /* comércio ou bairro que só o mapa conhece: vale, mas pede para conferir */
      if(cfg().key)try{R.usarChave(cfg().key);const g=await R.achar(`${q.texto}, ${cfg().city}`,base?.centro);if(g&&parecido(q.texto,g.achou.split(',')[0])>=.8&&(g.camada==='venue'||g.camada==='neighbourhood')){const v=g.camada==='venue';return{txt,comp:q.comp,at:g.at,achou:g.achou,bairro:v?bairroDe(base,{bairro:''},g):txt,prec:v?'lugar':'bairro',aprox:true}}}catch(e){console.warn(e)}
      return{txt,at:null,bairro:''}}
    let g=null;try{g=await localizar(q.texto,{cidade:cfg().city,perto:T()?.gps.ult?.at,temChave:!!cfg().key})}catch(e){console.warn(e)}
    if(!g||g.cidade||!g.at)return{txt,at:null,bairro:bonito(base,procurarBairro(base,p.bairro)?.nome||'')};
    /* achou com certeza: usa o nome certo da rua, não o jeito que o ditado escreveu */
    const rua=g.achou?.split(',')[0]?.trim(),certo=!g.duvida&&!g.soBairro&&rua&&p.n&&parecido(rua,p.rua)>=.86;
    return{txt:certo?[/^(rua|av|travessa|estrada|rodovia|alameda|pra[cç]a|viela|largo|r\b)/i.test(rua)?rua:(p.rua.match(/^(rua|avenida|travessa|alameda|estrada)\s/i)?.[0]||'')+rua,p.n].join(', '):q.texto,comp:q.comp,at:g.at,achou:g.achou,prec:g.prec,aprox:!!g.soBairro||g.prec==='rua',duvida:g.duvida||'',bairro:bairroDe(base,p,g)};
  }
  /* um ponto do mapa vira endereço: a casa ou a rua mais perto */
  async function doPonto(at){const e=await enderecoPerto(at,cfg().city);return{txt:e.txt||'Ponto no mapa',at,bairro:bonito(await ruasDe(cfg().city).catch(()=>null),e.bairro),prec:'voce'}}
  /* entre "Sao Dimas" e "São Dimas", mostra o que tem acento */
  const bonito=(base,n)=>{const l=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return base?.bairros.find(b=>l(b.nome)===l(n)&&/[^\x00-\x7f]/.test(b.nome))?.nome||n};
  const valorDito=t=>entender(t).val||entender('valor '+t).val;
  /* bairro para o preço: o que foi falado, o da rua ou o mais perto do ponto */
  function bairroDe(base,p,g){
    const dito=p.bairro&&procurarBairro(base,p.bairro);if(dito)return bonito(base,dito.nome);if(!base)return p.bairro||'';
    const r=procurarRua(base,g.achou?.split(',')[0]||p.rua||'',p.n,'').find(r=>r.bairro&&R.reta(r.at,g.at)<.4);if(r)return bonito(base,r.bairro);
    const v=base.bairros.map(b=>({b,d:R.reta(b.at,g.at)})).sort((a,b)=>a.d-b.d)[0];return v?.d<1.2?bonito(base,v.b.nome):''}

  const listaLojas=(l,txt)=>`<span class="apoio">É este? Toque para confirmar o endereço.</span>${l.map((o,i)=>`<button type="button" class="opcao" data-op="${i}">${ic('pino')}<span><strong>${esc(o.nome)}</strong><small>${esc(o.end||'Sem rua no cadastro')}${o.bairro?', '+esc(o.bairro):''}</small></span></button>`).join('')}${noGoogle(txt)}`;
  const noGoogle=t=>`<a class="link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t+', '+cfg().city)}">Ver no Google</a>`;
  /* guarda com o nome que a pessoa usa, para achar direto da próxima vez */
  function guardaLoja(nome,end,at,bairro){const S=dados();S.comercios=S.comercios.filter(c=>c.nome.toLowerCase()!==nome.toLowerCase());const n=nome[0].toUpperCase()+nome.slice(1);S.comercios.unshift({nome:n,end,at,bairro});salvar();return{txt:n,end,at,bairro,prec:'voce',loja:true}}
  /* ---------- ordem e caminho ---------- */
  const chaves=c=>c.pin?[]:c.st==='ir'?[c.id+'r',c.id+'e']:c.st==='levar'?[c.id+'e']:[];
  /* posição de agora: a do GPS que já está ligado, ou pede uma, sem travar a tela */
  const onde=async()=>{const u=T()?.gps.ult;if(u&&Date.now()-u.t<45000)return u.at;return await Promise.race([gps(4000),new Promise(f=>setTimeout(()=>f(null),6000))])||u?.at};
  let plano=0;
  async function planejar(quieto){
    const t=T(),meu=++plano;if(!t)return;
    const antes=t.ordem[0],todas=abertas().flatMap(chaves);
    const semPonto=new Set(abertas().filter(c=>!c.pin&&c.st==='ir'&&!c.ret.at).flatMap(chaves));
    todas.forEach(k=>{if(!ponto(k).at)semPonto.add(k)});
    const boas=todas.filter(k=>!semPonto.has(k)),ruins=todas.filter(k=>semPonto.has(k));
    t.trechos={};
    try{
      if(boas.length){
        if(!quieto)espera('Vendo a melhor ordem');
        const aqui=await onde();if(meu!==plano||T()!==t)return;
        const ini=aqui||ponto(boas[0]).at,pts=[ini,...boas.map(k=>ponto(k).at)];
        R.usarChave(cfg().key);
        let D=null;if(boas.length>1&&cfg().key){D=await R.matriz(pts);if(meu!==plano)return}
        if(t.fixa&&!boas.includes(t.fixa))delete t.fixa;
        t.ordem=ordenar(boas.map(k=>({k,at:ponto(k).at,entrega:!ehRet(k),depois:!ehRet(k)&&boas.includes(k.slice(0,-1)+'r')?k.slice(0,-1)+'r':null})),D||tabelaReta(pts),t.fixa).map(x=>x.k);
        if(cfg().key&&aqui){const o=[...t.ordem],c=await R.caminho([ini,...o.map(k=>ponto(k).at)]);if(meu!==plano||T()!==t)return;o.forEach((k,i)=>t.trechos[k]=c.trechos[i])}
      }else t.ordem=[];
    }catch(e){console.warn(e);if(!t.ordem.every(k=>boas.includes(k))||t.ordem.length!==boas.length)t.ordem=boas;aviso(e.message)}
    finally{if(meu===plano)espera()}
    t.ordem.push(...ruins);t.em=Date.now();salvar();
    const k=t.ordem[0];if(antes&&k&&k!==antes&&corrida(antes)&&chaves(corrida(antes)).includes(antes)){navigator.vibrate?.([80,60,80]);aviso(`A ordem mudou. Agora: ${ehRet(k)?'retirar em':'entregar em'} ${ponto(k).txt}.`)}
    if(pagina()==='delivery')tela();
  }
  /* para o mapa: a próxima parada e o caminho até ela */
  const guia=()=>{const t=T(),k=t?.ordem[0],p=k&&ponto(k);return p?.at?{id:k,at:p.at,t:t.trechos[k],por:x=>t.trechos[k]=x,pg:'delivery',desenha:tela,chega:ehRet(k)?'Retirada à frente':'Entrega à frente'}:null};

  const ruaPerto=async at=>{const b=await ruasDe(cfg().city).catch(()=>null);if(!b||!at)return'';let m='',d=.09;for(const r of b.ruas)for(const p of r.pts){const x=R.reta(p,at);if(x<d){d=x;m=r.nome}}return m};
  /* ---------- começar e encerrar ---------- */
  async function comecar(){
    const S=dados();if(S.run?.saiu)return aviso('Encerre a rota de pacotes antes de começar o Delivery.');
    if(!navigator.geolocation)return aviso('Este navegador não tem GPS. Abra no Chrome.');
    S.turno={data:diaDeTrabalho(),inicio:Date.now(),veh:'moto',n:0,gps:G.novaTrilha(),corridas:[],ordem:[],trechos:{}};
    salvar();ligarGravador();tela();
    if(!await gps(0)&&T())aviso('Sem localização não dá para contar os km. Libere ela para este site nas permissões do Chrome.');
  }
  const contas=(t,fim)=>{const f=t.corridas.filter(c=>c.st==='feita'),ganho=soma(f,c=>c.val),km=t.gps?t.gps.km:t.km,gas=t.gas??km*porKm(t.veh),seg=(fim-t.inicio)/1000;return{f,ganho,km,gas,seg,limpo:ganho-gas}};
  /* o turno como fica guardado */
  const pt=p=>p?.at?.map(v=>+v.toFixed(5));
  const ficha=(t,fim)=>{const c=contas(t,fim);return{data:t.data,inicio:t.inicio,fim,veh:t.veh,km:+c.km.toFixed(3),est:+t.gps.est.toFixed(3),gas:+c.gas.toFixed(3),linha:t.gps.pts.length>1?codifica(t.gps.pts):'',
    corridas:c.f.map(x=>({n:x.n,cat:x.cat,...(x.pin?{pin:1}:{}),...(x.km>0?{km:+x.km.toFixed(3)}:{}),...(x.seg?{seg:x.seg}:{}),...(x.ab?{ab:x.ab,abk:x.abk}:{}),st:'feita',val:x.val,r:nome(x.ret),e:nome(x.ent),rb:x.ret?.bairro||'',eb:x.ent?.bairro||'',ra:pt(x.ret),ea:pt(x.ent),criada:x.criada||0,pegou:x.pegou||0,em:x.em}))}};
  const turnos=()=>{const t=T();return[...(t&&(t.corridas.some(c=>c.st==='feita')||t.gps.km>.2)?[{...ficha(t,Date.now()),aberto:true}]:[]),...dados().turnos]};
  async function encerrar(){
    const ab=abertas().length;await G.agora();
    if(!await perguntar('Parar de rodar?',ab?`<strong>${ab===1?'1 corrida aberta não entra':ab+' corridas abertas não entram'} na conta.</strong> Se já fez, marque antes.`:'O tempo e os km deste turno ficam guardados.','Parar de rodar'))return;
    const t=T(),fim=Date.now(),c=contas(t,fim);
    if(c.f.length||c.km>.2||c.seg>300)dados().turnos.unshift(ficha(t,fim));
    dados().turno=null;G.parar();apaga();salvar();tela();aviso('Turno guardado.')}

  /* ---------- tela ---------- */
  const kmPino=c=>Math.max(0,T().gps.km-c.kmIni);
  const placar=()=>{const t=T(),c=contas(t,Date.now()),p=pino();if(p&&$('#dl-pino'))$('#dl-pino').textContent=`${tempo((Date.now()-p.pegou)/1000)}, ${quilometros(kmPino(p))}`;
    $('#dl-placar').innerHTML=`<div><b>${tempo(c.seg)}</b><span>rodando</span></div><div><b>${quilometros(c.km)}</b><span>${t.gps.ult?'rodados':'esperando GPS'}</span></div><div><b class="verde">${reais(c.ganho)}</b><span>${c.f.length} ${c.f.length===1?'corrida':'corridas'}</span></div><div><b class="${c.limpo<0?'vermelho':''}">${reais(c.limpo)}</b><span>limpo${c.seg>600?`, ${reais(c.limpo/(c.seg/3600))}/h`:''}</span></div>`};
  function vivo(){if(T()&&pagina()==='delivery'&&$('#dl-placar'))placar()}
  setInterval(vivo,20000);
  const linhaParada=(k,i,eta)=>{const c=corrida(k),p=ponto(k);return`<li><span class="num ${i?'':'prox'}">#${c.n}</span><button class="par" data-act="dl-abrir" data-id="${c.id}"><span><small class="oque">${ehRet(k)?'Retirar':'Entregar'}</small><span class="rua">${esc(p.txt)}</span>${selo(c.cat)}${p.comp?`<small class="comp">${esc(p.comp)}</small>`:''}<small>${esc(p.end||(p.bairro&&!p.txt.includes(p.bairro)?p.bairro:''))}</small>${p.at?'':'<small class="aviso">Não achei no mapa. Toque para corrigir</small>'}</span><span class="lado">${eta?hora(eta):''}${ehRet(k)?'':`<small>${c.val?reais(c.val):'sem valor'}</small>`}</span></button></li>`};
  const feitaLi=c=>`<li class="feita${c.val?'':' falta'}"><span class="num ok">#${c.n}</span><button class="par" data-act="dl-abrir" data-id="${c.id}"><span><span class="rua">${c.pin?esc(c.ent?.txt||'Corrida do iFood'):c.ret.txt&&c.ent.txt?`${esc(c.ret.txt)} para ${esc(c.ent.txt)}`:esc(c.ent.txt||c.ret.txt||'Corrida')}</span>${selo(c.cat)}${c.ab>.05?`<small>${quilometros(c.ab)} da retirada à entrega${c.val?`, ${reais(c.val/c.ab)} por km`:''}</small>`:c.esq?'<small>Colocada depois</small>':''}</span><span class="lado">${hora(c.em)}<small class="${c.val?'':'aviso'}">${c.val?reais(c.val):'Pôr valor'}</small></span></button></li>`;
  function tela(){
    const el=$('#dl-txt'),pg=$('#pg-delivery'),t=T(),S=dados();
    if(!t){pg.className='pg on semrota';return parado(el)}
    const k=t.ordem[0],c=k&&corrida(k),p=k&&ponto(k),tem=!!(p?.at&&t.trechos[k]);
    pg.className='pg on guiando'+(tem?'':' semrota');
    let eta=Date.now(),ok=true;const lista=t.ordem.map((x,i)=>{const r=t.trechos[x];if(!r)ok=false;if(ok)eta+=r.seg*1000;const h=ok?eta:0;eta+=3*60000;return linhaParada(x,i,h)}).join('');
    const alvo=p&&(p.at&&(p.prec==='voce'||p.prec==='numero')?p.at[1]+','+p.at[0]:encodeURIComponent(comCidade(p.end||p.txt)));
    const q=p&&partes(p.txt);
    const conta='<div id="dl-placar" class="placar-dl"></div>';
    const pi=pino(),barra=pi?`<div class="pinando"><div><strong>iFood em andamento</strong><span id="dl-pino"></span></div><button class="bt" data-act="dl-pin-fim">Terminar</button></div>`:'';
    const veloc=tem?'':'<button class="veloc solto" data-act="marcar-radar" aria-label="Velocidade. Toque para marcar um radar"><b>–</b><small>km/h</small></button>';
    el.innerHTML=`${veloc}${chegaram()}${k?barra:''}${k?`<div class="faixa-empresa" style="--c:${CAT[c.cat].cor}"><b class="etq">#${c.n}</b><strong>${ehRet(k)?'Retirar':'Entregar'}</strong><span>${CAT[c.cat].n}</span></div>
      <div class="placa"><div><span class="rua">${esc(q.rua)}</span><span class="n">${esc(q.n)}</span>${p.end||p.bairro?`<span class="bairro">${esc(p.end||(q.rua===p.bairro?'Bairro, sem o número':p.bairro))}</span>`:''}${p.comp?`<span class="comp">${esc(p.comp)}</span>`:''}</div></div>
      <p style="margin-bottom:16px">${ehRet(k)?`Depois leva para <strong>${esc(nome(c.ent))}</strong>. `:`Retirado em ${esc(c.ret.txt)}. `}<strong>${c.val?reais(c.val):'Sem valor'}</strong></p>
      ${conta}<h2>Ordem das paradas</h2><ol class="paradas">${lista}</ol>`
      :pi?`<div class="faixa-empresa" style="--c:${CAT.ifood.cor}"><b class="etq">#${pi.n}</b><strong>iFood</strong><span id="dl-pino"></span></div>${conta}<p class="apoio" style="margin-bottom:20px">Contando desde ${esc(pi.ret.txt)}. Quando entregar, toque em Terminar e coloque quanto o iFood pagou.</p>`
      :`${conta}<h1 style="margin-bottom:8px">${t.corridas.length?'Sem corrida agora':'Rodando'}</h1><p class="apoio" style="margin-bottom:22px">Pegou uma corrida? Toque em Falar corrida e diga: “retirada na Pizzaria do Zé, entrega na Rua Treze de Maio 250, 8 reais”. Também vale “do Jardim Brasil pro Centro”. Se for do iFood, comece com “iFood”.</p>`}
      ${feitas().length?`<h2>Feitas</h2><ol class="paradas">${[...feitas()].sort((a,b)=>b.em-a.em).map(feitaLi).join('')}</ol>`:''}
      <button class="link" data-act="dl-faltou">Colocar corrida que faltou</button><br>
      ${(c=>medias({ganho:c.ganho,limpo:c.limpo,km:c.km,seg:c.seg,n:c.f.length},'corrida','Conta todo o tempo e km do turno, até esperando.'))(contas(t,Date.now()))}
      <button class="link" data-act="dl-tabela">Tabela de preços do grupo</button><br><button class="link" data-act="dl-lojas">Comércios guardados</button><br><button class="link vermelho" data-act="dl-parar">Parar de rodar</button>
      <div class="fixo">${k?`<div class="agir tres"><a class="bt faixa" target="_blank" rel="noopener" aria-label="Abrir no Google Maps" href="https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&dir_action=navigate&destination=${alvo}">${ic('navegar')}Maps</a><button class="bt verdao" data-act="dl-feito" data-k="${k}">${ic('ok')}<span>${ehRet(k)?'Peguei':'Entreguei'}</span></button><button class="bt azul mais" data-act="dl-falar" aria-label="Falar nova corrida">${ic('mic')}</button></div>`
        :pi?`<div class="agir fala"><button class="bt verdao" data-act="dl-pin-fim">${ic('ok')}Terminar iFood</button><button class="bt azul mais" data-act="dl-falar" aria-label="Falar nova corrida">${ic('mic')}</button></div>`
        :`<div class="agir fala"><button class="bt faixa" data-act="dl-falar">${ic('mic')}Falar corrida</button><button class="bt" data-act="dl-digitar" aria-label="Digitar corrida">${ic('teclado')}</button></div>`}</div>`;
    placar();
    if(tem){pg.prepend($('#mapa'));
      const l=t.ordem.filter(x=>t.trechos[x]).map((x,i)=>({fase:i?'depois':'agora',pts:t.trechos[x].pts}));if(t.gps.pts.length>1)l.unshift({fase:'feito',pts:t.gps.pts});
      mostrar({trechos:l,pontos:[{at:t.gps.ult?.at||t.trechos[k].pts[0],tipo:'eu'},...t.ordem.filter(x=>ponto(x).at).map((x,i)=>({at:ponto(x).at,n:corrida(x).n,tipo:i?ehRet(x)?'ret':'':'prox'}))],foco:p.at,chave:'dl'+k});painelNav()}
  }
  /* corridas que o botão flutuante mandou. Esperam o OK da pessoa; a mesma mensagem não entra duas vezes */
  const semAc=t=>String(t||'').normalize('NFD').replace(/[^a-z0-9]/gi,'').toLowerCase();
  function receber(x){const S=dados(),k=[x.cat,x.dia,x.hora,semAc(x.txt||x.ret+x.ent)].join('|');if(S.vistos.includes(k))return;
    S.vistos=[k,...S.vistos].slice(0,80);S.chegou.push({id:Date.now().toString(36)+S.chegou.length,cat:x.cat,ret:x.ret||'',ent:x.ent||'',val:x.val||0,hora:x.hora||''});salvar();
    if(pagina()==='delivery'&&!folha.open){const y=scrollY;tela();scrollTo(0,y)}else aviso(`Chegou corrida ${x.cat==='ifood'?'do iFood':'do grupo'}. Está em Delivery.`)}
  const chegaram=()=>{const l=dados().chegou;return l.length?`<section class="chegou"><h2>${l.length===1?'Chegou 1 corrida':`Chegaram ${l.length} corridas`}</h2>${l.map(x=>`<div><p>${selo(x.cat)}${x.hora?` <small class="apoio">${x.hora}</small>`:''}${x.val?` <strong>${reais(x.val)}</strong>`:''}</p><p><span class="apoio">De</span> <strong>${esc(x.ret||'não veio a retirada')}</strong><br><span class="apoio">Para</span> <strong>${esc(x.ent||'não veio o destino')}</strong></p><div class="sim-nao"><button class="nao" data-act="dl-chegou-x" data-id="${x.id}" aria-label="Descartar esta corrida">${ic('x')}</button><button class="sim" data-act="dl-chegou" data-id="${x.id}" aria-label="Conferir e pôr na rota">${ic('ok')}</button></div></div>`).join('')}</section>`:''};
  function parado(el){
    const S=dados(),mes=iso().slice(0,7),m=S.turnos.filter(t=>t.data.startsWith(mes)),c=m.flatMap(t=>t.corridas),por=x=>c.filter(y=>y.cat===x),ganho=soma(c,x=>x.val),gas=soma(m,t=>t.gas),h=soma(m,t=>(t.fim-t.inicio)/36e5);
    el.innerHTML=`<div class="topo"><div><h1>Delivery</h1><p class="apoio">Corridas do grupo e do iFood</p></div></div>${chegaram()}
      ${S.run?.saiu?'<div class="recado">Você está numa rota de pacotes. Encerre ela para começar o Delivery.</div>':''}
      <div class="ditado"><p class="fala">Ao começar, o app conta o tempo e os km. Depois é só ir falando as corridas.</p>
      <button class="bt faixa" data-act="dl-comecar">${ic('navegar')}Começar a rodar</button></div>
      <button class="lote" data-act="dl-tabela"><span><strong>Tabela de preços do grupo</strong><br><span class="apoio">${S.precos.length?`${S.precos.length} ${S.precos.length===1?'bairro':'bairros'} com valor`:'Na primeira vez de cada bairro, eu pergunto o valor'}</span></span><span class="v">${ic('seta')}</span></button>
      <button class="lote" data-act="dl-lojas"><span><strong>Comércios guardados</strong><br><span class="apoio">${S.comercios.length?`${S.comercios.length} com endereço`:'Guarde onde fica cada retirada'}</span></span><span class="v">${ic('seta')}</span></button>
      ${m.length?`<div class="sec"><h2>Este mês</h2></div><dl class="conta">${['grupo','ifood'].filter(x=>por(x).length).map(x=>`<div><dt>${selo(x)} ${por(x).length} ${por(x).length===1?'corrida':'corridas'}</dt><dd>${reais(soma(por(x),y=>y.val))}</dd></div>`).join('')}<div><dt>Combustível, ${quilometros(soma(m,t=>t.km))}</dt><dd>− ${reais(gas)}</dd></div><div class="total"><dt>Limpo</dt><dd class="${ganho<gas?'vermelho':'verde'}">${reais(ganho-gas)}</dd></div></dl>${medias({ganho,limpo:ganho-gas,km:soma(m,t=>t.km),seg:h*3600,n:c.length},'corrida')}${porTipo(c)}`:''}
      ${S.turnos.length?`<div class="sec"><h2>Turnos</h2></div>${S.turnos.slice(0,40).map((t,i)=>`<button class="lote" data-act="dia" data-d="${t.data}"><span><strong>${porExtenso(t.data)}</strong><br><span class="apoio">${tempo((t.fim-t.inicio)/1000)}, ${quilometros(t.km)}, ${t.corridas.length} ${t.corridas.length===1?'corrida':'corridas'}</span></span><span class="v">${reais(soma(t.corridas,x=>x.val))}${ic('seta')}</span></button>`).join('')}`:''}`;
  }
  const porTipo=l=>['grupo','ifood'].map(x=>{const a=l.filter(c=>c.cat===x&&c.val>0);if(!a.length)return'';const p=a.filter(c=>c.ab>.05),km=soma(p,c=>c.ab);
    return`<p class="compara">${selo(x)} média de <strong>${reais(soma(a,c=>c.val)/a.length)}</strong> por corrida${km?`, <strong>${reais(soma(p,c=>c.val)/km)}</strong> por km de distância`:''}.</p>`}).join('');
  /* distância de cada corrida pela rua, da retirada até a entrega. Calcula uma vez e guarda; as antigas também */
  let contando=false;
  async function distancias(){
    if(contando||!cfg().key||navigator.onLine===false)return;contando=true;let n=0,mudou=false;R.usarChave(cfg().key);
    try{for(const c of[...(T()?.corridas||[]).filter(c=>c.st==='feita'),...dados().turnos.flatMap(t=>t.corridas)]){
      const a=c.ra||pt(c.ret),b=c.ea||pt(c.ent);if(!a||!b||c.ent?.prec==='bairro')continue;const k=a+';'+b;if(c.abk===k)continue;if(n++>=40)break;
      const x=R.reta(a,b)<.03?{trechos:[{km:0}]}:await R.caminho([a,b]);if(x.aprox)break;c.ab=+x.trechos[0].km.toFixed(2);c.abk=k;mudou=true}}
    catch(e){console.warn(e)}
    contando=false;if(!mudou)return;salvar();
    if(document.querySelector('dialog[open]')||!['ganhos','dia','delivery'].includes(pagina()))return;const y=scrollY;if(pagina()==='delivery')tela();else ir(pagina(),true);scrollTo(0,y)}
  /* ---------- falar ---------- */
  function ouvir(titulo,dica,usa){
    if(!Voz)return aviso('Este navegador não tem ditado. Abra no Chrome.');
    let pronto=false,txt='';const v=new Voz();v.lang='pt-BR';v.interimResults=true;
    const d=document.createElement('dialog');d.className='ouve';d.innerHTML=`<h2>${titulo}</h2><p id="ouve-txt" class="apoio">${dica}</p><button class="bt">Cancelar</button>`;document.body.append(d);
    d.querySelector('button').onclick=()=>{pronto=true;try{v.abort()}catch{}d.close()};d.onclose=()=>{pronto=true;try{v.abort?.()}catch{}d.remove()};
    const fim=()=>{if(pronto)return;pronto=true;d.close();if(txt.trim()){navigator.vibrate?.(80);usa(txt.trim())}else aviso('Não ouvi nada. Toque no microfone e fale de novo.')};
    v.onresult=e=>{txt=[...e.results].map(r=>r[0].transcript).join(' ');const x=d.querySelector('#ouve-txt');x.textContent=txt;x.className='';if(e.results[e.results.length-1].isFinal)fim()};
    v.onerror=e=>{const m={'not-allowed':'Libere o microfone para este site nas permissões do Chrome.','service-not-allowed':'O ditado está bloqueado neste navegador. Use o Chrome.','audio-capture':'Não encontrei o microfone.',network:'O ditado precisa de internet.'}[e.error];if(m){pronto=true;d.close();aviso(m)}};
    v.onend=fim;d.showModal();try{v.start()}catch{d.close()}
  }
  const falar=()=>ouvir('Fale a corrida','Retirada em tal lugar, entrega em tal lugar, e o valor.',t=>{const x=entender(t);formulario(null,x)});

  /* ---------- formulário da corrida ---------- */
  /* esq: corrida que já foi feita e não foi lançada: {t: turno, vivo} */
  function formulario(c,x={},esq=null){
    const S=dados(),novo=!c;let cat=c?.cat||x.cat||S.ultCat||'grupo',mexeuVal=!!(c?.val||x.val);
    let semValor=!!c,pulou=false,semDestino=false;const P={ret:c?.ret||null,ent:c?.ent||null},vez={ret:0,ent:0},busca={};
    const usadas=S.comercios.slice(0,8);
    const campo=(k,t,v)=>`<div class="campo"><span>${t}</span><div class="com-mic"><input id="d-${k}" value="${esc(v)}" placeholder="${k==='ret'?'Comércio, rua, bairro ou link':'Rua e número, bairro ou link'}" autocomplete="off" enterkeyhint="done" aria-label="${t}">${Voz?`<button type="button" class="bt" data-mic="${k}" aria-label="Falar: ${t}">${ic('mic')}</button>`:''}</div><button type="button" class="link aqui" data-aqui="${k}">${ic('mira')}Estou aqui agora</button>${k==='ret'&&usadas.length?`<div class="chips lojas">${usadas.map((l,i)=>`<button type="button" data-loja="${i}">${esc(l.nome)}</button>`).join('')}</div>`:''}<div id="d-${k}-st" class="achado" role="status"></div></div>`;
    abrirFolha(`<h2>${esq?'Corrida que faltou':novo?'Nova corrida':'Corrida #'+c.n}</h2><form>
      ${novo&&!esq&&!x.ret&&!x.ent?`<button type="button" class="bt" data-act="dl-colar" style="margin-bottom:16px">${ic('colar')}Colar mensagem do grupo</button>`:''}
      <div class="troca" role="group" aria-label="De onde veio">${Object.entries(CAT).map(([k,v])=>`<button type="button" data-cat="${k}" aria-pressed="${k===cat}">${v.n}</button>`).join('')}</div>
      ${campo('ret','Retirar em',c?.ret.txt??x.ret??'')}${campo('ent','Entregar em',c?.ent.falta?'':c?.ent.txt??x.ent??'')}
      <div id="d-perguntas"></div>
      <div class="campo"><span>Valor da corrida</span><div class="com-mic"><input id="d-val" inputmode="numeric" enterkeyhint="done" data-reais aria-label="Valor da corrida" value="${c?.val||x.val?virgula(c?.val||x.val):''}">${Voz?`<button type="button" class="bt" id="d-val-mic" aria-label="Falar o valor">${ic('mic')}</button>`:''}</div><small id="d-dica" role="status"></small></div>
      ${esq?campoPosicao(esq.t):c?.st==='feita'?campoPosicao(T(),c):''}
      <div class="passos"><button class="bt faixa">${esq?'Colocar corrida':novo?'Pôr na rota':'Salvar corrida'}</button>
      ${c&&c.st!=='feita'?`<button type="button" class="bt" data-f="${c.st==='ir'?'peguei':'entreguei'}">${c.st==='ir'?'Já peguei esta':'Já entreguei esta'}</button><button type="button" class="bt" data-f="primeiro">Fazer esta primeiro</button>`:''}
      ${c?.st==='feita'?'<button type="button" class="bt" data-f="volta">Não entreguei ainda</button>':''}
      ${c?'<button type="button" class="bt perigo" data-f="apaga">Desistir desta corrida</button>':''}</div></form>`);
    if(esq||c?.st==='feita')ligaPosicao(esq?esq.t:T(),c);
    const val=$('#d-val'),dig=val.oninput;val.oninput=()=>{dig();mexeuVal=!!val.value;preco()};
    const status=k=>{const e=$(`#d-${k}-st`),p=P[k];if(!e)return;
      e.innerHTML=busca[k]?'<span class="apoio">Procurando</span>':!p?'':p.opcoes?listaLojas(p.opcoes,p.txt)+`<button type="button" class="link" data-mapa="${k}">Não é nenhum destes. Mostrar no mapa</button>`:!p.at?`<button type="button" class="link" data-mapa="${k}">Não achei. Mostrar onde fica</button>${noGoogle(p.txt)}`:`<span class="${p.aprox||p.duvida?'aviso':'verde'}">${p.loja||p.end?esc(p.end||p.txt):p.prec==='bairro'?'Só o bairro, ponto aproximado':p.prec==='lugar'?`Achei no mapa${p.bairro?', '+esc(p.bairro):''}. Confira`:esc(p.duvida?`No mapa é ${p.duvida}`:p.prec==='numero'?`Casa localizada${p.bairro?', '+p.bairro:''}`:p.prec==='voce'?'Ponto marcado por você':`Achei a rua${p.bairro?', '+p.bairro:''}`)}</span><button type="button" class="link" data-mapa="${k}">Ver no mapa</button>`;
      e.classList.toggle('lista',!!p?.opcoes&&!busca[k]);
      e.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{const o=p.opcoes[b.dataset.op];P[k]=guardaLoja(p.txt,o.end||o.nome,o.at,o.bairro);status(k);preco()});
      const b=e.querySelector('[data-mapa]');if(b)b.onclick=()=>noMapa(k)};
    /* só no grupo: cada bairro tem um valor, perguntado na primeira vez; a corrida paga o maior dos dois. iFood já traz o próprio valor */
    const resp={};let perguntas='';
    const faltam=()=>{if(cat!=='grupo')return[];const l=[];for(const k of['ret','ent']){const p=P[k];if(!p?.at)continue;if(!p.bairro)l.push({k,tipo:'nome'});else if(!valorDo(S.precos,p.bairro)&&!l.some(q=>q.b&&mesmo(q.b,p.bairro)))l.push({k,tipo:'valor',b:p.bairro})}return l};
    const tabelaJa=()=>[...S.precos,...faltam().filter(q=>q.b&&resp[q.b]>0).map(q=>({b:q.b,v:resp[q.b]}))];
    function preco(){
      if(!$('#d-perguntas'))return;const l=faltam(),a=P.ret?.bairro,b=P.ent?.bairro;
      /* disse o total e só um bairro é novo: se o total passa do conhecido, é o valor do novo */
      const vs=l.filter(q=>q.b);if(vs.length===1&&x.val&&resp[vs[0].b]===undefined&&a&&b&&!mesmo(a,b)){const t=x.val,o=valorDo(S.precos,mesmo(vs[0].b,a)?b:a);if(o&&t>o)resp[vs[0].b]=t}
      if(vs.length===1&&x.val&&resp[vs[0].b]===undefined&&a&&b&&mesmo(a,b))resp[vs[0].b]=x.val;
      const q=JSON.stringify(l);
      if(q!==perguntas){perguntas=q;$('#d-perguntas').innerHTML=l.map((q,i)=>q.b?`<div class="campo pergunta"><span>Primeira vez: ${esc(q.b)}. Quanto é esse bairro?</span><div class="com-mic"><input data-i="${i}" data-reais inputmode="numeric" enterkeyhint="done" aria-label="Valor do bairro ${esc(q.b)}" value="${resp[q.b]?virgula(resp[q.b]):''}">${Voz?`<button type="button" class="bt" data-fala="${i}" aria-label="Falar o valor do bairro">${ic('mic')}</button>`:''}</div></div>`
        :`<div class="campo pergunta"><span>Qual é o bairro ${q.k==='ret'?'da retirada':'da entrega'}?</span><input data-i="${i}" enterkeyhint="done" autocomplete="off" aria-label="Bairro"></div>`).join('');
        mascara($('#d-perguntas'));
        $('#d-perguntas').querySelectorAll('input').forEach(e=>{const q=l[e.dataset.i],m=e.oninput;e.onkeydown=z=>{if(z.key==='Enter'){z.preventDefault();e.blur()}};
          if(q.b)e.oninput=()=>{m();resp[q.b]=numero(e.value);preco()};
          else e.onchange=async()=>{const t=e.value.trim();if(!t)return;const base=await ruasDe(cfg().city).catch(()=>null);const n=bonito(base,procurarBairro(base,t)?.nome||t[0].toUpperCase()+t.slice(1));P[q.k].bairro=n;const lj=S.comercios.find(z=>z.nome===P[q.k].txt);if(lj)lj.bairro=n;status(q.k);preco()}});
        $('#d-perguntas').querySelectorAll('[data-fala]').forEach(b=>b.onclick=()=>{const q=l[b.dataset.fala];ouvir(`Quanto é ${esc(q.b)}?`,'Exemplo: 8 reais, ou 8 e 50.',t=>{const v=valorDito(t);if(!v)return aviso(`Não entendi o valor em “${t}”.`);resp[q.b]=v;perguntas='';preco()})})}
      const g=cat==='grupo'&&a&&b?precoGrupo(tabelaJa(),a,b):{v:0};
      if(g.v&&!mexeuVal)val.value=virgula(g.v);if(!g.v&&!mexeuVal)val.value='';
      const v=numero(val.value);
      $('#d-dica').textContent=!g.v?'':v!==g.v?`Pela tabela seria ${reais(g.v)}.`:mesmo(a,b)?`Tabela: ${b}.`:g.de==='ret'?`Vale o bairro da retirada, ${a}, que é maior que ${b} (${reais(g.b)}).`:`Tabela: ${b}.`}
    async function resolver(k){
      const e=$(`#d-${k}`),t=e.value.trim(),meu=++vez[k];if(P[k]&&P[k].txt===t)return;
      if(!t){if(P[k]?.falta)return;P[k]=null;busca[k]=null;status(k);return preco()}
      const w=busca[k]=achar(t);status(k);const p=await w;if(meu!==vez[k])return;busca[k]=null;P[k]=p;if(!$(`#d-${k}`))return;if(p?.txt&&p.txt!==t)$(`#d-${k}`).value=p.txt;status(k);preco()}
    async function noMapa(k){const p=P[k],txt=$(`#d-${k}`).value.trim();
      const l=await lugarNoMapa(p?.at?'Confira o lugar':`Onde fica ${esc(txt)}?`,p?.at?p.end||txt:/\d/.test(txt)?txt:'',p?.at||null);if(!l)return;
      const base=await ruasDe(cfg().city).catch(()=>null),q=partes(l.texto),nomeado=p?.loja||!p?.at&&!/\d/.test(txt)&&!/^(rua|av|avenida|travessa|estrada|rodovia|alameda|pra[cç]a)\b/i.test(txt);
      P[k]={txt:nomeado?txt:l.texto,...(nomeado?{end:l.texto}:{}),at:l.at,prec:'voce',bairro:l.at?bairroDe(base,q,{at:l.at,achou:q.rua}):''};
      if(nomeado&&l.at){const o=S.comercios.findIndex(z=>z.nome.toLowerCase()===txt.toLowerCase());if(o>=0)S.comercios.splice(o,1);S.comercios.unshift({nome:txt,end:l.texto,at:l.at,bairro:P[k].bairro});salvar()}
      vez[k]++;const e=$(`#d-${k}`);if(e){e.value=P[k].txt;status(k);preco()}}
    for(const k of['ret','ent']){const e=$(`#d-${k}`);e.onchange=()=>resolver(k);e.onkeydown=z=>{if(z.key==='Enter'){z.preventDefault();e.blur()}};if(P[k])status(k);else resolver(k)}
    val.onkeydown=z=>{if(z.key==='Enter'){z.preventDefault();val.blur()}};
    folha.querySelectorAll('[data-loja]').forEach(b=>b.onclick=()=>{$('#d-ret').value=usadas[b.dataset.loja].nome;resolver('ret')});
    folha.querySelectorAll('[data-aqui]').forEach(b=>b.onclick=async()=>{const k=b.dataset.aqui,meu=++vez[k];b.disabled=true;const at=await onde()||await gps(3000);b.disabled=false;if(!$(`#d-${k}`)||meu!==vez[k])return;if(!at)return aviso('Não consegui a localização. Libere ela para este site nas permissões do Chrome.');
      P[k]=await doPonto(at);if(!$(`#d-${k}`))return;$(`#d-${k}`).value=P[k].txt;status(k);preco()});
    folha.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{cat=b.dataset.cat;folha.querySelectorAll('[data-cat]').forEach(q=>q.setAttribute('aria-pressed',q===b));preco()});
    folha.querySelectorAll('[data-mic]').forEach(b=>b.onclick=()=>{const k=b.dataset.mic;ouvir(k==='ret'?'Onde retira?':'Onde entrega?','Comércio, rua e número, ou só o bairro.',t=>{const z=entender(t);$(`#d-${k}`).value=z[k]||z.ret||z.ent||t;if(z.val&&!mexeuVal){val.value=virgula(z.val);mexeuVal=true}resolver(k)})});
    const vm=$('#d-val-mic');if(vm)vm.onclick=()=>ouvir('Quanto paga?','Exemplo: 8 reais, ou 8 e 50.',t=>{const v=valorDito(t);if(!v)return aviso(`Não entendi o valor em “${t}”.`);val.value=virgula(v);mexeuVal=true;preco()});
    preco();
    const fechar=()=>{folha.close();if(!T())return;planejar()};
    folha.querySelector('form').onsubmit=async e=>{e.preventDefault();
      for(const k of['ret','ent'])if(!$(`#d-${k}`).value.trim()){if(esq){P[k]={txt:'',at:null,bairro:''};continue}if(k==='ent'&&cat==='grupo'){if(semDestino){P.ent={txt:SEM,at:null,bairro:'',falta:true};$('#toast').classList.remove('on');continue}semDestino=true;aviso('Sem o destino. Coloque pelo menos o bairro, ou toque de novo para pegar assim e pôr o endereço na retirada.');return $('#d-ent').focus()}
        aviso(k==='ret'?'Falta onde retirar.':'Falta onde entregar.');return $(`#d-${k}`).focus()}
      const bt=folha.querySelector('.passos .faixa');bt.disabled=true;
      resolver('ret');resolver('ent');await Promise.all([busca.ret,busca.ent]);await 0;bt.disabled=false;if(!folha.open||(!T()&&!esq))return;
      if(esq&&!P.ret?.txt&&!P.ent?.txt&&!numero(val.value))return aviso('Coloque pelo menos o endereço ou o valor.');
      for(const k of['ret','ent'])if(!P[k])return;
      const q=['ret','ent'].find(k=>P[k].opcoes&&!pulou);if(q){pulou=true;return aviso('Confirme qual é o comércio na lista, ou toque de novo para seguir sem o ponto no mapa.')}
      preco();const v=numero(val.value),fp=faltam(),fv=fp.filter(q=>!q.b||!(resp[q.b]>0));
      if((fv.length||!v)&&!semValor&&!P.ent.falta){semValor=true;aviso(fv.length?'Responda o que está em amarelo. É só na primeira vez de cada bairro.':'Falta o valor. Se não souber agora, toque de novo em Pôr na rota.');return(fv.length?$('#d-perguntas').querySelector(`[data-i="${fp.indexOf(fv[0])}"]`):val).focus()}
      for(const q of fp)if(q.b&&resp[q.b]>0)guardarPreco(S.precos,q.b,resp[q.b]);
      S.ultCat=cat;
      const li=S.comercios.findIndex(l=>l.nome===P.ret.txt);if(li>0)S.comercios.unshift(...S.comercios.splice(li,1));
      if(esq){por(esq,{cat,ret:P.ret||{txt:''},ent:P.ent||{txt:''},val:v},+$('#d-pos').value);folha.close();return depoisDeMexer(esq.t)}
      if(c?.st==='feita'){Object.assign(c,{cat,ret:P.ret,ent:P.ent,val:v});mover(T(),c,+$('#d-pos').value);salvar();folha.close();return tela()}
      if(c){const igual=c.ret===P.ret&&c.ent===P.ent;Object.assign(c,{cat,ret:P.ret,ent:P.ent,val:v});if(igual){salvar();folha.close();return tela()}}
      else{const t=T();t.corridas.push({id:Date.now().toString(36),n:++t.n,cat,ret:P.ret,ent:P.ent,val:v,st:'ir',criada:Date.now()});if(x.chegou)S.chegou=S.chegou.filter(y=>y.id!==x.chegou)}
      fechar()};
    folha.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{const f=b.dataset.f,t=T();
      if(f==='primeiro'){t.fixa=c.id+(c.st==='ir'?'r':'e')}
      if(f==='apaga')t.corridas.splice(t.corridas.indexOf(c),1);
      if(f==='volta'){c.st='levar';delete c.em}
      if(f==='peguei'||f==='entreguei')medir(c);
      if(f==='peguei'){c.st='levar';c.pegou=Date.now()}
      if(f==='entreguei'){c.st='feita';c.em=Date.now()}
      fechar()});
  }

  /* ---------- número da corrida: encaixar uma esquecida ou mudar de lugar ---------- */
  const nomeC=c=>{const f=z=>typeof z==='string'?z:z?.txt||'';return f(c.e??c.ent)||f(c.r??c.ret)||(c.cat==='ifood'?'Corrida do iFood':'Corrida')};
  const numerada=t=>{t.corridas.forEach((c,i)=>{if(!c.n)c.n=i+1});return[...t.corridas].sort((a,b)=>a.n-b.n)};
  const campoPosicao=(t,c)=>{const l=numerada(t).filter(x=>x!==c),v=c?Math.min(c.n,l.length+1):l.length+1;return`<div class="campo"><span>Que número ela foi?</span><div class="passo"><button type="button" class="bt" data-pos="-1" aria-label="Diminuir">−</button><input id="d-pos" inputmode="numeric" enterkeyhint="done" value="${v}" aria-label="Número da corrida"><button type="button" class="bt" data-pos="1" aria-label="Aumentar">+</button></div><small id="d-pos-t" role="status"></small></div>`};
  function ligaPosicao(t,c){const l=numerada(t).filter(x=>x!==c),e=$('#d-pos'),mostra=()=>{const k=Math.max(1,Math.min(l.length+1,parseInt(e.value)||1)),a=l[k-2],b=l[k-1];$('#d-pos-t').textContent=!l.length?'É a única.':`${a?`Depois de ${nomeC(a)}`:''}${b?`${a?', antes':'Antes'} de ${nomeC(b)}. As seguintes mudam de número.`:'. Fica por último.'}`;return k};
    folha.querySelectorAll('[data-pos]').forEach(b=>b.onclick=()=>{e.value=Math.max(1,Math.min(l.length+1,(parseInt(e.value)||1)+ +b.dataset.pos));mostra()});
    e.oninput=mostra;e.onblur=()=>e.value=mostra();e.onkeydown=z=>{if(z.key==='Enter'){z.preventDefault();e.blur()}};mostra()}
  /* põe a corrida no lugar k: as seguintes andam uma casa, e a hora fica entre as vizinhas */
  function mover(t,c,k){const l=numerada(t).filter(x=>x!==c),era=c.n;k=Math.max(1,Math.min(l.length+1,k||l.length+1));l.splice(k-1,0,c);l.forEach((x,i)=>x.n=i+1);
    /* hora medida de verdade não muda; só a de quem foi colocada depois */
    if(!c.em||(c.esq&&era!==k)){const a=l.slice(0,k-1).findLast(x=>x.em)?.em,b=l.slice(k).find(x=>x.em)?.em;c.em=a&&b?(b>a?Math.round((a+b)/2):a+1000):a?a+60000:b?b-60000:t.fim||Date.now()}
    t.corridas=l;if(t.gps)t.n=Math.max(t.n,l.length)}
  function por({t,vivo:v},x,k){const c=v?{id:Date.now().toString(36),...x,st:'feita',criada:0,pegou:0,esq:1}:{cat:x.cat,st:'feita',val:x.val,r:nome(x.ret),e:nome(x.ent),rb:x.ret.bairro||'',eb:x.ent.bairro||'',ra:pt(x.ret),ea:pt(x.ent),criada:0,pegou:0,esq:1};
    t.corridas.push(c);c.n=0;const l=t.corridas.filter(y=>y!==c);l.forEach((y,i)=>{if(!y.n)y.n=i+1});c.n=-1;mover(t,c,k);
    const S=dados();if(!v&&!S.turnos.includes(t)){S.turnos.push(t);S.turnos.sort((a,b)=>b.inicio-a.inicio)}salvar();setTimeout(distancias,800);aviso(`Colocada como #${c.n}.`)}
  const depoisDeMexer=t=>{if(pagina()==='delivery')tela();else ir('dia')};
  /* acha o turno do dia, ou cria um só com as corridas, sem tempo nem km */
  function esquecida(data,cat){const S=dados();let t=T()?.data===data?T():null;
    if(t)return formulario(null,{cat},{t,vivo:true});
    t=S.turnos.filter(z=>z.data===data).sort((a,b)=>b.inicio-a.inicio)[0];
    if(!t){const h=dia(data);h.setHours(12);const i=Math.min(+h,Date.now());t={data,inicio:i,fim:i,veh:'moto',km:0,est:0,gas:0,linha:'',corridas:[]};}
    formulario(null,{cat},{t,vivo:false})}

  /* ---------- tabela de preços ---------- */
  function tabela(){
    const S=dados();
    abrirFolha(`<h2>Tabela de preços do grupo</h2><p>Um valor para cada bairro. A corrida paga o maior entre o bairro da retirada e o da entrega. Não vale para o iFood.</p>
      ${Voz?`<button type="button" class="bt faixa" id="t-fala" style="margin-bottom:16px">${ic('mic')}Falar um preço</button>`:''}
      <div id="t-lista"></div><button type="button" class="link" id="t-mais">Adicionar digitando</button>
      <div class="passos"><button type="button" class="bt azul" id="t-ok">Pronto</button></div>`);
    const L=$('#t-lista'),linha=p=>`<div class="preco"><input data-b value="${esc(p.b)}" placeholder="Bairro" aria-label="Bairro" autocomplete="off" enterkeyhint="done"><input data-reais inputmode="numeric" enterkeyhint="done" value="${p.v?virgula(p.v):''}" aria-label="Valor"><button type="button" class="redondo" aria-label="Tirar este bairro">${ic('x')}</button></div>`,lista=()=>[...S.precos].sort((a,b)=>a.b.localeCompare(b.b)).map(linha).join('');
    const le=()=>{S.precos=[...L.children].map(l=>({b:l.querySelector('[data-b]').value.trim(),v:numero(l.querySelector('[data-reais]').value)})).filter(p=>p.b&&p.v>0);salvar()};
    const arma=()=>{mascara(L);L.querySelectorAll('.redondo').forEach(b=>b.onclick=()=>{b.parentNode.remove();le()});L.querySelectorAll('input').forEach(i=>{i.onchange=le;i.onkeydown=e=>{if(e.key==='Enter')i.blur()}})};
    L.innerHTML=lista();arma();
    $('#t-mais').onclick=()=>{L.insertAdjacentHTML('beforeend',linha({b:'',v:0}));arma();L.lastElementChild.querySelector('input').focus()};
    $('#t-ok').onclick=()=>folha.close();folha.addEventListener('close',()=>{le();if(pagina()==='delivery')tela()},{once:true});
    const f=$('#t-fala');if(f)f.onclick=()=>ouvir('Fale o preço','Exemplo: Jardim Brasil, 8 reais.',async t=>{
      const x=entender(t);if(!x.val)return aviso(`Não entendi o valor em “${t}”. Fale de novo com “reais” no fim.`);
      if(x.ret&&x.ent)return aviso('Fale um bairro só e o valor dele.');
      let b=x.ret||x.ent;if(!b)return aviso('Faltou o bairro. Fale de novo.');
      const base=await ruasDe(cfg().city).catch(()=>null);b=bonito(base,procurarBairro(base,b)?.nome||b);le();guardarPreco(S.precos,b,x.val);salvar();
      if(folha.open){L.innerHTML=lista();arma()}aviso(`Guardado: ${b}, ${reais(x.val)}.`)});
  }

  /* ---------- iFood por pino: não é mais oferecido; só termina ou corrige os que já existem ---------- */
  function terminarPino(){const c=pino();if(!c)return;const em=Date.now(),chegou=G.agora().then(()=>gps(5000));navigator.vibrate?.(120);folhaPino(c,em,chegou)}
  function folhaPino(c,em,chegou){
    const novo=c.st!=='feita',km=novo?kmPino(c):c.km;
    abrirFolha(`<h2>${novo?'Quanto o iFood pagou?':'Corrida do iFood'}</h2><p id="p-res">${quilometros(km)} em ${tempo(((novo?em:c.em)-c.pegou)/1000)}</p><form>
      <div class="campo"><div class="com-mic"><input id="p-val" class="grande" inputmode="numeric" enterkeyhint="done" data-reais aria-label="Valor pago" value="${c.val?virgula(c.val):''}">${Voz?`<button type="button" class="bt" id="p-mic" aria-label="Falar o valor">${ic('mic')}</button>`:''}</div></div>
      <div class="passos"><button class="bt verdao">Salvar</button>${novo?'<button type="button" class="bt" data-f="depois">Pôr o valor depois</button><button type="button" class="bt" data-f="nao">Ainda não terminei</button>':'<button type="button" class="bt perigo" data-f="apaga">Apagar corrida</button>'}</div></form>`);
    if(Voz)$('#p-mic').onclick=()=>ouvir('Quanto pagou?','Exemplo: 9 reais e 50.',t=>{const v=valorDito(t);v?$('#p-val').value=virgula(v):aviso(`Não entendi o valor em “${t}”.`)});
    const fecha=async v=>{folha.close();c.val=v;
      if(novo){c.st='feita';c.em=em;c.km=km;c.ent={txt:'',at:null};salvar();tela();scrollTo(0,0);
        const at=await chegou;if(!T())return;c.km=+kmPino(c).toFixed(3);if(at){c.ent.at=at;c.ent.txt=await ruaPerto(at)||''}}
      salvar();if(pagina()==='delivery'&&!folha.open)tela()};
    folha.querySelector('form').onsubmit=e=>{e.preventDefault();const v=numero($('#p-val').value);if(!v)return aviso('Coloque o valor, ou toque em Pôr o valor depois.');fecha(v)};
    folha.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{const f=b.dataset.f;if(f==='nao')return folha.close();if(f==='depois')return fecha(0);
      folha.close();T().corridas.splice(T().corridas.indexOf(c),1);salvar();tela()});
  }
  /* ---------- pegou, mas só sabe o bairro da entrega: pergunta o endereço ---------- */
  function perguntaEndereco(c){
    abrirFolha(`<h2>Qual é o endereço da entrega?</h2><p>${c.ent.falta?'A mensagem veio sem destino.':`Você colocou só ${esc(c.ent.txt)}.`} Agora que pegou, fale a rua e o número.</p><form>
      <div class="campo"><div class="com-mic"><input id="q-end" placeholder="Rua e número" autocomplete="off" enterkeyhint="done" aria-label="Endereço da entrega">${Voz?`<button type="button" class="bt faixa" id="q-mic" aria-label="Falar o endereço">${ic('mic')}</button>`:''}</div></div>
      <div class="passos"><button class="bt faixa">Usar este endereço</button><button type="button" class="bt" data-f="depois">${c.ent.falta?'Pôr depois':'Seguir só com o bairro'}</button></div></form>`);
    const usa=async t=>{if(!t.trim())return $('#q-end').focus();folha.close();espera('Procurando o endereço');let p=await achar(t).catch(()=>null);espera();
      if(!p?.at){const l=await lugarNoMapa('Onde fica a entrega?',t,null);if(!l)return perguntaEndereco(c);const b0=await ruasDe(cfg().city).catch(()=>null),q=partes(l.texto);p={txt:l.texto,at:l.at,prec:'voce',bairro:c.ent.bairro||(l.at?bairroDe(b0,q,{at:l.at,achou:q.rua}):'')}}
      p.bairro=p.bairro||c.ent.bairro;c.ent=p;salvar();
      const g=c.cat==='grupo'&&precoGrupo(dados().precos,c.ret.bairro,p.bairro);
      if(g&&!c.val){if(g.v){c.val=g.v;salvar();aviso(`${p.bairro}: ${reais(g.v)} pela tabela.`)}else{planejar();return formulario(c)}}
      else if(g&&g.v&&g.v!==c.val)aviso(`Esse endereço é ${p.bairro}. Pela tabela daria ${reais(g.v)}, está ${reais(c.val)}.`);
      planejar()};
    folha.querySelector('form').onsubmit=e=>{e.preventDefault();usa($('#q-end').value)};
    folha.querySelector('[data-f]').onclick=()=>folha.close();
    if(Voz)$('#q-mic').onclick=()=>ouvir('Onde entrega?','Rua, número e bairro.',t=>{const z=entender(t);$('#q-end').value=z.ent||z.ret||t;usa($('#q-end').value)});
  }
  /* ---------- comércios guardados ---------- */
  function lojas(){
    const S=dados();
    abrirFolha(`<h2>Comércios guardados</h2><p>É onde você retira. Escreva o nome que o app procura o endereço para você confirmar.</p>
      <form><div class="campo"><span>Nome</span><input id="l-nome" autocomplete="off" placeholder="Pizzaria do Zé" aria-label="Nome" enterkeyhint="search"><div id="l-op" class="achado lista"></div></div>
      <div class="campo"><span>Endereço</span><div class="com-mic"><input id="l-end" autocomplete="off" placeholder="Rua e número, ou link do mapa" aria-label="Endereço" enterkeyhint="done">${Voz?`<button type="button" class="bt" id="l-mic" aria-label="Falar o endereço">${ic('mic')}</button>`:''}</div><button type="button" class="link aqui" id="l-aqui">${ic('mira')}Estou nele agora</button></div>
      <button class="bt faixa">Guardar comércio</button></form>
      <div style="margin-top:14px">${[...S.comercios].sort((a,b)=>a.nome.localeCompare(b.nome)).map(c=>`<div class="loja"><button type="button" data-l="${esc(c.nome)}"><strong>${esc(c.nome)}</strong><small>${esc(c.end)}${c.bairro&&!c.end.includes(c.bairro)?', '+esc(c.bairro):''}</small></button><button type="button" class="redondo" data-x="${esc(c.nome)}" aria-label="Tirar ${esc(c.nome)}">${ic('x')}</button></div>`).join('')||''}</div>
      <div class="passos" style="margin-top:14px"><button type="button" class="bt" data-f="ok">Fechar</button></div>`);
    $('#l-aqui').onclick=async()=>{const n=$('#l-nome').value.trim();if(!n){aviso('Escreva o nome do comércio primeiro.');return $('#l-nome').focus()}
      aviso('Vendo onde você está.');const at=await onde()||await gps(3000);if(!at)return aviso('Não consegui a localização. Libere ela para este site nas permissões do Chrome.');const p=await doPonto(at);guardaLoja(n,p.txt,at,p.bairro);folha.close();aviso(`${n} guardado: ${p.txt}.`);lojas()};
    if(Voz)$('#l-mic').onclick=()=>ouvir('Onde fica?','Rua, número e bairro.',t=>$('#l-end').value=t);
    const ln=$('#l-nome');ln.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ln.blur()}};
    ln.onchange=async()=>{const t=ln.value.trim(),cx=$('#l-op');cx.innerHTML='';if(t.length<3||$('#l-end').value.trim())return;
      const op=procurarLoja(await ruasDe(cfg().city).catch(()=>null),t,4);if($('#l-nome')?.value.trim()!==t)return;
      cx.innerHTML=op.length?listaLojas(op,t):`<span class="apoio">Não achei pelo nome. Coloque o endereço.</span>${noGoogle(t)}`;
      cx.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{const o=op[b.dataset.op];guardaLoja(t,o.end||o.nome,o.at,o.bairro);folha.close();aviso(`${t} guardado: ${o.end||o.nome}.`);lojas()})};
    folha.querySelector('[data-f=ok]').onclick=()=>{folha.close();tela()};
    folha.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{const c=S.comercios.find(c=>c.nome===b.dataset.l);$('#l-nome').value=c.nome;$('#l-end').value=c.end;folha.scrollTop=0});
    folha.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{S.comercios=S.comercios.filter(c=>c.nome!==b.dataset.x);salvar();b.parentNode.remove()});
    folha.querySelector('form').onsubmit=async e=>{e.preventDefault();const n=$('#l-nome').value.trim(),t=$('#l-end').value.trim();if(!n)return $('#l-nome').focus();if(!t)return $('#l-end').focus();
      const igual=S.comercios.find(c=>c.nome.toLowerCase()===n.toLowerCase()&&c.end===t);if(igual)return aviso('Esse já está guardado.');
      folha.close();espera('Procurando o endereço');let p=await achar(t).catch(()=>null);espera();
      if(!p?.at||p.aprox||p.duvida){const l=await lugarNoMapa(`Onde fica ${esc(n)}?`,p?.at?p.txt:/^https?:/.test(t)?'':t,p?.at||null);if(!l)return lojas();const base=await ruasDe(cfg().city).catch(()=>null),q=partes(l.texto);p={txt:l.texto,at:l.at,bairro:l.at?bairroDe(base,q,{at:l.at,achou:q.rua}):''}}
      if(!p.at){aviso('Não deu para marcar o lugar. Tente de novo.');return lojas()}
      S.comercios=S.comercios.filter(c=>c.nome.toLowerCase()!==n.toLowerCase());S.comercios.unshift({nome:n,end:p.txt,at:p.at,bairro:p.bairro});salvar();aviso(`${n} guardado${p.bairro?`, ${p.bairro}`:''}.`);lojas()};
  }
  /* ---------- mensagem do grupo: colada, compartilhada pelo WhatsApp ou mandada por outro app ---------- */
  async function mensagem(t){
    if(!t?.trim())return aviso('Não veio nenhum texto.');
    ir('delivery');if(!T()){await comecar();if(!T())return}
    formulario(null,lerLink(t)?{cat:'grupo',ent:t}:lerMensagem(t,dados().comercios))}
  async function colar(){try{const t=await navigator.clipboard.readText();folha.close();mensagem(t)}catch{aviso('O celular não deixou colar. No WhatsApp, segure a mensagem, toque em Compartilhar e escolha Entregas.')}}

  /* o que rodou desde a última parada vai para a corrida desta parada; o tempo começa quando ela foi aceita */
  function medir(c){const t=T(),agora=Date.now(),de=Math.max(t.marca?.t||t.inicio,c.criada||0);c.seg=Math.round((c.seg||0)+(agora-de)/1000);const antes=t.marca?.km||0;t.marca={t:agora,km:Math.max(antes,t.gps.km)};
    c.km=(c.km||0)+Math.max(0,t.gps.km-antes);const visto=t.marca.km;
    G.agora().then(()=>{if(T()!==t)return;const mais=t.gps.km-visto;if(mais>0&&mais<3&&t.marca.t===agora){c.km+=mais;t.marca.km=t.gps.km;salvar()}})}
  const acoes={
    async 'dl-chegou'(b){const x=dados().chegou.find(x=>x.id===b.dataset.id);if(!x)return;if(!T()){await comecar();if(!T())return}formulario(null,{cat:x.cat,ret:x.ret,ent:x.ent,val:x.val,chegou:x.id})},
    'dl-chegou-x'(b){const S=dados();S.chegou=S.chegou.filter(x=>x.id!==b.dataset.id);salvar();const y=scrollY;tela();scrollTo(0,y);aviso('Corrida descartada.')},
    'dl-comecar':comecar,'dl-parar':encerrar,'dl-tabela':tabela,'dl-lojas':lojas,'dl-faltou'(){esquecida(T()?.data||diaDeTrabalho(),dados().ultCat)},'dl-pin-fim':terminarPino,'dl-colar':colar,'dl-falar':falar,'dl-digitar'(){formulario(null)},
    
    'dl-abrir'(b){const c=T()?.corridas.find(c=>c.id===b.dataset.id);if(c)c.pin?c.st==='feita'?folhaPino(c):terminarPino():formulario(c)},
    'dl-feito'(b){const t=T(),k=b.dataset.k,c=corrida(k);if(!c||t.ordem[0]!==k)return;medir(c);
      if(ehRet(k)){c.st='levar';c.pegou=Date.now()}else{c.st='feita';c.em=Date.now()}
      navigator.vibrate?.(120);if(c.st==='feita')setTimeout(distancias,3000);if(t.fixa===k)delete t.fixa;t.ordem.shift();delete t.trechos[k];salvar();tela();scrollTo(0,0);if(ehRet(k)&&(c.ent.prec==='bairro'||c.ent.falta))perguntaEndereco(c);
      if(!t.trechos[t.ordem[0]]&&ponto(t.ordem[0]||'')?.at)planejar(true)}
  };
    return{receber,distancias,achar,nomeLugar:nome,ponto5:pt,tela,vivo,guia,acoes,planejar,mensagem,turnos,esquecida,mover,campoPosicao,ligaPosicao};
}
