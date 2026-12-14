import { applyNavstarRubberStamp, fetchStampDesign, type NavstarStampDesign } from './rubberStamp';
type PdfDoc = {
 setFillColor(r:number,g:number,b:number):PdfDoc; setDrawColor(r:number,g:number,b:number):PdfDoc; setTextColor(r:number,g:number,b:number):PdfDoc;
 setFont(name:string,style?:string):PdfDoc; setFontSize(n:number):PdfDoc; rect(x:number,y:number,w:number,h:number,style:string):PdfDoc;
 roundedRect(x:number,y:number,w:number,h:number,rx:number,ry:number,style:string):PdfDoc; line(x1:number,y1:number,x2:number,y2:number):PdfDoc;
 text(value:string|string[],x:number,y:number,opts?:Record<string,unknown>):PdfDoc; splitTextToSize(value:string,width:number):string[];
 addImage(data:string,format:string,x:number,y:number,w:number,h:number):PdfDoc; addPage():PdfDoc; save(name:string):Promise<void>|void;
 internal:{pageSize:{getWidth():number;getHeight():number}};
};
type PdfCtor = new(options:Record<string,unknown>)=>PdfDoc;
declare global { interface Window { jspdf?:{jsPDF?:PdfCtor} } }
let loader:Promise<PdfCtor>|null=null;
const sources=['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js','https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js'];
function loadOne(src:string):Promise<PdfCtor>{return new Promise((resolve,reject)=>{const s=document.createElement('script');const t=window.setTimeout(()=>{s.remove();reject(new Error('PDF library timed out'));},10000);s.src=src;s.async=true;s.onload=()=>{window.clearTimeout(t);const C=window.jspdf?.jsPDF;C?resolve(C):reject(new Error('PDF library failed to initialise'));};s.onerror=()=>{window.clearTimeout(t);s.remove();reject(new Error('PDF source unavailable'));};document.head.appendChild(s);});}
function getPdf():Promise<PdfCtor>{if(window.jspdf?.jsPDF)return Promise.resolve(window.jspdf.jsPDF);if(!loader)loader=(async()=>{let error:unknown;for(const src of sources){try{return await loadOne(src);}catch(e){error=e;}}throw error instanceof Error?error:new Error('PDF generator unavailable');})().catch(e=>{loader=null;throw e;});return loader;}
function txt(el:Element|null):string{return(el?.textContent||'').replace(/\s+/g,' ').trim();}
function el(root:ParentNode,selectors:string):Element|null{return root.querySelector(selectors);}
async function dataUrl(url?:string|null):Promise<string|null>{if(!url)return null;try{const r=await fetch(new URL(url,location.origin).href,{mode:'cors'});if(!r.ok)return null;const b=await r.blob();return await new Promise(res=>{const f=new FileReader();f.onload=()=>res(typeof f.result==='string'?f.result:null);f.onerror=()=>res(null);f.readAsDataURL(b);});}catch{return null;}}
function wrap(d:PdfDoc,s:string,x:number,y:number,w:number,size=8,color:[number,number,number]=[45,62,82],leading=4.1):number{if(!s)return y;d.setFont('helvetica','normal').setFontSize(size).setTextColor(...color);const lines=d.splitTextToSize(s,w);d.text(lines,x,y);return y+lines.length*leading;}
function addLogo(d:PdfDoc,logo:string|null,x:number,y:number,w:number,h:number){if(logo){try{d.addImage(logo,'JPEG',x,y,w,h);}catch{}}}
function addLogoWatermark(d:PdfDoc,logo:string|null,C:PdfCtor){
 if(!logo)return;
 try{
  const state=(d as any).GState;
  if(state&&(d as any).setGState&&(d as any).saveGraphicsState){
   (d as any).saveGraphicsState();(d as any).setGState(new state({opacity:0.065}));
   addLogo(d,logo,58,105,148,148);
   (d as any).restoreGraphicsState();
  }
 }catch{}
}

