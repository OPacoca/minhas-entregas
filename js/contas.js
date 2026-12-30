/* Contas puras: datas, dinheiro, períodos de pagamento e endereço. Sem tela aqui. */
export const reais=v=>(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const virgula=v=>(+v||0).toFixed(2).replace('.',',');
export const numero=v=>{v=String(v).replace(/[^\d,.]/g,'');if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');return parseFloat(v)||0};
export const iso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const dia=s=>{const[a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d)};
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
export const faixa=p=>`${dia(p.de).getDate()} a ${porExtenso(p.ate)}`;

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
