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
 const start=(internal=false)=>{lines=[];if(!internal){fill(0,714,612,78,'0.10 0.22 0.38');text('NAVSTAR DIGITAL HUB',116,770,17,true,'1 1 1');text('P.O. BOX 546-50200  BUNGOMA (K)',116,754,8.5,true,'1 1 1');text('Tel: +254 (0) 797 688 576  |  +254 (0) 706 637 485',116,740,7,false,'1 1 1');text('navstardigitalhub@gmail.com  |  Home of Technocrats',116,726,7,false,'1 1 1');}else{fill(0,0,612,792,'1 1 1');}};
 const footer=()=>{fill(0,0,612,30,'0.10 0.22 0.38');text('Official Navstar Digital Hub academic document · '+ref,48,12,7,false,'1 1 1');};
 start();
 const logoSetting=snap.reportCardSettings?.logoUrl||snap.reportCardSettings?.logo_url||snap.settings?.logoUrl||snap.settings?.logo_url;
 const generated=new Date(report.issued_at||Date.now()).toLocaleString('en-GB',{day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 text(transcript?'ACADEMIC TRANSCRIPT':'ACADEMIC REPORT FORM',48,694,14,true);
 text((transcript?'Transcript No: ':'Report Card No: ')+ref,48,676,8.5,true);text('Generated: '+generated,330,676,7.5);
 // Four-column student particulars: two label columns and two value columns.
 // The passport area is a separate, balanced merged block on the right.
 const info=[['Student Name',name],['Reg. / Adm No',student.admissionNumber||student.admission_number||'—'],['Course / Programme',course.title||report.course_title||'—'],['Student ID',student.studentId||student.student_id||student.id||'—'],['Intake / Term',student.intake||report.period_label||'—'],['National ID',student.nationalId||student.national_id||student.id_number||'—'],['Gender',student.gender||'—'],['Date of Birth',student.dateOfBirth||student.date_of_birth||student.dob||'—']];
 const tx=48,top=642,tableW=405,headH=18,rowH=26;
 const widths=[72,130,72,131],xs=[tx,tx+72,tx+202,tx+274];
 const frameX=466,frameY=518,frameW=98,frameH=128;
 text('STUDENT PARTICULARS',tx,top+10,8,true);
 // Outer table bounds and strong heading cells.
 fill(tx,top-headH,tableW,headH,'0.10 0.22 0.38');
 lines.push('0.48 0.57 0.67 RG 0.75 w '+tx+' '+(top-headH-4*rowH)+' '+tableW+' '+(headH+4*rowH)+' re S');
 ['PARTICULAR','DETAILS','PARTICULAR','DETAILS'].forEach((label,i)=>text(label,xs[i]+5,top-12,6.4,true,'1 1 1'));
 for(let i=0;i<4;i++)lines.push('0.66 0.72 0.80 RG 0.5 w '+xs[i]+' '+(top-headH-4*rowH)+' m '+xs[i]+' '+top+' l S');
 lines.push('0.66 0.72 0.80 RG 0.5 w '+(tx+tableW)+' '+(top-headH-4*rowH)+' m '+(tx+tableW)+' '+top+' l S');
 const cellLines=(value:any,maxChars:number)=>{const words=txt(value).split(' '),out:string[]=[];let line='';for(const word of words){if((line+' '+word).trim().length>maxChars&&line){out.push(line);line=word;}else line=(line+' '+word).trim();}if(line)out.push(line);return out.length?out:['—'];};
 info.forEach((item,i)=>{
  const row=Math.floor(i/2),pair=i%2,yy=top-headH-(row+1)*rowH,x=tx+pair*202,labelX=x,valueX=x+72,labelW=72,valueW=pair===0?130:131;
  fill(labelX,yy,labelW,rowH,row%2?'0.91 0.94 0.97':'0.87 0.91 0.95');
  fill(valueX,yy,valueW,rowH,row%2?'1 1 1':'0.98 0.99 1');
  lines.push('0.66 0.72 0.80 RG 0.45 w '+labelX+' '+yy+' '+(labelW+valueW)+' '+rowH+' re S');
  lines.push('0.66 0.72 0.80 RG 0.45 w '+valueX+' '+yy+' m '+valueX+' '+(yy+rowH)+' l S');
  const labels=cellLines(item[0],19),values=cellLines(item[1],pair===0?34:34);
  labels.slice(0,2).forEach((line,j)=>text(line,labelX+5,yy+rowH-9-j*7,6.0,true,'0.12 0.22 0.36'));
  values.slice(0,2).forEach((line,j)=>text(line,valueX+5,yy+rowH-9-j*7,6.5,false,'0.12 0.20 0.31'));
 });
 // Passport frame is aligned to the exact height of the particulars table.
 lines.push('0.48 0.57 0.67 RG 0.9 w '+frameX+' '+frameY+' '+frameW+' '+frameH+' re S');
 lines.push('0.83 0.87 0.91 RG 0.45 w '+(frameX+3)+' '+(frameY+3)+' '+(frameW-6)+' '+(frameH-6)+' re S');
 text('PASSPORT PHOTO',frameX+16,frameY+frameH-13,6.2,true,'0.28 0.36 0.46');
 if(!snap.student?.profilePhotoUrl)text('PHOTO NOT',frameX+28,frameY+60,6.2,true,'0.48 0.52 0.57');
 if(!snap.student?.profilePhotoUrl)text('AVAILABLE',frameX+23,frameY+50,6.2,true,'0.48 0.52 0.57');
 y=top-headH-4*rowH-22;
 text(transcript?'ACADEMIC HISTORY — GRADES':'ACADEMIC PERFORMANCE — UNIT MARKS',48,488,9,true);fill(48,466,516,17,'0.10 0.22 0.38');
 const columns=transcript?[[50,'#'],[95,'CODE'],[160,'MODULE / UNIT'],[480,'GRADE']]:[[50,'#'],[72,'CODE'],[115,'MODULE'],[294,'CAT'],[326,'PRAC'],[358,'FINAL'],[390,'TOTAL'],[432,'%'],[475,'GRADE'],[510,'REMARKS']];
 columns.forEach(([x,h])=>text(String(h),Number(x),472,7,true,'1 1 1'));y=447;
 if(!results.length){text('No module records were returned for this course.',56,y,8,false,'0.55 0.18 0.12');y-=22;}else results.forEach((r:any,i:number)=>{if(y<96){footer();pages.push(lines);start();text((transcript?'ACADEMIC TRANSCRIPT':'REPORT CARD')+' — CONTINUED',48,712,11,true);fill(48,674,516,17,'0.10 0.22 0.38');columns.forEach(([x,h])=>text(String(h),Number(x),680,7,true,'1 1 1'));y=655;}if(i%2===0)fill(48,y-5,516,17,'0.94 0.96 0.98');lines.push('0.78 0.82 0.86 RG 0.35 w 48 '+(y-5)+' 516 17 re S');const pct=r.percentage!=null?n(r.percentage):r.max_points? n(r.total_points)/n(r.max_points)*100:null;const vals=transcript?[String(i+1),txt(r.code||r.module_code||'—').slice(0,12),txt(r.title||r.module_name||'Module').slice(0,44),txt(r.grade||'I')]:[String(i+1),txt(r.code||r.module_code||'—').slice(0,9),txt(r.title||r.module_name||'Module').slice(0,27),r.cat_score==null?'MM':n(r.cat_score).toFixed(1),r.practical_score==null?'MM':n(r.practical_score).toFixed(1),r.exam_score==null?'MM':n(r.exam_score).toFixed(1),r.total_points==null?'—':n(r.total_points).toFixed(1),pct==null?'—':pct.toFixed(1),txt(r.grade||'I'),txt(r.remarks||'—').slice(0,20)];vals.forEach((v,j)=>text(String(v),Number(columns[j][0]),y,transcript?6.7:5.8,j===vals.length-1));y-=18;});
 fill(48,y-7,516,1,'0.75 0.79 0.83');y-=24;text('UNITS: '+results.length,48,y,9,true);text('MEAN SCORE: '+(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'),330,y,9,true);y-=25;
 if(!transcript){
  const overallGrade=txt(summary.overallGrade||summary.grade||'I'),classification=txt(summary.classification||'Incomplete'),incomplete=overallGrade.toUpperCase()==='I'||classification.toLowerCase()==='incomplete';
  // Summary and grading tables share one row, directly below the results table.
  if(y<260){footer();pages.push(lines);start();text('ACADEMIC REPORT FORM — SUMMARY & GRADING',48,690,12,true);y=660;}
  const tableTop=y-2,leftX=48,leftW=238,rightX=300,rightW=264,headH=20,rowH=19;
  fill(leftX,tableTop-headH,leftW,headH,'0.10 0.22 0.38');fill(rightX,tableTop-headH,rightW,headH,'0.10 0.22 0.38');
  text('SUMMARY',leftX+9,tableTop-14,8,true,'1 1 1');text('GRADING SYSTEM',rightX+9,tableTop-14,8,true,'1 1 1');
  const summaryRows=[['Mean Score',summary.mean==null?'—':n(summary.mean).toFixed(1)],['Overall %',summary.overallPercentage==null?(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'):n(summary.overallPercentage).toFixed(1)+'%'],['Overall Grade',overallGrade],['Classification',classification],['Attendance',attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%'],['Fee Paid','KES '+n(summary.paid).toLocaleString('en-KE')],['Balance','KES '+n(summary.balance).toLocaleString('en-KE')]];
  summaryRows.forEach((row,i)=>{const yy=tableTop-headH-(i+1)*rowH;if(i%2===0)fill(leftX,yy,leftW,rowH,'0.96 0.97 0.98');lines.push('0.72 0.77 0.82 RG 0.45 w '+leftX+' '+yy+' '+leftW+' '+rowH+' re S');text(row[0],leftX+7,yy+6,6.8,true);text(row[1],leftX+125,yy+6,6.8);});
  const bands=(Array.isArray(snap.grading)?snap.grading:[]).filter((g:any)=>g&&String(g.grade||'').toUpperCase()!=='I'&&Number.isFinite(Number(g.min))&&Number.isFinite(Number(g.max))&&Number(g.min)>=0&&Number(g.max)<=100&&Number(g.max)>=Number(g.min)).sort((a:any,b:any)=>Number(b.max)-Number(a.max));
  const gradeRows=bands.length?bands:[{grade:'A',classification:'Distinction',min:80,max:100},{grade:'B+',classification:'Credit (High)',min:70,max:79},{grade:'B',classification:'Credit (Low)',min:60,max:69},{grade:'C',classification:'Pass',min:50,max:59},{grade:'D',classification:'Referral',min:40,max:49},{grade:'F',classification:'Fail',min:0,max:39}];
  const gradeRowH=gradeRows.length>7?15:19;
  const col1=rightX+8,col2=rightX+63,col3=rightX+204;
  const ghY=tableTop-headH-gradeRowH;
  fill(rightX,ghY,rightW,gradeRowH,'0.91 0.94 0.97');lines.push('0.72 0.77 0.82 RG 0.45 w '+rightX+' '+ghY+' '+rightW+' '+gradeRowH+' re S');
  text('Grade',col1,ghY+6,6.4,true);text('Classification',col2,ghY+6,6.4,true);text('Range',col3,ghY+6,6.4,true);
  gradeRows.forEach((g:any,i:number)=>{const yy=ghY-(i+1)*gradeRowH;if(i%2===0)fill(rightX,yy,rightW,gradeRowH,'0.97 0.98 0.99');lines.push('0.72 0.77 0.82 RG 0.4 w '+rightX+' '+yy+' '+rightW+' '+gradeRowH+' re S');text(txt(g.grade),col1,yy+6,6.2,true);text(txt(g.classification||g.remarks||'').slice(0,27),col2,yy+6,6.2);text(Number(g.min)+'–'+Number(g.max)+'%',col3,yy+6,6.2);});
  y=Math.min(tableTop-headH-summaryRows.length*rowH,ghY-gradeRows.length*gradeRowH)-18;
  if(incomplete){fill(48,y-4,516,19,'1 0.94 0.90');lines.push('0.75 0.12 0.08 RG 0.7 w 48 '+(y-4)+' 516 19 re S');text('INCOMPLETE (I) — Outstanding assessment marks remain.',57,y+2,7.4,true,'0.68 0.08 0.08');y-=27;}
  // Comments are placed below both comparison tables, with full-width bordered writing areas.
  text('COMMENTS',48,y,9,true);y-=8;
  const commentBox=(label:string,value:string)=>{
   const content=txt(value||'No comment recorded.');const maxChars=112,wrapped:string[]=[];
   for(let i=0;i<content.length;i+=maxChars)wrapped.push(content.slice(i,i+maxChars));
   const rows=wrapped.length||1,h=Math.min(58,16+rows*9);
   fill(48,y-h,516,h,'0.98 0.99 1');lines.push('0.72 0.77 0.82 RG 0.5 w 48 '+(y-h)+' 516 '+h+' re S');
   text(label,57,y-12,7.2,true,'0.10 0.22 0.38');
   wrapped.slice(0,4).forEach((line,i)=>text(line,57,y-24-i*9,6.8));
   y-=h+7;
  };
  commentBox('TUTOR COMMENT',snap.tutorComment||snap.systemComments?.tutor||'No tutor comment recorded.');
  commentBox('PRINCIPAL COMMENT',snap.principalComment||snap.systemComments?.principal||'No principal comment recorded.');
 }
 text('This document is issued by Navstar Digital Hub. Alteration renders it invalid.',48,60,7,false,'0.35 0.40 0.45');
 const stampSignature=await loadPassportJpeg(stamp.signature_url);
 // Receipt-matched office-specific digital seal. The live office line is retained;
 // generic VERIFIED/AUTHORISED status wording is intentionally omitted.
 const stampCommands:string[]=[];
 if(stamp.stampEnabled!==false){
  const rgb=(value:string)=>{let h=String(value||'').replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');return /^[0-9a-f]{6}$/i.test(h)?[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255):[0.12,0.23,0.54];};
  const main=rgb(stamp.stamp_color||({'Royal Blue':'#1e3a8a','Emerald Green':'#047857','Gold':'#b08a12','Brand Primary':'#1e3a8a'}[stamp.color_scheme]||'#1e3a8a'));
  const dateInk=rgb(stamp.date_color||'#dc2626'),ink=main.map(v=>v.toFixed(3)).join(' '),red=dateInk.map(v=>v.toFixed(3)).join(' ');
  const sw=Math.max(105,Math.min(175,(Number(stamp.stampWidthMm)||55)*2.8346)),sh=sw*.66,margin=Math.max(9,(Number(stamp.stampMarginMm)||8)*2.8346);
  const pos=String(stamp.stampPosition||'Bottom right').toLowerCase(),sx=pos.includes('left')?margin:pos.includes('centre')?(612-sw)/2:612-margin-sw,sy=pos.startsWith('top')?792-margin-sh:Math.max(64,margin+42);
  const sealText=(value:string,yy:number,size:number,color=ink)=>{
   const v=txt(value).toUpperCase(),fit=Math.min(size,(sw*.88)/Math.max(1,v.length*.52)),approx=v.length*fit*.52;
   stampCommands.push('BT /B '+fit.toFixed(2)+' Tf '+color+' rg '+(sx+sw/2-approx/2).toFixed(2)+' '+yy.toFixed(2)+' Td ('+pdfText(v)+') Tj ET');
  };
  stampCommands.push(ink+' RG 1.8 w');
  if(stamp.shape==='Oval'){
   const cx=sx+sw/2,cy=sy+sh/2,rx=sw/2,ry=sh/2,k=.55228475;
   stampCommands.push((cx-rx)+' '+cy+' m '+(cx-rx)+' '+(cy+k*ry)+' '+(cx-k*rx)+' '+(cy+ry)+' '+cx+' '+(cy+ry)+' c '+(cx+k*rx)+' '+(cy+ry)+' '+(cx+rx)+' '+(cy+k*ry)+' '+(cx+rx)+' '+cy+' c '+(cx+rx)+' '+(cy-k*ry)+' '+(cx+k*rx)+' '+(cy-ry)+' '+cx+' '+(cy-ry)+' c '+(cx-k*rx)+' '+(cy-ry)+' '+(cx-rx)+' '+(cy-k*ry)+' '+(cx-rx)+' '+cy+' c S');
  }else stampCommands.push(sx+' '+sy+' '+sw+' '+sh+' re S '+(sx+3)+' '+(sy+3)+' '+(sw-6)+' '+(sh-6)+' re S');
  const office=String(stamp.office_line||'THE OFFICE OF FINANCE'),institution=String(stamp.institution_name||'NAVSTAR DIGITAL HUB');
  const address=String(stamp.address_line||'P.O BOX 546-50200, BUNGOMA (K)').split(',').map((v:string)=>v.trim()).filter(Boolean);
  const dateLabel=new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'Africa/Nairobi'}).toUpperCase();
  sealText(office,sy+sh*.84,sw*.082);sealText(institution,sy+sh*.68,sw*.10);
  sealText(address[0]||'',sy+sh*.54,sw*.075);if(address.length>1)sealText(address.slice(1).join(', '),sy+sh*.42,sw*.065);
  sealText(dateLabel,sy+sh*.27,sw*.075,red);
  const sign=(String(stamp.sign_label||'SIGN').toUpperCase()+':'),signX=sx+sw*.10,signY=sy+sh*.11;
  stampCommands.push('BT /B '+(sw*.075).toFixed(2)+' Tf '+ink+' rg '+signX.toFixed(2)+' '+signY.toFixed(2)+' Td ('+pdfText(sign)+') Tj ET');
  stampCommands.push(ink+' RG 0.7 w '+(sx+sw*.43)+' '+(signY+2)+' m '+(sx+sw*.90)+' '+(signY+2)+' l S');
  if(stampSignature)stampCommands.push('q '+(sw*.43)+' 0 0 '+(sh*.16)+' '+(sx+sw*.43)+' '+(sy+sh*.035)+' cm /Signature Do Q');
 }
 footer();pages.push(lines);
 if(adminCopy){
  // Page two: intentionally no letterhead, logo, watermark, QR or student-facing branding.
  lines=[];y=744;
  text('ADMIN COPY — INTERNAL USE ONLY (NOT ISSUED TO STUDENTS)',48,744,11,true,'0.65 0.08 0.08');
  text(name+' — '+txt(course.title||report.course_title||'Course'),48,718,12,true);
  text('Adm: '+txt(student.admissionNumber||student.admission_number||'—')+'  |  Ref: '+ref+'  |  Generated: '+generated,48,698,7.5);
  rule(48,684,516,'0.82 0.84 0.87');
  const kpis=[['Overall Percentage',summary.overallPercentage==null?(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'):n(summary.overallPercentage).toFixed(1)+'%'],['Overall Grade',txt(summary.overallGrade||summary.grade||'I')+' — '+txt(summary.classification||'Incomplete')],['Fee Balance (KES)',n(summary.balance).toLocaleString('en-KE')],['Attendance Rate',attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%']];
  const kw=252,kh=58;
  kpis.forEach((item,i)=>{const x=48+(i%2)*264,yy=610-Math.floor(i/2)*72;fill(x,yy,kw,kh,i%2?'0.95 0.97 0.99':'0.96 0.97 0.98');lines.push('0.72 0.77 0.82 RG 0.6 w '+x+' '+yy+' '+kw+' '+kh+' re S');text(item[0],x+12,yy+39,7.2,true,'0.28 0.35 0.44');text(item[1],x+12,yy+15,12,true,'0.10 0.22 0.38');});
  y=456;
  const outstanding=results.filter((r:any)=>!r.grade||['I','MM'].includes(String(r.grade).toUpperCase())||r.result_status==='incomplete');
  const outstandingText=outstanding.map((r:any)=>txt(r.title||r.module_name||r.module_title||'Unit')+' ('+txt(r.grade||'I')+')').join(', ')||'None';
  const adminSection=(label:string,value:string,accent='0.10 0.22 0.38')=>{
   const clean=txt(value||'Not recorded.'),max=104,wrapped:string[]=[];
   for(let i=0;i<clean.length;i+=max)wrapped.push(clean.slice(i,i+max));
   const h=Math.max(43,29+wrapped.length*12);
   fill(48,y-h,516,h,'0.98 0.99 1');lines.push('0.72 0.77 0.82 RG 0.55 w 48 '+(y-h)+' 516 '+h+' re S');
   fill(48,y-3,4,h-6,accent);text(label,61,y-17,8,true,accent);
   wrapped.forEach((line,i)=>text(line,61,y-31-i*12,7.2));
   y-=h+12;
  };
  adminSection('Units with Outstanding Marks',outstandingText,'0.68 0.08 0.08');
  const recommendation=snap.recommendation||('NOT RECOMMENDED FOR GRADUATION — Marks are not complete ('+outstanding.length+' incomplete units present). Overall '+(summary.overallPercentage==null?(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'):n(summary.overallPercentage).toFixed(1)+'%')+'. Units will be graded once the outstanding marks are entered.');
  adminSection('Graduation Recommendation',recommendation,'0.68 0.08 0.08');
  adminSection('Tutor Comment',snap.tutorComment||snap.systemComments?.tutor||'Marks are not yet complete — full remarks will be appended once outstanding marks are entered.');
  adminSection('Principal Comment',snap.principalComment||snap.systemComments?.principal||'Marks are not yet complete — the principal’s full comments will be appended once marks are complete.');
  text('This administrative page is for internal records only — it is not part of the student’s copy.',48,42,7,false,'0.42 0.42 0.42');
  footer();pages.push(lines);
 }
 const objs:string[]=[];const obj=(v:string)=>{objs.push(v);return objs.length;};const catalog=obj(''),pageTree=obj(''),fontR=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),fontB=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'),pageIds:number[]=[],contentIds:number[]=[];const logo=await loadLogoJpeg(logoSetting),qr=await loadQrJpeg(report.public_token),passport=await loadPassportJpeg(snap.student?.profilePhotoUrl),signature=stampSignature;let logoId=0,qrId=0,passportId=0,signatureId=0,gsId=0;if(logo){logoId=obj(`<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${logo.hex.length+1} >>\nstream\n${logo.hex}>\nendstream`);gsId=obj('<< /Type /ExtGState /ca 0.075 /CA 0.075 >>');}if(qr){qrId=obj(`<< /Type /XObject /Subtype /Image /Width ${qr.width} /Height ${qr.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${qr.hex.length+1} >>\nstream\n${qr.hex}>\nendstream`);}if(passport){passportId=obj(`<< /Type /XObject /Subtype /Image /Width ${passport.width} /Height ${passport.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${passport.hex.length+1} >>\nstream\n${passport.hex}>\nendstream`);}if(signature){signatureId=obj(`<< /Type /XObject /Subtype /Image /Width ${signature.width} /Height ${signature.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${signature.hex.length+1} >>\nstream\n${signature.hex}>\nendstream`);}
 pages.forEach((p,i)=>{let stream=p.join('\n');if(logo)stream='q /GS1 gs 190 260 232 232 cm /Logo Do Q\n'+stream+(i===0?'\nq 58 0 0 58 48 733 cm /Logo Do Q\n':'');if(qr&&i===0)stream+='\nq 58 0 0 58 506 733 cm /Qr Do Q\nBT /B 5.5 Tf 0.10 0.22 0.38 rg 506 725 Td (SCAN TO VERIFY) Tj ET\n';if(passport&&i===0){const pw=Math.min(86,96*passport.width/passport.height),ph=Math.min(96,86*passport.height/passport.width),px=466+(98-pw)/2,py=522+(96-ph)/2;stream+='\nq '+pw+' 0 0 '+ph+' '+px+' '+py+' cm /Passport Do Q\n';}if(stampCommands.length)stream+='\n'+stampCommands.join('\n')+'\n';contentIds.push(obj(`<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`));pageIds.push(obj(''));});
 objs[catalog-1]=`<< /Type /Catalog /Pages ${pageTree} 0 R >>`;objs[pageTree-1]=`<< /Type /Pages /Kids [${pageIds.map(i=>i+' 0 R').join(' ')}] /Count ${pageIds.length} >>`;
 pageIds.forEach((id,i)=>objs[id-1]=`<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /R ${fontR} 0 R /B ${fontB} 0 R >> ${(logo||qr||passport||signature)?' /XObject << '+(logo?'/Logo '+logoId+' 0 R ':'')+(qr?'/Qr '+qrId+' 0 R ':'')+(passport?'/Passport '+passportId+' 0 R ':'')+(signature?'/Signature '+signatureId+' 0 R':'')+' >>':''} ${logo?' /ExtGState << /GS1 '+gsId+' 0 R >>':''} >> /Contents ${contentIds[i]} 0 R >>`);
 let out='%PDF-1.4\n',offsets=[0],byteOffset=new TextEncoder().encode(out).length;objs.forEach((o,i)=>{offsets.push(byteOffset);const part=`${i+1} 0 obj\n${o}\nendobj\n`;out+=part;byteOffset+=new TextEncoder().encode(part).length;});const xref=byteOffset;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`;offsets.slice(1).forEach(v=>out+=String(v).padStart(10,'0')+' 00000 n \n');out+=`trailer\n<< /Size ${objs.length+1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;return new Blob([new TextEncoder().encode(out)],{type:'application/pdf'});
}
export async function downloadReportCardPdf(report:Report,options:Options={}){
 // Read the currently saved stamp designer settings at issue time; never rely on stale defaults.
 const stamp=await fetchStampDesign('academic');
 const blob=await pdfBlob(report,options,stamp),name=txt(report.student_name||report.snapshot?.student?.name||'student').replace(/[^A-Za-z0-9_-]+/g,'_'),kind=options.documentType==='transcript'?'Transcript':'Report_Card',url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Navstar_${kind}_${name}.pdf`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