function drawHeader(d:PdfDoc,root:ParentNode,W:number,m:number,logo:string|null,qr:string|null,kind:'donation'|'payment'){
 const brand=txt(el(root,'.brand h1'))||'NAVSTAR DIGITAL HUB',motto=txt(el(root,'.motto'))||'HOME OF TECHNOCRATS';
 const title=txt(el(root,'.receipt-label h2'))||(kind==='donation'?'DONATION RECEIPT':'PAYMENT RECEIPT');
 const serial=txt(el(root,'.serial'))||'OFFICIAL RECEIPT';
 const contacts=txt(el(root,'.contacts'))||'0797 688 576 · 0706 637 485 · navstardigitalhub@gmail.com · P.O. Box 546-50200, Bungoma, Kenya';
 const generated=txt(el(root,'.generated,.gen'));
 const headH=40;
 const stops:[[number,number,number],[number,number,number],[number,number,number]]=[[6,27,59],[11,67,135],[8,123,131]];
 const mix=(a:number,b:number,t:number)=>Math.round(a+(b-a)*t);
 for(let i=0;i<120;i++){const t=i/119,seg=t<.66?0:1,local=seg===0?t/.66:(t-.66)/.34,a=stops[seg],b=stops[seg+1];d.setFillColor(mix(a[0],b[0],local),mix(a[1],b[1],local),mix(a[2],b[2],local)).rect(W*i/120,0,W/120+.15,headH,'F');}
 d.setFillColor(229,184,75).rect(0,headH,W,1.3,'F');
 addLogo(d,logo,m,7,25,25);
 const tx=m+30,qrX=W-m-25,centerW=qrX-tx-5;
 d.setFont('helvetica','bold').setFontSize(14).setTextColor(255,255,255).text(brand,tx,13);
 d.setFontSize(7.5).setTextColor(255,221,131).text(motto,tx,19);
 wrap(d,contacts,tx,25,centerW,6.5,[238,246,255],3.4);
 if(qr){try{d.addImage(qr,'PNG',qrX,7,23,23);}catch{}}
 // Document identity is kept in a clean line below the compact letterhead.
 d.setFont('helvetica','bold').setFontSize(10.5).setTextColor(11,67,135).text(title,m,49);
 d.setFont('helvetica','bold').setFontSize(8.2).setTextColor(185,28,28).text(serial,W-m,49,{align:'right'});
 if(generated){d.setFont('helvetica','normal').setFontSize(7).setTextColor(96,120,142).text(generated,W-m,54,{align:'right'});}
 return {serial,headH};
}
async function drawDonation(root:ParentNode,filename:string,C:PdfCtor,logo:string|null,qr:string|null,stamp:NavstarStampDesign){
 const d=new C({orientation:'portrait',unit:'mm',format:'a4',compress:true}),W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),m=9.5,inner=W-2*m;
 drawHeader(d,root,W,m,logo,qr,'donation');addLogoWatermark(d,logo,C);
 const popup=!!el(root,'.letterhead');
 const status=txt(el(root,'.status'))||'✓ PAYMENT RECEIVED · SAFARICOM CONFIRMED';
 d.setFillColor(220,252,231).roundedRect(m,61,inner,9,3,3,'F');
 d.setFont('helvetica','bold').setFontSize(8).setTextColor(22,101,52).text(status.toUpperCase(),m+4,67);
 const left=el(root,popup?'.details .detail-box:first-child':'.grid .box:first-child');
 const right=el(root,popup?'.details .detail-box:nth-child(2)':'.grid .box:nth-child(2)');
 const boxY=75,boxH=46,gap=6,cw=(inner-gap)/2;
 const drawDetail=(node:Element|null,x:number)=>{
   d.setFillColor(255,255,255).setDrawColor(211,225,241).roundedRect(x,boxY,cw,boxH,3,3,'FD');
   const label=txt(el(node||root,'.section-title,.label'))||'PAYMENT DETAILS';
   const all=txt(node);const body=all.replace(label,'').trim();
   d.setFont('helvetica','bold').setFontSize(8).setTextColor(74,103,137).text(label.toUpperCase(),x+4,boxY+6);
   wrap(d,body,x+5,boxY+16,cw-10,9,[24,47,75],4.6);
 };
 drawDetail(left,m);drawDetail(right,m+cw+gap);
 const amountNode=el(root,popup?'.amount-panel':'.amount');
 const amountText=txt(amountNode);
 const amountLabel=txt(el(amountNode||root,'span,.label'))||'AMOUNT RECEIVED';
 const amountValue=txt(el(amountNode||root,'strong'));
 const amountSub=txt(el(amountNode||root,'small'));
 const amountY=127;
 d.setFillColor(235,245,255).setDrawColor(185,215,245).roundedRect(m,amountY,inner,25,3,3,'FD');
 d.setFont('helvetica','bold').setFontSize(8).setTextColor(49,84,119).text(amountLabel.toUpperCase(),m+7,amountY+9);
 wrap(d,amountSub||'Confirmed donation · Kenya Shillings',m+6,amountY+16,inner*.58,7,[83,105,128],3);
 d.setFont('helvetica','bold').setFontSize(21).setTextColor(7,91,73).text(amountValue||amountText.replace(amountLabel,'').trim(),W-m-6,amountY+17,{align:'right'});
 const confirmation=txt(el(root,'.confirmation'))||'Payment confirmation\nThis digital receipt confirms that the donation shown above was received after confirmation from Safaricom M-Pesa. The Navstar serial number is separate from the Safaricom transaction code.';
 d.setFillColor(240,253,250).rect(m,160,inner,28,'F');d.setFillColor(13,148,136).rect(m,160,1.3,28,'F');
 wrap(d,confirmation,m+6,168,inner-12,8,[36,72,91],4.5);
 d.setDrawColor(220,230,240).line(m,196,W-m,196);
 const qrText=txt(el(root,popup?'.qr-copy':'.qr'));
 wrap(d,qrText||'Digital receipt QR code\nScan to read the receipt reference, Safaricom transaction code, amount and confirmed payment status. Keep this receipt for your records.\nNAVSTAR DIGITAL HUB · HOME OF TECHNOCRATS',m,210,inner-42,8,[83,105,128],4.6);
 if(qr){try{d.addImage(qr,'PNG',W-m-34,204,32,32);}catch{}}
 
 d.setDrawColor(11,67,135).line(m,278,W-m,278);
 const foot=txt(el(root,popup?'.footer':'.foot'));
 const footParts=foot.split(/Official receipt/i);
 wrap(d,footParts[0]||'Thank you for supporting digital learning. Electronically generated by Navstar Digital Hub.',m,284,inner*.55,7,[96,120,142],4);
 wrap(d,footParts[1]?'Official receipt'+footParts[1]:'Official receipt · No physical signature required\nGenerated in East Africa Time (EAT)',W-m-inner*.42,284,inner*.42,7,[96,120,142],4);
 const appreciation=el(root,'.appreciation');
 if(appreciation){
  d.addPage();d.setFillColor(6,27,59).rect(0,0,W,30,'F');d.setFillColor(229,184,75).rect(0,30,W,1.2,'F');
  d.setFont('helvetica','bold').setFontSize(14).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m,14);
  d.setFontSize(7).setTextColor(246,215,125).text('HOME OF TECHNOCRATS · LETTER OF APPRECIATION',m,21);
  let y=44;const title=txt(el(appreciation,'h2'))||'Thank you for your generosity';d.setFontSize(15).setTextColor(11,67,135).text(title,m,y);y+=12;
  for(const p of Array.from(appreciation.querySelectorAll('p'))){const text=txt(p);if(text){y=wrap(d,text,m,y,inner,9,[51,75,101],5)+5;if(y>270){d.addPage();y=20;}}}
 }
 await applyNavstarRubberStamp(d as unknown as Parameters<typeof applyNavstarRubberStamp>[0],stamp);
 await d.save(filename);
}
async function drawPayment(root:ParentNode,filename:string,C:PdfCtor,logo:string|null,qr:string|null,stamp:NavstarStampDesign){
 const d=new C({orientation:'portrait',unit:'mm',format:'a4',compress:true}),W=d.internal.pageSize.getWidth(),m=9.5,inner=W-2*m;
 drawHeader(d,root,W,m,logo,qr,'payment');addLogoWatermark(d,logo,C);
 const status=txt(el(root,'.inline-flex.rounded-full'))||'✓ PAYMENT RECEIVED · CONFIRMED';
 d.setFillColor(220,252,231).roundedRect(m,61,inner,9,3,3,'F');d.setFont('helvetica','bold').setFontSize(8).setTextColor(22,101,52).text(status.toUpperCase(),m+4,67);
 const sections=Array.from(root.querySelectorAll('section')).slice(0,2),cw=(inner-5)/2;
 sections.forEach((s,i)=>{const x=m+i*(cw+5);d.setFillColor(255,255,255).setDrawColor(211,225,241).roundedRect(x,75,cw,46,3,3,'FD');const title=txt(s.querySelector('p'));d.setFont('helvetica','bold').setFontSize(8).setTextColor(74,103,137).text(title.toUpperCase(),x+5,81);wrap(d,txt(s).replace(title,''),x+5,91,cw-10,9,[24,47,75],4.6);});
 const amountText=txt(el(root,'.bg-gradient-to-r.from-blue-50'))||txt(el(root,'main'));const amountLine=amountText.match(/(?:KSh|KES)\s?[\d,]+/i)?.[0]||'';
 d.setFillColor(235,245,255).setDrawColor(185,215,245).roundedRect(m,127,inner,25,3,3,'FD');d.setFont('helvetica','bold').setFontSize(8).setTextColor(49,84,119).text('AMOUNT RECEIVED',m+7,136);d.setFontSize(21).setTextColor(7,91,73).text(amountLine,W-m-6,144,{align:'right'});
 const confirm=txt(el(root,'.border-l-4'));d.setFillColor(240,253,250).rect(m,160,inner,28,'F');d.setFillColor(13,148,136).rect(m,160,1.3,28,'F');wrap(d,confirm,m+6,168,inner-12,8,[36,72,91],4.5);
 d.setDrawColor(220,230,240).line(m,196,W-m,196);wrap(d,txt(el(root,'img[alt*="QR" i]')?.parentElement||null)||'Digital receipt QR code\nScan to verify this payment.',m,210,inner-12,8,[83,105,128],4.6);if(qr){try{d.addImage(qr,'PNG',W-m-34,204,32,32);}catch{}}
 d.setDrawColor(11,67,135).line(m,278,W-m,278);wrap(d,'Thank you for your payment. Electronically generated by Navstar Digital Hub.',m,284,inner*.55,7,[96,120,142],4);wrap(d,'Official receipt · No physical signature required\nGenerated in East Africa Time (EAT)',W-m-inner*.42,284,inner*.42,7,[96,120,142],4);
 await applyNavstarRubberStamp(d as unknown as Parameters<typeof applyNavstarRubberStamp>[0],stamp);
 await d.save(filename);
}
async function create(source:HTMLElement|string,filename:string):Promise<void>{
 const C=await getPdf(),parsed=typeof source==='string'?new DOMParser().parseFromString(source,'text/html'):null,root:ParentNode=parsed?.body||source as HTMLElement;
 const logoUrl=root.querySelector('img[alt*="logo" i]')?.getAttribute('src')||'/Navstar_Official_Logo.jpg',qrUrl=root.querySelector('img[alt*="QR" i],img.qr')?.getAttribute('src');
 const [logo,qr,stamp]=await Promise.all([dataUrl(logoUrl),dataUrl(qrUrl),fetchStampDesign('finance')]);
 if(el(root,'.letterhead,.head'))await drawDonation(root,filename,C,logo,qr,stamp);else await drawPayment(root,filename,C,logo,qr,stamp);
}
/** Draws a fixed, clean Navstar receipt layout directly into PDF; no HTML canvas or print dialog. */
export async function downloadReceiptElementPdf(element:HTMLElement,filename:string):Promise<void>{await create(element,filename);}
export async function downloadReceiptHtmlPdf(html:string,filename:string):Promise<void>{await create(html,filename);}



