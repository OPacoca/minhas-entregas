/* Tela de procurar endereço: digita rua ou CEP, escolhe na lista e confere o pino no mapa. */
import*as R from'./rotas.js';
import{partes,separaComplemento}from'./contas.js';
import{mapaDeEscolha}from'./mapa.js';
import{localizar,sugestoes,lojasPorNome,lerLink,enderecoPerto}from'./lugares.js';
import{parecido}from'./ruas.js';
const ic=n=>`<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const liso=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^(rua|avenida|av|r|travessa|estrada|rodovia|praca|alameda)\.?\s+/,'').trim();
export const cepDe=t=>{const m=t.trim().match(/^(?:cep\s*)?(\d{2})\.?(\d{3})[-\s.]*(\d{3})$/i);return m?m[1]+m[2]+m[3]:null};
const guarda={};
export async function correio(caminho){
  if(guarda[caminho])return guarda[caminho];
  const r=await fetch('https://viacep.com.br/ws/'+caminho+'/json/');if(!r.ok)return[];
  const d=await r.json();if(d.erro)return[];
  return guarda[caminho]=(Array.isArray(d)?d:[d]).map(x=>({rua:x.logradouro||'',bairro:x.bairro||'',cidade:x.localidade,uf:x.uf,cep:x.cep}));
}
const linha2=x=>[x.bairro,x.cidade&&x.uf?`${x.cidade}, ${x.uf}`:x.cidade].filter(Boolean).join(', ');

/* {titulo, texto, at, cidade:"Amparo, SP", temChave, livre, gps()} -> {texto, at, fixo, prec} ou null; fixo = a pessoa marcou o ponto. Em entrega (o.entrega) vem também comp, val e tipo */
export function escolherLugar(o){return new Promise(fim=>{
  const d=document.getElementById('busca'),[cid,uf]=o.cidade.split(',').map(s=>s.trim());
  let mapa=null,vez=0,relogio,saida=null,perto=null,digitado=o.at?'':[o.texto,o.comp].filter(Boolean).join(', '),comp=o.comp||'';
  const fecharMapa=()=>{mapa?.fim();mapa=null};
  d.onclose=()=>{clearTimeout(relogio);vez++;fecharMapa();d.innerHTML='';fim(saida)};
  const topo=t=>`<div class="cab"><button class="redondo" data-b="volta" aria-label="Voltar">${ic('voltar')}</button><h2>${t}</h2></div>`;

  function procurar(){
    fecharMapa();
    d.innerHTML=`${topo(o.titulo)}<label class="lupa">${ic('lupa')}<input id="b-txt" type="text" inputmode="text" enterkeyhint="search" autocomplete="off" placeholder="Rua e número, comércio, CEP ou link" value="${esc(digitado)}" aria-label="Rua e número, comércio ou CEP"></label>
      <div class="achados" id="b-lista"></div>`;
    d.querySelector('[data-b=volta]').onclick=()=>d.close();
    const i=d.querySelector('#b-txt');
    i.oninput=()=>{digitado=i.value;clearTimeout(relogio);relogio=setTimeout(()=>buscar(),450)};
    i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();i.blur();clearTimeout(relogio);buscar()}};
    i.focus();i.setSelectionRange(i.value.length,i.value.length);
    listar([]);if(digitado)buscar();
  }
  function listar(l,recado=''){
    const cx=d.querySelector('#b-lista');if(!cx)return;
    cx.innerHTML=`${recado?`<p class="apoio" role="status">${recado}</p>`:''}${l.map((x,k)=>`<button data-k="${k}">${ic('pino')}<span><strong>${x.loja?esc(x.loja):esc(x.rua||x.cidade)+(x.n?', '+esc(x.n):'')}</strong><small>${x.loja?esc([x.rua,x.n].filter(Boolean).join(', '))+(x.bairro?', '+esc(x.bairro):''):esc(linha2(x))}${x.cep?` (${esc(x.cep)})`:''}</small>${x.n&&x.prec==='numero'&&!x.loja?'<small class="verde">Casa localizada</small>':''}</span></button>`).join('')}
      <button data-k="aqui">${ic('mira')}<span><strong>Usar o lugar onde estou agora</strong><small>Bom para casa em estrada ou sem número</small></span></button>
      ${o.livre&&digitado.trim()?`<button data-k="livre">${ic('teclado')}<span><strong>Usar como digitei</strong><small>${esc(digitado.trim())}</small></span></button>`:''}`;
    cx.querySelectorAll('button').forEach(b=>b.onclick=async()=>{
      document.activeElement?.blur();
      const k=b.dataset.k;
      if(k==='livre'){const q=separaComplemento(digitado);saida={texto:q.texto,comp:q.comp,at:null,fixo:false,...o.entrega?.padrao()};return d.close()}
      if(k==='aqui'){b.querySelector('small').textContent='Procurando sua posição';const at=await o.gps();if(!d.open)return;if(!at)return listar(l,'Não consegui a localização. Libere ela para este site nas permissões do Chrome.');return conferir({rua:digitado.trim()&&!cepDe(digitado)?digitado.trim():'',n:'',aqui:true,at})}
      if(l[+k].loja&&o.entrega&&!comp)comp=l[+k].loja;
      conferir(l[+k]);
    });
  }
  async function buscar(){
    const q=o.entrega?separaComplemento(digitado.trim()):{texto:digitado.trim(),comp:''},t=q.texto,meu=++vez,cep=cepDe(t);comp=q.comp;
    const lk=lerLink(digitado);
    if(lk?.at){listar([],'Vendo onde fica');const e=await enderecoPerto(lk.at,o.cidade);if(meu!==vez)return;return conferir({rua:e.txt||'Ponto do mapa',n:'',aqui:true,at:lk.at,bairro:''})}
    if(lk?.curto){if(!lk.texto)return listar([],'Esse link é curto e o app não consegue abrir. No Google Maps, toque no endereço do lugar, copie e cole aqui.');digitado=lk.texto;const i=d.querySelector('#b-txt');if(i)i.value=digitado;return buscar()}
    if(t.length<4)return listar([]);
    if(/^[\d.\s-]+$/.test(t)&&!cep)return listar([],'Digite os 8 números do CEP.');
    listar([],'Procurando');
    if(cep){
      const l=await correio(cep).catch(()=>null);if(meu!==vez)return;
      return listar(l||[],l?l.length?'':'Esse CEP não existe. Confira os números.':'A busca de CEP não respondeu. Tente pelo nome da rua.');
    }
    const p=partes(t);
    if(!perto)perto=await o.centro().catch(()=>null);
    const [lj,r,m,c]=await Promise.all([
      lojasPorNome(t,o.cidade).catch(()=>[]),
      sugestoes(t,o.cidade).catch(()=>[]),
      o.temChave?R.sugerir(t,perto).catch(e=>e):[],
      uf&&liso(p.rua).length>=3?correio(`${encodeURIComponent(uf)}/${encodeURIComponent(cid)}/${encodeURIComponent(liso(p.rua))}`).catch(()=>[]):[]
    ]);
    if(meu!==vez)return;
    const l=[...lj],poe=x=>{if(!l.some(y=>!y.loja&&(y.cidade||'').toLowerCase()===(x.cidade||'').toLowerCase()&&parecido(y.rua||'',x.rua||'')>=.93&&(liso(y.bairro||'')===liso(x.bairro||'')||y.lista||!x.bairro)))l.push({...x,n:x.n||p.n})};
    /* nome e CEP dos Correios com o ponto da lista de ruas */
    const usada=new Set();
    for(const x of c.slice(0,6)){const k=r.map(y=>({y,s:parecido(x.rua,y.rua)})).filter(z=>z.s>=.86&&!usada.has(z.y)).sort((a,b)=>b.s-a.s)[0];if(k){usada.add(k.y);l.push({...x,n:p.n,at:k.y.at,exato:k.y.exato,prec:k.y.prec,rua2:k.y.rua,lista:true})}}
    r.filter(y=>!usada.has(y)).slice(0,4).forEach(y=>poe({...y,lista:true}));
    const mapaOk=Array.isArray(m)?m:[];
    mapaOk.filter(x=>x.exato&&parecido(p.rua,x.rua||'')>=.7).forEach(poe);c.slice(0,6).forEach(poe);mapaOk.filter(x=>!x.exato&&parecido(p.rua,x.rua||'')>=.6).forEach(poe);
    listar(l.slice(0,8),l.length?'':m instanceof Error?m.message:'Não achei. Tente só o nome da rua, ou o CEP.');
  }
  async function conferir(x){
    const meu=++vez;let at=x.at;
    d.innerHTML=`${topo('Confira o lugar')}<div class="mira-mapa ${o.entrega?'baixo':''}"><div id="b-mapa"></div><div class="alfinete" aria-hidden="true"><svg viewBox="0 0 44 58"><path d="M22 56C22 56 41 35 41 21A19 19 0 1 0 3 21C3 35 22 56 22 56Z" fill="#ffc400" stroke="#fff" stroke-width="3"/><circle cx="22" cy="21" r="7" fill="#1a2433"/></svg></div></div>
      <form class="confere"><p class="apoio" id="b-dica" role="status">Procurando no mapa</p>
      <label class="campo"><span>Endereço</span><input id="b-rua" enterkeyhint="done" autocomplete="off" value="${esc(x.pronto||[x.rua,x.bairro,x.cidade&&x.cidade!==cid?`${x.cidade}, ${x.uf}`:''].filter(Boolean).join(', '))}" placeholder="Dê um nome para este lugar"></label>
      ${x.pronto||x.aqui?'':`<label class="campo"><span>Número</span><input id="b-n" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${esc(x.n||'')}" placeholder="Sem número"></label>`}
      ${o.entrega?`${o.entrega.campo()}<label class="campo"><span>Complemento</span><input id="b-comp" enterkeyhint="done" autocomplete="off" value="${esc(comp)}" placeholder="Apartamento, bloco, fundos, referência"></label>`:''}
      <button type="button" class="link" data-b="outro">Buscar outro endereço</button><div class="pe"><button class="bt faixa">${o.entrega?o.at?'Salvar entrega':'Adicionar entrega':'Confirmar este lugar'}</button></div></form>`;
    o.entrega?.liga(d);
    d.scrollTop=0;setTimeout(()=>{if(meu===vez)d.scrollTop=0},400); /* o teclado fechando empurra a tela */
    d.querySelector('[data-b=volta]').onclick=d.querySelector('[data-b=outro]').onclick=procurar;
    const dica=t=>{const e=d.querySelector('#b-dica');if(e)e.textContent=t};
    const cidade=x.cidade?`${x.cidade}, ${x.uf||''}`:o.cidade;
    const localiza=async n=>x.rua?localizar([x.rua2||x.rua,n,x.bairro,cidade].filter(Boolean).join(', '),{cidade:o.cidade,temChave:o.temChave}).catch(()=>null):null;
    const PORTA='Arraste o mapa até o pino ficar na porta.';
    let certo=!!at&&(x.exato||x.aqui||x.pronto),prec=x.pronto?o.prec:x.aqui?'voce':at?x.prec||(x.exato?'numero':'rua'):'';
    let soBairro=false;
    if(!certo){const g=await localiza(x.n);if(meu!==vez)return;if(g&&(!at||g.exato||g.prec==='perto')){at=g.at;prec=g.prec;certo=g.exato;soBairro=!!g.soBairro}}
    let longe=false;
    if(!at){longe=true;at=perto||await o.centro().catch(()=>null)||await o.gps();if(meu!==vez)return}
    const fala=p=>p==='numero'?`Achei a casa${d.querySelector('#b-n')?.value?' número '+d.querySelector('#b-n').value:''}. Só confira o pino.`:p==='perto'?'Esse número não está no Censo. O ponto é aproximado, pelos números vizinhos.':'';
    dica(fala(prec)||(certo?'Achei. '+PORTA:longe?'O mapa não conhece essa rua. Arraste o mapa até o lugar certo.':soBairro?'Só achei o bairro. Arraste o mapa até o lugar certo.':x.n?'Achei a rua, mas o mapa não tem o número. Arraste até a porta se quiser o ponto exato.':'Achei a rua. '+PORTA));
    mapa=await mapaDeEscolha(d.querySelector('#b-mapa'),at||[-46.7644,-22.7011],longe?14:soBairro?15:prec==='rua'?16.3:17.4).catch(()=>null);
    if(meu!==vez)return fecharMapa();
    if(!mapa)dica('O mapa não abriu. Dá para confirmar mesmo assim e acertar o pino depois.');
    const n=d.querySelector('#b-n');
    if(n)n.onchange=async()=>{if(!n.value.trim())return;const g=await localiza(n.value.trim());if(meu===vez&&g&&!g.soBairro){at=g.at;prec=g.prec;soBairro=longe=false;mapa?.ir(at);dica(fala(prec)||'Achei a rua, mas não esse número. '+PORTA)}};
    d.querySelectorAll('input').forEach(e=>e.onkeydown=k=>{if(k.key==='Enter'){k.preventDefault();e.blur()}});
    d.querySelector('form').onsubmit=e=>{e.preventDefault();
      const rua=d.querySelector('#b-rua').value.trim(),num=n?.value.trim();
      if(!rua){dica('Escreva o endereço ou um nome para este lugar.');return d.querySelector('#b-rua').focus()}
      let texto=rua;if(num){const[a,...r]=rua.split(',');texto=[a.trim(),num,...r.map(s=>s.trim())].join(', ')}
      const c=mapa?mapa.centro():at;saida={texto,at:(longe||soBairro)&&!mapa?.mexeu()?null:c.map(v=>+v.toFixed(6)),fixo:!!(x.aqui||o.fixo||mapa?.mexeu()),prec:mapa?.mexeu()?'voce':prec,...(o.entrega?{comp:d.querySelector('#b-comp').value.trim(),...o.entrega.le(d)}:{})};d.close()};
  }
  d.showModal();
  if(o.at)conferir({pronto:o.texto,at:o.at});else procurar();
})}
