type ImportedKind='text'|'rect'|'ellipse'|'line'|'image';
export type ImportedPptxElement={id:string;kind:ImportedKind;x:number;y:number;w:number;h:number;text?:string;fontSize?:number;fontFamily?:string;color?:string;fill?:string;stroke?:string;strokeWidth?:number;src?:string;bold?:boolean;italic?:boolean;underline?:boolean;align?:'left'|'center'|'right';rotation?:number};
const uid=()=>Math.random().toString(36).slice(2,10);
const norm=(path:string)=>{const out:string[]=[];for(const p of path.split('/')){if(!p||p==='.')continue;if(p==='..')out.pop();else out.push(p)}return out.join('/')};
async function unzip(file:File){
 const buf=await file.arrayBuffer(),view=new DataView(buf),bytes=new Uint8Array(buf);let eocd=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65558);i--){if(view.getUint32(i,true)===0x06054b50){eocd=i;break}}
 if(eocd<0)throw new Error('This is not a valid PowerPoint PPTX file.');
 const count=view.getUint16(eocd+10,true),cdOffset=view.getUint32(eocd+16,true),entries=new Map<string,Uint8Array>();let pos=cdOffset;
 for(let n=0;n<count;n++){if(view.getUint32(pos,true)!==0x02014b50)break;const method=view.getUint16(pos+10,true),compressed=view.getUint32(pos+20,true),nl=view.getUint16(pos+28,true),el=view.getUint16(pos+30,true),cl=view.getUint16(pos+32,true),local=view.getUint32(pos+42,true),name=new TextDecoder().decode(bytes.slice(pos+46,pos+46+nl));pos+=46+nl+el+cl;if(name.endsWith('/')||compressed>40*1024*1024)continue;const lnl=view.getUint16(local+26,true),lel=view.getUint16(local+28,true),chunk=bytes.slice(local+30+lnl+lel,local+30+lnl+lel+compressed);let raw:Uint8Array;if(method===0)raw=chunk;else if(method===8){const stream=new Blob([chunk]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat));raw=new Uint8Array(await new Response(stream).arrayBuffer())}else continue;entries.set(name,raw)}
 return entries;
}
const xml=(entries:Map<string,Uint8Array>,path:string)=>{const v=entries.get(path);return v?new DOMParser().parseFromString(new TextDecoder().decode(v),'application/xml'):null};
const all=(node:Element|null,name:string)=>node?Array.from(node.getElementsByTagNameNS('*',name)): [];
const first=(node:Element|null,name:string)=>all(node,name)[0]||null;
const at=(node:Element|null,key:string)=>node?.getAttribute(key)||'';
const n=(v:string)=>Number(v)||0;
const colour=(node:Element|null,fallback:string)=>{if(!node)return fallback;const s=first(node,'srgbClr');if(s)return '#'+at(s,'val');const t=at(first(node,'schemeClr'),'val');return ({tx1:'#17243a',dk1:'#17243a',lt1:'#ffffff',bg1:'#ffffff',accent1:'#4472c4',accent2:'#ed7d31',accent3:'#a5a5a5',accent4:'#ffc000',accent5:'#5b9bd5',accent6:'#70ad47'} as Record<string,string>)[t]||fallback};
export async function importPptxCertificate(file:File,uploadImage:(file:File)=>Promise<string>){
 const entries=await unzip(file),pres=xml(entries,'ppt/presentation.xml'),sz=first(pres?.documentElement||null,'sldSz'),sw=n(at(sz,'cx'))||9144000,sh=n(at(sz,'cy'))||6858000;
 const W=sw>=sh?1123:794,H=sw>=sh?794:1123,scale=Math.min(W/sw,H/sh),ox=(W-sw*scale)/2,oy=(H-sh*scale)/2;
 const slide=xml(entries,'ppt/slides/slide1.xml');if(!slide)throw new Error('The first PowerPoint slide could not be read.');
 const rels=xml(entries,'ppt/slides/_rels/slide1.xml.rels'),relMap=new Map<string,string>();if(rels)for(const r of Array.from(rels.getElementsByTagNameNS('*','Relationship')))relMap.set(at(r,'Id'),norm('ppt/slides/'+at(r,'Target')));
 const tree=first(slide.documentElement,'spTree');if(!tree)throw new Error('The first slide has no drawing objects.');
 const elements:ImportedPptxElement[]=[];
 const walk=async(parent:Element,tx:{x:number;y:number;sx:number;sy:number})=>{
  for(const node of Array.from(parent.children)){const tag=node.localName,el=node as Element;
   if(tag==='grpSp'){const xf=first(first(el,'grpSpPr'),'xfrm'),off=first(xf,'off'),ext=first(xf,'ext'),chOff=first(xf,'chOff'),chExt=first(xf,'chExt');if(off&&ext&&chOff&&chExt){const gx=n(at(ext,'cx'))/Math.max(1,n(at(chExt,'cx'))),gy=n(at(ext,'cy'))/Math.max(1,n(at(chExt,'cy'))),next={x:tx.x+(n(at(off,'x'))-n(at(chOff,'x'))*gx)*tx.sx,y:tx.y+(n(at(off,'y'))-n(at(chOff,'y'))*gy)*tx.sy,sx:tx.sx*gx,sy:tx.sy*gy};await walk(el,next)}continue}
   if(!['sp','pic','cxnSp'].includes(tag))continue;const xf=first(el,'xfrm');if(!xf)continue;const off=first(xf,'off'),ext=first(xf,'ext');if(!off||!ext)continue;
   const x=(tx.x+n(at(off,'x'))*tx.sx)*scale+ox,y=(tx.y+n(at(off,'y'))*tx.sy)*scale+oy,w=Math.max(2,n(at(ext,'cx'))*tx.sx*scale),h=Math.max(2,n(at(ext,'cy'))*tx.sy*scale),rotation=n(at(xf,'rot'))/60000;
   if(tag==='pic'){const rid=at(first(el,'blip'),'embed'),path=relMap.get(rid),data=path?entries.get(path):null;if(!data)continue;const ex=(path.split('.').pop()||'png').toLowerCase(),mime=ex==='jpg'||ex==='jpeg'?'image/jpeg':ex==='webp'?'image/webp':ex==='avif'?'image/avif':'image/png',img=new File([new Blob([data],{type:mime})],path.split('/').pop()||'ppt-image.png',{type:mime}),src=await uploadImage(img);elements.push({id:Math.random().toString(36).slice(2,10),kind:'image',x,y,w,h,src,rotation});continue}
   const sp=first(el,'spPr'),geom=at(first(sp||el,'prstGeom'),'prst'),txBody=first(el,'txBody'),paragraphs=txBody?all(txBody,'p').filter(p=>p.parentElement===txBody):[],text=paragraphs.map(p=>all(p,'t').map(t=>t.textContent||'').join('')).join('\n'),run=first(txBody,'rPr')||first(txBody,'defRPr'),para=first(txBody,'pPr'),fill=first(sp,'solidFill'),ln=first(sp,'ln'),font=n(at(run,'sz'))/100||22,fontNode=first(run,'latin'),align=at(para,'algn')==='l'?'left':at(para,'algn')==='r'?'right':'center';
   if(txBody&&text.trim()){if(fill||ln)elements.push({id:Math.random().toString(36).slice(2,10),kind:'rect',x,y,w,h,fill:fill?colour(fill,'#ffffff'):'transparent',stroke:colour(ln,'transparent'),strokeWidth:n(at(ln,'w'))/12700||0,rotation});elements.push({id:Math.random().toString(36).slice(2,10),kind:'text',x,y,w,h,text,fontSize:Math.max(6,Math.min(120,font)),fontFamily:at(fontNode,'typeface')||'Arial',color:colour(first(run,'solidFill'),'#17243a'),bold:at(run,'b')==='1',italic:at(run,'i')==='1',underline:at(run,'u')!=='none'&&Boolean(at(run,'u')),align,rotation})}
   else if(tag==='cxnSp'||geom==='line')elements.push({id:Math.random().toString(36).slice(2,10),kind:'line',x,y,w,h,stroke:colour(ln,'#b89548'),strokeWidth:n(at(ln,'w'))/12700||2,rotation});
   else elements.push({id:Math.random().toString(36).slice(2,10),kind:geom==='ellipse'?'ellipse':'rect',x,y,w,h,fill:fill?colour(fill,'#ffffff'):'transparent',stroke:colour(ln,'#b89548'),strokeWidth:n(at(ln,'w'))/12700||2,rotation});
  }
 };
 await walk(tree,{x:0,y:0,sx:1,sy:1});
 if(!elements.length)throw new Error('No editable text, shapes or pictures were found on the first slide. If the slide is a single flattened image, upload that image as artwork instead.');
 return {orientation:W>H?'landscape' as const:'portrait' as const,elements};
}
