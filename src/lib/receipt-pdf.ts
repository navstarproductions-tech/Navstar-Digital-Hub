import { applyNavstarRubberStamp, fetchStampDesign, type NavstarStampDesign } from './rubberStamp';
type PdfDoc = {
 setFillColor(r:number,g:number,b:number):PdfDoc; setDrawColor(r:number,g:number,b:number):PdfDoc; setTextColor(r:number,g:number,b:number):PdfDoc;
 setFont(name:string,style?:string):PdfDoc; setFontSize(n:number):PdfDoc; setLineWidth(n:number):PdfDoc; rect(x:number,y:number,w:number,h:number,style:string):PdfDoc;
 roundedRect(x:number,y:number,w:number,h:number,rx:number,ry:number,style:string):PdfDoc; ellipse(x:number,y:number,rx:number,ry:number,style:string):PdfDoc; line(x1:number,y1:number,x2:number,y2:number):PdfDoc;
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
function ascii(value:unknown):string{return String(value??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[^\x20-\x7E]/g,' ');}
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
export async function downloadNavstarTextPdf(title:string,contentLines:string[],filename:string,office:'general'|'exams'|'admissions'='general',cover?:{examTitle:string;courseTitle?:string;moduleTitle?:string;moduleCode?:string;type?:string;duration:number;maxPoints:number;passMark?:number;startsAt?:string;venue?:string}):Promise<void>{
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
 if(cover){
  d.setFillColor(5,25,57).rect(0,0,W,H,'F');d.setFillColor(11,67,135).rect(0,0,7,H,'F');d.setFillColor(229,184,75).rect(7,0,1.5,H,'F');
  d.setFillColor(229,184,75).rect(18,18,W-36,1.2,'F');d.setFillColor(229,184,75).rect(18,H-19,W-36,1.2,'F');
  addLogo(d,logo,W/2-18,32,36,36);
  d.setFont('helvetica','bold').setFontSize(17).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',W/2,82,{align:'center'});
  d.setFont('helvetica','bold').setFontSize(9).setTextColor(255,211,111).text('HOME OF TECHNOCRATS',W/2,90,{align:'center'});
  d.setDrawColor(229,184,75).setLineWidth(0.5).line(W/2-34,99,W/2+34,99);
  d.setFont('helvetica','bold').setFontSize(15).setTextColor(255,255,255).text('OFFICIAL EXAMINATION',W/2,119,{align:'center'});
  d.setFont('helvetica','bold').setFontSize(11).setTextColor(255,211,111).text('QUESTION PAPER',W/2,128,{align:'center'});
  d.setFont('helvetica','bold').setFontSize(13).setTextColor(255,255,255);
  const examLines=d.splitTextToSize(ascii(cover.examTitle),W-44);d.text(examLines,W/2,148,{align:'center'});
  const metaY=150+Math.max(0,examLines.length-1)*5;
  const details=[['COURSE',cover.courseTitle||'—'],['MODULE',(cover.moduleCode?cover.moduleCode+' · ':'')+(cover.moduleTitle||'—')],['EXAMINATION MODE',cover.venue||'LMS'],['DURATION',(cover.duration||60)+' MINUTES'],['TOTAL MARKS',String(cover.maxPoints||100)],['PASS MARK',cover.passMark===undefined?'As configured':String(cover.passMark)],['SCHEDULED',cover.startsAt?new Intl.DateTimeFormat('en-KE',{timeZone:'Africa/Nairobi',dateStyle:'full',timeStyle:'short'}).format(new Date(cover.startsAt))+' EAT':'As scheduled']];
  let cy=metaY;details.forEach(([label,value],idx)=>{d.setFillColor(idx%2?12:17,43,79).roundedRect(25,cy-4,W-50,9.5,1.5,1.5,'F');d.setFont('helvetica','bold').setFontSize(7.5).setTextColor(255,211,111).text(label,31,cy+1.5);d.setFont('helvetica','normal').setFontSize(7.5).setTextColor(255,255,255).text(d.splitTextToSize(ascii(value),W-104).slice(0,1),82,cy+1.5);cy+=10.5;});
  cy+=5;d.setDrawColor(229,184,75).line(25,cy,W-25,cy);cy+=10;
  d.setFont('helvetica','bold').setFontSize(8).setTextColor(255,255,255).text('CANDIDATE NAME: __________________________________________',25,cy);cy+=10;
  d.text('ADMISSION NUMBER: _______________________________________',25,cy);cy+=10;
  d.setFont('helvetica','italic').setFontSize(8).setTextColor(255,211,111).text('Excellence · Integrity · Innovation',W/2,cy,{align:'center'});
  d.setFont('helvetica','normal').setFontSize(6.2).setTextColor(220,232,247).text('P.O. BOX 546-50200 BUNGOMA (K) · 0797 688 576 · 0706 637 485',W/2,H-11,{align:'center'});
  d.setFont('helvetica','normal').setFontSize(6.2).setTextColor(220,232,247).text('navstardigitalhub@gmail.com',W/2,H-7,{align:'center'});
  d.addPage();
 }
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
export async function downloadNavstarTablePdf(title: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>, filename: string, footerLines: string[] = [], subtitle = ''): Promise<void> {
 const C=await getPdf(),d=new C({orientation:'portrait',unit:'mm',format:'a4',compress:true});
 const W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),m=10;
 const logo=await dataUrl('/Navstar_Official_Logo.jpg');
 const drawPageHeader=()=>{
  d.setFillColor(6,27,59).rect(0,0,W,29,'F');d.setFillColor(11,67,135).rect(0,29,W,1,'F');d.setFillColor(229,184,75).rect(0,30,W,1.2,'F');
  addLogo(d,logo,m,4,21,21);
  d.setFont('helvetica','bold').setFontSize(13).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+27,12);
  d.setFont('helvetica','bold').setFontSize(7).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+27,18);
  d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(238,246,255).text('0797 688 576 · 0706 637 485 · navstardigitalhub@gmail.com · P.O. Box 546-50200, Bungoma, Kenya',m+27,24);
  d.setFont('helvetica','bold').setFontSize(12).setTextColor(11,67,135).text(title,W/2,39,{align:'center'});
  if(subtitle)d.setFont('helvetica','bold').setFontSize(9).setTextColor(11,67,135).text(d.splitTextToSize(subtitle,W-2*m).slice(0,2),W/2,45,{align:'center'});
  d.setFont('helvetica','normal').setFontSize(7).setTextColor(96,120,142).text('Official system register · Generated '+new Intl.DateTimeFormat('en-KE',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Nairobi'}).format(new Date())+' EAT',W/2,subtitle?52:45,{align:'center'});
  addLogoWatermark(d,logo,C);
 };
 const isExamTimetable=title.toLowerCase().includes('examinations timetable');
 const widths=isExamTimetable&&headers.length===5?[36,27,30,70,27]:isExamTimetable&&headers.length===4?[43,43,37,W-2*m-123]:headers.map(()=> (W-2*m)/Math.max(headers.length,1));
 const headH=isExamTimetable?10.5:9;
 const drawTableHead=(y:number)=>{
  d.setFillColor(8,47,97).rect(m,y,W-2*m,headH,'F');
  let x=m;
  headers.forEach((header,i)=>{
   d.setFont('helvetica','bold').setFontSize(isExamTimetable?7.6:7).setTextColor(255,255,255);
   d.text(d.splitTextToSize(String(header).toUpperCase(),widths[i]-6).slice(0,2),x+3,y+6.5);
   d.setDrawColor(91,133,180).line(x,y,x,y+headH);
   x+=widths[i];
  });
  d.setDrawColor(255,255,255).line(m,y+headH,W-m,y+headH);
 };
 drawPageHeader();let y=subtitle?59:53;drawTableHead(y);y+=headH;
 if(isExamTimetable){
  const prepared=rows.map((row,index)=>{
   const cells=headers.map((_,i)=>String(row[i]??''));
   const wrapped=cells.map((value,i)=>value?value.split(/\r?\n|\\n/).flatMap(part=>d.splitTextToSize(part,widths[i]-7)):[]);
   return {wrapped,height:Math.max(11,...wrapped.slice(1).map(lines=>lines.length*3.3+5)),index};
  });
  const totalPreparedHeight=prepared.reduce((sum,item)=>sum+item.height,0);
  const fitScale=totalPreparedHeight>0?Math.min(1,(H-y-18)/totalPreparedHeight):1;
  prepared.forEach(item=>{item.height*=fitScale;});
  for(let i=0;i<prepared.length;){
   let end=i+1;
   while(end<prepared.length&&!prepared[end].wrapped[0].length)end++;
   const gh=prepared.slice(i,end).reduce((sum,item)=>sum+item.height,0);
   // Keep the examination timetable as a single compact A4 page.
   d.setFillColor(8,47,97).rect(m,y,widths[0],gh,'F');
   d.setDrawColor(255,255,255).setLineWidth(0.55).rect(m,y,widths[0],gh,'S');
   const dayLines=prepared[i].wrapped[0];
   if(dayLines.length){
    // Give each new examination day a clear, prominent hierarchy.
    const lineGap=4.5;
    const blockHeight=dayLines.length*lineGap;
    const startY=y+(gh-blockHeight)/2+3.1;
    dayLines.forEach((line,index)=>{
     if(index===0){
      d.setFont('times','bold').setFontSize(10.5).setTextColor(255,221,131)
       .text(line,m+3,startY+index*lineGap);
     }else if(index===1){
      d.setFont('times','bold').setFontSize(10).setTextColor(255,255,255)
       .text(line,m+3,startY+index*lineGap);
     }else{
      d.setFont('helvetica','bold').setFontSize(8.2).setTextColor(255,255,255)
       .text(line,m+3,startY+index*lineGap);
     }
    });
   }
   let ry=y;
   for(let rowIndex=i;rowIndex<end;rowIndex++){
    const item=prepared[rowIndex];
    const rowFill=rowIndex%2===0?[248,251,255]:[255,255,255];
    let x=m+widths[0];
    for(let c=1;c<headers.length;c++){
     const lines=item.wrapped[c],w=widths[c];
     d.setFillColor(rowFill[0],rowFill[1],rowFill[2]).rect(x,ry,w,item.height,'F');
     d.setDrawColor(177,196,218).setLineWidth(0.35).rect(x,ry,w,item.height,'S');
     if(lines.length){
      if(c===2){
       d.setFillColor(224,242,254).roundedRect(x+2,ry+2,w-4,Math.max(8,item.height-4),1.5,1.5,'F');
       d.setFont('helvetica','bold').setFontSize(6.8).setTextColor(8,82,112).text(lines,x+4,ry+4.5);
      }else{
       const color=c===1?[109,40,160]:c===3?[30,48,70]:[11,67,135];
       d.setFont('helvetica',c===1||c===4?'bold':'normal').setFontSize(c===3?7:6.8).setTextColor(color[0],color[1],color[2]).text(lines,x+3,ry+4.5);
      }
     }
     x+=w;
    }
    ry+=item.height;
   }
   y+=gh;i=end;
  }
 } else rows.forEach((row,index)=>{const cells=headers.map((_,i)=>String(row[i]??''));const wrapped=cells.map((value,i)=>value.split('\n').flatMap(part=>d.splitTextToSize(part,widths[i]-4)));const height=Math.max(8,...wrapped.map(lines=>lines.length*3.6+4));if(y+height>H-14){d.addPage();drawPageHeader();y=53;drawTableHead(y);y+=9;}if(index%2===0)d.setFillColor(241,246,252).rect(m,y,W-2*m,height,'F');d.setDrawColor(218,228,240).setLineWidth(0.2).rect(m,y,W-2*m,height,'S');let x=m;wrapped.forEach((lines,i)=>{d.setFont('helvetica','normal').setFontSize(7).setTextColor(30,48,70).text(lines,x+2,y+5);x+=widths[i];if(i<widths.length-1)d.line(x,y,x,y+height);});y+=height;});
 if(footerLines.length){
  if(y+15>H-14){d.addPage();drawPageHeader();y=subtitle?59:53;}
  y+=9;d.setFont('helvetica','bold').setFontSize(9.5).setTextColor(8,47,97).text('MODULE REFERENCE KEY',m,y);y+=7;
  if(isExamTimetable){
   const keyCodeW=43,keyTitleW=W-2*m-keyCodeW;
   d.setFillColor(8,47,97).rect(m,y,W-2*m,8,'F');d.setDrawColor(91,133,180).rect(m,y,W-2*m,8,'S');
   d.setFont('helvetica','bold').setFontSize(7.6).setTextColor(255,255,255).text('MODULE CODE',m+3,y+5.5);
   d.text('FULL MODULE TITLE',m+keyCodeW+3,y+5.5);d.setDrawColor(91,133,180).line(m+keyCodeW,y,m+keyCodeW,y+8);y+=8;
   footerLines.forEach((line,index)=>{
    const parts=String(line).split('|||');const code=(parts[0]||'Code not assigned').trim(),moduleTitle=(parts.slice(1).join('|||')||'Module title not available').trim();
    const codeLines=d.splitTextToSize(code,keyCodeW-6),titleLines=d.splitTextToSize(moduleTitle,keyTitleW-6);
    const height=Math.max(9,Math.max(codeLines.length,titleLines.length)*4.2+4.5);
    if(y+height>H-14){d.addPage();drawPageHeader();y=subtitle?59:53;}
    if(index%2===0)d.setFillColor(247,250,253).rect(m,y,W-2*m,height,'F');
    d.setDrawColor(177,196,218).rect(m,y,W-2*m,height,'S');d.line(m+keyCodeW,y,m+keyCodeW,y+height);
    d.setFont('helvetica','bold').setFontSize(8).setTextColor(8,82,112).text(codeLines,m+3,y+5.5);
    d.setFont('helvetica','normal').setFontSize(8).setTextColor(30,48,70).text(titleLines,m+keyCodeW+3,y+5.5);y+=height;
   });
  }else footerLines.forEach(line=>{
   const wrapped=d.splitTextToSize(String(line),W-2*m-4);
   const height=Math.max(4,wrapped.length*3.8+2);
   if(y+height>H-14){d.addPage();drawPageHeader();y=subtitle?59:53;}
   d.setFont('helvetica','normal').setFontSize(7).setTextColor(30,48,70).text(wrapped,m+2,y+3);y+=height;
  });
 }
 d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(96,120,142).text('Official document generated by Navstar Digital Hub · HOME OF TECHNOCRATS',m,H-7);
 await applyNavstarRubberStamp(d as unknown as Parameters<typeof applyNavstarRubberStamp>[0],await fetchStampDesign('general'));
 await d.save(filename);
}


/** Live course catalogue booklet with matching course photographs and a compact two-column A4 layout. */
type BookletCourse = {id:string;title:string;description:string;category?:string;duration?:string;price?:number;image?:string;level?:string;tutorName?:string;requirements?:string};
type CourseLearningPlan = {focus:string;modules:Array<{title:string;topics:string;outcome:string}>;project:string;skills:string[]};
const COURSE_LEARNING_PLANS:Record<string,CourseLearningPlan> = {
 'computer-programming':{focus:'Programming foundations, computational thinking and practical problem solving.',modules:[
 {title:'1. Digital foundations & problem solving',topics:'Computer systems, files and folders, safe computer use, algorithms, flowcharts and breaking problems into steps.',outcome:'Explain basic computer operations and represent a simple solution using an algorithm or flowchart.'},
 {title:'2. Programming concepts & syntax',topics:'Program structure, variables, data types, operators, input/output, comments and debugging fundamentals.',outcome:'Write, run and explain small programs using correct syntax and meaningful variable names.'},
 {title:'3. Control structures & reusable logic',topics:'Conditions, comparisons, loops, functions, parameters and basic testing.',outcome:'Build a program that makes decisions, repeats tasks and organises logic into reusable functions.'},
 {title:'4. Data handling & practical application',topics:'Lists or arrays, simple records, validation, error handling and project planning.',outcome:'Create and demonstrate a small working program, test it and explain how it solves a defined problem.'}
 ],project:'Develop a small practical program such as a learner marks calculator, simple records tool or another trainer-approved task.',skills:['Computational thinking','Writing and testing code','Debugging','Problem solving','Project presentation']},
 'advanced-programming':{focus:'Structured software development, data management and more complex programming solutions.',modules:[
 {title:'1. Programming review & software design',topics:'Review of core syntax, modular design, problem decomposition, pseudocode and structured program planning.',outcome:'Translate a user requirement into a clear program design with logical components.'},
 {title:'2. Data structures & algorithms',topics:'Collections, records, searching, sorting concepts, iteration and selecting suitable data structures.',outcome:'Select and use suitable data structures to organise and process information.'},
 {title:'3. Databases & application logic',topics:'Relational data concepts, tables, keys, CRUD operations, validation and application-to-data workflows.',outcome:'Design a simple data model and build application logic that stores and retrieves records.'},
 {title:'4. Automation, testing & deployment concepts',topics:'Scripting, reusable modules, debugging, test cases, documentation and responsible release practices.',outcome:'Build, test, document and present a more complete application or automation workflow.'}
 ],project:'Build a trainer-approved records or workflow application with data storage, validation and documented tests.',skills:['Software design','Data structures','Database fundamentals','Automation','Testing and documentation']},
 'web-design':{focus:'Planning and creating accessible, responsive and professional websites.',modules:[
 {title:'1. Web concepts & page planning',topics:'How the web works, domains and hosting concepts, audience research, site maps, wireframes and content planning.',outcome:'Plan a small website with a clear audience, page structure and content outline.'},
 {title:'2. HTML page structure',topics:'Semantic HTML, headings, paragraphs, links, images, lists, tables, forms and accessible markup.',outcome:'Create well-structured web pages using meaningful HTML elements.'},
 {title:'3. Visual design & responsive layouts',topics:'Colour, typography, spacing, image optimisation, CSS foundations and layouts for different screen sizes.',outcome:'Apply consistent visual styles and produce a layout that adapts to mobile and desktop screens.'},
 {title:'4. Publishing & website quality',topics:'Navigation, usability checks, basic search visibility, accessibility checks, testing and publishing workflow.',outcome:'Present a tested multi-page website and explain how it can be maintained and improved.'}
 ],project:'Design and publish a responsive multi-page website for a small organisation, service or portfolio.',skills:['Website planning','HTML and CSS awareness','Responsive design','Visual communication','Website testing']},
 'graphic-design':{focus:'Visual communication, brand identity and production of digital and print-ready designs.',modules:[
 {title:'1. Design principles & visual thinking',topics:'Audience, purpose, balance, contrast, alignment, hierarchy, colour theory and typography.',outcome:'Analyse a design brief and create a visual direction that communicates its message.'},
 {title:'2. Layout, images & design tools',topics:'Working with layers, shapes, text, image placement, cropping, resolution and common design-tool workflows.',outcome:'Create organised layouts and prepare images and text for a defined design task.'},
 {title:'3. Branding & promotional materials',topics:'Logo use, brand consistency, posters, flyers, social media graphics, business cards and campaign assets.',outcome:'Produce a consistent set of branded promotional materials for a sample client or project.'},
 {title:'4. Export, review & portfolio',topics:'Print dimensions, colour and file formats, quality checks, revisions, file organisation and presentation.',outcome:'Export suitable digital and print-ready artwork and present a small design portfolio.'}
 ],project:'Create a coordinated mini brand pack containing a poster, social media artwork and business stationery concept.',skills:['Visual hierarchy','Typography and colour','Layout design','Brand consistency','Export and presentation']},
 'robotics-automation':{focus:'Introduction to robotics, sensors, control systems and automated problem solving.',modules:[
 {title:'1. Robotics & automation foundations',topics:'What robots do, components of a robotic system, inputs and outputs, actuators, controllers and safety.',outcome:'Identify major robotics components and describe how they work together.'},
 {title:'2. Sensors, circuits & outputs',topics:'Sensor concepts, simple circuits, digital inputs, motors, LEDs and safe practical connections.',outcome:'Explain how a sensor can provide input and how a controller can trigger an output.'},
 {title:'3. Programming & control logic',topics:'Sequences, conditions, loops, event-based logic and introductory control of devices.',outcome:'Create a basic control sequence for a simple automated task.'},
 {title:'4. Build, test & improve a prototype',topics:'Prototype planning, assembly, testing, fault finding, iteration and demonstration.',outcome:'Demonstrate a simple trainer-approved robotics or automation prototype and explain its operation.'}
 ],project:'Build and demonstrate a simple sensor-controlled or task-automation prototype using available training equipment.',skills:['Systems thinking','Sensor and actuator concepts','Control logic','Safe practical work','Prototype testing']},
 'video-editing':{focus:'Planning, editing and exporting clear digital video content.',modules:[
 {title:'1. Video production & story planning',topics:'Audience, purpose, shot types, storyboards, basic production planning, file formats and media organisation.',outcome:'Prepare a short video concept and organise the media needed to produce it.'},
 {title:'2. Editing workflow & timeline',topics:'Importing footage, timeline editing, trimming, sequencing, transitions, titles and audio placement.',outcome:'Assemble a coherent video sequence using an editing timeline.'},
 {title:'3. Sound, colour & visual polish',topics:'Audio levels, voice-over, music use, basic colour correction, captions and visual consistency.',outcome:'Improve the clarity and presentation of a video using appropriate sound and visual adjustments.'},
 {title:'4. Export & publishing',topics:'Aspect ratios, resolution, compression, export settings, review, file naming and responsible publishing.',outcome:'Export a finished video in a suitable format and explain the choices made.'}
 ],project:'Produce a short promotional, educational or storytelling video from planning through final export.',skills:['Storyboarding','Timeline editing','Audio handling','Visual finishing','Video export']},
 'html-css':{focus:'Building web pages with HTML5 and CSS, from structure to responsive layouts.',modules:[
 {title:'1. HTML5 structure & semantic elements',topics:'Document structure, headings, paragraphs, links, images, lists, tables, forms and semantic page regions.',outcome:'Build a valid multi-section HTML page with accessible, meaningful structure.'},
 {title:'2. CSS styling & visual systems',topics:'Selectors, cascade, inheritance, box model, colours, typography, spacing, borders and reusable classes.',outcome:'Style a page consistently and explain how CSS rules affect its appearance.'},
 {title:'3. Layouts & responsive design',topics:'Flexbox, CSS Grid, media queries, fluid sizing, mobile-first design and responsive navigation.',outcome:'Create a layout that adapts cleanly to phone, tablet and desktop widths.'},
 {title:'4. Forms, testing & website project',topics:'Form controls, validation concepts, browser developer tools, accessibility checks, debugging and project organisation.',outcome:'Complete and present a responsive website project with tested pages and forms.'}
 ],project:'Create a responsive multi-page website using HTML5 and CSS, with navigation, content sections and a contact form layout.',skills:['HTML5','CSS styling','Flexbox and Grid','Responsive design','Debugging']},
 'computer-maintenance':{focus:'Computer hardware and software care, safe troubleshooting and routine maintenance.',modules:[
 {title:'1. Computer hardware & operating systems',topics:'System units, processors, memory, storage, peripherals, operating system roles and safe handling.',outcome:'Identify common computer components and explain their basic functions.'},
 {title:'2. Preventive maintenance & safety',topics:'Cleaning practices, updates, backups, antivirus awareness, power safety and responsible equipment handling.',outcome:'Carry out a basic preventive maintenance checklist safely.'},
 {title:'3. Fault diagnosis & troubleshooting',topics:'Recognising symptoms, gathering information, checking connections, startup issues, software faults and diagnostic steps.',outcome:'Follow a logical troubleshooting process and record findings before attempting a repair.'},
 {title:'4. Support, repair decisions & documentation',topics:'Basic replacement considerations, user support, service records, escalation, data protection and maintenance reporting.',outcome:'Document a support case and identify when a fault should be referred to a qualified technician.'}
 ],project:'Complete a supervised computer inspection and troubleshooting report using a safe, trainer-approved scenario.',skills:['Hardware awareness','Preventive care','Fault diagnosis','Safe working','Technical reporting']},
 'integrated-digital-services':{focus:'Practical digital literacy and responsible delivery of common online and cyber services.',modules:[
 {title:'1. Digital literacy & online safety',topics:'Devices, accounts, passwords, privacy, safe browsing, digital identity and responsible technology use.',outcome:'Use common digital tools safely and explain basic privacy and security practices.'},
 {title:'2. Online platforms & e-services',topics:'Navigating online portals, digital forms, document preparation, uploads, downloads and status tracking.',outcome:'Complete a guided online service workflow accurately and organise the resulting records.'},
 {title:'3. Cyber operations & customer service',topics:'Document handling, printing and scanning workflows, customer communication, service quality and confidentiality.',outcome:'Handle a simulated customer request professionally while protecting personal information.'},
 {title:'4. Service delivery & records',topics:'Workflow checklists, transaction records, file organisation, basic troubleshooting and service review.',outcome:'Demonstrate an end-to-end digital service task and maintain a clear service record.'}
 ],project:'Complete a supervised digital-service case from customer request to document delivery and record keeping.',skills:['Digital literacy','Online service navigation','Customer care','Document workflows','Data privacy']},
 'python-programming':{focus:'Python programming fundamentals, problem solving and small practical applications.',modules:[
 {title:'1. Python setup & core syntax',topics:'Python environment, scripts, indentation, variables, data types, operators, input and output.',outcome:'Write and run a simple Python script that accepts input and produces a result.'},
 {title:'2. Decisions, loops & functions',topics:'Boolean logic, if/elif/else, for and while loops, functions, parameters and return values.',outcome:'Use decisions, repetition and functions to organise a working program.'},
 {title:'3. Collections, files & errors',topics:'Lists, tuples, dictionaries, strings, file handling concepts, exceptions and debugging.',outcome:'Store and process collections of data and handle common program errors.'},
 {title:'4. Practical Python project',topics:'Project planning, modular code, testing, documentation and presenting a small solution.',outcome:'Build, test and explain a Python application that solves a defined practical problem.'}
 ],project:'Develop a small Python application such as a marks analyser, simple inventory tool or file-based record utility.',skills:['Python syntax','Control flow','Functions','Data handling','Testing and debugging']}
};
function coursePlan(course:BookletCourse):CourseLearningPlan{return COURSE_LEARNING_PLANS[course.id]||{focus:course.description||'Practical learning in this programme.',modules:[
 {title:'1. Foundations & orientation',topics:'Core concepts, tools, terminology, safety and the practical context of the subject.',outcome:'Describe the main concepts and identify the tools used in the programme.'},
 {title:'2. Guided skills development',topics:'Trainer demonstrations, guided exercises, practice tasks and feedback.',outcome:'Complete guided exercises using the key techniques introduced.'},
 {title:'3. Applied practice',topics:'Practical scenarios, planning, problem solving, quality checks and improvement.',outcome:'Apply the skills to a practical task with appropriate guidance.'},
 {title:'4. Project & review',topics:'Project preparation, execution, review, documentation and presentation.',outcome:'Present a completed practical task and reflect on the skills developed.'}
 ],project:'Complete a practical trainer-approved project that demonstrates the main skills covered.',skills:['Subject knowledge','Practical application','Problem solving','Communication','Project presentation']};}
function bookletWrap(d:PdfDoc,value:string,x:number,y:number,width:number,size=8,color:[number,number,number]=[48,65,84],leading=4.1,maxLines=99):number{
 d.setFont('helvetica','normal').setFontSize(size).setTextColor(...color);const lines=d.splitTextToSize(value,width).slice(0,maxLines);if(lines.length)d.text(lines,x,y);return y+lines.length*leading;
}
export async function downloadNavstarCourseBookletPdf(courses:BookletCourse[],filename='Navstar-Detailed-Course-Prospectus.pdf'):Promise<void>{
 const C=await getPdf(),d=new C({orientation:'portrait',unit:'mm',format:'a4',compress:true}),W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),m=13,inner=W-2*m;
 const logo=await dataUrl('/Navstar_Official_Logo.jpg'),photos=await Promise.all(courses.map(c=>dataUrl(c.image)));
 const today=new Intl.DateTimeFormat('en-KE',{dateStyle:'long',timeZone:'Africa/Nairobi'}).format(new Date());
 const header=(section:string,page:number)=>{d.setFillColor(5,24,53).rect(0,0,W,27,'F');d.setFillColor(8,123,112).rect(0,27,W,1.1,'F');d.setFillColor(232,187,84).rect(0,28,W,1.1,'F');if(logo){try{d.addImage(logo,'JPEG',m,3.5,20,20);}catch{}}d.setFont('helvetica','bold').setFontSize(12).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+25,11);d.setFont('helvetica','bold').setFontSize(6.7).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+25,17);d.setFont('helvetica','normal').setFontSize(6).setTextColor(238,246,255).text('0797 688 576 · 0706 637 485 · navstardigitalhub@gmail.com · Bungoma, Kenya',m+25,23);d.setFont('helvetica','bold').setFontSize(8).setTextColor(8,93,91).text(section.toUpperCase(),m,37);d.setFont('helvetica','normal').setFontSize(6).setTextColor(105,119,135).text('PROSPECTUS EDITION · '+today.toUpperCase()+' · PAGE '+page,W-m,37,{align:'right'});};
 const footer=(page:number)=>{d.setDrawColor(218,228,240).line(m,H-12,W-m,H-12);d.setFont('helvetica','normal').setFontSize(6).setTextColor(100,116,139).text('NAVSTAR DIGITAL HUB · HOME OF TECHNOCRATS · navstardigitalhub.co.ke',m,H-7);d.setFont('helvetica','bold').setFontSize(6).setTextColor(8,123,95).text('PAGE '+page,W-m,H-7,{align:'right'});};
 // Premium cover: deliberately clean, no approval stamp or rubber stamp.
 d.setFillColor(5,24,53).rect(0,0,W,H,'F');d.setFillColor(8,123,112).rect(0,H-49,W,49,'F');d.setFillColor(232,187,84).rect(0,0,4,H,'F');d.setFillColor(20,55,91).ellipse(W-17,40,60,60,'F');d.setFillColor(13,89,91).ellipse(W+2,70,48,48,'F');
 if(logo){try{d.addImage(logo,'JPEG',m+4,13,42,42);}catch{}}
 d.setFont('helvetica','bold').setFontSize(17).setTextColor(255,255,255).text('NAVSTAR DIGITAL HUB',m+52,29);d.setFont('helvetica','bold').setFontSize(8.5).setTextColor(255,221,131).text('HOME OF TECHNOCRATS',m+52,37);
 d.setFont('helvetica','bold').setFontSize(25).setTextColor(255,255,255).text('COURSE',m+9,82);d.setFont('helvetica','bold').setFontSize(25).setTextColor(255,221,131).text('PROSPECTUS',m+9,95);
 bookletWrap(d,'A detailed guide to programmes, learning modules, practical work, expected outcomes, published fees and enrolment.',m+10,107,W-2*m-20,10,[226,239,248],5.2,4);
 const cover=photos.find(Boolean);if(cover){try{d.addImage(cover,cover.startsWith('data:image/png')?'PNG':'JPEG',m+9,133,inner-18,83);}catch{}}else{d.setFillColor(10,66,94).roundedRect(m+9,133,inner-18,83,4,4,'F');}
 d.setFillColor(255,255,255).roundedRect(m+9,225,inner-18,49,4,4,'F');d.setFont('helvetica','bold').setFontSize(12).setTextColor(5,24,53).text(String(courses.length)+' PROGRAMMES IN THIS EDITION',m+17,240);bookletWrap(d,'Course overviews · Suggested module pathways · Learning outcomes · Practical projects · Fee information · Tutor allocation guidance',m+17,250,inner-34,7,[57,75,96],3.8,3);
 d.setFont('helvetica','bold').setFontSize(8).setTextColor(255,255,255).text('LEARN  ·  CREATE  ·  INNOVATE  ·  GROW',m+9,H-28);d.setFont('helvetica','normal').setFontSize(7).setTextColor(230,244,248).text('navstardigitalhub.co.ke  |  navstardigitalhub@gmail.com',m+9,H-19);d.setFont('helvetica','bold').setFontSize(6.5).setTextColor(255,221,131).text('GENERATED BY NAVSTAR SYSTEMS',W-m,H-8,{align:'right'});
 let page=1;
 // Contents page.
 d.addPage();page++;header('Prospectus contents',page);let y=51;d.setFont('helvetica','bold').setFontSize(15).setTextColor(5,24,53).text('Explore the programmes',m,y);y+=12;
 bookletWrap(d,'Each programme section includes a course overview, suggested learning modules, expected learning outcomes, a practical project, skills developed, duration, published fee and tutor allocation information.',m,y,inner,8,[63,78,96],4.5,5);y+=31;
 courses.forEach((course,index)=>{d.setFillColor(index%2?248:239,index%2?251:246,index%2?253:250).roundedRect(m,y-4,inner,13,2,2,'F');d.setFont('helvetica','bold').setFontSize(8).setTextColor(11,67,135).text(String(index+1).padStart(2,'0'),m+4,y+4);d.setFont('helvetica','bold').setFontSize(8).setTextColor(20,39,62).text(String(course.title||'Programme').slice(0,70),m+17,y+4);d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(83,101,122).text([course.duration||'Duration TBC',Number(course.price)>0?'KSh '+Number(course.price).toLocaleString('en-KE',{maximumFractionDigits:2}):'Fee to be confirmed'].join('  ·  '),W-m-3,y+4,{align:'right'});y+=16;});
 bookletWrap(d,'Important: Module descriptions in this prospectus are suggested learning pathways prepared to explain the practical scope of each programme. The final teaching sequence, assessment plan and timetable are confirmed by the Academic Office.',m,Math.min(y+8,H-45),inner,7,[105,79,45],3.8,5);footer(page);
 // One dedicated, detailed page per course.
 for(let i=0;i<courses.length;i++){
  const course=courses[i],plan=coursePlan(course);d.addPage();page++;header('Programme details',page);
  let cy=49;d.setFont('helvetica','bold').setFontSize(16).setTextColor(5,24,53);const titleLines=d.splitTextToSize(course.title||'Programme',inner-55).slice(0,2);d.text(titleLines,m,cy);const titleHeight=titleLines.length*7;cy+=titleHeight+3;
  const photo=photos[i];if(photo){try{d.addImage(photo,photo.startsWith('data:image/png')?'PNG':'JPEG',W-m-48,48,48,39);}catch{}}
  const overview=course.description||plan.focus;cy=bookletWrap(d,overview,m,cy,inner-55,7.5,[55,70,88],4,5)+3;
  d.setFillColor(235,245,250).roundedRect(m,Math.max(cy,91),inner,17,2,2,'F');const metaY=Math.max(cy,91)+6;d.setFont('helvetica','bold').setFontSize(7).setTextColor(8,82,91).text('DURATION',m+4,metaY);d.setFont('helvetica','bold').setFontSize(8).setTextColor(5,24,53).text(course.duration||'To be confirmed',m+4,metaY+6);d.setFont('helvetica','bold').setFontSize(7).setTextColor(8,82,91).text('PUBLISHED COURSE FEE',m+65,metaY);d.setFont('helvetica','bold').setFontSize(9).setTextColor(5,24,53).text(Number(course.price)>0?'KSh '+Number(course.price).toLocaleString('en-KE',{maximumFractionDigits:2}):'To be confirmed',m+65,metaY+6);d.setFont('helvetica','bold').setFontSize(7).setTextColor(8,82,91).text('LEVEL',W-m-48,metaY);d.setFont('helvetica','bold').setFontSize(8).setTextColor(5,24,53).text(course.level||'See entry guidance',W-m-48,metaY+6);
  cy=Math.max(cy,91)+25;d.setFont('helvetica','bold').setFontSize(9).setTextColor(11,67,135).text('PROGRAMME FOCUS',m,cy);cy=bookletWrap(d,plan.focus,m,cy+5,inner,7.3,[55,70,88],3.9,3)+4;
  d.setFont('helvetica','bold').setFontSize(10).setTextColor(11,67,135).text('LEARNING MODULES & EXPECTED OUTCOMES',m,cy);cy+=7;
  for(const mod of plan.modules){
   const topics=d.splitTextToSize(mod.topics,inner-10),outcomes=d.splitTextToSize('Expected outcome: '+mod.outcome,inner-10);const blockH=7+topics.length*3.4+outcomes.length*3.4+5;
   if(cy+blockH>H-75){break;}
   d.setFillColor(246,249,252).setDrawColor(222,231,241).roundedRect(m,cy,inner,blockH,2,2,'FD');d.setFont('helvetica','bold').setFontSize(7.5).setTextColor(5,55,99).text(mod.title,m+4,cy+6);d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(55,70,90).text(topics,m+4,cy+12);const oy=cy+12+topics.length*3.4+2;d.setFont('helvetica','bold').setFontSize(6.3).setTextColor(8,105,78).text(outcomes,m+4,oy);cy+=blockH+3;
  }
  if(cy>H-72)cy=H-72;
  d.setFont('helvetica','bold').setFontSize(8).setTextColor(11,67,135).text('PRACTICAL PROJECT & SKILLS',m,cy);cy+=5;
  cy=bookletWrap(d,'Project: '+plan.project,m,cy,inner,6.8,[55,70,88],3.6,3)+2;
  cy=bookletWrap(d,'Skills developed: '+plan.skills.join(' · '),m,cy,inner,6.6,[8,82,91],3.5,2)+3;
  const panelY=Math.min(Math.max(cy, H-58),H-57);d.setFillColor(255,248,229).setDrawColor(232,187,84).roundedRect(m,panelY,inner,37,2,2,'FD');d.setFont('helvetica','bold').setFontSize(7.5).setTextColor(115,79,14).text('TUTOR & FEE GUIDANCE',m+4,panelY+6);
  const tutor=(course.tutorName||'').trim()||'Tutor allocation to be confirmed by the Navstar Academic Office.';bookletWrap(d,'Tutor: '+tutor,m+4,panelY+12,inner-8,6.4,[75,62,38],3.5,2);
  bookletWrap(d,'Fee note: The amount above is the current published catalogue fee where supplied. Any admission charges, instalment arrangements, learning materials or additional costs must be confirmed in writing by the Admissions/Finance Office before payment.',m+4,panelY+22,inner-8,5.8,[75,62,38],3.1,3);
  footer(page);
 }
 // Final page: clear next steps, contact channels and important fee/tutor notes.
 d.addPage();page++;header('Enrolment & contacts',page);d.setFont('helvetica','bold').setFontSize(19).setTextColor(5,24,53).text('YOUR NEXT STEP STARTS HERE',m,58);bookletWrap(d,'Turn your interest into practical digital skills. Contact Navstar Digital Hub to confirm the next intake, course availability, tutor allocation and the latest fee information.',m,69,inner,9,[55,70,88],4.8,5);
 const steps=[['01','Choose your programme','Review the course overview, duration, published fee and learning pathway in this prospectus.'],['02','Confirm the current details','Ask the Admissions Office to confirm intake dates, entry guidance, tutor allocation, learning mode and any applicable charges.'],['03','Apply through Navstar','Submit your application through the official website or visit the Hub for guided assistance.'],['04','Receive confirmation','Wait for official admission instructions and payment guidance. Keep your payment reference and receipt.']];
 let sy=101;for(const [n,t,desc] of steps){d.setFillColor(235,245,250).roundedRect(m,sy,inner,24,2,2,'F');d.setFont('helvetica','bold').setFontSize(10).setTextColor(8,123,112).text(n,m+5,sy+10);d.setFont('helvetica','bold').setFontSize(8).setTextColor(5,45,80).text(t,m+19,sy+8);bookletWrap(d,desc,m+19,sy+14,inner-24,6.3,[62,78,97],3.4,2);sy+=29;}
 d.setFillColor(5,24,53).roundedRect(m,sy+3,inner,59,3,3,'F');d.setFont('helvetica','bold').setFontSize(11).setTextColor(255,221,131).text('CONTACT NAVSTAR DIGITAL HUB',m+7,sy+14);d.setFont('helvetica','bold').setFontSize(8).setTextColor(255,255,255).text('Call / WhatsApp',m+7,sy+24);d.setFont('helvetica','normal').setFontSize(8).setTextColor(235,245,255).text('0797 688 576  |  0706 637 485',m+7,sy+31);d.setFont('helvetica','bold').setFontSize(8).setTextColor(255,255,255).text('Email & Website',m+7,sy+41);d.setFont('helvetica','normal').setFontSize(7.5).setTextColor(235,245,255).text('navstardigitalhub@gmail.com  |  navstardigitalhub.co.ke',m+7,sy+48);d.setFont('helvetica','normal').setFontSize(6.5).setTextColor(255,221,131).text('P.O. BOX 546-50200, BUNGOMA (K), KENYA',m+7,sy+56);
 d.setFont('helvetica','bold').setFontSize(8).setTextColor(8,123,95).text('NAVSTAR DIGITAL HUB — HOME OF TECHNOCRATS',W/2,H-19,{align:'center'});d.setFont('helvetica','normal').setFontSize(6).setTextColor(100,116,139).text('This prospectus is an information guide. Confirm current official programme and financial details before enrolment.',W/2,H-13,{align:'center'});footer(page);
 // No rubber stamp is applied to any page in this prospectus.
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
