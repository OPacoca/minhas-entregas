/* Entende a foto da tela tirada pelo botão flutuante. Recebe as linhas lidas {t,x,y,x2,y2} e um jeito de olhar as cores.
   Não abre nem toca em nada: só interpreta. */
const HORA=/(?:^|\s)(\d{1,2}[:.]\d{2})\s*(?:[ap]\.?m\.?)?\s*[✓√vV/]{0,3}\s*$/;
const TEL=/\+?\s?\d{2}\s?\d{2}\s?\d{4,5}[-\s]?\d{0,4}/;
/* o leitor às vezes gruda as palavras: "JardimAlberto", "Montenegro65" */
const solta=t=>t.replace(/([a-zà-ÿ])([A-ZÀ-Ý])/g,'$1 $2').replace(/([a-zà-ÿ]{2})(\d)/gi,'$1 $2').replace(/(\d)([A-ZÀ-Ý][a-zà-ÿ])/g,'$1 $2').replace(/\s+/g,' ').trim();
const hsv=([r,g,b])=>{const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;let h=0;if(d)h=M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;return[h*60,M?d/M:0,M/255]};

/* cor(x,y) devolve [r,g,b] */
export function lerGrupo({w,h,linhas},cor){
  const L=linhas.filter(l=>l.t.trim()).map(l=>({...l,t:l.t.trim()})).sort((a,b)=>Math.abs(a.y-b.y)<(a.y2-a.y)*.5?a.x-b.x:a.y-b.y);
  const px=(x,y)=>cor(Math.max(0,Math.min(w-1,Math.round(x))),Math.max(0,Math.min(h-1,Math.round(y))));
  /* balão verde é meu */
  const meu=l=>{const a=l.y2-l.y;let v=0;for(const[x,y]of[[l.x-a*.3,(l.y+l.y2)/2],[l.x-a*.3,l.y],[l.x2+a*.2,l.y]]){const[r,g,b]=px(x,y);if(g-r>9&&g-b>2)v++}return v>=2};
  /* nome de quem mandou vem colorido */
  const colorida=l=>{let n=0,t=0;for(let y=l.y;y<l.y2;y+=1)for(let x=l.x;x<Math.min(l.x2,l.x+120);x+=1){const[,s,v]=hsv(px(x,y));t++;if(s>.42&&v>.42)n++}return n/t>.07};
  const B=[];let b=null;
  for(const l of L){
    const m=meu(l),a=l.y2-l.y;
    /* contagem de reações embaixo do balão */
    if(/^\d{1,3}$/.test(l.t)&&l.x>w*.5&&B.at(-1)?.meu&&l.y-B.at(-1).y2<a*3)continue;
    if(b&&(b.meu!==m||l.y-b.y2>a*3.2)){B.push(b);b=null}
    b??={meu:m,l:[],y:l.y,y2:l.y2,x:l.x,x2:l.x2,hora:''};
    const z=l.t.match(HORA),t=z?l.t.slice(0,z.index).trim():l.t;if(t)b.l.push({...l,t});
    b.y2=Math.max(b.y2,l.y2);b.x=Math.min(b.x,l.x);b.x2=Math.max(b.x2,l.x2);b.a=a;
    if(z){b.hora=z[1].replace('.',':').padStart(5,'0');B.push(b);b=null}}
  if(b)B.push(b);
  for(const x of B){
    if(x.meu){
      /* mãozinha amarela ou de qualquer tom de pele logo abaixo do balão */
      let n=0;const a=x.a||12;for(let y=x.y2-a*.2;y<Math.min(h,x.y2+a*2.4);y++)for(let c=Math.max(0,x.x-a*4);c<Math.min(w,x.x2+a*2);c++){const[h1,s,v]=hsv(px(c,y));if(h1>=12&&h1<=58&&s>.3&&v>.55)n++}
      x.joia=n>a*a*.12;x.txt=x.l.map(l=>l.t).join(' ').trim();x.eu=/^eu+\b\W*$/i.test(x.txt)||/\beu+\W*$/i.test(x.txt)||(!x.txt&&x.x2-x.x<w*.3)}
    else{
      let l=x.l;const q=[];const tel=l.find(y=>TEL.test(y.t)&&y.t.replace(/\D/g,'').length>=8&&y.t.replace(/[\d\s+()/-]/g,'').length<4);
      if(tel){q.push(...l.filter(y=>y!==tel&&y.x<tel.x&&Math.abs(y.y-tel.y)<x.a*1.2));l=l.filter(y=>y!==tel&&!q.includes(y))}
      else if(l.length>1&&colorida(l[0]))q.push(l.shift());
      x.quem=solta(q.map(y=>y.t).join(' ').replace(/^[~wW-]\s*(?=[A-ZÀ-Ý])/,''));x.txt=l.map(y=>solta(y.t)).join('\n').trim();
      x.vazia=!x.txt||/mensagem\s*apagada|foi\s*apagada/i.test(x.txt)||/^eu+\W*$/i.test(x.txt)}}
  /* cada "Eu" com joinha vale pela corrida livre mais perto, acima dele */
  const r=[];let semJoia=0;const usada=new Set();
  B.forEach((x,i)=>{if(!x.meu||!x.eu)return;if(!x.joia){semJoia++;return}
    for(let k=i-1;k>=0;k--){const c=B[k];if(c.meu||c.vazia)continue;if(usada.has(c))break;usada.add(c);r.push({quem:c.quem,txt:c.txt,hora:c.hora||x.hora,eu:x.hora});break}});
  return{corridas:r,semJoia,eus:B.filter(x=>x.meu&&x.eu).length}}

/* tela do iFood chamando: valor, retirada e entrega. Ajustar quando tiver um print de verdade */
const LIXO=/^(?:[\d.,]+\s*(?:km|m|min|minutos?)\b.*|\+?\s*R\$.*|aceitar|recusar|rejeitar|ganhos?.*|total.*|dist[aâ]ncia.*|tempo.*|\d+\s*pedidos?.*|\d{1,2}[:.]\d{2}.*|\d{1,3}\s*%|\W+)$/i;
export function lerIfood({linhas}){
  const L=[...linhas].sort((a,b)=>a.y-b.y).map(l=>solta(l.t)),T=L.join('\n'),v=T.match(/R\$\s*(\d+[.,]\d{2})/),val=v?+v[1].replace(',','.'):0;
  const i=L.findIndex(t=>/^(?:local\s+de\s+)?(?:coleta|retirada|retirar|coletar|retire)\b/i.test(t)),j=L.findIndex((t,k)=>k>i&&/^(?:local\s+de\s+)?(?:entrega|entregar|entregue|destino)\b/i.test(t));
  if(i<0||j<0)return null;
  const pega=(a,z)=>[L[a].replace(/^(?:local\s+de\s+)?\S+\s*(?:em|na|no)?\s*:?\s*/i,''),...L.slice(a+1,z)].filter(t=>t&&!LIXO.test(t)).slice(0,3).join(', ');
  const ret=pega(i,j),ent=pega(j,Math.min(L.length,j+5));return ret||ent?{ret,ent,val}:null}
export const pareceIfood=l=>/\bi\s?food\b|coleta|aceitar/i.test(l.map(x=>x.t).join(' '))&&/entreg|destino/i.test(l.map(x=>x.t).join(' '));