/** Branded selectable-text PDF for system-generated papers, timetables and other downloads. */
export async function downloadNavstarTextPdf(title:string,contentLines:string[],filename:string,office:'general'|'exams'|'admissions'='general'):Promise<void>{
 const C=await getPdf(),d=new C({orientation:'portrait',unit:'mm',format:'a4',compress:true});
 const W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),m=12,logo=await dataUrl('/Navstar_Official_Logo.jpg');
 const header=()=>{
  d.setFillColor(6,27,59).rect(0,0,W,31,'F');d.setFillColor(229,184,75).rect(0,31,W,1.2,'F');
  addLogo(d,logo,m,4,22,22);
  d.setFont('helvetica','bold').setFontSize(13).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+28,13);
  d.setFont('helvetica','bold').setFontSize(7).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+28,20);
  d.setFont('helvetica','normal').setFontSize(6.2).setTextColor(238,246,255).text('P.O. BOX 546-50200 BUNGOMA (K) · 0797 688 576 · 0706 637 485 · navstardigitalhub@gmail.com',m+28,26);
  d.setFont('helvetica','bold').setFontSize(11).setTextColor(11,67,135).text(title,W/2,42,{align:'center'});
  addLogoWatermark(d,logo,C);
 };
 header();let y=54;
 for(const raw of contentLines){
  const value=String(raw??'');
  if(!value){y+=3;continue;}
  const strong=/^(QUESTIONS|CANDIDATE INSTRUCTIONS|CONFIDENTIAL|END OF|EXAMINATION|ACADEMIC EXAMINATION)/i.test(value);
  d.setFont('helvetica',strong?'bold':'normal').setFontSize(strong?8.2:7.7).setTextColor(30,48,70);
  const wrapped=d.splitTextToSize(value,W-2*m-4);
  const height=wrapped.length*4.1;
  if(y+height>H-17){d.addPage();header();y=54;}
  d.text(wrapped,m,y);y+=height+1.2;
 }
 d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(96,120,142).text('Official document generated by Navstar Digital Hub · HOME OF TECHNOCRATS',m,H-4);
 await applyNavstarRubberStamp(d as unknown as Parameters<typeof applyNavstarRubberStamp>[0],await fetchStampDesign(office));
 await d.save(filename);
}
/** Generate a true, selectable-text PDF register with the same Navstar letterhead used on receipts. */
export async function downloadNavstarTablePdf(title: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>, filename: string): Promise<void> {
 const C=await getPdf(),d=new C({orientation:'portrait',unit:'mm',format:'a4',compress:true});
 const W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),m=10;
 const logo=await dataUrl('/Navstar_Official_Logo.jpg');
 const drawPageHeader=()=>{
  d.setFillColor(6,27,59).rect(0,0,W,29,'F');d.setFillColor(11,67,135).rect(0,29,W,1,'F');d.setFillColor(229,184,75).rect(0,30,W,1.2,'F');
  addLogo(d,logo,m,4,21,21);
  d.setFont('helvetica','bold').setFontSize(13).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+27,12);
  d.setFont('helvetica','bold').setFontSize(7).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+27,18);
  d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(238,246,255).text('0797 688 576 · 0706 637 485 · navstardigitalhub@gmail.com · P.O. Box 546-50200, Bungoma, Kenya',m+27,24);
  d.setFont('helvetica','bold').setFontSize(12).setTextColor(11,67,135).text(title,W/2,40,{align:'center'});
  d.setFont('helvetica','normal').setFontSize(7).setTextColor(96,120,142).text('Official system register · Generated '+new Intl.DateTimeFormat('en-KE',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Nairobi'}).format(new Date())+' EAT',W/2,45,{align:'center'});
  addLogoWatermark(d,logo,C);
 };
 const widths=headers.map(()=> (W-2*m)/Math.max(headers.length,1));
 const drawTableHead=(y:number)=>{
  d.setFillColor(11,67,135).rect(m,y,W-2*m,9,'F');
  let x=m;headers.forEach((header,i)=>{d.setFont('helvetica','bold').setFontSize(7).setTextColor(255,255,255);d.text(d.splitTextToSize(String(header),widths[i]-4).slice(0,2),x+2,y+5);x+=widths[i];});
 };
 drawPageHeader();let y=53;drawTableHead(y);y+=9;
 rows.forEach((row,index)=>{
  const cells=headers.map((_,i)=>String(row[i]??''));
  const wrapped=cells.map((value,i)=>d.splitTextToSize(value,widths[i]-4));
  const height=Math.max(8,...wrapped.map(lines=>lines.length*3.6+4));
  if(y+height>H-14){d.addPage();drawPageHeader();y=53;drawTableHead(y);y+=9;}
  if(index%2===0)d.setFillColor(241,246,252).rect(m,y,W-2*m,height,'F');
  d.setDrawColor(218,228,240).line(m,y+height,W-m,y+height);
  let x=m;wrapped.forEach((lines,i)=>{d.setFont('helvetica','normal').setFontSize(7).setTextColor(30,48,70);d.text(lines,x+2,y+5);x+=widths[i];});
  y+=height;
 });
 d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(96,120,142).text('Official document generated by Navstar Digital Hub · HOME OF TECHNOCRATS',m,H-7);
 await applyNavstarRubberStamp(d as unknown as Parameters<typeof applyNavstarRubberStamp>[0],await fetchStampDesign('general'));
 await d.save(filename);
}


