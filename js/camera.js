/* Câmera que lê as etiquetas: fica aberta, bipa, mostra o endereço por cima e espera o verde ou o X. */
import{lerEtiqueta,conferir}from'./etiqueta.js';
import{parecido}from'./ruas.js';
const ic=n=>`<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dorme=ms=>new Promise(r=>setTimeout(r,ms));
/* um bip para cada empresa: J&T agudo, Loggi em dois tons, as outras no meio */
const SONS={'J&T':[1500],Loggi:[900,1250],duvida:[600,600],repetido:[320]};let som;
export function apito(q){try{som??=new(window.AudioContext||window.webkitAudioContext)();som.resume?.();(SONS[q]||[1150]).forEach((f,i)=>{const o=som.createOscillator(),g=som.createGain(),t=som.currentTime+i*.14;o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.18,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);o.connect(g).connect(som.destination);o.start(t);o.stop(t+.13)})}catch{}}
/* o leitor fica pronto na memória enquanto o app estiver aberto */
let leitor=null,falhou='',baixado=0,ligado=false,ouvinte=null,fila=new Map(),vez=0,descansa=0;
function ligaLeitor(){
  clearTimeout(descansa);
  if(leitor)return;falhou='';ligado=false;baixado=0;leitor=new Worker(new URL('./leitor.js',import.meta.url),{type:'module'});
  const morre=t=>{falhou=t||'erro';leitor?.terminate();leitor=null;fila.forEach(f=>f([]));fila.clear();ouvinte?.()};
  leitor.onmessage=({data:d})=>{if(d.parte!==undefined)baixado=d.parte;if(d.pronto)ligado=true;if(d.falha)return morre(d.falha);if(d.id){fila.get(d.id)?.(d.linhas);fila.delete(d.id)}ouvinte?.()};
  leitor.onerror=e=>morre(e.message);
}
const manda=(im,ateOFim)=>new Promise(ok=>{if(!leitor)return ok([]);const id=++vez;fila.set(id,ok);leitor.postMessage({id,im,ateOFim},[im])});
const PLACAR='entregas.v1.leituras';
const placar=()=>{try{return{ok:0,mudou:0,nao:0,...JSON.parse(localStorage.getItem(PLACAR))}}catch{return{ok:0,mudou:0,nao:0}}};
const conta=k=>{const p=placar();p[k]++;try{localStorage.setItem(PLACAR,JSON.stringify(p))}catch{}};

/* o: {cidade, correio(cep), procurar(rua,n,bairro), empresas()->[{n,cor}], atual()->nome, cor(n), itens()->[...], iguais(x)->quantos na mesma casa, poe(x), fim()} */
export function abrirCamera(o){
  const d=document.getElementById('camera');let vivo=true,fluxo=null,ficha=null,ultimo='',ultimoEm=0,tela=document.createElement('canvas'),recusou='',semCamera='',tranca=null,luz=false,feitos=0;
  d.innerHTML=`<video playsinline muted autoplay></video><div class="alvo" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="cam-topo"><button class="redondo" data-c="fecha" aria-label="Fechar a câmera">${ic('x')}</button><div class="cam-conta" aria-live="polite"></div><button class="redondo" data-c="luz" aria-label="Lanterna" aria-pressed="false" hidden>${ic('lanterna')}</button></div>
    <div class="cam-pe"><p class="cam-diz" role="status"></p><div class="cam-ficha" hidden></div></div>`;
  const $=s=>d.querySelector(s),video=$('video'),diz=(t,q='')=>{const e=$('.cam-diz');if(e.textContent!==t)e.textContent=t;e.className='cam-diz '+q};
  const barra=()=>{const m=new Map();for(const i of o.itens())if(i.st==='pend')m.set(i.tipo||'',(m.get(i.tipo||'')||0)+1);$('.cam-conta').innerHTML=[...m].map(([n,q])=>`<span style="--c:${o.cor(n)}">${esc(n&&n!=='Pacote'?n:'Pacotes')} <b>${q}</b></span>`).join('')||'<span class="nada">Nenhum pacote ainda</span>'};
  const estado=()=>{if(ficha)return;if(semCamera)return diz(semCamera,'ruim');if(falhou)return diz(navigator.onLine?'O leitor não abriu. Feche a câmera e tente de novo.':'Sem internet. Na primeira vez o leitor precisa baixar.','ruim');
    if(!ligado)return diz(baixado<1?`Preparando o leitor: ${Math.round(baixado*100)}%. Só baixa na primeira vez.`:'Quase pronto');
    diz(feitos?`Pronto para o próximo. ${feitos} ${feitos===1?'lido':'lidos'} agora.`:'Aponte para a etiqueta e segure firme')};
  ouvinte=estado;ligaLeitor();barra();estado();
  const fecha=()=>{if(!vivo)return;vivo=false;ouvinte=null;fluxo?.getTracks().forEach(t=>t.stop());tranca?.release?.().catch(()=>{});document.removeEventListener('visibilitychange',volta);d.innerHTML='';o.fim(feitos);
    descansa=setTimeout(()=>{leitor?.terminate();leitor=null;ligado=false;fila.clear()},180000)}; /* devolve a memória do celular */
  d.onclose=fecha;d.oncancel=e=>{if(ficha?.editando){e.preventDefault();ficha.editando=false;desenha()}};

  async function liga(){
    semCamera='';if(!navigator.mediaDevices?.getUserMedia){semCamera='Este navegador não abre a câmera. Use o Chrome.';estado();return false}
    try{const f=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
      if(!vivo)return f.getTracks().forEach(t=>t.stop());fluxo?.getTracks().forEach(t=>t.stop());fluxo=f;video.srcObject=f;await video.play().catch(()=>{});
      const t=f.getVideoTracks()[0],c=t.getCapabilities?.()||{};if(c.focusMode?.includes('continuous'))t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});$('[data-c=luz]').hidden=!c.torch;if(luz&&c.torch)t.applyConstraints({advanced:[{torch:true}]}).catch(()=>{});
      tranca=await navigator.wakeLock?.request('screen').catch(()=>null);return true}
    catch(e){semCamera=e.name==='NotAllowedError'?'Libere a câmera para este site nas permissões do Chrome e abra de novo.':'Não consegui abrir a câmera. Feche outros apps que usam ela e tente de novo.';estado();return false}
  }
  /* saiu do app: solta a câmera; voltou: liga de novo */
  const volta=()=>{if(!vivo)return;if(document.hidden)fluxo?.getTracks().forEach(t=>t.stop());else liga().then(estado)};
  document.addEventListener('visibilitychange',volta);
  /* só o pedaço que aparece dentro da moldura */
  function quadro(){
    const W=video.videoWidth,H=video.videoHeight;if(!W||video.readyState<2||!fluxo?.active)return null;
    const v=video.getBoundingClientRect(),a=$('.alvo').getBoundingClientRect(),k=Math.max(v.width/W,v.height/H),fx=(W*k-v.width)/2,fy=(H*k-v.height)/2,m=12;
    const x=Math.max(0,(a.left-v.left-m+fx)/k),y=Math.max(0,(a.top-v.top-m+fy)/k),w=Math.min(W-x,(a.width+2*m)/k),h=Math.min(H-y,(a.height+2*m)/k),e=Math.min(1.6,1500/Math.max(w,h));
    tela.width=Math.round(w*e);tela.height=Math.round(h*e);tela.getContext('2d',{willReadFrequently:true}).drawImage(video,x,y,w,h,0,0,tela.width,tela.height);return tela;
  }
  let barras=null;if('BarcodeDetector'in window)try{barras=new BarcodeDetector({formats:['code_128','qr_code','data_matrix','itf','code_39']})}catch{}
  const jaTem=c=>c&&o.itens().some(i=>i.cod===c);

  async function laco(){
    let antes=null,tentou=0,avisou='';
    while(vivo){
      if(ficha||!ligado||document.hidden){await dorme(150);continue}
      const c=quadro();if(!c){await dorme(200);continue}
      const cods=barras?(await barras.detect(c).catch(()=>[])).map(b=>b.rawValue):[];if(!vivo)return;
      /* já está na lista: nem precisa ler de novo */
      const rep=cods.find(jaTem);if(rep){if(rep!==ultimo&&rep!==avisou){avisou=rep;apito('repetido');navigator.vibrate?.(250);diz('Este pacote já está na lista','ruim');await dorme(1300)}else await dorme(300);if(vivo)estado();continue}
      if(recusou&&cods.includes(recusou)&&Date.now()-ultimoEm<5000){await dorme(300);continue}
      const im=await createImageBitmap(c),l=await manda(im,!barras);if(!vivo)return;if(ficha)continue;
      const et=lerEtiqueta(l,cods);if(!et){tentou=Math.max(0,tentou-1);await dorme(60);continue}
      if(jaTem(et.cod)){if(et.cod!==ultimo&&et.cod!==avisou){avisou=et.cod;apito('repetido');navigator.vibrate?.(250);diz('Este pacote já está na lista','ruim');await dorme(1300)}else await dorme(300);if(vivo)estado();continue}
      if(l.length>4)diz('Lendo a etiqueta');
      const r=await conferir(et,{...o,parecido}).catch(()=>null);if(!vivo)return;if(!r){tentou++;if(tentou>3)diz('Não entendi o endereço. Chegue mais perto e estique a etiqueta.');continue}
      const chave=r.cod||r.addr;if(chave===ultimo&&Date.now()-ultimoEm<5000){await dorme(300);continue}
      /* certeza na hora: CEP bate com a rua e a casa existe no Censo. Senão, lê de novo para comparar */
      if(!r.certo){const igual=antes&&antes.addr===r.addr;if(!igual&&tentou<3){antes=!antes||!r.duvida||antes.duvida?r:antes;tentou++;continue}if(!igual&&antes&&!antes.duvida&&r.duvida)Object.assign(r,antes)}
      antes=null;tentou=0;avisou='';mostra(r);
    }
  }
  function mostra(r){
    const tipo=r.empresa||o.atual();ficha={...r,tipo,lida:r.addr,lidoTipo:tipo,semEmpresa:!r.empresa,editando:false,escolhe:false};
    ficha.dica=!r.duvida?'':{sem:'Não achei o número. Toque no endereço para pôr.',numero:'Confira o número da casa.',cep:'O CEP é de outra rua. Confira o endereço.',rua:'Confira o nome da rua.'}[r.duvida];
    apito(ficha.dica||ficha.semEmpresa?'duvida':tipo);navigator.vibrate?.(ficha.dica?[80,60,80]:80);desenha();
  }
  function desenha(){
    const e=$('.cam-ficha'),f=ficha;$('.alvo').classList.toggle('achou',!!f);e.hidden=!f;$('.cam-diz').hidden=!!f;if(!f){e.innerHTML='';barra();return estado()}
    const p=f.addr.split(','),m=o.iguais(f),nome=f.tipo&&f.tipo!=='Pacote'?f.tipo:'Qual empresa?';
    e.className='cam-ficha'+(f.dica?' duvida':'');
    if(f.editando){e.innerHTML=`<form><label class="campo"><span>Endereço</span><input id="k-addr" autocomplete="off" enterkeyhint="done" value="${esc(f.addr)}"></label><label class="campo"><span>Complemento</span><input id="k-comp" autocomplete="off" enterkeyhint="done" value="${esc(f.comp)}" placeholder="Apartamento, bloco, fundos"></label><button class="bt faixa">Pronto</button></form>`;
      const i=e.querySelector('#k-addr');i.focus();const n=f.addr.match(/,\s*\d+/);if(n)i.setSelectionRange(n.index+n[0].length,n.index+n[0].length);else i.setSelectionRange(p[0].length,p[0].length);
      e.querySelector('form').onsubmit=v=>{v.preventDefault();const t=i.value.trim();if(!t)return i.focus();if(t!==f.addr){f.addr=t;delete f.at;delete f.prec;f.casa=false}f.comp=e.querySelector('#k-comp').value.trim();f.dica='';f.editando=false;desenha()};return}
    const n=/^\s*\d/.test(p[1]||'')?p[1].trim():'',resto=p.slice(n?2:1).join(',').trim();
    e.innerHTML=`<div class="cam-emp"><button class="empresa" data-c="empresa" style="--c:${o.cor(f.tipo)}">${esc(nome)}</button>${m?`<span class="junto">${m+1}º pacote desta casa</span>`:f.casa&&!f.dica?'<span class="achada">Casa localizada</span>':''}</div>
      ${f.escolhe?`<div class="chips">${o.empresas().map((x,k)=>`<button data-k="${k}" style="--c:${x.cor}" aria-pressed="${x.n===f.tipo}">${esc(x.n)}</button>`).join('')}</div>`:''}
      <button class="cam-end" data-c="edita" aria-label="Corrigir o endereço"><strong>${esc(p[0])}${n?`, <b>${esc(n)}</b>`:''}</strong>${resto?`<span>${esc(resto)}</span>`:''}${f.comp?`<span class="comp">${esc(f.comp)}</span>`:''}</button>
      ${f.dica?`<p class="dica">${f.dica}</p>`:f.semEmpresa?'<p class="dica">Não achei a empresa na etiqueta. Toque nela para trocar.</p>':''}
      <div class="cam-bts"><button data-c="nao" aria-label="Recusar">${ic('x')}</button><button data-c="sim" aria-label="Colocar na lista">${ic('ok')}</button></div>`;
    e.querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{f.tipo=o.empresas()[+b.dataset.k].n;f.escolhe=false;f.semEmpresa=false;desenha()});
  }
  d.onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;const a=b.dataset.c;
    if(a==='fecha')return d.close();
    if(a==='luz'){luz=!luz;b.setAttribute('aria-pressed',luz);fluxo?.getVideoTracks()[0]?.applyConstraints({advanced:[{torch:luz}]}).catch(()=>{});return}
    if(!ficha)return;
    if(a==='edita'){ficha.editando=true;return desenha()}
    if(a==='empresa'){ficha.escolhe=!ficha.escolhe;return desenha()}
    ultimo=ficha.cod||ficha.lida;ultimoEm=Date.now();
    if(a==='sim'){o.poe(ficha);conta(ficha.addr===ficha.lida&&ficha.tipo===ficha.lidoTipo?'ok':'mudou');feitos++;recusou='';navigator.vibrate?.(40)}
    if(a==='nao'){conta('nao');recusou=ficha.cod;ultimo=recusou||ultimo}
    ficha=null;desenha()};
  d.showModal();liga().then(()=>{if(vivo)laco()});
}
/* quantas leituras deram certo sem corrigir nada */
export function acertos(){const p=placar(),t=p.ok+p.mudou+p.nao;return t>=5?`O leitor acertou ${p.ok} de ${t} etiquetas sem você corrigir.`:''}
