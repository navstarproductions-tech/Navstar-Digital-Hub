type Report={report_card_no?:string;period_label?:string;status?:string;public_token?:string|null;snapshot_json?:string|object;snapshot?:any;issued_at?:string;student_name?:string;course_title?:string};
type Options={adminCopy?:boolean;documentType?:'report-card'|'transcript'};
const txt=(v:any)=>String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' ').trim();
const pdfText=(v:any)=>txt(v).replace(/([\\()])/g,'\\$1');
const n=(v:any)=>Number.isFinite(Number(v))?Number(v):0;
function pdfBlob(report:Report,options:Options){
 let snap:any={};try{const raw=report.snapshot_json??report.snapshot;snap=typeof raw==='string'?JSON.parse(raw):raw||{};}catch{}
 const student=snap.student||{},course=snap.course||{},results=Array.isArray(snap.results)?snap.results:[],summary=snap.summary||{},attendance=snap.attendance||{},transcript=options.documentType==='transcript',title=transcript?'ACADEMIC TRANSCRIPT':'ACADEMIC REPORT CARD',name=txt(student.name||report.student_name||'Student'),date=new Date(report.issued_at||Date.now()).toLocaleDateString('en-KE');
 const pages:string[][]=[];let lines:string[]=[];let y=744;
 const text=(s:string,x=48,yy=y,size=9,bold=false,color='0.12 0.20 0.31')=>lines.push(`BT /F${bold?'B':'R'} ${size} Tf ${color} rg ${x} ${yy} Td (${pdfText(s)}) Tj ET`);
 const fill=(x:number,yy:number,w:number,h:number,c:string)=>lines.push(`${c} rg ${x} ${yy} ${w} ${h} re f`);
 const start=()=>{lines=[];fill(0,748,612,44,'0.10 0.22 0.38');text('NAVSTAR DIGITAL HUB',48,770,17,true,'1 1 1');text('HOME OF TECHNOCRATS',48,756,8,false,'1 1 1');};
 start();text(title,48,724,13,true);text('Document reference: '+(report.report_card_no||'LIVE'),48,706,9,true);text('Generated: '+date,440,706,8);
 fill(48,692,516,1,'0.75 0.79 0.83');text('STUDENT: '+name,48,676,10,true);text('Admission No: '+(student.admissionNumber||student.admission_number||'—'),48,660,9);text('Course: '+(course.title||report.course_title||'—'),48,644,9);text('Intake: '+(student.intake||report.period_label||'—'),48,628,9);text('Mean score: '+(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'),390,660,9,true);text('Attendance: '+(attendance.percentage==null?'—':n(attendance.percentage).toFixed(1)+'%'),390,642,9);
 text(transcript?'ACADEMIC HISTORY / MODULE RESULTS':'MODULE ASSESSMENT SUMMARY',48,606,9,true);fill(48,584,516,17,'0.10 0.22 0.38');
 const x=[50,83,140,370,415,465,515],h=['#','CODE','MODULE','CAT','PRAC','FINAL','GRADE'];h.forEach((v,i)=>text(v,x[i],590,7,true,'1 1 1'));y=565;
 results.forEach((r:any,i:number)=>{if(y<70){pages.push(lines);start();text(title+' — CONTINUED',48,724,11,true);fill(48,694,516,17,'0.10 0.22 0.38');h.forEach((v,j)=>text(v,x[j],700,7,true,'1 1 1'));y=680;}if(i%2===0)fill(48,y-5,516,17,'0.94 0.96 0.98');[String(i+1),txt(r.code||r.module_code||'—').slice(0,10),txt(r.title||r.module_name||'Module').slice(0,36),r.cat_score==null?'MM':n(r.cat_score).toFixed(1),r.practical_score==null?'MM':n(r.practical_score).toFixed(1),r.exam_score==null?'MM':n(r.exam_score).toFixed(1),txt(r.grade||'MM')].forEach((v,j)=>text(v,x[j],y,7,j===6));y-=18;});
 if(y<110){pages.push(lines);start();text(title+' — SUMMARY',48,724,11,true);y=690;}
 fill(48,y-7,516,1,'0.75 0.79 0.83');y-=24;text('Modules: '+results.length,48,y,9,true);text('Mean: '+(summary.mean==null?'—':n(summary.mean).toFixed(1)+'%'),330,y,9,true);y-=30;
 if(!transcript){text('TUTOR COMMENT',48,y,8,true);y-=14;text(txt(snap.tutorComment||snap.systemComments?.tutor||'No tutor comment recorded.').slice(0,130),48,y,8);y-=26;text('ADMIN COMMENT',48,y,8,true);y-=14;text(txt(snap.principalComment||snap.systemComments?.principal||'No administrative comment recorded.').slice(0,130),48,y,8);y-=30;text('Recommendation: '+txt(snap.recommendation||'Pending review').slice(0,110),48,y,8,true);}
 text('Navstar Digital Hub · Official academic document',48,35,8,false,'0.35 0.40 0.45');text('Generated '+date,440,35,8,false,'0.35 0.40 0.45');pages.push(lines);
 const objs:string[]=[];const obj=(v:string)=>{objs.push(v);return objs.length;};const catalog=obj(''),pageTree=obj(''),fontR=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),fontB=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'),pageIds:number[]=[],contentIds:number[]=[];
 pages.forEach(p=>{const stream=p.join('\n');contentIds.push(obj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`));pageIds.push(obj(''));});
 objs[catalog-1]=`<< /Type /Catalog /Pages ${pageTree} 0 R >>`;objs[pageTree-1]=`<< /Type /Pages /Kids [${pageIds.map(i=>i+' 0 R').join(' ')}] /Count ${pageIds.length} >>`;
 pageIds.forEach((id,i)=>objs[id-1]=`<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /R ${fontR} 0 R /B ${fontB} 0 R >> >> /Contents ${contentIds[i]} 0 R >>`);
 let out='%PDF-1.4\n',offsets=[0];objs.forEach((o,i)=>{offsets.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`;});const xref=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`;offsets.slice(1).forEach(v=>out+=String(v).padStart(10,'0')+' 00000 n \n');out+=`trailer\n<< /Size ${objs.length+1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;return new Blob([out],{type:'application/pdf'});
}
export function downloadReportCardPdf(report:Report,options:Options={}){
 const blob=pdfBlob(report,options),name=txt(report.student_name||report.snapshot?.student?.name||'student').replace(/[^A-Za-z0-9_-]+/g,'_'),kind=options.documentType==='transcript'?'Transcript':'Report_Card',url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Navstar_${kind}_${name}.pdf`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}