/* Tela do computador: só para ver e analisar os dados que vieram do celular. Não grava rota, não edita nada. */
import{reais,virgula,porExtenso,dia,hora,tempo,quilometros,soma,partes,iso}from'./contas.js';
import{medida,segDe}from'./financas.js';
export const ehPC=matchMedia('(min-width:1000px) and (pointer:fine)').matches;
const CEM='entregas.v1.copia';
export function criarPC({$,ic,esc,dias,abrir,cor}){
  document.body.classList.add('pc');
  let aba='lista',per='mes',tipo='',busca='',ordem='quando',desce=true;
  const main=$('main');
  main.insertAdjacentHTML('afterbegin',`<header id="pc-topo"><img src="icons/192.png" alt=""><div><h1>Minhas Entregas</h1><p id="pc-de"></p></div><nav role="group" aria-label="O que ver">${[['dia','Dia e rota'],['lista','Todas as entregas'],['bairros','Bairros']].map(([k,t])=>`<button data-aba="${k}">${t}</button>`).join('')}</nav><label class="bt faixa">${ic('baixar')}Abrir cópia do celular<input type="file" id="pc-arq" accept=".txt,.json,text/plain,application/json"></label><button id="pc-sair" data-act="sair">Sair</button></header>`);
  main.insertAdjacentHTML('beforeend','<section id="pc-lista"></section><section id="pc-vazio"></section>');
  $('#pc-arq').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)abrir(f)};
  addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('soltando')});
  addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('soltando')});
  addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('soltando');const f=e.dataTransfer.files[0];if(f)abrir(f)});
  document.querySelectorAll('[data-aba]').forEach(b=>b.onclick=()=>{aba=b.dataset.aba;mostra()});
  /* uma linha por entrega ou corrida */
  function linhas(){const r=[];
    for(const x of dias()){
      (x.p?.list||[]).forEach((i,k)=>{const q=partes(i.a);r.push({d:x.date,em:i.em||0,n:i.o||k+1,fonte:'pacotes',tipo:i.t||'Pacote',de:'',para:[q.rua,q.n].filter(Boolean).join(', ')+(i.c?`, ${i.c}`:''),bairro:q.bairro,v:i.falhou?0:i.v,falhou:!!i.falhou,km:0,seg:0})});
      for(const c of[...x.grupo,...x.ifood])r.push({d:x.date,em:c.em||0,n:c.n||'',fonte:c.cat,tipo:c.cat==='ifood'?'iFood':'Grupo',de:c.r,para:c.e||'',bairro:c.eb||'',v:c.val||0,semValor:!c.val,km:c.km||0,seg:medida(c)?segDe(c):0})}
    return r}
  const noPeriodo=d=>{if(per==='tudo')return true;const h=iso();if(per==='hoje')return d===h;if(per==='mes')return d.startsWith(h.slice(0,7));const x=new Date();x.setDate(x.getDate()-6);return d>=iso(x)};
  const liso=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function filtradas(){const q=liso(busca).split(/\s+/).filter(Boolean);
    return linhas().filter(x=>noPeriodo(x.d)&&(!tipo||x.fonte===tipo)&&q.every(p=>liso([x.de,x.para,x.bairro,x.tipo,porExtenso(x.d)].join(' ')).includes(p)))}
  const chips=(l,atual,ato)=>`<div class="chips">${l.map(([k,t])=>`<button data-${ato}="${k}" aria-pressed="${k===atual}">${t}</button>`).join('')}</div>`;
  const filtros=()=>`<div class="pc-filtros">${chips([['hoje','Hoje'],['semana','7 dias'],['mes','Este mês'],['tudo','Tudo']],per,'per')}${chips([['','Todos'],['pacotes','Pacotes'],['grupo','Grupo'],['ifood','iFood']],tipo,'tipo')}</div>`;
  const COL=[['quando','Dia e hora'],['tipo','Tipo'],['de','De'],['para','Para'],['bairro','Bairro'],['v','Valor'],['km','Km'],['seg','Tempo'],['pk','Por km']];
  const val=(x,k)=>k==='quando'?x.d+String(x.em).padStart(15,'0'):k==='pk'?(x.km>.3&&x.v?x.v/x.km:0):x[k];
  function tabela(){const l=filtradas().sort((a,b)=>{const x=val(a,ordem),y=val(b,ordem),c=typeof x==='number'?x-y:String(x).localeCompare(String(y),'pt');return desce?-c:c}),pagas=l.filter(x=>x.v>0),g=soma(l,x=>x.v),km=soma(l,x=>x.km),seg=soma(l,x=>x.seg);
    $('#pc-tab').innerHTML=`<p class="pc-soma"><strong>${l.length}</strong> ${l.length===1?'entrega':'entregas'}, <strong>${reais(g)}</strong>${pagas.length?`, média de <strong>${reais(g/pagas.length)}</strong>`:''}</p>${(n=>n&&(!tipo||tipo==='pacotes')&&!busca?`<p class="apoio" style="margin:-6px 0 12px">Mais ${n} ${n===1?'pacote':'pacotes'} de dias antigos, que têm só o total guardado.</p>`:'')(soma(dias().filter(x=>noPeriodo(x.date)&&x.p),x=>Math.max(0,x.p.n-(x.p.list||[]).filter(i=>!i.falhou).length)))}
      ${l.length?`<table><thead><tr>${COL.map(([k,t])=>`<th class="${['v','km','seg','pk'].includes(k)?'num':''}"><button data-ord="${k}" aria-label="Ordenar por ${t}">${t}${ordem===k?desce?' ▾':' ▴':''}</button></th>`).join('')}</tr></thead><tbody>${l.slice(0,1500).map(x=>`<tr data-d="${x.d}"><td>${dia(x.d).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}${x.em?` ${hora(x.em)}`:''}</td><td><span class="empresa" style="--c:${x.fonte==='pacotes'?cor(x.tipo):x.fonte==='ifood'?'#c3161c':'#5a3a9c'}">${esc(x.tipo)}</span></td><td>${esc(x.de||'')}</td><td><strong>${esc(x.para||'Sem endereço')}</strong>${x.falhou?' <span class="vermelho">não entregue</span>':''}</td><td>${esc(x.bairro||'')}</td><td class="num">${x.semValor?'<span class="aviso">sem valor</span>':x.falhou?'':reais(x.v)}</td><td class="num">${x.km?quilometros(x.km):''}</td><td class="num">${x.seg?tempo(x.seg):''}</td><td class="num">${val(x,'pk')?reais(val(x,'pk')):''}</td></tr>`).join('')}</tbody></table>`:'<p class="apoio">Nada com esses filtros. Troque o período ou apague a busca.</p>'}`;
    $('#pc-tab').querySelectorAll('[data-ord]').forEach(b=>b.onclick=()=>{desce=ordem===b.dataset.ord?!desce:!['de','para','bairro','tipo'].includes(b.dataset.ord);ordem=b.dataset.ord;tabela()});
    $('#pc-tab').querySelectorAll('tr[data-d]').forEach(t=>t.onclick=()=>verDia(t.dataset.d))}
  function planilha(){const l=filtradas().sort((a,b)=>val(a,'quando').localeCompare(val(b,'quando'))),c=t=>`"${String(t??'').replace(/"/g,'""')}"`;
    const txt='\ufeff'+[['Dia','Hora','Tipo','De','Para','Bairro','Valor','Km','Minutos','Entregue'],...l.map(x=>[x.d.split('-').reverse().join('/'),x.em?hora(x.em):'',x.tipo,x.de,x.para,x.bairro,virgula(x.v),x.km?virgula(x.km):'',x.seg?Math.round(x.seg/60):'',x.falhou?'não':'sim'])].map(r=>r.map(c).join(';')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv'}));a.download=`entregas-${iso()}.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2e4)}
  function telaLista(){
    $('#pc-lista').innerHTML=`<div class="pc-cab"><h2>Todas as entregas</h2><button class="bt" id="pc-csv">${ic('baixar')}Baixar planilha</button></div>${filtros()}<label class="lupa">${ic('lupa')}<input id="pc-q" type="search" placeholder="Rua, bairro, comércio ou empresa" aria-label="Procurar" value="${esc(busca)}"></label><div id="pc-tab"></div>`;
    $('#pc-q').oninput=e=>{busca=e.target.value;tabela()};$('#pc-csv').onclick=planilha;tabela();ligaFiltros(telaLista)}
  /* onde vale mais a pena entregar */
  function telaBairros(){const m=new Map();for(const x of linhas().filter(x=>noPeriodo(x.d)&&(!tipo||x.fonte===tipo)&&!x.falhou)){const k=liso(x.bairro).replace(/^(jardim|jd|vila|parque|residencial)\s+/,'')||'-',b=m.get(k)||m.set(k,{nome:x.bairro||'Sem bairro informado',n:0,v:0,pg:0,km:0,vk:0}).get(k);b.n++;b.v+=x.v;if(x.v)b.pg++;if(x.km>.3&&x.v){b.km+=x.km;b.vk+=x.v}}
    const l=[...m.values()].sort((a,b)=>b.v-a.v),max=Math.max(...l.map(b=>b.v),1);
    $('#pc-lista').innerHTML=`<div class="pc-cab"><h2>Bairros</h2></div>${filtros()}<p class="apoio" style="margin-bottom:14px">Conta o bairro de cada entrega.</p>${l.length?`<table class="pc-bairros"><thead><tr><th>Bairro</th><th></th><th class="num">Entregas</th><th class="num">Total</th><th class="num">Média</th><th class="num">Por km</th></tr></thead><tbody>${l.map(b=>`<tr><td><strong>${esc(b.nome)}</strong></td><td class="trilha"><i style="width:${b.v/max*100}%"></i></td><td class="num">${b.n}</td><td class="num">${reais(b.v)}</td><td class="num">${b.pg?reais(b.v/b.pg):''}</td><td class="num">${b.km?reais(b.vk/b.km):''}</td></tr>`).join('')}</tbody></table>`:'<p class="apoio">Nada neste período.</p>'}`;ligaFiltros(telaBairros)}
  function ligaFiltros(de){const r=$('#pc-lista');r.querySelectorAll('[data-per]').forEach(b=>b.onclick=()=>{per=b.dataset.per;de()});r.querySelectorAll('[data-tipo]').forEach(b=>b.onclick=()=>{tipo=b.dataset.tipo;de()})}
  let verDia=()=>{};
  function mostra(){const tem=dias().length>0;document.body.classList.toggle('pc-sem',!tem);document.body.dataset.aba=aba;
    const c=+localStorage.getItem(CEM);$('#pc-de').textContent=tem?`${c?`Cópia do celular de ${new Date(c).toLocaleDateString('pt-BR',{day:'numeric',month:'long'})} às ${hora(c)}. `:''}Aqui é só para ver, nada muda no celular.`:'';
    document.querySelectorAll('[data-aba]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.aba===aba));
    if(!tem)$('#pc-vazio').innerHTML=`<h2>Traga os dados do celular</h2><ol><li>No celular, abra o app e vá em <strong>Ajustes</strong>, no fim da tela.</li><li>Toque em <strong>Mandar cópia</strong> e mande o arquivo para você: Google Drive, e-mail ou o que preferir.</li><li>Baixe o arquivo aqui no computador e <strong>solte em cima desta página</strong>, ou clique em Abrir cópia do celular.</li></ol>`;
    else if(aba==='lista')telaLista();else if(aba==='bairros')telaBairros();
    return tem}
  return{mostra,aoVerDia:f=>verDia=f,abaDia(){aba='dia';mostra()},qual:()=>aba,marcaCopia:t=>localStorage.setItem(CEM,t||Date.now())};
}
