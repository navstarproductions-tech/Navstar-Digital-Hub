import { fetchStampDesign } from '@/lib/rubberStamp';
type Report={report_card_no?:string;period_label?:string;status?:string;public_token?:string|null;snapshot_json?:string|object;snapshot?:any;issued_at?:string;student_name?:string;course_title?:string};
type Options={adminCopy?:boolean;documentType?:'report-card'|'transcript'};
const txt=(v:any)=>String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' ').trim();
const pdfText=(v:any)=>txt(v).replace(/([\\()])/g,'\\$1');
const n=(v:any)=>Number.isFinite(Number(v))?Number(v):0;
async function loadLogoJpeg(configuredUrl?:string|null):Promise<{hex:string;width:number;height:number}|null>{
 const candidates=[String(configuredUrl||'').trim(),'/Navstar_Official_Logo.jpg','/navstar-logo.webp'].filter(Boolean);
 for(const source of Array.from(new Set(candidates))){
  try{
   const response=await fetch(source,{cache:'no-store',credentials:'same-origin'});
   if(!response.ok)continue;
   const bitmap=await createImageBitmap(await response.blob());
   const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
   const ctx=canvas.getContext('2d');if(!ctx){bitmap.close();continue;}
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0);bitmap.close();
   const raw=atob(canvas.toDataURL('image/jpeg',0.96).split(',')[1]);let hex='';
   for(let i=0;i<raw.length;i++)hex+=raw.charCodeAt(i).toString(16).padStart(2,'0');
   return {hex,width:canvas.width,height:canvas.height};
  }catch{}
 }
 return null;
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
 const student=snap.student||{},course=snap.course||{},modules=Array.isArray(snap.modules)?snap.modules:[],savedResults=Array.isArray(snap.results)?snap.results:[],results=savedResults.length?savedResults:modules.map((m:any)=>({...m,cat_score:null,practical_score:null,exam_score:null,total_points:null,max_points:null,percentage:null,grade:'MM',remarks:'No published marks recorded',result_status:'incomplete'})),summary=snap.summary||{},attendance=snap.attendance||{},completionRequirements=snap.completionRequirements||{},transcript=options.documentType==='transcript',adminCopy=options.adminCopy===true,name=txt(student.name||report.student_name||'Student'),ref=txt(report.report_card_no||'LIVE');
 const pages:string[][]=[];let lines:string[]=[];let footerCommands:string[]=[];let y=0;
 const text=(s:string,x:number,yy:number,size=8,bold=false,color='0.12 0.20 0.31')=>lines.push('BT /'+(bold?'B':'R')+' '+size+' Tf '+color+' rg '+x.toFixed(2)+' '+yy.toFixed(2)+' Td ('+pdfText(s)+') Tj ET');
 const centered=(s:string,cx:number,yy:number,size=8,bold=false,color='0.12 0.20 0.31')=>{const value=txt(s),approx=value.length*size*(bold?.53:.48);text(value,cx-approx/2,yy,size,bold,color);};
 const fill=(x:number,yy:number,w:number,h:number,c:string)=>lines.push(c+' rg '+x+' '+yy+' '+w+' '+h+' re f');
 const stroke=(x:number,yy:number,w:number,h:number,c='0.62 0.69 0.77',lw=.55)=>lines.push(c+' RG '+lw+' w '+x+' '+yy+' '+w+' '+h+' re S');
 const line=(x1:number,yy1:number,x2:number,yy2:number,c='0.62 0.69 0.77',lw=.45)=>lines.push(c+' RG '+lw+' w '+x1+' '+yy1+' m '+x2+' '+yy2+' l S');
 const fitText=(s:any,x:number,yy:number,w:number,size=7,bold=false,color='0 0 0')=>{const v=txt(s)||'—';let fitted=size;while(fitted>4.2&&v.length*fitted*.49>w)fitted-=.2;text(v,x,yy,fitted,bold,color);};
 const logoSetting=snap.reportCardSettings?.logoUrl||snap.reportCardSettings?.logo_url||snap.settings?.logoUrl||snap.settings?.logo_url;
 const generated=new Date(report.issued_at||Date.now()).toLocaleString('en-GB',{day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Africa/Nairobi'});
 const start=(internal=false)=>{lines=[];if(internal)fill(0,0,612,792,'1 1 1');};
 const footer=()=>{const copyLabel=adminCopy?'ADMIN COPY — VALIDATED INTERNAL RECORD':(transcript?'STUDENT COPY — VALIDATED ACADEMIC RECORD':'STUDENT COPY — VALIDATED ACADEMIC RECORD');const issuedDate=new Date(report.issued_at||Date.now()).toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'Africa/Nairobi'});fill(0,0,612,34,'0.10 0.22 0.38');centered('This is an official academic document of Navstar Digital Hub. Any alteration renders it invalid.',306,26,6.1,true,'1 1 1');centered('P.O. BOX 546-50200 BUNGOMA (K)  |  Ref: '+ref+'  |  '+issuedDate,306,15,5.8,false,'1 1 1');centered(copyLabel,306,5,6.1,true,'0.96 0.82 0.48');};
 start();
 // Centred letterhead with safe margins around a wider logo and a square QR code.
 fill(0,690,612,102,'0.10 0.22 0.38');fill(0,688,612,2,'0.83 0.65 0.22');
 centered('NAVSTAR DIGITAL HUB',306,766,16,true,'1 1 1');
 centered('HOME OF TECHNOCRATS',306,750,8.2,true,'0.96 0.82 0.48');
 centered('P.O. BOX 546-50200 BUNGOMA (K)',306,735,8.5,true,'1 1 1');
 centered('Tel: +254 (0) 797 688 576  |  +254 (0) 706 637 485',306,722,7.4,false,'1 1 1');
 centered('navstardigitalhub@gmail.com',306,709,7.2,false,'1 1 1');
 const title=transcript?'ACADEMIC TRANSCRIPT':'ACADEMIC REPORT FORM';
 fill(36,657,540,23,'0.10 0.22 0.38');stroke(36,657,540,23,'0.83 0.65 0.22',.8);
 centered(title,306,665,12,true,'1 1 1');
 text((transcript?'Transcript No: ':'Report Card No: ')+ref,36,644,7.2,true);
 text('Generated: '+generated,576-(('Generated: '+generated).length*6.8*.48),644,6.8,false,'0.25 0.31 0.39');
 // One integrated student-details table: the passport is a square, row-spanning cell at the right.
 const info=[['Student Name',name],['Reg. / Adm No',student.admissionNumber||student.admission_number||'—'],['Course / Programme',course.title||report.course_title||'—'],['Student ID',student.studentId||student.student_id||student.id||'—'],['Intake / Term',student.intake||report.period_label||'—'],['National ID',student.nationalId||student.national_id||student.id_number||'—'],['Gender',student.gender||'—'],['Date of Birth',student.dateOfBirth||student.date_of_birth||student.dob||'—']];
 const tx=36,tableTop=630,rowH=14,tableBottom=tableTop-4*rowH,photoX=520,photoY=tableBottom,photoW=56,photoH=56,detailPairs=[[36,101,65,177],[278,343,65,177]];
 stroke(tx,tableBottom,540,56,'0.34 0.44 0.56',.8);
 for(let r=0;r<4;r++){
  const yy=tableTop-(r+1)*rowH;
  for(let pair=0;pair<2;pair++){
   const idx=r*2+pair,[labelX,valueX,labelW,valueW]=detailPairs[pair];
   fill(labelX,yy,labelW,rowH,r%2?'0.91 0.94 0.97':'0.86 0.90 0.94');fill(valueX,yy,valueW,rowH,r%2?'1 1 1':'0.98 0.99 1');
   stroke(labelX,yy,labelW+valueW,rowH,'0.62 0.69 0.77',.45);line(valueX,yy,valueX,yy+rowH,'0.62 0.69 0.77',.45);
   fitText(info[idx][0],labelX+4,yy+5.5,labelW-8,6.5,true,'0.10 0.22 0.36');
   fitText(info[idx][1],valueX+4,yy+5.5,valueW-8,7.0,false);
  }
 }
 fill(photoX,photoY,photoW,photoH,'1 1 1');stroke(photoX,photoY,photoW,photoH,'0.34 0.44 0.56',.8);
 y=photoY-8;
 // Results table: merged centred heading, larger readable rows, complete grid, one TOTAL column only.
 const left=36,fullW=540,titleH=19,colH=17;
 fill(left,y-titleH,fullW,titleH,'0.10 0.22 0.38');stroke(left,y-titleH,fullW,titleH,'0.83 0.65 0.22',.65);
 centered(transcript?'ACADEMIC HISTORY — GRADES':'ACADEMIC PERFORMANCE — UNIT MARKS',306,y-13,12,true,'1 1 1');
 y-=titleH;
 const adminReport=adminCopy&&!transcript;
 const widths=transcript?[28,72,208,54,55,123]:adminReport?[28,65,245,100,102]:[24,52,154,44,48,48,48,42,80];
 const headers=transcript?['S/N','MODULE CODE','MODULE TITLE','DURATION','GRADE','TUTOR']:adminReport?['#','CODE','MODULE / UNIT','MARKS','GRADE']:['#','CODE','MODULE / UNIT','CAT','PRAC','FINAL','TOTAL','GRADE','REMARKS'];
 const starts:number[]=[];let xx=left;widths.forEach(w=>{starts.push(xx);xx+=w;});
 const cellLines=(value:any,maxChars:number)=>{const words=txt(value)||'—',parts=words.split(' '),out:string[]=[];let current='';for(const word of parts){if(word.length>maxChars){if(current){out.push(current);current='';}for(let p=0;p<word.length;p+=maxChars)out.push(word.slice(p,p+maxChars));continue;}const next=current?current+' '+word:word;if(next.length>maxChars&&current){out.push(current);current=word;}else current=next;}if(current)out.push(current);return out;};
 const drawCell=(x:number,yy:number,w:number,h:number,value:any,head=false,bold=false,size=6.4)=>{
  fill(x,yy,w,h,head?'0.88 0.92 0.96':'1 1 1');stroke(x,yy,w,h,'0.55 0.63 0.72',.48);
  const raw=txt(value)||'—',available=w-7;let fitted=size;while(fitted>4.2&&raw.length*fitted*.49>available)fitted-=.2;
  const wrapped=fitted<=4.2&&raw.length*fitted*.49>available?cellLines(raw,Math.max(3,Math.floor(available/(size*.49)))):[raw],lineH=fitted+1,blockH=wrapped.length*lineH;
  wrapped.forEach((part,i)=>text(part,x+3,yy+(h+blockH)/2-lineH*(i+1)+1,fitted,head||bold,head?'0.10 0.22 0.38':'0 0 0'));
 };
 for(let j=0;j<headers.length;j++)drawCell(starts[j],y-colH,widths[j],colH,headers[j],true,true,6.2);
 y-=colH;
 const rowFont=6.4,minimumRowH=12,lineH=rowFont+1;
 const rowData=results.length?results:[{title:'No module records returned',grade:'—'}];
 rowData.forEach((r:any,i:number)=>{
  const durationText=String(course.duration||course.course_duration||4).replace(/[^0-9.]/g,'').replace(/\\.0+$/,'')||'4';
  const tutorSource=String(r.tutor_name||r.tutorName||r.tutor||r.assigned_tutor||'').trim();
  const tutorInitials=tutorSource.split(/\\s+/).filter(Boolean).map((part:string)=>part[0]).join('').toUpperCase().slice(0,3)||'—';
  const marksValue=r.total_points==null?'—':Math.round(n(r.total_points)).toFixed(2);
  const vals=transcript?[String(i+1),r.code||r.module_code||'—',r.title||r.module_name||'Module',durationText,r.grade||'I',tutorInitials]:adminReport?[String(i+1),r.code||r.module_code||'—',r.title||r.module_name||r.module_title||'Module',marksValue,r.grade||'I']:[String(i+1),r.code||r.module_code||'—',r.title||r.module_name||r.module_title||'Module',r.cat_score==null?'MM':Math.round(n(r.cat_score)).toFixed(2),r.practical_score==null?'MM':Math.round(n(r.practical_score)).toFixed(2),r.exam_score==null?'MM':Math.round(n(r.exam_score)).toFixed(2),marksValue,r.grade||'I',r.remarks||'—'];
  const lineCount=Math.max(...vals.map((v,j)=>cellLines(v,Math.max(3,Math.floor((widths[j]-7)/(rowFont*.49)))).length));
  const bodyRowH=Math.max(minimumRowH,lineCount*lineH+4),yy=y-bodyRowH;
  vals.forEach((v,j)=>drawCell(starts[j],yy,widths[j],bodyRowH,v,false,j===0||(!transcript&&j===7),rowFont));
  y=yy;
 });
 const calculatedMarks=results.map((r:any)=>r.percentage!=null?n(r.percentage):r.max_points!=null&&n(r.max_points)>0?n(r.total_points)/n(r.max_points)*100:null).filter((v:any)=>v!=null&&Number.isFinite(v));
 const meanScore=summary.mean!=null?Math.round(n(summary.mean)): (modules.length?Math.round(calculatedMarks.reduce((a:number,b:number)=>a+b,0)/modules.length):null);
 const configuredBands=(Array.isArray(snap.grading)?snap.grading:[]).filter((g:any)=>g&&String(g.grade||'').toUpperCase()!=='I'&&Number.isFinite(Number(g.min))&&Number.isFinite(Number(g.max))&&Number(g.min)>=0&&Number(g.max)<=100&&Number(g.max)>=Number(g.min)).sort((a:any,b:any)=>Number(b.max)-Number(a.max));
 const matchedBand=meanScore==null?null:configuredBands.find((g:any)=>meanScore>=Number(g.min)&&meanScore<=Number(g.max));
 const overallGrade=txt(summary.overallGrade||summary.grade||matchedBand?.grade||'I'),classification=txt(summary.classification||matchedBand?.classification||matchedBand?.remarks||'Incomplete'),incomplete=overallGrade.toUpperCase()==='I'||classification.toLowerCase()==='incomplete'||results.some((r:any)=>['I','MM'].includes(String(r.grade||'').toUpperCase())||r.result_status==='incomplete');
 if(!transcript){
  // Compact merged totals row and a distinct highlighted mean-performance panel directly below the marks grid.
  const totalMarks=results.reduce((sum:number,r:any)=>sum+(r.total_points==null?0:n(r.total_points)),0);
  const markedUnits=results.filter((r:any)=>r.total_points!=null&&Number.isFinite(Number(r.total_points))).length;
  const unitCount=modules.length||results.length;
  const averagePerTotalUnit=unitCount?Math.round(totalMarks/unitCount):null;
  const totalRowY=y-18;
  const totalCellW=fullW/3;
  const totalCells=[['TOTAL MARKS',markedUnits?Math.round(totalMarks).toFixed(2):'—'],['AVERAGE',averagePerTotalUnit==null?'—':averagePerTotalUnit.toFixed(2)],['UNITS',markedUnits+' OF '+unitCount]];
  totalCells.forEach((item,i)=>{const x=left+i*totalCellW;fill(x,totalRowY,totalCellW,18,i%2?'0.96 0.97 0.98':'0.91 0.95 0.98');stroke(x,totalRowY,totalCellW,18,'0.34 0.44 0.56',.7);fitText(item[0]+': '+item[1],x+5,totalRowY+6.2,totalCellW-10,7.2,true,'0 0 0');});
  y=totalRowY-7;
  const meanPct=summary.overallPercentage==null?(meanScore==null?null:meanScore):n(summary.overallPercentage);
  const meanText=meanPct==null?'—':Math.round(meanPct).toFixed(2)+'%';
  const meanGradeText=overallGrade+(classification&&classification!=='Incomplete'?' — '+classification:'');
  const bandY=y-29;
  fill(left,bandY,fullW,25,'0.91 0.96 0.94');stroke(left,bandY,fullW,25,'0.10 0.45 0.34',1.0);
  fill(left,bandY,4,25,'0.10 0.45 0.34');
  text('MEAN SCORE:',left+13,bandY+9,7.2,true,'0.10 0.32 0.25');
  text(meanText,left+83,bandY+8,10,true,'0.10 0.22 0.38');
  line(left+181,bandY+5,left+181,bandY+20,'0.45 0.62 0.55',.7);
  text('MEAN GRADE:',left+194,bandY+9,7.2,true,'0.10 0.32 0.25');
  fitText(meanGradeText,left+270,bandY+8,fullW-282,8.2,true,'0.10 0.22 0.38');
  y=bandY-7;
 // Side-by-side summary and grading tables immediately follow the results.
 const gradeRows=configuredBands.length?configuredBands:[{grade:'A',classification:'Distinction',min:80,max:100},{grade:'B+',classification:'Credit (High)',min:70,max:79},{grade:'B',classification:'Credit (Low)',min:60,max:69},{grade:'C',classification:'Pass',min:50,max:59},{grade:'D',classification:'Referral',min:40,max:49},{grade:'F',classification:'Fail',min:0,max:39}];
 y-=6;const summaryTop=y,summaryX=36,summaryW=238,gradeX=282,gradeW=294,head=19,sRow=12;
 fill(summaryX,summaryTop-head,summaryW,head,'0.10 0.22 0.38');stroke(summaryX,summaryTop-head,summaryW,head);centered('ACADEMIC SUMMARY',summaryX+summaryW/2,summaryTop-13,12,true,'1 1 1');
 fill(gradeX,summaryTop-head,gradeW,head,'0.10 0.22 0.38');stroke(gradeX,summaryTop-head,gradeW,head);centered('GRADING SYSTEM',gradeX+gradeW/2,summaryTop-13,12,true,'1 1 1');
 const summaryRows=[['Mean Score',meanScore==null?'—':meanScore.toFixed(2)],['Overall %',summary.overallPercentage==null?(meanScore==null?'—':meanScore.toFixed(2)+'%'):Math.round(n(summary.overallPercentage)).toFixed(2)+'%'],['Overall Grade',overallGrade],['Classification',classification],['Attendance',attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%'],['Minimum Requirements',completionRequirements.passed===true?'MET':completionRequirements.passed===false?'NOT MET':'PENDING']];
 let summaryY=summaryTop-head;
 summaryRows.forEach((r)=>{
  const fz=6.4,labelLines=cellLines(r[0],Math.floor(105/(fz*.49))),valueLines=cellLines(r[1],Math.floor((summaryW-119)/(fz*.49)));
  const linesNeeded=Math.max(labelLines.length,valueLines.length),rh=Math.max(sRow,linesNeeded*(fz+1)+4),yy=summaryY-rh;
  drawCell(summaryX,yy,112,rh,r[0],false,true,fz);drawCell(summaryX+112,yy,summaryW-112,rh,r[1],false,false,fz);summaryY=yy;
 });
 // The grading table begins at the same header baseline as the summary table.
 const gradeHeaderY=summaryTop-head-11;
 drawCell(gradeX,gradeHeaderY,43,11,'GRADE',true,true,5.5);drawCell(gradeX+43,gradeHeaderY,174,11,'CLASSIFICATION',true,true,5.5);drawCell(gradeX+217,gradeHeaderY,gradeW-217,11,'RANGE',true,true,5.5);
 let gradeBottom=gradeHeaderY;
 const gRow=gradeRows.length>7?8.5:9.2;
 gradeRows.forEach((g:any)=>{
  const fz=6.0,classificationLines=cellLines(g.classification||g.remarks||'',Math.floor(167/(fz*.49))).length;
  const rh=Math.max(gRow,classificationLines*(fz+1)+3),yy=gradeBottom-rh;
  drawCell(gradeX,yy,43,rh,g.grade,false,true,fz);drawCell(gradeX+43,yy,174,rh,g.classification||g.remarks||'',false,false,fz);drawCell(gradeX+217,yy,gradeW-217,rh,Number(g.min)+'–'+Number(g.max)+'%',false,false,fz);gradeBottom=yy;
 });
 const summaryBottom=Math.min(summaryY,gradeBottom);
 y=summaryBottom-10;
 if(incomplete){fill(36,y-12,540,13,'1 0.93 0.91');stroke(36,y-12,540,13,'0.78 0.16 0.12',.55);text('INCOMPLETE (I) — Outstanding assessment marks remain.',43,y-8,6.6,true,'0.68 0.08 0.08');y-=18;}
 // Comment body text matches the compact 6.4 pt table typography and wraps within each panel.
 const commentsTop=y-1,commentX=36,commentW=540,commentFont=6.4;
 const wrapWords=(value:string,maxChars:number)=>{const words=txt(value||'No comment recorded.').split(' '),wrapped:string[]=[];let current='';for(const word of words){const next=current?current+' '+word:word;if(next.length>maxChars&&current){wrapped.push(current);current=word;}else current=next;}if(current)wrapped.push(current);return wrapped;};
 const reqPassed=completionRequirements.passed===true;
 const reqPending=completionRequirements.passed!==true&&completionRequirements.passed!==false;
 const unmet=Array.isArray(completionRequirements.unmetRequirements)?completionRequirements.unmetRequirements:Array.isArray(completionRequirements.missing)?completionRequirements.missing:[];
 const recommendationText=reqPassed
  ?'All recorded academic and minimum completion requirements have been met. Recommendation: the student is academically eligible to proceed for graduation, subject to final institutional verification, approval of the official results and any required administrative clearance.'
  :reqPending
   ?'Graduation recommendation is pending. The minimum completion requirements have not been confirmed in the saved academic record. Verify completion of all required units, assessments, attendance and institutional clearances before making a graduation decision.'
   :'The student is not yet recommended for graduation. Complete the outstanding minimum requirements'+(unmet.length?': '+unmet.map((v:any)=>txt(typeof v==='string'?v:(v.label||v.name||v.title||'Requirement'))).join('; '):' including any incomplete units, missing assessments or required institutional clearances')+'. Update the academic record and reassess graduation eligibility after completion.';
 const commentChars=Math.floor((commentW-20)/(commentFont*.49));
 const tutorLines=wrapWords(snap.tutorComment||snap.systemComments?.tutor||'No tutor comment recorded.',commentChars);
 const principalLines=wrapWords(snap.principalComment||snap.systemComments?.principal||'No principal comment recorded.',commentChars);
 const recommendationLines=wrapWords(recommendationText,commentChars);
 const lineH=commentFont+2.0,headH=12;
 const comment=(label:string,wrapped:string[],top:number)=>{
  const boxH=headH+7+wrapped.length*lineH+4,bottom=top-boxH;
  fill(commentX,bottom,commentW,boxH,'0.98 0.99 1');stroke(commentX,bottom,commentW,boxH,'0.62 0.69 0.77',.65);
  fill(commentX,top-headH,commentW,headH,'0.10 0.22 0.38');centered(label,commentX+commentW/2,top-8.5,7.2,true,'1 1 1');
  wrapped.forEach((part,i)=>text(part,commentX+9,top-headH-8-(i*lineH),commentFont,false));
  return bottom;
 };
 const tutorBottom=comment('TUTOR COMMENT',tutorLines,commentsTop);
 const principalBottom=comment('PRINCIPAL COMMENT',principalLines,tutorBottom-5);
 const recommendationBottom=comment('GRADUATION RECOMMENDATION',recommendationLines,principalBottom-5);
 // Dedicated, aligned signing spaces for the tutor and principal.
 const signTop=recommendationBottom-7,signGap=12,signW=(commentW-signGap)/2,signH=28,signY=signTop-signH;
 [[commentX,'ADMINISTRATOR / PRINCIPAL SIGNATURE']].forEach(([sx,label]:any)=>{
  fill(sx,signY,commentW,signH,'1 1 1');stroke(sx,signY,commentW,signH,'0.62 0.69 0.77',.65);
  text(label,sx+7,signY+19,6.2,true,'0.10 0.22 0.38');
  line(sx+7,signY+8,sx+commentW-7,signY+8,'0.35 0.43 0.52',.65);
 });
 } else {
  // Transcripts carry the same academic feedback, but only the administrator signs.
  const commentX=36,commentW=540,fontSize=6.4,lineHeight=8.4,headerHeight=12;
  const wrap=(value:any)=>{const words=txt(value||'Not recorded.').split(' '),out:string[]=[];let current='';for(const word of words){const next=current?current+' '+word:word;if(next.length>Math.floor((commentW-18)/(fontSize*.49))&&current){out.push(current);current=word;}else current=next;}if(current)out.push(current);return out;};
  const completion=snap.completionRequirements||{};
  const missing=Array.isArray(completion.unmetRequirements)?completion.unmetRequirements:Array.isArray(completion.missing)?completion.missing:[];
  const recommendation=txt(snap.recommendation||snap.principalRecommendation||(completion.passed===true
   ?'The student has met the recorded minimum academic requirements. Proceed to final institutional verification and clearance.'
   :completion.passed===false
    ?'The student is not yet recommended for completion. Address outstanding units, assessments and institutional requirements before reassessment.'
    :'Review outstanding academic records, assessment completion, attendance and institutional clearances before making a final progression or graduation decision.'+(missing.length?' Outstanding: '+missing.map((v:any)=>txt(typeof v==='string'?v:(v.label||v.name||v.title||'Requirement'))).join('; '):'')));
  const panel=(label:string,value:any,top:number)=>{
   const rows=wrap(value),height=headerHeight+7+rows.length*lineHeight+4,bottom=top-height;
   fill(commentX,bottom,commentW,height,'0.98 0.99 1');stroke(commentX,bottom,commentW,height,'0.62 0.69 0.77',.65);
   fill(commentX,top-headerHeight,commentW,headerHeight,'0.10 0.22 0.38');centered(label,306,top-8.5,7.2,true,'1 1 1');
   rows.forEach((row,i)=>text(row,commentX+9,top-headerHeight-8-i*lineHeight,fontSize,false));
   return bottom;
  };
  y-=7;
  y=panel('TUTOR COMMENT',snap.tutorComment||snap.systemComments?.tutor||'No tutor comment recorded.',y)-5;
  y=panel('ADMINISTRATOR COMMENT',snap.principalComment||snap.systemComments?.principal||'No administrator comment recorded.',y)-5;
  y=panel('COMMENTS & RECOMMENDATIONS',recommendation,y)-7;
  const signY=y-29;
  fill(commentX,signY,commentW,28,'1 1 1');stroke(commentX,signY,commentW,28,'0.62 0.69 0.77',.65);
  text('ADMINISTRATOR / PRINCIPAL SIGNATURE',commentX+7,signY+19,6.2,true,'0.10 0.22 0.38');
  line(commentX+7,signY+8,commentX+commentW-7,signY+8,'0.35 0.43 0.52',.65);
 }
 // The official validity, postal address, reference, issue date and copy classification are printed in the footer.
 const stampSignature=await loadPassportJpeg(stamp.signature_url);
 const stampCommands:string[]=[];
 if(stamp.stampEnabled!==false){
  const rgb=(value:string)=>{let h=String(value||'').replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');return /^[0-9a-f]{6}$/i.test(h)?[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255):[0.12,0.23,0.54];};
  const main=rgb(stamp.stamp_color||({'Royal Blue':'#1e3a8a','Emerald Green':'#047857','Gold':'#b08a12','Brand Primary':'#1e3a8a'}[stamp.color_scheme]||'#1e3a8a'));
  const dateInk=rgb(stamp.date_color||'#dc2626'),ink=main.map(v=>v.toFixed(3)).join(' '),red=dateInk.map(v=>v.toFixed(3)).join(' ');
  const sw=Math.max(105,Math.min(150,(Number(stamp.stampWidthMm)||55)*2.55)),sh=sw*.66,margin=Math.max(12,(Number(stamp.stampMarginMm)||8)*2.8346);
  // Receipt-style seal is drawn last in a reserved lower-right zone, clear of all report wording.
  const sx=612-margin-sw,sy=40;
  const sealText=(value:string,yy:number,size:number,color=ink)=>{const v=txt(value).toUpperCase(),fit=Math.min(size,(sw*.88)/Math.max(1,v.length*.52)),approx=v.length*fit*.52;stampCommands.push('BT /B '+fit.toFixed(2)+' Tf '+color+' rg '+(sx+sw/2-approx/2).toFixed(2)+' '+yy.toFixed(2)+' Td ('+pdfText(v)+') Tj ET');};
  stampCommands.push(ink+' RG 1.05 w');
  if(stamp.shape==='Oval'){const cx=sx+sw/2,cy=sy+sh/2,rx=sw/2,ry=sh/2,k=.55228475;stampCommands.push((cx-rx)+' '+cy+' m '+(cx-rx)+' '+(cy+k*ry)+' '+(cx-k*rx)+' '+(cy+ry)+' '+cx+' '+(cy+ry)+' c '+(cx+k*rx)+' '+(cy+ry)+' '+(cx+rx)+' '+(cy+k*ry)+' '+(cx+rx)+' '+cy+' c '+(cx+rx)+' '+(cy-k*ry)+' '+(cx+k*rx)+' '+(cy-ry)+' '+cx+' '+(cy-ry)+' c '+(cx-k*rx)+' '+(cy-ry)+' '+(cx-rx)+' '+(cy-k*ry)+' '+(cx-rx)+' '+cy+' c S');}
  else stampCommands.push(sx+' '+sy+' '+sw+' '+sh+' re S '+(sx+3.2)+' '+(sy+3.2)+' '+(sw-6.4)+' '+(sh-6.4)+' re S');
  const office=String(stamp.office_line||'OFFICE OF THE PRINCIPAL'),institution=String(stamp.institution_name||'NAVSTAR DIGITAL HUB'),address=String(stamp.address_line||'P.O BOX 546-50200, BUNGOMA (K)').split(',').map((v:string)=>v.trim()).filter(Boolean),dateLabel=new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'Africa/Nairobi'}).toLocaleUpperCase();
  // Vertically balance the stamp wording through the centre of the frame, with a centred signature area.
  const stampLines=[office,institution,address[0]||'',...(address.length>1?[address.slice(1).join(', ')] : []),dateLabel];
  const stampTop=sy+sh*.82,stampBottom=sy+sh*.34,stampStep=stampLines.length>1?(stampTop-stampBottom)/(stampLines.length-1):0;
  stampLines.forEach((value,i)=>sealText(value,stampTop-i*stampStep,i===1?sw*.066:sw*.048,i===stampLines.length-1?red:ink));
  const sign=(String(stamp.sign_label||'SIGN').toUpperCase()+':'),signY=sy+sh*.12,signSize=sw*.045,signWidth=Math.min(sw*.30,Math.max(28,sign.length*signSize*.54));
  const signX=sx+sw*.13,lineStart=signX+signWidth+5,lineEnd=sx+sw*.88;
  stampCommands.push('BT /B '+signSize.toFixed(2)+' Tf '+ink+' rg '+signX.toFixed(2)+' '+(signY-1).toFixed(2)+' Td ('+pdfText(sign)+') Tj ET');
  stampCommands.push(ink+' RG 0.7 w '+lineStart.toFixed(2)+' '+signY.toFixed(2)+' m '+lineEnd.toFixed(2)+' '+signY.toFixed(2)+' l S');
  if(stampSignature)stampCommands.push('q '+(sw*.34)+' 0 0 '+(sh*.13)+' '+(sx+sw*.33)+' '+(sy+sh*.015)+' cm /Signature Do Q');
 }
 const footerStart=lines.length;footer();footerCommands=lines.splice(footerStart);pages.push(lines);
 if(adminCopy){
  // Page two is a separate admin-only continuation: no letterhead, QR, logo, watermark or stamp.
  start(true);text('ADMIN COPY — INTERNAL USE ONLY (NOT ISSUED TO STUDENTS)',36,752,11,true,'0.65 0.08 0.08');
  text(name+' — '+txt(course.title||report.course_title||'Course'),36,726,12,true);
  text('Adm: '+txt(student.admissionNumber||student.admission_number||'—')+'  |  Ref: '+ref+'  |  Generated: '+generated,36,706,7.3);
  fill(36,692,540,1,'0.82 0.84 0.87');
  const kpis=[['Overall Percentage',summary.overallPercentage==null?(meanScore==null?'—':meanScore.toFixed(2)+'%'):Math.round(n(summary.overallPercentage)).toFixed(2)+'%'],['Overall Grade',overallGrade+' — '+classification],['Fee Balance (KES)',n(summary.balance).toLocaleString('en-KE')],['Attendance Rate',attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%']];
  kpis.forEach((item,i)=>{const x=36+(i%2)*276,yy=610-Math.floor(i/2)*72;fill(x,yy,264,58,i%2?'0.95 0.97 0.99':'0.96 0.97 0.98');stroke(x,yy,264,58);text(item[0],x+12,yy+39,7.2,true,'0.28 0.35 0.44');text(item[1],x+12,yy+15,12,true,'0.10 0.22 0.38');});
  y=452;
  const outstanding=results.filter((r:any)=>!r.grade||['I','MM'].includes(String(r.grade).toUpperCase())||r.result_status==='incomplete');
  const outstandingText=outstanding.map((r:any)=>txt(r.title||r.module_name||r.module_title||'Unit')+' ('+txt(r.grade||'I')+')').join(', ')||'None';
  const adminSection=(label:string,value:string,accent='0.10 0.22 0.38')=>{const clean=txt(value||'Not recorded.'),max=118,wrapped:string[]=[];for(let i=0;i<clean.length;i+=max)wrapped.push(clean.slice(i,i+max));const h=Math.max(45,29+wrapped.length*11),headH=17;fill(36,y-h,540,h,'0.99 0.99 1');stroke(36,y-h,540,h,'0.62 0.69 0.77',.55);fill(36,y-headH,540,headH,accent);centered(label,306,y-12,12,true,'1 1 1');wrapped.forEach((v,i)=>text(v,48,y-headH-13-i*11,7.1));y-=h+9;};
  adminSection('UNITS WITH OUTSTANDING MARKS',outstandingText,'0.68 0.08 0.08');
  const recommendation=snap.recommendation||('NOT RECOMMENDED FOR GRADUATION — Marks are not complete ('+outstanding.length+' incomplete units present). Overall '+(summary.overallPercentage==null?(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'):Math.round(n(summary.overallPercentage)).toFixed(2)+'%')+'. Units will be graded once the outstanding marks are entered.');
  adminSection('GRADUATION RECOMMENDATION',recommendation,'0.68 0.08 0.08');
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
  // A4 is 49.89 pt taller than the former Letter canvas. Move the report content
  // upward as one layout so the letterhead touches the top margin and all internal
  // spacing remains unchanged. Draw the footer and official seal separately so they
  // remain anchored to the physical bottom edge.
  const a4WidthScale=595.276/612,a4TopOffset=841.89-792;
  stream='q '+a4WidthScale.toFixed(6)+' 0 0 1 0 0 cm\nq 1 0 0 1 0 '+a4TopOffset.toFixed(3)+' cm\n'+stream+'\nQ';
  if(i===0&&logo){
   stream+='\nq /GS1 gs 520 0 0 520 46 '+(136+a4TopOffset/2).toFixed(2)+' cm /Logo Do Q';
   stream+='\nq /GS1 gs BT /B 34 Tf 0.78 0.82 0.86 rg 0.20 Tc 105 '+(430+a4TopOffset/2).toFixed(2)+' Td (VALIDATED RESULTS) Tj ET Q';
   stream+='\nq 66 0 0 66 40 '+(706+a4TopOffset).toFixed(2)+' cm /Logo Do Q';
  }
  if(i===0&&qr){
   stream+='\n1 1 1 rg 508 '+(704+a4TopOffset).toFixed(2)+' 70 70 re f';
   stream+='\n0.82 0.86 0.91 RG 0.45 w 508 '+(704+a4TopOffset).toFixed(2)+' 70 70 re S';
   stream+='\nq 66 0 0 66 510 '+(706+a4TopOffset).toFixed(2)+' cm /Qr Do Q';
   stream+='\nBT /B 5.1 Tf 1 1 1 rg 520 '+(698+a4TopOffset).toFixed(2)+' Td (SCAN TO VERIFY) Tj ET';
  }
  if(i===0&&passport){const boxX=photoX+1,boxY=photoY+1+a4TopOffset,boxW=photoW-2,boxH=photoH-2;stream+='\nq '+boxX+' '+boxY+' '+boxW+' '+boxH+' re W n '+boxW+' 0 0 '+boxH+' '+boxX+' '+boxY+' cm /Passport Do Q';}
  // Close only the vertical content shift; keep the horizontal A4 fit active
  // for the seal and footer too, so every element shares the same page width.
  stream+='\nQ';
  if(i===0&&stampCommands.length)stream+='\n'+stampCommands.join('\n');
  if(i===0&&footerCommands.length)stream+='\n'+footerCommands.join('\n');
  stream+='\nQ';
  contentIds.push(obj('<< /Length '+new TextEncoder().encode(stream).length+' >>\nstream\n'+stream+'\nendstream'));pageIds.push(obj(''));
 });
 objs[catalog-1]='<< /Type /Catalog /Pages '+pageTree+' 0 R >>';objs[pageTree-1]='<< /Type /Pages /Kids ['+pageIds.map(i=>i+' 0 R').join(' ')+'] /Count '+pageIds.length+' >>';
 pageIds.forEach((id,i)=>objs[id-1]='<< /Type /Page /Parent '+pageTree+' 0 R /MediaBox [0 0 595.276 841.89] /Resources << /Font << /R '+fontR+' 0 R /B '+fontB+' 0 R >> '+(i===0&&(logo||qr||passport||signature)?' /XObject << '+(logo?'/Logo '+logoId+' 0 R ':'')+(qr?'/Qr '+qrId+' 0 R ':'')+(passport?'/Passport '+passportId+' 0 R ':'')+(signature?'/Signature '+signatureId+' 0 R':'')+' >>':'' )+(i===0&&logo?' /ExtGState << /GS1 '+gsId+' 0 R >>':'')+' >> /Contents '+contentIds[i]+' 0 R >>');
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
