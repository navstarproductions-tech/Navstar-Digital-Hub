import { fetchStampDesign } from '@/lib/rubberStamp';
type Report={report_card_no?:string;period_label?:string;status?:string;public_token?:string|null;snapshot_json?:string|object;snapshot?:any;issued_at?:string;student_name?:string;course_title?:string};
type Options={adminCopy?:boolean;documentType?:'report-card'|'transcript'};
const txt=(v:any)=>String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' ').trim();
const pdfText=(v:any)=>txt(v).replace(/([\\()])/g,'\\$1');
const n=(v:any)=>Number.isFinite(Number(v))?Number(v):0;
async function loadLogoJpeg(configuredUrl?:string|null):Promise<{hex:string;width:number;height:number}|null>{
 try{
  const source=String(configuredUrl||'').trim()||'/Navstar_Official_Logo.jpg';
  const response=await fetch(source,{cache:'force-cache',mode:'cors'});
  if(!response.ok)return null;
  const bitmap=await createImageBitmap(await response.blob());
  const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  ctx.drawImage(bitmap,0,0);bitmap.close();
  const data=canvas.toDataURL('image/jpeg',0.96).split(',')[1];
  const raw=atob(data);let hex='';for(let i=0;i<raw.length;i++)hex+=raw.charCodeAt(i).toString(16).padStart(2,'0');
  return {hex,width:canvas.width,height:canvas.height};
 }catch{return null;}
}
async function loadQrJpeg(token?:string|null):Promise<{hex:string;width:number;height:number}|null>{
 if(!token)return null;
 try{
  const target=window.location.origin+'/verify-result/'+encodeURIComponent(token);
  const response=await fetch('https://api.qrserver.com/v1/create-qr-code/?size=240x240&format=png&data='+encodeURIComponent(target),{mode:'cors',cache:'no-store'});
  if(!response.ok)return null;
  const bitmap=await createImageBitmap(await response.blob());
  const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0);bitmap.close();
  const data=canvas.toDataURL('image/jpeg',0.98).split(',')[1],raw=atob(data);let hex='';
  for(let i=0;i<raw.length;i++)hex+=raw.charCodeAt(i).toString(16).padStart(2,'0');
  return {hex,width:canvas.width,height:canvas.height};
 }catch{return null;}
}
async function loadPassportJpeg(url?:string|null):Promise<{hex:string;width:number;height:number}|null>{
 if(!url)return null;
 try{
  const response=await fetch(url,{mode:'cors',cache:'no-store'});if(!response.ok)return null;
  const bitmap=await createImageBitmap(await response.blob());
  const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
  const ctx=canvas.getContext('2d');if(!ctx)return null;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0);bitmap.close();
  const data=canvas.toDataURL('image/jpeg',0.94).split(',')[1],raw=atob(data);let hex='';
  for(let i=0;i<raw.length;i++)hex+=raw.charCodeAt(i).toString(16).padStart(2,'0');
  return {hex,width:canvas.width,height:canvas.height};
 }catch{return null;}
}
async function pdfBlob(report:Report,options:Options,stamp:any={}){
 let snap:any={};try{const raw=report.snapshot_json??report.snapshot;snap=typeof raw==='string'?JSON.parse(raw):raw||{};}catch{}
 const student=snap.student||{},course=snap.course||{},modules=Array.isArray(snap.modules)?snap.modules:[],savedResults=Array.isArray(snap.results)?snap.results:[],results=savedResults.length?savedResults:modules.map((m:any)=>({...m,cat_score:null,practical_score:null,exam_score:null,total_points:null,max_points:null,percentage:null,grade:'MM',remarks:'No published marks recorded',result_status:'incomplete'})),summary=snap.summary||{},attendance=snap.attendance||{},transcript=options.documentType==='transcript',adminCopy=options.adminCopy===true,name=txt(student.name||report.student_name||'Student'),ref=txt(report.report_card_no||'LIVE');
 const pages:string[][]=[];let lines:string[]=[];let y=0;
 const text=(s:string,x:number,yy:number,size=8,bold=false,color='0.12 0.20 0.31')=>lines.push('BT /'+(bold?'B':'R')+' '+size+' Tf '+color+' rg '+x.toFixed(2)+' '+yy.toFixed(2)+' Td ('+pdfText(s)+') Tj ET');
 const centered=(s:string,cx:number,yy:number,size=8,bold=false,color='0.12 0.20 0.31')=>{const value=txt(s),approx=value.length*size*(bold?.53:.48);text(value,cx-approx/2,yy,size,bold,color);};
 const fill=(x:number,yy:number,w:number,h:number,c:string)=>lines.push(c+' rg '+x+' '+yy+' '+w+' '+h+' re f');
 const stroke=(x:number,yy:number,w:number,h:number,c='0.62 0.69 0.77',lw=.55)=>lines.push(c+' RG '+lw+' w '+x+' '+yy+' '+w+' '+h+' re S');
 const line=(x1:number,yy1:number,x2:number,yy2:number,c='0.62 0.69 0.77',lw=.45)=>lines.push(c+' RG '+lw+' w '+x1+' '+yy1+' m '+x2+' '+yy2+' l S');
 const fitText=(s:any,x:number,yy:number,w:number,size=7,bold=false,color='0.12 0.20 0.31')=>{const v=txt(s)||'—',max=Math.max(4,Math.floor(w/(size*.48))),short=v.length>max?v.slice(0,Math.max(1,max-1))+'…':v;text(short,x,yy,size,bold,color);};
 const logoSetting=snap.reportCardSettings?.logoUrl||snap.reportCardSettings?.logo_url||snap.settings?.logoUrl||snap.settings?.logo_url;
 const generated=new Date(report.issued_at||Date.now()).toLocaleString('en-GB',{day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Africa/Nairobi'});
 const start=(internal=false)=>{lines=[];if(internal)fill(0,0,612,792,'1 1 1');};
 const footer=()=>{fill(0,0,612,28,'0.10 0.22 0.38');text('NAVSTAR DIGITAL HUB  |  OFFICIAL ACADEMIC RECORD',36,17,7,true,'1 1 1');text('Reference: '+ref+'  ·  Verify authenticity using the QR code above or navstardigitalhub.co.ke',36,7,5.8,false,'1 1 1');};
 start();
 // Centred letterhead with safe margins around a wider logo and a square QR code.
 fill(0,690,612,102,'0.10 0.22 0.38');fill(0,688,612,2,'0.83 0.65 0.22');
 centered('NAVSTAR DIGITAL HUB',306,766,16,true,'1 1 1');
 centered('P.O. BOX 546-50200 BUNGOMA (K)',306,749,9,true,'1 1 1');
 centered('Tel: +254 (0) 797 688 576  |  +254 (0) 706 637 485',306,733,8,false,'1 1 1');
 centered('navstardigitalhub@gmail.com  |  Home of Technocrats',306,718,7.8,false,'1 1 1');
 const title=transcript?'ACADEMIC TRANSCRIPT':'ACADEMIC REPORT FORM';
 fill(36,657,540,23,'0.10 0.22 0.38');stroke(36,657,540,23,'0.83 0.65 0.22',.8);
 centered(title,306,665,12,true,'1 1 1');
 text((transcript?'Transcript No: ':'Report Card No: ')+ref,36,644,7.4,true);
 text('Generated: '+generated,576,644,7.0,false,'0.25 0.31 0.39');
 // Four-column particulars table with two label/value pairs and a dedicated passport-photo cell.
 const info=[['Student Name',name],['Reg. / Adm No',student.admissionNumber||student.admission_number||'—'],['Course / Programme',course.title||report.course_title||'—'],['Student ID',student.studentId||student.student_id||student.id||'—'],['Intake / Term',student.intake||report.period_label||'—'],['National ID',student.nationalId||student.national_id||student.id_number||'—'],['Gender',student.gender||'—'],['Date of Birth',student.dateOfBirth||student.date_of_birth||student.dob||'—']];
 const tx=36,tableTop=628,tableW=420,headH=15,rowH=16,cols=[66,144,66,144],xpos=[36,102,246,312,456],photoX=466,photoW=110,photoH=79,photoY=549;
 fill(tx,tableTop-headH,tableW,headH,'0.10 0.22 0.38');stroke(tx,tableTop-headH-4*rowH,tableW,headH+4*rowH);
 ['PARTICULAR','DETAILS','PARTICULAR','DETAILS'].forEach((v,i)=>fitText(v,xpos[i]+4,tableTop-10,cols[i]-8,6.2,true,'1 1 1'));
 for(let i=0;i<5;i++)line(xpos[i],tableTop-headH-4*rowH,xpos[i],tableTop,'0.62 0.69 0.77',.5);
 for(let r=0;r<4;r++){
  const yy=tableTop-headH-(r+1)*rowH;
  for(let pair=0;pair<2;pair++){
   const idx=r*2+pair,labelX=pair===0?36:246,valueX=pair===0?102:312,labelW=66,valueW=144;
   fill(labelX,yy,labelW,rowH,r%2?'0.91 0.94 0.97':'0.86 0.90 0.94');fill(valueX,yy,valueW,rowH,r%2?'1 1 1':'0.98 0.99 1');
   stroke(labelX,yy,labelW+valueW,rowH,'0.62 0.69 0.77',.45);line(valueX,yy,valueX,yy+rowH,'0.62 0.69 0.77',.45);
   fitText(info[idx][0],labelX+4,yy+5.5,labelW-8,6.1,true,'0.10 0.22 0.36');
   fitText(info[idx][1],valueX+4,yy+5.5,valueW-8,6.5,false);
  }
 }
 // Passport frame is kept clear of the particulars table and never stretches the image.
 fill(photoX,photoY,photoW,photoH,'1 1 1');stroke(photoX,photoY,photoW,photoH,'0.34 0.44 0.56',1);
 stroke(photoX+3,photoY+3,photoW-6,photoH-6,'0.72 0.78 0.84',.5);
 text('PASSPORT PHOTO',photoX+photoW/2,photoY+photoH-11,6.2,true,'0.28 0.36 0.46');
 y=photoY-17;
 // Results table: merged centred heading, larger readable rows, complete grid, one TOTAL column only.
 const left=36,fullW=540,titleH=16,colH=17;
 fill(left,y-titleH,fullW,titleH,'0.10 0.22 0.38');stroke(left,y-titleH,fullW,titleH,'0.83 0.65 0.22',.65);
 centered(transcript?'ACADEMIC HISTORY — GRADES':'ACADEMIC PERFORMANCE — UNIT MARKS',306,y-11,8.2,true,'1 1 1');
 y-=titleH;
 const widths=transcript?[26,70,344,100]:[24,52,154,44,48,48,48,42,80];
 const headers=transcript?['#','CODE','MODULE / UNIT','GRADE']:['#','CODE','MODULE / UNIT','CAT','PRAC','FINAL','TOTAL','GRADE','REMARKS'];
 const starts:number[]=[];let xx=left;widths.forEach(w=>{starts.push(xx);xx+=w;});
 const drawCell=(x:number,yy:number,w:number,h:number,value:any,head=false,bold=false,size=6.4)=>{
  fill(x,yy,w,h,head?'0.88 0.92 0.96':'1 1 1');stroke(x,yy,w,h,'0.55 0.63 0.72',.48);
  fitText(value,x+3,yy+h/2-2,w-6,size,head||bold,head?'0.10 0.22 0.38':'0.12 0.20 0.31');
 };
 for(let j=0;j<headers.length;j++)drawCell(starts[j],y-colH,widths[j],colH,headers[j],true,true,6.2);
 y-=colH;
 const rowSpace=232,bodyRowH=Math.max(7.2,Math.min(12.5,rowSpace/Math.max(1,results.length)));
 const rowFont=results.length>24?5.4:results.length>17?5.8:6.3;
 const rowData=results.length?results:[{title:'No module records returned',grade:'—'}];
 rowData.forEach((r:any,i:number)=>{
  const yy=y-bodyRowH, pct=r.percentage!=null?n(r.percentage):r.max_points?n(r.total_points)/n(r.max_points)*100:null;
  const vals=transcript?[String(i+1),r.code||r.module_code||'—',r.title||r.module_name||'Module',r.grade||'I']:[String(i+1),r.code||r.module_code||'—',r.title||r.module_name||r.module_title||'Module',r.cat_score==null?'MM':n(r.cat_score).toFixed(1),r.practical_score==null?'MM':n(r.practical_score).toFixed(1),r.exam_score==null?'MM':n(r.exam_score).toFixed(1),r.total_points==null?'—':n(r.total_points).toFixed(1),r.grade||'I',r.remarks||'—'];
  vals.forEach((v,j)=>drawCell(starts[j],yy,widths[j],bodyRowH,v,false,j===0||j===7,rowFont));
  y=yy;
 });
 const overallGrade=txt(summary.overallGrade||summary.grade||'I'),classification=txt(summary.classification||'Incomplete'),incomplete=overallGrade.toUpperCase()==='I'||classification.toLowerCase()==='incomplete'||results.some((r:any)=>['I','MM'].includes(String(r.grade||'').toUpperCase())||r.result_status==='incomplete');
 if(!transcript){
 // Side-by-side summary and grading tables immediately follow the results.
 const bands=(Array.isArray(snap.grading)?snap.grading:[]).filter((g:any)=>g&&String(g.grade||'').toUpperCase()!=='I'&&Number.isFinite(Number(g.min))&&Number.isFinite(Number(g.max))&&Number(g.min)>=0&&Number(g.max)<=100&&Number(g.max)>=Number(g.min)).sort((a:any,b:any)=>Number(b.max)-Number(a.max));
 const gradeRows=bands.length?bands:[{grade:'A',classification:'Distinction',min:80,max:100},{grade:'B+',classification:'Credit (High)',min:70,max:79},{grade:'B',classification:'Credit (Low)',min:60,max:69},{grade:'C',classification:'Pass',min:50,max:59},{grade:'D',classification:'Referral',min:40,max:49},{grade:'F',classification:'Fail',min:0,max:39}];
 y-=11;const summaryTop=y,summaryX=36,summaryW=238,gradeX=282,gradeW=294,head=15,sRow=11.8;
 fill(summaryX,summaryTop-head,summaryW,head,'0.10 0.22 0.38');stroke(summaryX,summaryTop-head,summaryW,head);centered('ACADEMIC SUMMARY',summaryX+summaryW/2,summaryTop-10,7.2,true,'1 1 1');
 fill(gradeX,summaryTop-head,gradeW,head,'0.10 0.22 0.38');stroke(gradeX,summaryTop-head,gradeW,head);centered('GRADING SYSTEM',gradeX+gradeW/2,summaryTop-10,7.2,true,'1 1 1');
 const summaryRows=[['Mean Score',summary.mean==null?'—':n(summary.mean).toFixed(1)],['Overall %',summary.overallPercentage==null?(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'):n(summary.overallPercentage).toFixed(1)+'%'],['Overall Grade',overallGrade],['Classification',classification],['Attendance',attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%'],['Fee Paid','KES '+n(summary.paid).toLocaleString('en-KE')],['Balance','KES '+n(summary.balance).toLocaleString('en-KE')]];
 summaryRows.forEach((r,i)=>{const yy=summaryTop-head-(i+1)*sRow;drawCell(summaryX,yy,112,sRow,r[0],false,true,6.1);drawCell(summaryX+112,yy,summaryW-112,sRow,r[1],false,false,6.1);});
 const gradeHeaderY=summaryTop-head-13;
 drawCell(gradeX,gradeHeaderY,43,13,'GRADE',true,true,5.9);drawCell(gradeX+43,gradeHeaderY,174,13,'CLASSIFICATION',true,true,5.9);drawCell(gradeX+217,gradeHeaderY,gradeW-217,13,'RANGE',true,true,5.9);
 const gRow=gradeRows.length>7?10.5:11.8;
 gradeRows.forEach((g:any,i:number)=>{const yy=gradeHeaderY-(i+1)*gRow;drawCell(gradeX,yy,43,gRow,g.grade,false,true,6.0);drawCell(gradeX+43,yy,174,gRow,g.classification||g.remarks||'',false,false,6.0);drawCell(gradeX+217,yy,gradeW-217,gRow,Number(g.min)+'–'+Number(g.max)+'%',false,false,6.0);});
 const summaryBottom=Math.min(summaryTop-head-summaryRows.length*sRow,gradeHeaderY-gradeRows.length*gRow);
 y=summaryBottom-10;
 if(incomplete){fill(36,y-12,540,13,'1 0.93 0.91');stroke(36,y-12,540,13,'0.78 0.16 0.12',.55);text('INCOMPLETE (I) — Outstanding assessment marks remain.',43,y-8,6.6,true,'0.68 0.08 0.08');y-=18;}
 // Comments stay on the left; the office stamp occupies its own reserved space on the right.
 const commentsTop=y-1,commentX=36,commentW=354,commentH=24;
 const comment=(label:string,value:string,top:number)=>{
  fill(commentX,top-commentH,commentW,commentH,'0.98 0.99 1');stroke(commentX,top-commentH,commentW,commentH,'0.62 0.69 0.77',.5);
  fill(commentX,top-10,commentW,10,'0.10 0.22 0.38');centered(label,commentX+commentW/2,top-7,6.1,true,'1 1 1');
  const v=txt(value||'No comment recorded.'),max=112,short=v.length>max?v.slice(0,max-1)+'…':v;text(short,commentX+6,top-19,5.7,false);
 };
 comment('TUTOR COMMENT',snap.tutorComment||snap.systemComments?.tutor||'No tutor comment recorded.',commentsTop);
 comment('PRINCIPAL COMMENT',snap.principalComment||snap.systemComments?.principal||'No principal comment recorded.',commentsTop-commentH-4);
 }
 // Authenticity statement is part of the printed footer; the QR links to the public record check.
 text('Digitally issued by Navstar Digital Hub. Check this reference against the QR code and official online record.',36,34,5.8,false,'0.30 0.35 0.42');
 const stampSignature=await loadPassportJpeg(stamp.signature_url);
 const stampCommands:string[]=[];
 if(stamp.stampEnabled!==false){
  const rgb=(value:string)=>{let h=String(value||'').replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');return /^[0-9a-f]{6}$/i.test(h)?[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255):[0.12,0.23,0.54];};
  const main=rgb(stamp.stamp_color||({'Royal Blue':'#1e3a8a','Emerald Green':'#047857','Gold':'#b08a12','Brand Primary':'#1e3a8a'}[stamp.color_scheme]||'#1e3a8a'));
  const dateInk=rgb(stamp.date_color||'#dc2626'),ink=main.map(v=>v.toFixed(3)).join(' '),red=dateInk.map(v=>v.toFixed(3)).join(' ');
  const sw=Math.max(105,Math.min(175,(Number(stamp.stampWidthMm)||55)*2.8346)),sh=sw*.66,margin=Math.max(9,(Number(stamp.stampMarginMm)||8)*2.8346);
  // Reserve the lower-right seal area so it cannot cover the letterhead, tables or comments.
  const sx=612-margin-sw,sy=48;
  const sealText=(value:string,yy:number,size:number,color=ink)=>{const v=txt(value).toUpperCase(),fit=Math.min(size,(sw*.88)/Math.max(1,v.length*.52)),approx=v.length*fit*.52;stampCommands.push('BT /B '+fit.toFixed(2)+' Tf '+color+' rg '+(sx+sw/2-approx/2).toFixed(2)+' '+yy.toFixed(2)+' Td ('+pdfText(v)+') Tj ET');};
  stampCommands.push(ink+' RG 1.8 w');
  if(stamp.shape==='Oval'){const cx=sx+sw/2,cy=sy+sh/2,rx=sw/2,ry=sh/2,k=.55228475;stampCommands.push((cx-rx)+' '+cy+' m '+(cx-rx)+' '+(cy+k*ry)+' '+(cx-k*rx)+' '+(cy+ry)+' '+cx+' '+(cy+ry)+' c '+(cx+k*rx)+' '+(cy+ry)+' '+(cx+rx)+' '+(cy+k*ry)+' '+(cx+rx)+' '+cy+' c '+(cx+rx)+' '+(cy-k*ry)+' '+(cx+k*rx)+' '+(cy-ry)+' '+cx+' '+(cy-ry)+' c '+(cx-k*rx)+' '+(cy-ry)+' '+(cx-rx)+' '+(cy-k*ry)+' '+(cx-rx)+' '+cy+' c S');}
  else stampCommands.push(sx+' '+sy+' '+sw+' '+sh+' re S '+(sx+3)+' '+(sy+3)+' '+(sw-6)+' '+(sh-6)+' re S');
  const office=String(stamp.office_line||'OFFICE OF THE PRINCIPAL'),institution=String(stamp.institution_name||'NAVSTAR DIGITAL HUB'),address=String(stamp.address_line||'P.O BOX 546-50200, BUNGOMA (K)').split(',').map((v:string)=>v.trim()).filter(Boolean),dateLabel=new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'Africa/Nairobi'}).toUpperCase();
  sealText(office,sy+sh*.84,sw*.082);sealText(institution,sy+sh*.68,sw*.10);sealText(address[0]||'',sy+sh*.54,sw*.075);if(address.length>1)sealText(address.slice(1).join(', '),sy+sh*.42,sw*.065);sealText(dateLabel,sy+sh*.27,sw*.075,red);
  const sign=(String(stamp.sign_label||'SIGN').toUpperCase()+':'),signX=sx+sw*.10,signY=sy+sh*.11;
  stampCommands.push('BT /B '+(sw*.075).toFixed(2)+' Tf '+ink+' rg '+signX.toFixed(2)+' '+signY.toFixed(2)+' Td ('+pdfText(sign)+') Tj ET');
  stampCommands.push(ink+' RG 0.7 w '+(sx+sw*.43)+' '+(signY+2)+' m '+(sx+sw*.90)+' '+(signY+2)+' l S');
  if(stampSignature)stampCommands.push('q '+(sw*.43)+' 0 0 '+(sh*.16)+' '+(sx+sw*.43)+' '+(sy+sh*.035)+' cm /Signature Do Q');
 }
 footer();pages.push(lines);
 if(adminCopy){
  // Page two is a separate admin-only continuation: no letterhead, QR, logo, watermark or stamp.
  start(true);text('ADMIN COPY — INTERNAL USE ONLY (NOT ISSUED TO STUDENTS)',36,752,11,true,'0.65 0.08 0.08');
  text(name+' — '+txt(course.title||report.course_title||'Course'),36,726,12,true);
  text('Adm: '+txt(student.admissionNumber||student.admission_number||'—')+'  |  Ref: '+ref+'  |  Generated: '+generated,36,706,7.3);
  fill(36,692,540,1,'0.82 0.84 0.87');
  const kpis=[['Overall Percentage',summary.overallPercentage==null?(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'):n(summary.overallPercentage).toFixed(1)+'%'],['Overall Grade',overallGrade+' — '+classification],['Fee Balance (KES)',n(summary.balance).toLocaleString('en-KE')],['Attendance Rate',attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%']];
  kpis.forEach((item,i)=>{const x=36+(i%2)*276,yy=610-Math.floor(i/2)*72;fill(x,yy,264,58,i%2?'0.95 0.97 0.99':'0.96 0.97 0.98');stroke(x,yy,264,58);text(item[0],x+12,yy+39,7.2,true,'0.28 0.35 0.44');text(item[1],x+12,yy+15,12,true,'0.10 0.22 0.38');});
  y=452;
  const outstanding=results.filter((r:any)=>!r.grade||['I','MM'].includes(String(r.grade).toUpperCase())||r.result_status==='incomplete');
  const outstandingText=outstanding.map((r:any)=>txt(r.title||r.module_name||r.module_title||'Unit')+' ('+txt(r.grade||'I')+')').join(', ')||'None';
  const adminSection=(label:string,value:string,accent='0.10 0.22 0.38')=>{const clean=txt(value||'Not recorded.'),max=118,wrapped:string[]=[];for(let i=0;i<clean.length;i+=max)wrapped.push(clean.slice(i,i+max));const h=Math.max(45,29+wrapped.length*11),headH=17;fill(36,y-h,540,h,'0.99 0.99 1');stroke(36,y-h,540,h,'0.62 0.69 0.77',.55);fill(36,y-headH,540,headH,accent);centered(label,306,y-12,7.4,true,'1 1 1');wrapped.forEach((v,i)=>text(v,48,y-headH-13-i*11,7.1));y-=h+9;};
  adminSection('UNITS WITH OUTSTANDING MARKS',outstandingText,'0.68 0.08 0.08');
  const recommendation=snap.recommendation||('NOT RECOMMENDED FOR GRADUATION — Marks are not complete ('+outstanding.length+' incomplete units present). Overall '+(summary.overallPercentage==null?(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'):n(summary.overallPercentage).toFixed(1)+'%')+'. Units will be graded once the outstanding marks are entered.');
  adminSection('GRADUATION RECOMMENDATION',recommendation,'0.68 0.08 0.08');
  adminSection('TUTOR COMMENT',snap.tutorComment||snap.systemComments?.tutor||'Marks are not yet complete — full remarks will be appended once outstanding marks are entered.');
  adminSection('PRINCIPAL COMMENT',snap.principalComment||snap.systemComments?.principal||'Marks are not yet complete — the principal’s full comments will be appended once marks are complete.');
  text('This administrative page is for internal records only — it is not part of the student’s copy.',36,32,7,false,'0.42 0.42 0.42');pages.push(lines);
 }
 const objs:string[]=[],obj=(v:string)=>{objs.push(v);return objs.length;},catalog=obj(''),pageTree=obj(''),fontR=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>'),fontB=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>'),pageIds:number[]=[],contentIds:number[]=[];
 const logo=await loadLogoJpeg(logoSetting),qr=await loadQrJpeg(report.public_token),passport=await loadPassportJpeg(snap.student?.profilePhotoUrl),signature=stampSignature;
 let logoId=0,qrId=0,passportId=0,signatureId=0,gsId=0;
 if(logo){logoId=obj('<< /Type /XObject /Subtype /Image /Width '+logo.width+' /Height '+logo.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length '+(logo.hex.length+1)+' >>\nstream\n'+logo.hex+'>\nendstream');gsId=obj('<< /Type /ExtGState /ca 0.075 /CA 0.075 >>');}
 if(qr)qrId=obj('<< /Type /XObject /Subtype /Image /Width '+qr.width+' /Height '+qr.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length '+(qr.hex.length+1)+' >>\nstream\n'+qr.hex+'>\nendstream');
 if(passport)passportId=obj('<< /Type /XObject /Subtype /Image /Width '+passport.width+' /Height '+passport.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length '+(passport.hex.length+1)+' >>\nstream\n'+passport.hex+'>\nendstream');
 if(signature)signatureId=obj('<< /Type /XObject /Subtype /Image /Width '+signature.width+' /Height '+signature.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length '+(signature.hex.length+1)+' >>\nstream\n'+signature.hex+'>\nendstream');
 pages.forEach((p,i)=>{
  let stream=p.join('\n');
  if(i===0&&logo){const lw=Math.min(86,58*logo.width/logo.height),lh=Math.min(58,86*logo.height/logo.width),lx=79+(86-lw)/2,ly=737+(58-lh)/2;stream='q /GS1 gs 190 260 232 232 cm /Logo Do Q\n'+stream+'\nq '+lw+' 0 0 '+lh+' '+lx+' '+ly+' cm /Logo Do Q\n';}
  if(i===0&&qr)stream+='\nq 62 0 0 62 512 706 cm /Qr Do Q\n';
  if(i===0&&qr)stream+='\nBT /B 5.5 Tf 0.10 0.22 0.38 rg 523 698 Td (SCAN TO VERIFY) Tj ET\n';
  if(i===0&&passport){const pw=Math.min(96,photoW-14,photoH*passport.width/passport.height),ph=Math.min(49,photoH-30,pw*passport.height/passport.width),px=photoX+(photoW-pw)/2,py=photoY+(photoH-ph)/2-3;stream+='\nq '+pw+' 0 0 '+ph+' '+px+' '+py+' cm /Passport Do Q\n';}
  if(i===0&&stampCommands.length)stream+='\n'+stampCommands.join('\n')+'\n';
  contentIds.push(obj('<< /Length '+new TextEncoder().encode(stream).length+' >>\nstream\n'+stream+'\nendstream'));pageIds.push(obj(''));
 });
 objs[catalog-1]='<< /Type /Catalog /Pages '+pageTree+' 0 R >>';objs[pageTree-1]='<< /Type /Pages /Kids ['+pageIds.map(i=>i+' 0 R').join(' ')+'] /Count '+pageIds.length+' >>';
 pageIds.forEach((id,i)=>objs[id-1]='<< /Type /Page /Parent '+pageTree+' 0 R /MediaBox [0 0 612 792] /Resources << /Font << /R '+fontR+' 0 R /B '+fontB+' 0 R >> '+(i===0&&(logo||qr||passport||signature)?' /XObject << '+(logo?'/Logo '+logoId+' 0 R ':'')+(qr?'/Qr '+qrId+' 0 R ':'')+(passport?'/Passport '+passportId+' 0 R ':'')+(signature?'/Signature '+signatureId+' 0 R':'')+' >>':'' )+(i===0&&logo?' /ExtGState << /GS1 '+gsId+' 0 R >>':'')+' >> /Contents '+contentIds[i]+' 0 R >>');
 let out='%PDF-1.4\n',offsets=[0],byteOffset=new TextEncoder().encode(out).length;
 objs.forEach((o,i)=>{offsets.push(byteOffset);const part=(i+1)+' 0 obj\n'+o+'\nendobj\n';out+=part;byteOffset+=new TextEncoder().encode(part).length;});
 const xref=byteOffset;out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n';offsets.slice(1).forEach(v=>out+=String(v).padStart(10,'0')+' 00000 n \n');out+='trailer\n<< /Size '+(objs.length+1)+' /Root '+catalog+' 0 R >>\nstartxref\n'+xref+'\n%%EOF';
 return new Blob([new TextEncoder().encode(out)],{type:'application/pdf'});
}
export async function downloadReportCardPdf(report:Report,options:Options={}){
 // Read the currently saved stamp designer settings at issue time; never rely on stale defaults.
 const stamp=await fetchStampDesign(options.documentType==='transcript'?'academic':'principal');
 const blob=await pdfBlob(report,options,stamp),name=txt(report.student_name||report.snapshot?.student?.name||'student').replace(/[^A-Za-z0-9_-]+/g,'_'),kind=options.documentType==='transcript'?'Transcript':'Report_Card',url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Navstar_${kind}_${name}.pdf`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
