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
/* corrida com km e tempo medidos (as esquecidas e as antigas não têm) */
export const medida=c=>!!(c.pin||c.seg>0),segDe=c=>c.seg||Math.max(0,c.em-c.pegou)/1000;
/* quanto cada fonte rende, contando só o que foi medido e já tem valor; espera entre corridas fica de fora */
export function rendimento(t){
  const r=[],m=[['grupo','Grupo'],['ifood','iFood']],linha=(k,nome,l,km,seg)=>{const v=l.filter(c=>c.val>0),g=soma(v,c=>c.val);return{k,nome,km,seg,gKm:g,gSeg:g,n:v.length||1,ganho:g}};
  if(t.nP)r.push({k:'pacotes',nome:'Pacotes',km:t.kmP,seg:t.segP,gKm:t.gPkm,gSeg:t.gPseg,n:t.nP,ganho:t.gP});
  const todas=[...t.grupo,...t.ifood];
  if(todas.length&&!todas.some(medida))r.push(linha('dl','Delivery',todas,t.kmD,t.segD));
  else for(const[k,nome]of m){if(!t[k].length)continue;const l=t[k].filter(c=>medida(c)&&c.val>0),x=linha(k,nome,l,soma(l,c=>c.km||0),soma(l,segDe)),v=t[k].filter(c=>c.val>0);x.n=v.length||1;x.ganho=soma(v,c=>c.val);r.push(x)}
  return r.map(x=>({...x,porKm:x.km>.5?x.gKm/x.km:0,porHora:x.seg>120?x.gSeg/(x.seg/3600):0,media:x.ganho/x.n}))}