/** Live course catalogue booklet with matching course photographs and a compact two-column A4 layout. */
export async function downloadNavstarCourseBookletPdf(courses: Array<{id:string;title:string;description:string;category?:string;duration?:string;price?:number;image?:string}>, filename='Navstar-Course-Booklet.pdf'): Promise<void> {
 const C=await getPdf(),d=new C({orientation:'portrait',unit:'mm',format:'a4',compress:true});
 const W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),m=10,gap=4,cw=(W-2*m-gap)/2,ch=43,rowGap=3;
 const logo=await dataUrl('/Navstar_Official_Logo.jpg');
 const photos=await Promise.all(courses.map(course=>dataUrl(course.image)));
 const header=(page:number)=>{
  d.setFillColor(6,27,59).rect(0,0,W,31,'F');d.setFillColor(229,184,75).rect(0,31,W,1.2,'F');
  if(logo){try{d.addImage(logo,'JPEG',m,4,22,22);}catch{}}
  d.setFont('helvetica','bold').setFontSize(13).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+27,12);
  d.setFont('helvetica','bold').setFontSize(7).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+27,18);
  d.setFont('helvetica','normal').setFontSize(6.3).setTextColor(238,246,255).text('0797 688 576 · 0706 637 485 · navstardigitalhub@gmail.com · Bungoma, Kenya',m+27,24);
  d.setFont('helvetica','bold').setFontSize(12).setTextColor(11,67,135).text('OFFICIAL COURSE BOOKLET',W/2,41,{align:'center'});
  d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(96,120,142).text('Current published course catalogue · '+new Intl.DateTimeFormat('en-KE',{dateStyle:'long',timeZone:'Africa/Nairobi'}).format(new Date())+' · Page '+page,W/2,46,{align:'center'});
  addLogoWatermark(d,logo,C);
 };
 const drawCard=(course:any,index:number)=>{
  const col=index%2,row=Math.floor(index/2)%5,x=m+col*(cw+gap),y=53+row*(ch+rowGap);
  d.setFillColor(255,255,255).setDrawColor(213,225,239).roundedRect(x,y,cw,ch,2.5,2.5,'FD');
  const photo=photos[index];
  if(photo){try{const format=photo.startsWith('data:image/png')?'PNG':'JPEG';d.addImage(photo,format,x+3,y+4,25,25);}catch{}}
  else {d.setFillColor(235,243,252).roundedRect(x+3,y+4,25,25,2,2,'F');d.setFont('helvetica','bold').setFontSize(6).setTextColor(11,67,135).text('NAVSTAR',x+15.5,y+18,{align:'center'});}
  const tx=x+32,tw=cw-35;
  d.setFont('helvetica','bold').setFontSize(7.4).setTextColor(7,35,70);
  const titleLines=d.splitTextToSize(String(course.title||'Course'),tw).slice(0,2);d.text(titleLines,tx,y+7);
  const metaY=y+7+titleLines.length*3.5;
  d.setFont('helvetica','bold').setFontSize(5.9).setTextColor(7,91,73);
  const fee=Number(course.price)>0?'KSh '+Number(course.price).toLocaleString('en-KE',{maximumFractionDigits:2}):'Fee to be confirmed';
  d.text(d.splitTextToSize([course.duration||'Duration TBC',fee].join('  ·  '),tw).slice(0,2),tx,metaY+1);
  d.setFont('helvetica','normal').setFontSize(5.8).setTextColor(65,82,102);
  const desc=d.splitTextToSize(String(course.description||''),tw).slice(0,3);
  if(desc.length)d.text(desc,tx,metaY+8);
  d.setFont('helvetica','bold').setFontSize(5.5).setTextColor(11,67,135);
  d.text(String(course.category||'NAVSTAR PROGRAMME').toUpperCase().slice(0,34),x+3,y+36);
 };
 // Premium front cover, followed by the detailed two-column course pages.
 d.setFillColor(5,24,53).rect(0,0,W,H,'F');
 d.setFillColor(8,123,112).rect(0,H-42,W,42,'F');
 d.setFillColor(232,187,84).rect(0,0,5,H,'F');
 if(logo){try{d.addImage(logo,'JPEG',m+4,14,38,38);}catch{}}
 d.setFont('helvetica','bold').setFontSize(18).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+48,29);
 d.setFont('helvetica','bold').setFontSize(9).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+48,37);
 d.setFont('helvetica','bold').setFontSize(25).setTextColor(255,255,255).text('OFFICIAL COURSE',m+8,82);
 d.setFont('helvetica','bold').setFontSize(25).setTextColor(255,221,131).text('BOOKLET',m+8,94);
 d.setFont('helvetica','normal').setFontSize(10).setTextColor(220,235,248).text('Technology · Programming · Creativity · Digital Services',m+8,105);
 const coverPhoto=photos.find(Boolean);
 if(coverPhoto){try{d.addImage(coverPhoto,coverPhoto.startsWith('data:image/png')?'PNG':'JPEG',m+8,119,W-2*m-16,105);}catch{}}
 else {d.setFillColor(12,63,92).roundedRect(m+8,119,W-2*m-16,105,4,4,'F');}
 d.setFillColor(255,255,255).setDrawColor(255,255,255).roundedRect(m+8,234,W-2*m-16,57,4,4,'F');
 d.setFont('helvetica','bold').setFontSize(12).setTextColor(6,27,59).text(String(courses.length)+' PUBLISHED PROGRAMMES',m+16,249);
 d.setFont('helvetica','normal').setFontSize(8).setTextColor(65,82,102).text('Course photographs · Programme descriptions · Duration · Published fees',m+16,259);
 d.setFont('helvetica','bold').setFontSize(8).setTextColor(8,123,95).text('navstardigitalhub.co.ke',m+16,278);
 d.setFont('helvetica','bold').setFontSize(7).setTextColor(255,255,255).text('GENERATED BY NAVSTAR SYSTEMS',W-m,H-16,{align:'right'});
 d.setFont('helvetica','normal').setFontSize(7).setTextColor(226,239,248).text('NAVSTAR DIGITAL HUB  ·  BUNGOMA, KENYA',m+8,H-16);
 d.addPage();
 let page=1;header(page);
 courses.forEach((course,index)=>{
  if(index>0&&index%10===0){d.addPage();page++;header(page);}
  drawCard(course,index);
 });
 if(!courses.length){
  d.setFont('helvetica','normal').setFontSize(9).setTextColor(70,85,105).text('The published course catalogue is currently empty.',m,62);
 }
 d.setDrawColor(218,228,240).line(m,H-11,W-m,H-11);
 d.setFont('helvetica','normal').setFontSize(6).setTextColor(96,120,142).text('Enrolment, current fees and intake availability are confirmed on navstardigitalhub.co.ke/courses.',m,H-6);
 await applyNavstarRubberStamp(d as unknown as Parameters<typeof applyNavstarRubberStamp>[0],await fetchStampDesign('general'));
 await d.save(filename);
}


