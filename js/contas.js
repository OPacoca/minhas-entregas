/* Contas puras: datas, dinheiro, períodos de pagamento e endereço. Sem tela aqui. */
export const reais=v=>(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const virgula=v=>(+v||0).toFixed(2).replace('.',',');
export const numero=v=>{v=String(v).replace(/[^\d,.]/g,'');if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');return parseFloat(v)||0};
export const iso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const dia=s=>{const[a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d)};
/* a noite que passa da meia-noite ainda é do dia anterior, até as 4 da manhã */
export const diaDeTrabalho=(d=new Date())=>iso(new Date(d.getTime()-4*36e5));
export const porExtenso=s=>dia(s).toLocaleDateString('pt-BR',{day:'numeric',month:'long'});
export const tempo=seg=>{const m=Math.round(seg/60);return m<60?`${m} min`:`${Math.floor(m/60)}h${String(m%60).padStart(2,'0')}`};
export const hora=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
export const quilometros=k=>k.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' km';
export const soma=(a,f)=>a.reduce((t,x)=>t+f(x),0);

/* Uma entrega do dia X entra em qual período, e quando ele é pago?
   1º período: dia 1 até o corte. 2º: do corte+1 até o fim do mês.
   O pagamento cai na primeira data marcada depois que o período fecha. */
export function periodo(data,{cut,pay1,pay2}){
  const d=dia(data),a=d.getFullYear(),m=d.getMonth(),primeiro=d.getDate()<=cut;
  const cai=(mes,n)=>new Date(a,mes,Math.min(n,new Date(a,mes+1,0).getDate()));
  const paga=primeiro?cai(pay1>cut?m:m+1,pay1):cai(m+1,pay2);
  return{de:iso(new Date(a,m,primeiro?1:cut+1)),ate:iso(primeiro?new Date(a,m,cut):new Date(a,m+1,0)),paga:iso(paga)};
}
/* semana fechada de segunda a domingo, paga no dia da semana escolhido (1 segunda ... 7 domingo) da semana seguinte */
export function semana(data,cai){const d=dia(data),a=d.getFullYear(),m=d.getMonth(),i=d.getDate()-(d.getDay()+6)%7;return{de:iso(new Date(a,m,i)),ate:iso(new Date(a,m,i+6)),paga:iso(new Date(a,m,i+6+ +cai))}}
export const faixa=p=>`${p.de.slice(0,7)===p.ate.slice(0,7)?dia(p.de).getDate():porExtenso(p.de)} a ${porExtenso(p.ate)}`;

/* "Rua Treze de Maio, 250, Centro" -> rua, número, bairro */
export function partes(t){
  let m=t.match(/^([^,]+),\s*(?:n[úu]mero\s+)?(\d{1,5}\s?[a-zA-Z]?)\b[\s,.-]*(.*)$/i);
  if(!m){m=t.match(/^(.+?)[\s,]+(?:n[úu]mero\s+)?(\d{1,5}[a-zA-Z]?)(?!.*\d)[\s,.-]*(.*)$/i);if(m&&/^(de|do|da)\s/i.test(m[3]))m=null}
  return m?{rua:m[1].trim(),n:m[2].trim(),bairro:m[3].trim()}:{rua:t,n:'',bairro:''};
}

/* Desenho da rota guardado bem compacto: tira pontos que não mudam a forma e codifica o resto. */
function simplifica(p,tol=.00004){
  if(p.length<3)return p;const usa=new Uint8Array(p.length);usa[0]=usa[p.length-1]=1;const pilha=[[0,p.length-1]];
  while(pilha.length){const[a,b]=pilha.pop(),[ax,ay]=p[a],dx=p[b][0]-ax,dy=p[b][1]-ay,l=dx*dx+dy*dy;let m=0,k=0;
    for(let i=a+1;i<b;i++){const t=l?Math.max(0,Math.min(1,((p[i][0]-ax)*dx+(p[i][1]-ay)*dy)/l)):0,d=Math.hypot(p[i][0]-ax-t*dx,p[i][1]-ay-t*dy);if(d>m){m=d;k=i}}
    if(m>tol){usa[k]=1;pilha.push([a,k],[k,b])}}
  return p.filter((_,i)=>usa[i]);
}
export function codifica(p){let x=0,y=0,s='';const e=v=>{v=v<0?~(v<<1):v<<1;while(v>=32){s+=String.fromCharCode((32|v&31)+63);v>>=5}s+=String.fromCharCode(v+63)};
  for(const[a,b]of simplifica(p)){const i=Math.round(b*1e5),j=Math.round(a*1e5);e(i-y);e(j-x);y=i;x=j}return s}
export function decodifica(s){let i=0,x=0,y=0;const r=[],d=()=>{let v=0,k=0,c;do{c=s.charCodeAt(i++)-63;v|=(c&31)<<k;k+=5}while(c>=32);return v&1?~(v>>1):v>>1};
  while(i<s.length){y+=d();x+=d();r.push([x/1e5,y/1e5])}return r}

/* combustível de um dia; veh e pick trocam o veículo para simular (vazio = o que foi usado) */
export function gasto(d,veh,pick){
  const c=(p,v,km)=>p[v].kml>0?km*p[v].price/p[v].kml:0;
  return(d.rotas||[]).reduce((t,r)=>({rota:t.rota+c(r.precos,veh||r.veh,r.km),busca:t.busca+c(r.precos,pick||r.pick,r.depKm)}),{rota:0,busca:0});
}

/* Complemento dito ou digitado junto: "Rua X 250 apartamento 12 bloco B Centro" -> endereço limpo + "Apartamento 12, Bloco B" */
const ID='(?:\\s*n?[º°.]?\\s*(?:\\d+\\s?[a-z]?\\b|[a-z]\\b(?!\\s*[,]?\\s*\\d{3,})|um\\b|dois\\b|duas\\b|tr[eê]s\\b|quatro\\b|cinco\\b|seis\\b|sete\\b|oito\\b|nove\\b|dez\\b))';
const PECA=new RegExp(`\\b(?:(?:apartamento|apto|ap|bloco|bl|torre|casa|sala|loja|lote|lt|quadra|qd|unidade|box|kitnet|galp[aã]o)\\b\\.?${ID}|\\d+\\s?[ºo°]?\\s*andar\\b|(?:casa\\s+d[oe]s?\\s+)?fundos?\\b)`,'gi');
const NOMES={apto:'Apartamento',ap:'Apartamento',bl:'Bloco',lt:'Lote',qd:'Quadra'};
const arruma=t=>{t=t.trim().replace(/\s+/g,' ').replace(/^(apto|ap|bl|lt|qd)\b\.?/i,m=>NOMES[m.replace('.','').toLowerCase()]);t=t.replace(/\s([a-z])$/,m=>m.toUpperCase());return t[0]?t[0].toUpperCase()+t.slice(1):''};
export function separaComplemento(t){
  let comp='';const k=t.match(/^(.*?)[\s,]*\bcomplemento\b\s*:?\s*(.*)$/i);
  if(k){t=k[1];comp=arruma(k[2])}
  const n=t.search(/\d/);
  if(n>=0){const p=[];const fim=t.slice(n).replace(PECA,m=>{p.push(arruma(m));return' '});
    if(p.length){t=(t.slice(0,n)+fim).replace(/\s+/g,' ').replace(/\s*,(\s*,)+/g,',').replace(/\s+,/g,',').replace(/[\s,]+$/,'');comp=[...p,comp].filter(Boolean).join(', ')}}
  return{texto:t.trim(),comp};
}
/* fala que é só o complemento da entrega anterior */
export const soComplemento=t=>{t=t.trim();const m=t.match(/^complemento\b\s*:?\s*(.+)$/i);if(m)return arruma(m[1]);
  const r=t.replace(PECA,'').replace(/[\s,e]+/gi,'');return!r&&t?separaComplemento('0 '+t).comp:''};

/* Número do pacote na bag: "7", ou "7A" quando entrou depois de numerado */
export const base=n=>parseInt(n)||0;
export const porNumero=(a,b)=>base(a.num)-base(b.num)||String(a.num).localeCompare(String(b.num))||(a.sub||0)-(b.sub||0);
/* "#2" ou, com vários pacotes na mesma casa, "#2*1", "#2*2"... */
export const etiqueta=i=>'#'+i.num+(i.sub?'*'+i.sub:'');
/* encaixa os novos na fila já numerada, no ponto que menos desvia, sem mudar nenhum número */
export function encaixar(fila,novos,dist){
  const l=[...fila];
  for(const x of novos){
    let melhor=l.length-1,custo=Infinity;
    for(let i=0;i<l.length;i++){
      if(l[i+1]&&base(l[i+1].num)===base(l[i].num))continue; /* depois do 5 e do 5A, nunca no meio */
      const mesma=dist(l[i].at,x.at)<.012?-1:0,c=mesma||dist(l[i].at,x.at)+(l[i+1]?dist(x.at,l[i+1].at)-dist(l[i].at,l[i+1].at):0);
      if(c<custo){custo=c;melhor=i}}
    const a=l[melhor],fim=melhor===l.length-1;
    if(fim)x.num=String(Math.max(0,...l.map(i=>base(i.num)))+1);
    else{const letra=String(a.num).replace(/^\d+/,'');x.num=base(a.num)+String.fromCharCode(letra?letra.charCodeAt(0)+1:65)}
    l.splice(melhor+1,0,x);
  }
  return l;
}

/* quadro de médias: ganho por km e por hora, km e tempo por entrega */
export function medias({ganho,limpo,km,seg,n},nome='entrega',nota=''){
  if(!n||!(km>.5||seg>60))return'';const h=seg/3600,c=(v,t)=>`<div><b>${v}</b><span>${t}</span></div>`;
  return`<section class="medias"><h2>Médias</h2><div class="placar-dl">${km>.5?c(reais(ganho/km),'por km'):''}${seg>60?c(reais(ganho/h),'por hora'):''}${km>.5?c(quilometros(km/n),`por ${nome}`):''}${seg>60?c(tempo(seg/n),`por ${nome}`):''}</div><p class="apoio">Ganho antes do combustível.${km>.5&&seg>60?` Limpo: ${reais(limpo/km)} por km e ${reais(limpo/h)} por hora.`:''}${nota?' '+nota:''}</p></section>`}
