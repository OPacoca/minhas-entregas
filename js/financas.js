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
/* quanto cada fonte rende. iFood por pino tem km e tempo próprios; o grupo fica com o resto do turno, espera incluída */
export function rendimento(t){
  const pin=t.ifood.filter(c=>c.pin),sem=t.ifood.filter(c=>!c.pin),kI=soma(pin,c=>c.km||0),sI=soma(pin,c=>Math.max(0,c.em-c.pegou)/1000),r=[];
  if(t.nP)r.push({k:'pacotes',nome:'Pacotes',km:t.kmP,seg:t.segP,gKm:t.gPkm,gSeg:t.gPseg,n:t.nP,ganho:t.gP});
  const gR=t.gG+soma(sem,c=>c.val),nR=t.grupo.length+sem.length;
  if(nR)r.push({k:'grupo',nome:t.grupo.length?sem.length?'Grupo e iFood falado':'Grupo':'iFood falado',km:Math.max(0,t.kmD-kI),seg:Math.max(0,t.segD-sI),gKm:gR,gSeg:gR,n:nR,ganho:gR});
  /* corrida ainda sem valor não puxa a média para baixo */
  const pago=pin.filter(c=>c.val>0);if(pago.length){const g=soma(pago,c=>c.val);r.push({k:'ifood',nome:'iFood',km:soma(pago,c=>c.km||0),seg:soma(pago,c=>Math.max(0,c.em-c.pegou)/1000),gKm:g,gSeg:g,n:pago.length,ganho:g})}
  return r.map(x=>({...x,porKm:x.km>.5?x.gKm/x.km:0,porHora:x.seg>120?x.gSeg/(x.seg/3600):0,media:x.ganho/x.n}))}
