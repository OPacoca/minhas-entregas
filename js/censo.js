/* Endereços do Censo 2022 (CNEFE, IBGE): casa por casa, com número e localização.
   O arquivo público da cidade é lido direto do IBGE e guardado resumido no celular. */
const RAIZ='https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/';
const UF={RO:11,AC:12,AM:13,RR:14,PA:15,AP:16,TO:17,MA:21,PI:22,CE:23,RN:24,PB:25,PE:26,AL:27,SE:28,BA:29,MG:31,ES:32,RJ:33,SP:35,PR:41,SC:42,RS:43,MS:50,MT:51,GO:52,DF:53};
const LIMITE=9e6; /* cidade maior que isso pesa demais para o celular */
const chapa=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]/g,'');

async function abrirZip(b){
  const v=new DataView(b);let e=b.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('zip');
  const d=v.getUint32(e+16,true),jeito=v.getUint16(d+10,true),tam=v.getUint32(d+20,true),l=v.getUint32(d+42,true),i=l+30+v.getUint16(l+26,true)+v.getUint16(l+28,true);
  const s=new Blob([new Uint8Array(b,i,tam)]).stream();
  return new Response(jeito===8?s.pipeThrough(new DecompressionStream('deflate-raw')):s).text();
}
const nomeProprio=t=>t.toLowerCase().replace(/(^|[\s(\-'])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()).replace(/ (De|Da|Do|Das|Dos|E|Di|Del) (?=\S)/g,m=>m.toLowerCase()).replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Xv|Xi|Xiii)\b/g,m=>m.toUpperCase());

/* {b:[bairros], c:[ceps], r:[[rua,[número,lon,lat,bairro,cep, ...]]], e:[[comércio,rua,número,lon,lat,bairro]]} ou null se a cidade não servir */
export async function baixarCenso(nome,uf){
  const n=UF[uf];if(!n||typeof DecompressionStream==='undefined')return null;
  const pasta=`${RAIZ}${n}_${uf}/`,alvo=chapa(nome);
  const lista=await(await fetch(pasta)).text(),arq=[...lista.matchAll(/href="(\d{7}_([^"]+)\.zip)"/g)].find(m=>chapa(decodeURIComponent(m[2]))===alvo)?.[1];
  if(!arq)return null;
  const r=await fetch(pasta+arq);if(!r.ok)throw new Error('ibge '+r.status);
  if(+r.headers.get('content-length')>LIMITE){r.body?.cancel();return null}
  return resumir(await abrirZip(await r.arrayBuffer()));
}
export function resumir(txt){
  const fim=txt.indexOf('\n'),H=txt.slice(0,fim).trim().replace(/^\ufeff/,'').split(';'),c=k=>H.indexOf(k);
  const[tp,ti,no,nu,lo,ce,la,ln,nv,es]=['NOM_TIPO_SEGLOGR','NOM_TITULO_SEGLOGR','NOM_SEGLOGR','NUM_ENDERECO','DSC_LOCALIDADE','CEP','LATITUDE','LONGITUDE','NV_GEO_COORD','DSC_ESTABELECIMENTO'].map(c),lojas=[],vl=new Set();
  if(la<0||no<0)throw new Error('formato');
  const b=[],bi=new Map(),cs=[],ci=new Map(),ruas=new Map(),vi=new Set(),id=(v,l,m)=>{let i=m.get(v);if(i===undefined){i=l.length;m.set(v,i);l.push(v)}return i};
  for(let p=fim+1;p<txt.length;){let q=txt.indexOf('\n',p);if(q<0)q=txt.length;const x=txt.slice(p,q).split(';');p=q+1;
    if(x.length<=la)continue;const y=Math.round(+x[la]*1e5),z=Math.round(+x[ln]*1e5);if(!y||!z||+x[nv]>4)continue;
    const r=[x[tp],x[ti],x[no]].filter(Boolean).join(' '),n=+x[nu]||0,k=`${r}|${n}|${Math.round(y/8)}|${Math.round(z/8)}`;
    /* comércio com nome; os que só dizem o que são ("Garagem", "Sala vaga") não ajudam na busca */
    const lj=es>=0&&x[es]?.trim();if(lj&&x[no]&&!/^(GARAGEM|DEPOSITO|SALA( VAGA| COMERCIAL)?|ESTACIONAMENTO|ESCRITORIO|BARRACAO|SALAO|LOJA|COMERCIO|VAGO|FECHADO|OFICINA|GALPAO|EMPRESA|CONSULTORIO.*)$/.test(lj)&&!vl.has(lj+r+n)){vl.add(lj+r+n);lojas.push([nomeProprio(lj),nomeProprio(r),n,z,y,id(x[lo],b,bi)])}
    if(!x[no]||vi.has(k))continue;vi.add(k);
    let l=ruas.get(r);if(!l)ruas.set(r,l=[]);l.push(n,z,y,id(x[lo],b,bi),id(x[ce],cs,ci))}
  return{b:b.map(nomeProprio),c:cs,r:[...ruas].map(([r,l])=>[nomeProprio(r),l]),e:lojas};
}