/** Generate a branded 12-month Kenyan calendar for the selected year. */
export async function downloadNavstarAcademicCalendarPdf(year: number, events: Array<{date:string;label:string}> = [], filename='Navstar-Calendar-'+year+'.pdf', courses: Array<{title:string;description?:string;duration?:string;price?:number;category?:string;image?:string}> = []): Promise<void> {
 const C=await getPdf(),d=new C({orientation:'landscape',unit:'mm',format:'a4',compress:true});
 const W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),m=12;
 const logo=await dataUrl('/Navstar_Official_Logo.jpg');
 const coverPhoto=await dataUrl(courses.find(course=>course.image)?.image);
 const holidays:Record<string,string>={'01-01':'New Year’s Day','05-01':'Labour Day','06-01':'Madaraka Day','10-20':'Mashujaa Day','12-12':'Jamhuri Day','12-25':'Christmas Day','12-26':'Boxing Day'};
 const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
 d.setFillColor(5,24,53).rect(0,0,W,H,'F');d.setFillColor(8,123,112).rect(0,H-34,W,34,'F');d.setFillColor(232,187,84).rect(0,0,5,H,'F');
 if(logo){try{d.addImage(logo,'JPEG',m+3,12,32,32);}catch{}}
 d.setFont('helvetica','bold').setFontSize(19).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+42,25);d.setFont('helvetica','bold').setFontSize(8).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+42,33);
 d.setFont('helvetica','bold').setFontSize(23).setTextColor(255,255,255).text(String(year)+' ACADEMIC CALENDAR',m+5,69);
 d.setFont('helvetica','normal').setFontSize(8).setTextColor(220,235,248).text('Plan your year · Track important dates · Grow your digital skills',m+5,81);
 if(coverPhoto){try{d.addImage(coverPhoto,coverPhoto.startsWith('data:image/png')?'PNG':'JPEG',W-96,44,78,48);}catch{}}
 d.setFillColor(255,255,255).roundedRect(m+5,95,W-2*m-10,76,4,4,'F');d.setFont('helvetica','bold').setFontSize(11).setTextColor(6,27,59).text('NAVSTAR PROGRAMME GUIDE',m+13,107);
 courses.slice(0,10).forEach((course,index)=>{const col=index%2,row=Math.floor(index/2),x=m+13+col*((W-2*m-26)/2),y=117+row*10;d.setFont('helvetica','bold').setFontSize(6.8).setTextColor(8,82,91).text(String(index+1)+'. '+String(course.title||'Programme').slice(0,42),x,y);d.setFont('helvetica','normal').setFontSize(5.8).setTextColor(65,82,102).text([course.duration||'Duration TBC',Number(course.price)>0?'KSh '+Number(course.price).toLocaleString('en-KE'):'Fee TBC'].join(' · '),x,y+4);});
 d.setFillColor(8,45,75).roundedRect(m+5,176,W-2*m-10,20,4,4,'F');d.setFont('helvetica','bold').setFontSize(8).setTextColor(255,221,131).text('IMPORTANT NAVSTAR DATES',m+13,184);
 events.slice(0,4).forEach((event,index)=>{const x=m+13+(index%2)*((W-2*m-26)/2),y=191+Math.floor(index/2)*4;d.setFont('helvetica','normal').setFontSize(5.5).setTextColor(255,255,255).text(String(event.date)+' · '+event.label,x,y);});
 d.setFont('helvetica','bold').setFontSize(7).setTextColor(255,255,255).text('GENERATED BY NAVSTAR SYSTEMS',W-m,H-12,{align:'right'});d.addPage();
 for(let month=0;month<12;month++){
  if(month)d.addPage();
  d.setFillColor(6,27,59).rect(0,0,W,29,'F');
  d.setFillColor(8,123,131).rect(0,29,W,1,'F');
  if(logo){try{d.addImage(logo,'JPEG',m,4,20,20);}catch{}}
  d.setFont('helvetica','bold').setFontSize(12).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+25,12);
  d.setFont('helvetica','bold').setFontSize(6.5).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+25,18);
  d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(238,246,255).text('OFFICIAL YEAR CALENDAR · EAST AFRICA TIME',W-m,18,{align:'right'});
  const monthName=new Intl.DateTimeFormat('en-KE',{month:'long'}).format(new Date(year,month,1));
  d.setFont('helvetica','bold').setFontSize(21).setTextColor(11,67,135).text(monthName.toUpperCase()+' '+year,m,43);
  const course=courses.length?courses[month%courses.length]:null;d.setFillColor(235,245,250).roundedRect(m,49,W-2*m,18,2,2,'F');d.setFont('helvetica','bold').setFontSize(7).setTextColor(8,82,91).text('MONTHLY COURSE SPOTLIGHT',m+4,56);d.setFont('helvetica','bold').setFontSize(8).setTextColor(6,27,59).text(String(course?.title||'Digital Skills & Technology'),m+49,56);d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(65,82,102).text([course?.duration||'Practical training',Number(course?.price)>0?'KSh '+Number(course.price).toLocaleString('en-KE'):'Fee TBC'].join(' · '),m+49,62);
  const gridX=m,gridY=72,gridW=W-2*m,cellW=gridW/7,cellH=16.5;
  weekdays.forEach((day,i)=>{const x=gridX+i*cellW;d.setFillColor(11,67,135).rect(x,gridY,cellW,9,'F');d.setFont('helvetica','bold').setFontSize(8).setTextColor(255,255,255).text(day,x+cellW/2,gridY+6,{align:'center'});});
  const first=new Date(year,month,1),offset=(first.getDay()+6)%7,last=new Date(year,month+1,0).getDate();
  const weeks=Math.ceil((offset+last)/7),startY=gridY+9;
  for(let week=0;week<weeks;week++)for(let day=0;day<7;day++){
   const n=week*7+day-offset,x=gridX+day*cellW,y=startY+week*cellH;
   d.setFillColor(day>=5?248:255,day>=5?250:255,day>=5?253:255).setDrawColor(218,228,240).rect(x,y,cellW,cellH,'FD');
   if(n<0||n>=last)continue;
   const number=n+1,key=String(month+1).padStart(2,'0')+'-'+String(number).padStart(2,'0'),holiday=holidays[key],iso=year+'-'+key,event=events.find(item=>item.date===iso);
   d.setFont('helvetica','bold').setFontSize(11).setTextColor(event?8:holiday?180:18,event?123:holiday?65:43,event?95:holiday?45:70).text(String(number),x+4,y+7);
   const labels=[holiday,event?.label].filter(Boolean).join(' / ');
   if(labels){d.setFont('helvetica','normal').setFontSize(5.4).setTextColor(event?8:150,event?105:57,event?85:42);d.text(d.splitTextToSize(labels,cellW-7).slice(0,3),x+4,y+13);}
  }
  const footerY=startY+weeks*cellH+5;
  d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(75,92,112).text(d.splitTextToSize(String(course?.description||'Build practical digital skills with Navstar Digital Hub. Visit navstardigitalhub.co.ke/courses for programme details and enrolment.'),W-2*m).slice(0,2),m,footerY);
  d.setFont('helvetica','normal').setFontSize(6).setTextColor(110,120,135).text('Kenya fixed-date holidays shown. Confirm movable holidays and official notices.',m,footerY+8);
  d.setDrawColor(218,228,240).line(m,H-9,W-m,H-9);
  d.setFont('helvetica','bold').setFontSize(6.5).setTextColor(8,123,95).text('GENERATED BY NAVSTAR SYSTEMS',W-m,H-4,{align:'right'});
  d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(96,120,142).text('Navstar Digital Hub · HOME OF TECHNOCRATS · navstardigitalhub.co.ke',m,H-7);
 }
 await d.save(filename);
}
