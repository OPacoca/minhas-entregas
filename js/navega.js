/* Contas da navegação: onde estou na linha, para que lado ela vai e qual é a próxima curva. */
import{reta}from'./rotas.js';
export const rumoEntre=(a,b)=>{const k=Math.cos(a[1]*Math.PI/180);return(Math.atan2((b[0]-a[0])*k,b[1]-a[1])*180/Math.PI+360)%360};
/* ponto da linha mais perto de mim: {i: trecho, at, longe: metros} */
export function naLinha(pts,at){
  const k=Math.cos(at[1]*Math.PI/180);let m={longe:Infinity,i:0,at:pts[0]};
  for(let i=0;i<pts.length-1;i++){const[ax,ay]=pts[i],[bx,by]=pts[i+1],dx=(bx-ax)*k,dy=by-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((at[0]-ax)*k*dx+(at[1]-ay)*dy)/l)):0,p=[ax+(bx-ax)*t,ay+(by-ay)*t],d=reta(p,at)*1000;if(d<m.longe)m={longe:d,i,at:p}}
  return m}
/* metros pela linha, de onde estou até o ponto j */
const ate=(pts,n,j)=>{let d=0,a=n.at;for(let i=n.i+1;i<=j;i++){d+=reta(a,pts[i]);a=pts[i]}return d*1000};
/* para onde a linha vai logo à frente */
export function rumoDaLinha(pts,n){let a=n.at,falta=.018;for(let i=n.i+1;i<pts.length;i++){const d=reta(a,pts[i]);if(d>=falta||i===pts.length-1)return rumoEntre(n.at,pts[i]);falta-=d;a=pts[i]}return null}
const VIRA={0:['Vire à esquerda','esq'],1:['Vire à direita','dir'],2:['Curva fechada à esquerda','esq'],3:['Curva fechada à direita','dir'],4:['Mantenha a esquerda','esq'],5:['Mantenha a direita','dir'],7:['Entre na rotatória','rot'],8:['Saia da rotatória','rot'],9:['Faça o retorno','ret'],12:['Fique à esquerda','esq'],13:['Fique à direita','dir']};
/* {txt, rua, lado, m} da próxima curva, ou a chegada */
export function proxima(pts,curvas,at){
  const n=naLinha(pts,at);
  for(const[j,tipo,rua,saida]of curvas||[]){if(j<=n.i||!VIRA[tipo])continue;const m=ate(pts,n,j);if(m<6)continue;
    return{n,m,lado:VIRA[tipo][1],txt:tipo===7&&saida?`Na rotatória, ${saida}ª saída`:VIRA[tipo][0],rua}}
  return{n,m:ate(pts,n,pts.length-1),lado:'fim',txt:'Entrega à frente',rua:''};
}
export const metros=m=>m<15?'agora':m<1000?`${m<100?Math.round(m/10)*10:Math.round(m/50)*50} m`:`${(m/1000).toFixed(1).replace('.',',')} km`;
