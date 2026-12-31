/* Câmera das etiquetas: tira a foto, lê, mostra o endereço por cima da foto e espera o verde ou o X.
   A foto fica só na memória enquanto é lida e conferida, e some depois. */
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
const manda=(im,lado)=>new Promise(ok=>{if(!leitor)return ok([]);const id=++vez;fila.set(id,ok);leitor.postMessage({id,im,lado},[im])});
const PLACAR='entregas.v1.leituras';
const placar=()=>{try{return{ok:0,mudou:0,nao:0,...JSON.parse(localStorage.getItem(PLACAR))}}catch{return{ok:0,mudou:0,nao:0}}};
const conta=k=>{const p=placar();p[k]++;try{localStorage.setItem(PLACAR,JSON.stringify(p))}catch{}};

/* o: {cidade, correio(cep), procurar(rua,n,bairro), empresas()->[{n,cor}], atual()->nome, cor(n), itens()->[...], iguais(x)->quantos na mesma casa, poe(x), fim()} */
export function abrirCamera(o){
  const d=document.getElementById('camera');let vivo=true,fluxo=null,ficha=null,semCamera='',tranca=null,luz=false,feitos=0,batendo=false,lendo=0,recado='',relogio;const prontas=[];
  d.innerHTML=`<video playsinline muted autoplay></video><div class="alvo" aria-hidden="true"><i></i><i></i><i></i><i></i></div><img class="cam-foto" alt="Foto da etiqueta" hidden><div class="cam-clarao" aria-hidden="true"></div>
    <div class="cam-topo"><button class="redondo" data-c="fecha" aria-label="Fechar a câmera">${ic('x')}</button><div class="cam-conta" aria-live="polite"></div><button class="redondo" data-c="luz" aria-label="Lanterna" aria-pressed="false" hidden>${ic('lanterna')}</button></div>
    <div class="cam-pe"><div class="cam-tira"><p class="cam-diz" role="status"></p><div class="cam-linha"><button data-c="outra" class="cam-outra">${ic('camera')}<span>Câmera do celular</span></button><button data-c="foto" class="cam-disparo" aria-label="Tirar a foto da etiqueta"></button><span></span></div></div><div class="cam-ficha" hidden></div></div>
    <input type="file" accept="image/*" capture="environment" hidden>`;
  const $=s=>d.querySelector(s),video=$('video'),arq=$('input[type=file]'),diz=(t,q='')=>{const e=$('.cam-diz');if(e.textContent!==t)e.textContent=t;e.className='cam-diz '+q};
  const barra=()=>{const m=new Map();for(const i of o.itens())if(i.st==='pend')m.set(i.tipo||'',(m.get(i.tipo||'')||0)+1);$('.cam-conta').innerHTML=[...m].map(([n,q])=>`<span style="--c:${o.cor(n)}">${esc(n&&n!=='Pacote'?n:'Pacotes')} <b>${q}</b></span>`).join('')||'<span class="nada">Nenhum pacote ainda</span>'};
  const estado=()=>{if(!vivo||ficha)return;if(recado)return diz(recado,'ruim');if(semCamera)return diz(semCamera,'ruim');if(falhou)return diz(navigator.onLine?'O leitor não abriu. Feche a câmera e tente de novo.':'Sem internet. Na primeira vez o leitor precisa baixar.','ruim');
    if(lendo)return diz((ligado?lendo===1?'Lendo a foto':`Lendo ${lendo} fotos`:`Preparando o leitor: ${Math.round(baixado*100)}%`)+'. Já pode tirar a próxima.','le');
    if(!ligado&&baixado<1&&baixado>0)return diz(`Preparando o leitor: ${Math.round(baixado*100)}%. Só baixa na primeira vez.`);
    diz(feitos?`Pronto para o próximo. ${feitos} ${feitos===1?'lido':'lidos'} agora.`:'Encaixe a etiqueta e toque no botão')};
  const avisa=t=>{recado=t;clearTimeout(relogio);relogio=setTimeout(()=>{recado='';estado()},2600);estado()};
  ouvinte=estado;ligaLeitor();barra();estado();
  const solta=f=>{if(f?.url){URL.revokeObjectURL(f.url);f.url=''}};
  const fecha=()=>{if(!vivo)return;vivo=false;ouvinte=null;clearTimeout(relogio);fluxo?.getTracks().forEach(t=>t.stop());tranca?.release?.().catch(()=>{});document.removeEventListener('visibilitychange',volta);prontas.forEach(solta);solta(ficha);d.innerHTML='';o.fim(feitos);
    descansa=setTimeout(()=>{leitor?.terminate();leitor=null;ligado=false;fila.clear()},180000)}; /* devolve a memória do celular */
  d.onclose=fecha;d.oncancel=e=>{if(ficha?.editando){e.preventDefault();ficha.editando=false;desenha()}};

  /* celular com várias câmeras: a principal é a que foca de perto */
  async function principal(f){
    const t=f.getVideoTracks()[0],l=(await navigator.mediaDevices.enumerateDevices?.().catch(()=>[])||[]).filter(x=>x.kind==='videoinput'&&/back|tr[aá]s|rear|environment/i.test(x.label)),n=x=>+(x.label.match(/\d+/)||[99])[0],m=l.sort((a,b)=>n(a)-n(b))[0];
    if(!m||m.deviceId===t.getSettings?.().deviceId)return f;
    t.stop();return navigator.mediaDevices.getUserMedia({audio:false,video:{deviceId:{exact:m.deviceId},width:{ideal:1920},height:{ideal:1080}}}).catch(()=>navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'environment'}}))}
  async function liga(){
    semCamera='';if(!navigator.mediaDevices?.getUserMedia){semCamera='Aqui a câmera não abre. Toque em “Câmera do celular”.';return estado()}
    try{const f=await principal(await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}}));
      if(!vivo||document.hidden)return f.getTracks().forEach(t=>t.stop());fluxo?.getTracks().forEach(t=>t.stop());fluxo=f;video.srcObject=f;await video.play().catch(()=>{});
      const t=f.getVideoTracks()[0],c=t.getCapabilities?.()||{};if(c.focusMode?.includes('continuous'))t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});$('[data-c=luz]').hidden=!c.torch;if(luz&&c.torch)t.applyConstraints({advanced:[{torch:true}]}).catch(()=>{});
      tranca=await navigator.wakeLock?.request('screen').catch(()=>null)}
    catch(e){if(vivo)semCamera=e.name==='NotAllowedError'?'Libere a câmera nas permissões do Chrome, ou toque em “Câmera do celular”.':'A câmera não abriu aqui. Toque em “Câmera do celular”.'}
    estado()}
  /* saiu do app: solta a câmera; voltou: liga de novo */
  const volta=()=>{if(!vivo)return;if(document.hidden)fluxo?.getTracks().forEach(t=>t.stop());else liga()};
  document.addEventListener('visibilitychange',volta);

  /* foto na melhor qualidade que a câmera der; se ela demorar, usa a imagem da tela */
  async function tira(){
    const t=fluxo?.getVideoTracks()[0];if(!t||t.readyState!=='live'||!video.videoWidth)return null;
    const tela=()=>new Promise(ok=>{const c=document.createElement('canvas');c.width=video.videoWidth;c.height=video.videoHeight;c.getContext('2d').drawImage(video,0,0);c.toBlob(ok,'image/jpeg',.92)});
    if(!('ImageCapture'in window))return tela();
    const reserva=await tela();
    return Promise.race([new ImageCapture(t).takePhoto().then(b=>b?.size>20000?b:reserva).catch(()=>reserva),dorme(3000).then(()=>reserva)]);
  }
  let barras=null;if('BarcodeDetector'in window)try{barras=new BarcodeDetector({formats:['code_128','qr_code','data_matrix','itf','code_39']})}catch{}
  async function abreFoto(b){const i=await createImageBitmap(b),k=Math.min(1,2600/Math.max(i.width,i.height));if(k===1)return i;const n=await createImageBitmap(i,{resizeWidth:Math.round(i.width*k),resizeHeight:Math.round(i.height*k),resizeQuality:'high'});i.close();return n}
  async function entende(im,lado,cods){
    const l=await manda(im,lado),et=lerEtiqueta(l,cods);return et?await conferir(et,{...o,parecido}).catch(()=>null)||{addr:'',comp:'',empresa:et.empresa,cod:et.cod,duvida:'nada'}:null}
  async function le(b){
    lendo++;estado();const t0=performance.now(),f={url:URL.createObjectURL(b)};
    try{const im=await abreFoto(b),de=await createImageBitmap(im),cods=barras?(await barras.detect(im).catch(()=>[])).map(x=>x.rawValue):[];
      let r=await entende(im,800,cods);
      /* não deu certeza: olha outra vez, com mais detalhe */
      if(!r||/nada|sem|rua|numero/.test(r.duvida)){const n=await entende(de,1280,cods),v=x=>!x?9:({nada:8,sem:5,rua:4,numero:3,cep:2}[x.duvida]||0);if(v(n)<v(r))r=n}else de.close();
      Object.assign(f,r||{addr:'',comp:'',empresa:'',cod:cods.find(c=>/^(888|999)\d{12}$/.test(c))||'',duvida:'nada'})}
    catch(e){console.warn(e);Object.assign(f,{addr:'',comp:'',empresa:'',cod:'',duvida:'nada'})}
    lendo--;f.seg=(performance.now()-t0)/1000;if(!vivo)return solta(f);prontas.push(f);if(!ficha)proxima();else desenha()}
  function proxima(){
    const r=prontas.shift();if(!r)return estado();
    if(r.cod&&o.itens().some(i=>i.cod===r.cod)){solta(r);apito('repetido');navigator.vibrate?.(250);avisa('Este pacote já está na lista');return proxima()}
    const tipo=r.empresa||o.atual();ficha={...r,tipo,lida:r.addr,lidoTipo:tipo,semEmpresa:!r.empresa,editando:false,escolhe:false};
    ficha.dica={nada:'Não consegui ler esta etiqueta. Tire outra foto ou escreva.',sem:'Não achei o número. Toque no endereço para pôr.',numero:'Confira o número da casa.',cep:'O CEP é de outra rua. Confira o endereço.',rua:'Confira o nome da rua.'}[r.duvida]||'';
    apito(ficha.dica||ficha.semEmpresa?'duvida':tipo);navigator.vibrate?.(ficha.dica?[80,60,80]:80);desenha();
  }
  function desenha(){
    const e=$('.cam-ficha'),f=ficha,im=$('.cam-foto');$('.alvo').hidden=!!f;e.hidden=!f;$('.cam-tira').hidden=!!f;im.hidden=!f;if(!f){e.innerHTML='';im.removeAttribute('src');barra();return estado()}
    if(im.dataset.u!==f.url){im.dataset.u=f.url;im.src=f.url}
    const p=f.addr.split(','),m=f.addr?o.iguais(f):0,nome=f.tipo&&f.tipo!=='Pacote'?f.tipo:'Qual empresa?';
    e.className='cam-ficha'+(f.dica?' duvida':'');
    if(f.editando){e.innerHTML=`<form><label class="campo"><span>Endereço</span><input id="k-addr" autocomplete="off" enterkeyhint="done" placeholder="Rua, número, bairro" value="${esc(f.addr)}"></label><label class="campo"><span>Complemento</span><input id="k-comp" autocomplete="off" enterkeyhint="done" value="${esc(f.comp)}" placeholder="Apartamento, bloco, fundos"></label><button class="bt faixa">Pronto</button></form>`;
      const i=e.querySelector('#k-addr');i.focus();const n=f.addr.match(/,\s*\d+/),q=n?n.index+n[0].length:p[0].length;i.setSelectionRange(q,q);
      e.querySelector('form').onsubmit=v=>{v.preventDefault();const t=i.value.trim();if(!t)return i.focus();if(t!==f.addr){f.addr=t;delete f.at;delete f.prec;f.casa=false}f.comp=e.querySelector('#k-comp').value.trim();f.dica='';f.editando=false;desenha()};return}
    const n=/^\s*\d/.test(p[1]||'')?p[1].trim():'',resto=p.slice(n?2:1).join(',').trim(),espera=prontas.length+lendo;
    e.innerHTML=`<div class="cam-emp"><button class="empresa" data-c="empresa" style="--c:${o.cor(f.tipo)}">${esc(nome)}</button>${m?`<span class="junto">${m+1}º pacote desta casa</span>`:f.addr===f.lida&&f.onde?`<span class="achada ${f.casa?'':'so'}">${f.casa?'Casa localizada':f.onde==='perto'?'Aproximado pelos vizinhos':'Achei só a rua'}</span>`:''}</div>
      ${f.escolhe?`<div class="chips">${o.empresas().map((x,k)=>`<button data-k="${k}" style="--c:${x.cor}" aria-pressed="${x.n===f.tipo}">${esc(x.n)}</button>`).join('')}</div>`:''}
      ${f.addr?`<button class="cam-end" data-c="edita" aria-label="Corrigir o endereço"><strong>${esc(p[0])}${n?`, <b>${esc(n)}</b>`:''}</strong>${resto?`<span>${esc(resto)}</span>`:''}${f.comp?`<span class="comp">${esc(f.comp)}</span>`:''}</button>`:''}
      ${f.dica?`<p class="dica">${f.dica}</p>`:f.semEmpresa?'<p class="dica">Não achei a empresa na etiqueta. Toque nela para trocar.</p>':''}
      ${f.addr?`<div class="cam-bts"><button data-c="nao" aria-label="Recusar">${ic('x')}</button><button data-c="sim" aria-label="Colocar na lista">${ic('ok')}</button></div>`:`<div class="dupla"><button class="bt" data-c="edita">Escrever</button><button class="bt faixa" data-c="nao">Tirar outra</button></div>`}
      <p class="cam-seg">${espera?`Mais ${espera} na fila. `:''}Lida em ${f.seg.toFixed(1).replace('.',',')} s</p>`;
    e.querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{f.tipo=o.empresas()[+b.dataset.k].n;f.escolhe=false;f.semEmpresa=false;desenha()});
  }
  arq.onchange=()=>{const b=arq.files[0];arq.value='';if(b)le(b)};
  d.onclick=async e=>{const b=e.target.closest('[data-c]');if(!b)return;const a=b.dataset.c;
    if(a==='fecha')return d.close();
    if(a==='outra')return arq.click();
    if(a==='luz'){luz=!luz;b.setAttribute('aria-pressed',luz);fluxo?.getVideoTracks()[0]?.applyConstraints({advanced:[{torch:luz}]}).catch(()=>{});return}
    if(a==='foto'){if(batendo)return;batendo=true;b.classList.add('bate');navigator.vibrate?.(30);const f=await tira().catch(()=>null);batendo=false;if(!vivo)return;b.classList.remove('bate');
      if(!f)return semCamera?arq.click():liga();
      const c=$('.cam-clarao');c.classList.remove('on');void c.offsetWidth;c.classList.add('on');return le(f)}
    if(!ficha)return;
    if(a==='edita'){ficha.editando=true;return desenha()}
    if(a==='empresa'){ficha.escolhe=!ficha.escolhe;return desenha()}
    if(a==='sim'){o.poe(ficha);conta(ficha.addr===ficha.lida&&ficha.tipo===ficha.lidoTipo?'ok':'mudou');feitos++;navigator.vibrate?.(40)}
    if(a==='nao')conta('nao');
    solta(ficha);ficha=null;desenha();proxima()};
  d.showModal();liga();
}
/* quantas leituras deram certo sem corrigir nada */
export function acertos(){const p=placar(),t=p.ok+p.mudou+p.nao;return t>=5?`O leitor acertou ${p.ok} de ${t} etiquetas sem você corrigir.`:''}
