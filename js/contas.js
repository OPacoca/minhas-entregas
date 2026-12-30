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
