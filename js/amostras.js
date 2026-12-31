/* Fotos de teste das etiquetas: ficam só neste celular, com o que o app leu e o que a pessoa corrigiu.
   Somem sozinhas em 7 dias. Guarda no máximo 40. */
const MAX=40,DIAS=7*864e5;let banco;
const abre=()=>banco??=new Promise((ok,no)=>{const r=indexedDB.open('entregas-fotos',1);r.onupgradeneeded=()=>r.result.createObjectStore('fotos',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>{banco=null;no(r.error)}});
const faz=async(modo,f)=>{const t=(await abre()).transaction('fotos',modo),r=f(t.objectStore('fotos'));return new Promise((ok,no)=>{t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})};
const tudo=()=>faz('readonly',s=>s.getAll()).then(l=>(l||[]).sort((a,b)=>b.id-a.id)).catch(()=>[]);
export const todas=async()=>(await tudo()).filter(x=>!x.mandada);
export const apaga=ids=>faz('readwrite',s=>{ids.forEach(i=>s.delete(i))}).catch(()=>{});
/* x: {foto:Blob, leu, ficou, empresa, foi:'certo'|'corrigido'|'recusado', tempos, linhas} */
export async function guarda(x){
  try{const i=await createImageBitmap(x.foto),k=Math.min(1,2000/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);i.close();
    const foto=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));await faz('readwrite',s=>s.put({...x,foto,id:Date.now()}));
    const l=await tudo(),v=l.filter((y,n)=>n>=MAX||Date.now()-y.id>DIAS);if(v.length)await apaga(v.map(y=>y.id))}catch(e){console.warn(e)}
}
/* a foto com um quadro embaixo dizendo o que aconteceu */
async function ficha(x){
  const i=await createImageBitmap(x.foto),W=Math.max(1100,i.width),k=W/i.width,H=Math.round(i.height*k),c=document.createElement('canvas'),t=[`${x.foi.toUpperCase()} | ${x.empresa||'sem empresa'} | ${new Date(x.id).toLocaleString('pt-BR')}`,`LEU: ${x.leu||'nada'}`,...(x.ficou&&x.ficou!==x.leu?[`FICOU: ${x.ficou}`]:[]),x.tempos,...(x.linhas||[]).slice(0,16)];
  c.width=W;c.height=H+30+t.length*32;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,c.height);g.drawImage(i,0,0,W,H);i.close();g.fillStyle='#111';t.forEach((l,n)=>{g.font=(n<3?'bold ':'')+'24px sans-serif';g.fillText(l,16,H+38+n*32,W-32)});
  return new File([await new Promise(r=>c.toBlob(r,'image/jpeg',.88))],`etiqueta-${x.foi}-${x.id}.jpg`,{type:'image/jpeg'})}
/* manda até 10 por vez, primeiro as que deram errado. Devolve quantas foram ou 0 */
export async function manda(){
  const l=(await todas()).sort((a,b)=>(a.foi==='certo')-(b.foi==='certo')||b.id-a.id).slice(0,10);if(!l.length)return 0;
  const f=await Promise.all(l.map(ficha));
  if(navigator.canShare?.({files:f}))try{await navigator.share({files:f,title:'Testes das etiquetas'})}catch(e){if(e.name==='AbortError')return 0;f.forEach(baixa)}else f.forEach(baixa);
  await faz('readwrite',s=>{l.forEach(x=>s.put({...x,mandada:true}))});return l.length}
function baixa(f){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
