/* Junta pacotes e Delivery no mesmo dia: ganho, gasto, km e tempo de cada fonte. Sem tela aqui. */
import{soma,gasto}from'./contas.js';
const segRotas=d=>soma(d.rotas||[],r=>r.inicio&&r.fim?Math.max(0,r.fim-r.inicio)/1000:0);
export function juntaDias(dias,turnos){
  const m=new Map(),de=x=>m.get(x)||m.set(x,{date:x,p:null,ts:[]}).get(x);
  for(const d of dias)de(d.date).p=d;for(const t of turnos)de(t.data).ts.push(t);
  return[...m.values()].map(x=>{
    const p=x.p,g=p?.rotas?.length?gasto(p):{rota:p?.gas||0,busca:0},c=x.ts.flatMap(t=>t.corridas),de=k=>c.filter(y=>y.cat===k);
    x.ts.sort((a,b)=>a.inicio-b.inicio);
    Object.assign(x,{nP:p?.n||0,gP:p?.earned||0,grupo:de('grupo'),ifood:de('ifood'),rota:g.rota,busca:g.busca,dl:soma(x.ts,t=>t.gas),
      kmP:soma(p?.rotas||[],r=>r.km),kmB:soma(p?.rotas||[],r=>r.depKm),kmD:soma(x.ts,t=>t.km),segP:p?segRotas(p):0,segD:soma(x.ts,t=>(t.fim-t.inicio)/1000),aberto:!!p?.aberto||x.ts.some(t=>t.aberto)});
    x.gG=soma(x.grupo,y=>y.val);x.gI=soma(x.ifood,y=>y.val);x.n=x.nP+c.length;x.ganho=x.gP+x.gG+x.gI;x.gasto=x.rota+x.busca+x.dl;x.limpo=x.ganho-x.gasto;x.km=x.kmP+x.kmB+x.kmD;x.seg=x.segP+x.segD;
    return x}).sort((a,b)=>b.date.localeCompare(a.date))}
export function somaDias(l){const t={grupo:l.flatMap(x=>x.grupo),ifood:l.flatMap(x=>x.ifood),ts:l.flatMap(x=>x.ts)};for(const k of['nP','gP','gG','gI','rota','busca','dl','kmP','kmB','kmD','segP','segD','n','ganho','gasto','limpo','km','seg'])t[k]=soma(l,x=>x[k]);
  /* pacotes de dias sem horário guardado não entram na conta por hora */
  t.gPseg=soma(l.filter(x=>x.segP>60),x=>x.gP);t.gPkm=soma(l.filter(x=>x.kmP>.1),x=>x.gP);t.ganhoSeg=t.gPseg+t.gG+t.gI;t.ganhoKm=t.gPkm+t.gG+t.gI;return t}
/* distância da corrida em si: da retirada até a entrega, pela rua */
export const temAB=c=>c.ab>.05;
/* quanto cada fonte rende por km. No Delivery vale só a distância das corridas, de A até B; nos pacotes, a rota.
   Hora e km rodados são do dia inteiro e ficam no quadro geral */
export function rendimento(t){
  const r=[];
  if(t.nP)r.push({nome:'Pacotes',km:t.kmP,porKm:t.kmP>.5?t.gPkm/t.kmP:0,media:t.gP/t.nP,n:t.nP,fora:0});
  for(const[k,nome]of[['grupo','Grupo'],['ifood','iFood']]){
    const v=t[k].filter(c=>c.val>0);if(!v.length)continue;const l=v.filter(temAB),km=soma(l,c=>c.ab);
    r.push({nome,km,porKm:km?soma(l,c=>c.val)/km:0,media:soma(v,c=>c.val)/v.length,n:t[k].length,fora:v.length-l.length,dl:true})}
  return r}
