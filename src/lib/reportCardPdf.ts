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
 const student=snap.student||{},course=snap.course||{},modules=Array.isArray(snap.modules)?snap.modules:[],savedResults=Array.isArray(snap.results)?snap.results:[],results=savedResults.length?savedResults:modules.map((m:any)=>({...m,cat_score:null,practical_score:null,exam_score:null,total_points:null,max_points:null,percentage:null,grade:'MM',remarks:'No published marks recorded',result_status:'incomplete'})),summary=snap.summary||{},attendance=snap.attendance||{},transcript=options.documentType==='transcript',adminCopy=options.adminCopy===true,name=txt(student.name||report.student_name||'Student'),date=new Date(report.issued_at||Date.now()).toLocaleDateString('en-KE'),ref=txt(report.report_card_no||'LIVE');
 const pages:string[][]=[];let lines:string[]=[];let y=744;
 const text=(s:string,x=48,yy=y,size=9,bold=false,color='0.12 0.20 0.31')=>lines.push(`BT /${bold?'B':'R'} ${size} Tf ${color} rg ${x} ${yy} Td (${pdfText(s)}) Tj ET`);
 const fill=(x:number,yy:number,w:number,h:number,c:string)=>lines.push(`${c} rg ${x} ${yy} ${w} ${h} re f`);
 const rule=(x:number,yy:number,w:number,c='0.75 0.79 0.83')=>fill(x,yy,w,0.7,c);
 const start=(internal=false)=>{lines=[];fill(0,730,612,62,'0.10 0.22 0.38');text('NAVSTAR DIGITAL HUB',106,778,16,true,'1 1 1');text('P.O. BOX 546-50200  BUNGOMA (K)',106,764,8,true,'1 1 1');text('Tel: +254 (0) 797 688 576  |  +254 (0) 706 637 485  |  navstardigitalhub@gmail.com',106,751,5.6,false,'1 1 1');text('Home of Technocrats',106,738,7,false,'1 1 1');if(internal)text('ADMIN COPY — INTERNAL USE ONLY',390,720,7,true,'0.65 0.08 0.08');};
 const footer=()=>{fill(0,0,612,30,'0.10 0.22 0.38');text('Official Navstar Digital Hub academic document · '+ref,48,12,7,false,'1 1 1');};
 start();text(transcript?'ACADEMIC TRANSCRIPT':'ACADEMIC REPORT CARD',48,712,14,true);text((transcript?'Transcript No: ':'Report Card No: ')+ref,48,694,9,true);text('Issued: '+date,450,694,8);
 fill(48,682,516,1,'0.75 0.79 0.83');
 text('STUDENT: '+name,48,666,10,true);text('Admission No: '+(student.admissionNumber||student.admission_number||'—'),48,650,9);text('Course: '+(course.title||report.course_title||'—'),48,634,9);text('Intake: '+(student.intake||report.period_label||'—'),48,618,9);text('Student ID: '+(student.studentId||student.id||'—'),390,650,8);
 text(transcript?'ACADEMIC HISTORY — GRADES':'ACADEMIC PERFORMANCE — UNIT MARKS',48,596,9,true);fill(48,574,516,17,'0.10 0.22 0.38');
 const columns=transcript?[[50,'#'],[95,'CODE'],[160,'MODULE / UNIT'],[480,'GRADE']]:[[50,'#'],[72,'CODE'],[115,'MODULE'],[294,'CAT'],[326,'PRAC'],[358,'FINAL'],[390,'TOTAL'],[432,'%'],[475,'GRADE'],[510,'REMARKS']];
 columns.forEach(([x,h])=>text(String(h),Number(x),580,7,true,'1 1 1'));y=555;
 if(!results.length){text('No module records were returned for this course.',56,y,8,false,'0.55 0.18 0.12');y-=22;}else results.forEach((r:any,i:number)=>{if(y<96){footer();pages.push(lines);start();text((transcript?'ACADEMIC TRANSCRIPT':'REPORT CARD')+' — CONTINUED',48,712,11,true);fill(48,674,516,17,'0.10 0.22 0.38');columns.forEach(([x,h])=>text(String(h),Number(x),680,7,true,'1 1 1'));y=655;}if(i%2===0)fill(48,y-5,516,17,'0.94 0.96 0.98');lines.push('0.78 0.82 0.86 RG 0.35 w 48 '+(y-5)+' 516 17 re S');const pct=r.percentage!=null?n(r.percentage):r.max_points? n(r.total_points)/n(r.max_points)*100:null;const vals=transcript?[String(i+1),txt(r.code||r.module_code||'—').slice(0,12),txt(r.title||r.module_name||'Module').slice(0,44),txt(r.grade||'I')]:[String(i+1),txt(r.code||r.module_code||'—').slice(0,9),txt(r.title||r.module_name||'Module').slice(0,27),r.cat_score==null?'MM':n(r.cat_score).toFixed(1),r.practical_score==null?'MM':n(r.practical_score).toFixed(1),r.exam_score==null?'MM':n(r.exam_score).toFixed(1),r.total_points==null?'—':n(r.total_points).toFixed(1),pct==null?'—':pct.toFixed(1),txt(r.grade||'I'),txt(r.remarks||'—').slice(0,20)];vals.forEach((v,j)=>text(String(v),Number(columns[j][0]),y,transcript?6.7:5.8,j===vals.length-1));y-=18;});
 fill(48,y-7,516,1,'0.75 0.79 0.83');y-=24;text('UNITS: '+results.length,48,y,9,true);text('MEAN SCORE: '+(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'),330,y,9,true);y-=25;
 if(!transcript){
  if(y<350){footer();pages.push(lines);start();text('REPORT CARD — SUMMARY & GRADING SYSTEM',48,712,11,true);y=690;}
  const overallGrade=txt(summary.overallGrade||summary.grade||'I'),classification=txt(summary.classification||'Incomplete'),incomplete=overallGrade.toUpperCase()==='I'||classification.toLowerCase()==='incomplete';
  text('SUMMARY',48,y,10,true);y-=16;
  const summaryRows=[['Mean Score',summary.mean==null?'—':n(summary.mean).toFixed(1)],['Overall %',summary.overallPercentage==null?(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'):n(summary.overallPercentage).toFixed(1)+'%'],['Overall Grade',overallGrade],['Classification',classification],['Attendance',attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%'],['Fee Paid','KES '+n(summary.paid).toLocaleString('en-KE')],['Balance','KES '+n(summary.balance).toLocaleString('en-KE')]];
  for(let row=0;row<4;row++){
   const left=summaryRows[row],right=summaryRows[row+4],yy=y-row*19;
   fill(48,yy-5,252,18,row%2?'0.96 0.97 0.98':'1 1 1');fill(312,yy-5,252,18,row%2?'0.96 0.97 0.98':'1 1 1');
   lines.push('0.72 0.77 0.82 RG 0.55 w 48 '+(yy-5)+' 252 18 re S 312 '+(yy-5)+' 252 18 re S');
   text(left[0],55,yy+1,7.2,true);text(left[1],174,yy+1,7.2);
   if(right){text(right[0],319,yy+1,7.2,true);text(right[1],438,yy+1,7.2);}
  }
  y-=82;
  if(incomplete){fill(48,y-3,516,17,'1 0.94 0.90');lines.push('0.75 0.12 0.08 RG 0.8 w 48 '+(y-3)+' 516 17 re S');text('INCOMPLETE (I) — Outstanding assessment marks remain.',56,y+2,8,true,'0.68 0.08 0.08');y-=24;}
  else y-=8;
  text('GRADING SYSTEM',48,y,10,true);y-=16;
  const bands=(Array.isArray(snap.grading)?snap.grading:[]).filter((g:any)=>g&&String(g.grade||'').toUpperCase()!=='I'&&Number.isFinite(Number(g.min))&&Number.isFinite(Number(g.max))&&Number(g.min)>=0&&Number(g.max)<=100&&Number(g.max)>=Number(g.min)).sort((a:any,b:any)=>Number(b.max)-Number(a.max));
  const gradeRows=bands.length?bands:[{grade:'A',classification:'Distinction',min:80,max:100},{grade:'B+',classification:'Credit (High)',min:70,max:79},{grade:'B',classification:'Credit (Low)',min:60,max:69},{grade:'C',classification:'Pass',min:50,max:59},{grade:'D',classification:'Referral',min:40,max:49},{grade:'F',classification:'Fail',min:0,max:39}];
  const gx=[48,132,410,564],gh=18;
  fill(gx[0],y-4,516,gh,'0.10 0.22 0.38');lines.push('1 1 1 RG 0.5 w 48 '+(y-4)+' 516 '+gh+' re S');
  text('Grade',56,y+2,7.5,true,'1 1 1');text('Classification',142,y+2,7.5,true,'1 1 1');text('Range',420,y+2,7.5,true,'1 1 1');y-=gh;
  gradeRows.forEach((g:any,index:number)=>{
   const yy=y-4;fill(48,yy,516,gh,index%2?'0.96 0.97 0.98':'1 1 1');lines.push('0.72 0.77 0.82 RG 0.5 w 48 '+yy+' 516 '+gh+' re S 132 '+yy+' m 132 '+(yy+gh)+' l S 410 '+yy+' m 410 '+(yy+gh)+' l S');
   text(txt(g.grade),56,yy+6,7.2,true);text(txt(g.classification||g.remarks||''),142,yy+6,7.2);text(Number(g.min)+'-'+Number(g.max)+'%',420,yy+6,7.2);y-=gh;
  });
  y-=18;
  if(y<130){footer();pages.push(lines);start();text('REPORT CARD — COMMENTS',48,712,11,true);y=688;}
  text('TUTOR COMMENT',48,y,8,true);y-=12;text(txt(snap.tutorComment||snap.systemComments?.tutor||'No tutor comment recorded.'),48,y,7);y-=22;
  text('PRINCIPAL’S COMMENT',48,y,8,true);y-=12;text(txt(snap.principalComment||snap.systemComments?.principal||'No principal comment recorded.'),48,y,7);y-=22;
  text('GRADUATION RECOMMENDATION',48,y,8,true);y-=12;text(txt(snap.recommendation||'Pending academic review'),48,y,7,true);y-=24;
 }
 text('This document is issued by Navstar Digital Hub. Alteration renders it invalid.',48,60,7,false,'0.35 0.40 0.45');
 const stampSignature=await loadPassportJpeg(stamp.signature_url);
 // Render the live stamp designer configuration on the issued document.
 if(stamp.stampEnabled!==false){
  const hex=String(stamp.stamp_color||({'Royal Blue':'#1e3a8a','Emerald Green':'#047857','Gold':'#b08a12','Brand Primary':'#1e3a8a'}[stamp.color_scheme]||'#1e3a8a')).replace('#','');
  const rgb=hex.length===6&&/^[0-9a-f]{6}$/i.test(hex)?[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255):[0.12,0.23,0.54];
  const ink=rgb.map(v=>v.toFixed(3)).join(' '),sw=Math.max(105,Math.min(175,(Number(stamp.stampWidthMm)||55)*2.1)),sh=sw*.62;
  const pos=String(stamp.stampPosition||'Bottom right'),sx=pos.includes('left')?48:pos.includes('centre')?306-sw/2:564-sw,sy=pos.startsWith('Top')?670:78;
  lines.push(ink+' RG '+ink+' rg 1.8 w');
  if(stamp.shape==='Oval'){const cx=sx+sw/2,cy=sy+sh/2,rx=sw/2,ry=sh/2,k=.55228475;lines.push(`${cx-rx} ${cy} m ${cx-rx} ${cy+k*ry} ${cx-k*rx} ${cy+ry} ${cx} ${cy+ry} c ${cx+k*rx} ${cy+ry} ${cx+rx} ${cy+k*ry} ${cx+rx} ${cy} c ${cx+rx} ${cy-k*ry} ${cx+k*rx} ${cy-ry} ${cx} ${cy-ry} c ${cx-k*rx} ${cy-ry} ${cx-rx} ${cy-k*ry} ${cx-rx} ${cy} c S`);}else lines.push(`${sx} ${sy} ${sw} ${sh} re S ${sx+3} ${sy+3} ${sw-6} ${sh-6} re S`);
  const stampText=(v:string,yy:number,size=7)=>{const value=txt(v).toUpperCase().slice(0,54),fit=Math.min(size,(sw*.86)/Math.max(1,value.length*.52)),x=sx+(sw-value.length*fit*.52)/2;text(value,x,yy,fit,true,ink);};
  // Hierarchical, centred seal typography with a clear institution line and official status.
  stampText(stamp.office_line||'OFFICIAL DOCUMENT',sy+sh-13,6.5);stampText(stamp.institution_name||'NAVSTAR DIGITAL HUB',sy+sh-27,8.2);
  stampText(stamp.address_line||'P.O BOX 546-50200, BUNGOMA (K)',sy+sh-40,5.6);
  stampText(stamp.status_word||'AUTHORISED',sy+sh-52,7.2);stampText((stamp.date_label||'DATE')+': '+new Date().toLocaleDateString('en-KE'),sy+sh*.29,5.2);text(txt(stamp.sign_label||'SIGN').toUpperCase(),sx+sw*.12,sy+8,5.2,true,ink);if(stampSignature)lines.push(`q ${sw*.48} 0 0 ${sh*.2} ${sx+sw*.40} ${sy+3} cm /Signature Do Q`);else lines.push(`${ink} RG 0.7 w ${sx+sw*.40} ${sy+9} m ${sx+sw*.9} ${sy+9} l S`);
 }
 footer();pages.push(lines);
 if(!transcript){const pending=results.map((r:any,i:number)=>({i,r,missing:['CAT','Practical','Final Exam'].filter((label:string)=>{const value=label==='CAT'?r.cat_score:label==='Practical'?r.practical_score:r.exam_score;return value===null||value===undefined||value===''||String(value).toUpperCase()==='MM';})})).filter(x=>x.missing.length>0);if(pending.length){start();text('INCOMPLETE / MISSING MARKS — PENDING COMPONENTS',48,724,12,true);text(name+' — '+txt(course.title||report.course_title||'Course')+'  |  Ref: '+ref,48,704,8);y=674;text('Units below are incomplete. Outstanding components must be entered before final classification.',48,y,8,true);y-=24;fill(48,y-5,516,18,'0.10 0.22 0.38');text('S/N',54,y,7,true,'1 1 1');text('CODE',92,y,7,true,'1 1 1');text('MODULE / UNIT',155,y,7,true,'1 1 1');text('MISSING COMPONENTS',365,y,7,true,'1 1 1');text('STATUS',510,y,7,true,'1 1 1');y-=20;pending.forEach((x:any,i:number)=>{if(i%2===0)fill(48,y-5,516,17,'0.94 0.96 0.98');text(String(i+1),54,y,7);text(txt(x.r.code||'—'),92,y,7);text(txt(x.r.title||'Module').slice(0,36),155,y,7);text(x.missing.join(', '),365,y,7);text('I',510,y,7,true,'0.72 0.08 0.08');y-=18;});y-=15;text('OFFICE OF THE REGISTRAR',390,y,8,true);y-=12;text('NAVSTAR DIGITAL HUB · BUNGOMA',390,y,7);y-=12;text(date,390,y,7);footer();pages.push(lines);}}
 if(adminCopy){start(true);text('ADMINISTRATIVE ACADEMIC RECORD',48,710,12,true,'0.65 0.08 0.08');text(name+' — '+txt(course.title||report.course_title||'Course'),48,690,11,true,'0.65 0.08 0.08');text('Admission: '+txt(student.admissionNumber||student.admission_number||'—')+'  |  Ref: '+ref+'  |  '+date,48,672,8);rule(48,660,516,'0.85 0.15 0.15');text('INTERNAL ACADEMIC & FINANCIAL POSITION',48,640,10,true,'0.65 0.08 0.08');const adminRows=[['Mean Score',(summary.mean==null?'—':n(summary.mean).toFixed(1))],['Overall %',(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%')],['Overall Grade',txt(summary.overallGrade||summary.grade||'I')],['Classification',txt(summary.classification||'Incomplete')],['Fee Paid (KES)',n(summary.paid).toLocaleString('en-KE')],['Balance (KES)',n(summary.balance).toLocaleString('en-KE')],['Attendance',attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%'],['Outstanding units',results.filter((r:any)=>!r.grade||r.grade==='I'||r.grade==='MM').map((r:any)=>txt(r.title||r.module_name)).join(', ')||'None indicated'],['Graduation recommendation',txt(snap.recommendation||'Pending review')]];y=642;adminRows.forEach((row,i)=>{fill(48,y-20,516,34,i%2?'0.96 0.96 0.96':'1 1 1');text(row[0],60,y,8,true,'0.25 0.25 0.25');text(row[1].slice(0,100),260,y,8,false,'0.25 0.25 0.25');y-=38;});y-=8;text('Tutor Comment',48,y,9,true,'0.65 0.08 0.08');y-=14;text(txt(snap.tutorComment||snap.systemComments?.tutor||'No tutor comment recorded.').slice(0,160),48,y,8);y-=28;text('Principal Comment',48,y,9,true,'0.65 0.08 0.08');y-=14;text(txt(snap.principalComment||snap.systemComments?.principal||'No principal comment recorded.').slice(0,160),48,y,8);y-=35;lines.push('0.65 0.08 0.08 RG 3 w 48 '+(y-10)+' 516 45 re S');text('ADMINISTRATIVE RECORD · RESTRICTED',60,y+15,9,true,'0.65 0.08 0.08');text('This page is not part of the student copy.',60,y,8,true,'0.65 0.08 0.08');footer();pages.push(lines);}
 const objs:string[]=[];const obj=(v:string)=>{objs.push(v);return objs.length;};const catalog=obj(''),pageTree=obj(''),fontR=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),fontB=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'),pageIds:number[]=[],contentIds:number[]=[];const logo=await loadLogoJpeg(snap.reportCardSettings?.logoUrl),qr=await loadQrJpeg(report.public_token),passport=await loadPassportJpeg(snap.student?.profilePhotoUrl),signature=stampSignature;let logoId=0,qrId=0,passportId=0,signatureId=0,gsId=0;if(logo){logoId=obj(`<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${logo.hex.length+1} >>\nstream\n${logo.hex}>\nendstream`);gsId=obj('<< /Type /ExtGState /ca 0.075 /CA 0.075 >>');}if(qr){qrId=obj(`<< /Type /XObject /Subtype /Image /Width ${qr.width} /Height ${qr.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${qr.hex.length+1} >>\nstream\n${qr.hex}>\nendstream`);}if(passport){passportId=obj(`<< /Type /XObject /Subtype /Image /Width ${passport.width} /Height ${passport.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${passport.hex.length+1} >>\nstream\n${passport.hex}>\nendstream`);}if(signature){signatureId=obj(`<< /Type /XObject /Subtype /Image /Width ${signature.width} /Height ${signature.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${signature.hex.length+1} >>\nstream\n${signature.hex}>\nendstream`);}
 pages.forEach((p,i)=>{let stream=p.join('\n');if(logo)stream='q /GS1 gs 190 260 232 232 cm /Logo Do Q\n'+stream+'\nq 42 0 0 42 48 739 cm /Logo Do Q\n';if(qr)stream+='\nq 42 0 0 42 522 739 cm /Qr Do Q\nBT /B 5.5 Tf 0.10 0.22 0.38 rg 522 733 Td (VERIFY) Tj ET\n';if(passport&&i===0)stream+='\nq 48 0 0 62 510 642 cm /Passport Do Q\n';contentIds.push(obj(`<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`));pageIds.push(obj(''));});
 objs[catalog-1]=`<< /Type /Catalog /Pages ${pageTree} 0 R >>`;objs[pageTree-1]=`<< /Type /Pages /Kids [${pageIds.map(i=>i+' 0 R').join(' ')}] /Count ${pageIds.length} >>`;
 pageIds.forEach((id,i)=>objs[id-1]=`<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /R ${fontR} 0 R /B ${fontB} 0 R >> ${(logo||qr||passport||signature)?' /XObject << '+(logo?'/Logo '+logoId+' 0 R ':'')+(qr?'/Qr '+qrId+' 0 R ':'')+(passport?'/Passport '+passportId+' 0 R ':'')+(signature?'/Signature '+signatureId+' 0 R':'')+' >>':''} ${logo?' /ExtGState << /GS1 '+gsId+' 0 R >>':''} >> /Contents ${contentIds[i]} 0 R >>`);
 let out='%PDF-1.4\n',offsets=[0],byteOffset=new TextEncoder().encode(out).length;objs.forEach((o,i)=>{offsets.push(byteOffset);const part=`${i+1} 0 obj\n${o}\nendobj\n`;out+=part;byteOffset+=new TextEncoder().encode(part).length;});const xref=byteOffset;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`;offsets.slice(1).forEach(v=>out+=String(v).padStart(10,'0')+' 00000 n \n');out+=`trailer\n<< /Size ${objs.length+1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;return new Blob([new TextEncoder().encode(out)],{type:'application/pdf'});
}
export async function downloadReportCardPdf(report:Report,options:Options={}){
 // Read the currently saved stamp designer settings at issue time; never rely on stale defaults.
 const stamp=await fetchStampDesign();
 const blob=await pdfBlob(report,options,stamp),name=txt(report.student_name||report.snapshot?.student?.name||'student').replace(/[^A-Za-z0-9_-]+/g,'_'),kind=options.documentType==='transcript'?'Transcript':'Report_Card',url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Navstar_${kind}_${name}.pdf`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
