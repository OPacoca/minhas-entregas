/* Contas da navegação. Uma linha medida guarda quantos metros há do começo até cada ponto;
   assim dá para grudar a pessoa na rua, apagar o que já passou e contar até a próxima curva. */
import{reta}from'./rotas.js';
export const rumoEntre=(a,b)=>{const k=Math.cos(a[1]*Math.PI/180);return(Math.atan2((b[0]-a[0])*k,b[1]-a[1])*180/Math.PI+360)%360};
/* menor giro de a até b, de -180 a 180 */
export const giro=(a,b)=>((b-a+540)%360)-180;
export function medir(pts){const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+reta(pts[i-1],pts[i])*1000);return{pts,cum,total:cum.at(-1)}}
/* onde estou na linha: {s: metros desde o começo, longe, at}. Com `perto`, procura primeiro ali em volta,
   para não pular para o outro lado quando a rota passa duas vezes na mesma rua */
export function projeta(L,at,perto){
  const k=Math.cos(at[1]*Math.PI/180),acha=(a,b)=>{let m={longe:Infinity,s:0,at:L.pts[0]};
    for(let i=0;i<L.pts.length-1;i++){if(L.cum[i+1]<a)continue;if(L.cum[i]>b)break;
      const[ax,ay]=L.pts[i],[bx,by]=L.pts[i+1],dx=(bx-ax)*k,dy=by-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((at[0]-ax)*k*dx+(at[1]-ay)*dy)/l)):0,p=[ax+(bx-ax)*t,ay+(by-ay)*t],d=reta(p,at)*1000;
      if(d<m.longe-.01)m={longe:d,s:L.cum[i]+(L.cum[i+1]-L.cum[i])*t,at:p}}
    return m};
  if(perto!=null){const m=acha(perto-40,perto+260);if(m.longe<30)return m}
  return acha(-1,Infinity)}
const trecho=(L,s)=>{let i=0;while(i<L.cum.length-2&&L.cum[i+1]<=s)i++;return i};
export function noPonto(L,s){s=Math.max(0,Math.min(L.total,s));const i=trecho(L,s),d=L.cum[i+1]-L.cum[i],t=d?(s-L.cum[i])/d:0,a=L.pts[i],b=L.pts[i+1]||a;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
/* o que falta da linha, a partir de s */
export const resto=(L,s)=>s>=L.total?[L.pts.at(-1),L.pts.at(-1)]:[noPonto(L,s),...L.pts.slice(trecho(L,s)+1)];
/* para onde a linha vai logo à frente */
export const rumoEm=(L,s)=>{const a=noPonto(L,Math.max(0,Math.min(s,L.total-2)-3)),b=noPonto(L,s+9);return rumoEntre(a,b)};
const VIRA={0:['Vire à esquerda','esq'],1:['Vire à direita','dir'],2:['Curva fechada à esquerda','esq'],3:['Curva fechada à direita','dir'],4:['Mantenha a esquerda','esq'],5:['Mantenha a direita','dir'],7:['Entre na rotatória','rot'],8:['Saia da rotatória','rot'],9:['Faça o retorno','ret'],12:['Fique à esquerda','esq'],13:['Fique à direita','dir']};
/* {txt, rua, lado, m} da próxima curva, ou a chegada */
export function proxima(L,curvas,s,chegada){
  for(const[j,tipo,rua,saida]of curvas||[]){const m=(L.cum[j]??-1)-s;if(m<4||!VIRA[tipo])continue;
    return{m,lado:VIRA[tipo][1],txt:tipo===7&&saida?`Na rotatória, ${saida}ª saída`:VIRA[tipo][0],rua}}
  return{m:Math.max(0,L.total-s),lado:'fim',txt:chegada,rua:''};
}
export const metros=m=>m<15?'agora':m<1000?`${m<100?Math.round(m/10)*10:Math.round(m/50)*50} m`:`${(m/1000).toFixed(1).replace('.',',')} km`;
