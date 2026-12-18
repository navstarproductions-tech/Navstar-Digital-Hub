import { downloadNavstarTextPdf, downloadNavstarTablePdf } from './receipt-pdf';
type PdfExam={title:string;courseTitle?:string;moduleTitle?:string;moduleCode?:string;venue?:string;type?:string;duration?:number;maxPoints?:number;passMark?:number;startsAt?:string};
type PdfQuestion={questionText:string;questionType:string;options?:string[];points:number;correctAnswer?:unknown;explanation?:string};
const ascii=(value:unknown)=>String(value??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[^\x20-\x7E]/g,' ');
const escapePdf=(s:string)=>ascii(s).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
const wrap=(value:string,width=88)=>{const words=ascii(value).split(/\s+/);const lines:string[]=[];let line='';for(const word of words){if(!word)continue;if((line+' '+word).trim().length>width){if(line)lines.push(line);line=word;}else line=(line+' '+word).trim();}if(line)lines.push(line);return lines.length?lines:[''];};
export async function downloadExamPdf(exam:PdfExam,questions:PdfQuestion[],mode:'paper'|'marking-scheme'='paper'):Promise<void>{
const date=exam.startsAt?new Date(exam.startsAt).toLocaleString('en-KE',{timeZone:'Africa/Nairobi'}):'Not scheduled';
const lines:string[]=[mode==='paper'?'EXAMINATION QUESTION PAPER':'EXAMINATION MARKING SCHEME','', 'Paper: '+exam.title,'Course: '+(exam.courseTitle||'-'),'Module: '+(exam.moduleCode?exam.moduleCode+' - ':'')+(exam.moduleTitle||'-'),'Type: '+(exam.type||'Assessment')+'    Duration: '+(exam.duration||60)+' minutes','Total marks: '+(exam.maxPoints||100)+'    Pass mark: '+(exam.passMark??'-'),'Scheduled: '+date,'',mode==='paper'?'CANDIDATE INSTRUCTIONS':'CONFIDENTIAL - ANSWER KEY & MARKING SCHEME','Answer all questions. The marks allocated to each question are shown in brackets.','Write your answers clearly.'];
if(mode==='marking-scheme')lines.push('Correct answers and suggested marking guidance follow each question.');lines.push('','QUESTIONS','');
questions.forEach((q,i)=>{lines.push(...wrap((i+1)+'. '+q.questionText+' ('+q.points+' marks)'));(q.options||[]).forEach((o,k)=>lines.push(...wrap(String.fromCharCode(65+k)+'. '+o,82)));if(mode==='marking-scheme'){lines.push(...wrap('Answer: '+(Array.isArray(q.correctAnswer)?q.correctAnswer.join(', '):JSON.stringify(q.correctAnswer??'Not supplied'))));if(q.explanation)lines.push(...wrap('Marking guidance: '+q.explanation));}lines.push('');});
lines.push(mode==='marking-scheme'?'END OF MARKING SCHEME':'END OF QUESTION PAPER');const filename=(ascii(exam.title).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'navstar-exam')+(mode==='paper'?'-question-paper.pdf':'-marking-scheme.pdf');await downloadNavstarTextPdf(mode==='paper'?'EXAMINATION QUESTION PAPER':'EXAMINATION MARKING SCHEME',lines,filename,'exams',mode==='paper'?{examTitle:exam.title,courseTitle:exam.courseTitle,moduleTitle:exam.moduleTitle,moduleCode:exam.moduleCode,type:exam.type,duration:exam.duration||60,maxPoints:exam.maxPoints||100,passMark:exam.passMark,startsAt:exam.startsAt,venue:exam.venue||'MLMS'}:undefined);
}
export async function downloadTimetablePdf(rows:{title:string;courseTitle?:string;moduleTitle?:string;moduleCode?:string;venue?:string;startsAt:string;endsAt?:string|null;duration?:number}[]):Promise<void>{
 const sorted=[...rows].sort((a,b)=>a.startsAt.localeCompare(b.startsAt));
 const day=(value:string)=>new Date(value).toLocaleDateString('en-KE',{timeZone:'Africa/Nairobi',weekday:'long'});
 const date=(value:string)=>new Date(value).toLocaleDateString('en-KE',{timeZone:'Africa/Nairobi',day:'2-digit',month:'short',year:'numeric'});
 const time=(value:string)=>new Date(value).toLocaleTimeString('en-KE',{timeZone:'Africa/Nairobi',hour:'2-digit',minute:'2-digit'});
 const keys=[...new Map(sorted.map(row=>[row.moduleCode||row.moduleTitle||row.title,(row.moduleCode||'—')+'  —  '+(row.moduleTitle||row.title)])).values()];
 const data=sorted.map((row,index)=>['DAY '+(index+1)+'\\n'+day(row.startsAt)+'\\n'+date(row.startsAt),time(row.startsAt)+' – '+(row.endsAt?time(row.endsAt):'—'),row.moduleCode||'—',row.venue||'MLMS']);
 await downloadNavstarTablePdf('EXAMINATIONS TIMETABLE',['DAY / DATE','TIME (EAT)','MODULE CODE','VENUE'],data,'navstar-examinations-timetable.pdf',keys);
}
