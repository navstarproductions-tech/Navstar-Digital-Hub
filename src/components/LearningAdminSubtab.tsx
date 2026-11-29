import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { parseCsv } from '@/lib/navstar-data-tools';
import { uploadNavstarFile } from '@/lib/storage';
import { RichTextEditor, RichTextDisplay } from '@/components/RichText';

type Course = { id:string; title:string; course_code?:string|null };
type Module = { id:string; course_id:string; title:string; module_code?:string|null; description:string; status:string; sort_order:number; lessons:Array<{id:string;title:string;content:string;status:string;resource_url?:string|null}> };
type Tutor = { id:string; name:string; email:string; department?:string; job_title?:string; specialization?:string };
type Assignment = { id:string; course_id:string; module_id?:string|null; title:string; instructions:string; marks_category?:string; category_out_of?:number; due_at?:string|null; max_points:number; status:string; submissions?:Array<{id:string;learner_name:string;status:string;approval_status?:string;points_awarded?:number|null;raw_points_awarded?:number|null;published_points_awarded?:number|null;response_text?:string;attachment_url?:string|null;feedback?:string|null;submitted_at:string}> };
type LearningData = { courses:Array<Course & {modules:Module[];assignments:Assignment[]}>; tutors:Tutor[]; moduleTutorAssignments:Array<{module_id:string;tutor_user_id:string;tutor_name:string;tutor_email:string}>; role?:string };
type Props = { subtab:string; courses:Course[] };

const inputClass='w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100';
const btn='rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50';
const secondary='rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50';


export function LearningAdminSubtab({subtab,courses:catalogue}:Props){
 const [data,setData]=useState<LearningData>({courses:[],tutors:[],moduleTutorAssignments:[]});
 const [courseId,setCourseId]=useState('');
 const [moduleId,setModuleId]=useState('');
 const [editingModuleId,setEditingModuleId]=useState('');
 const [title,setTitle]=useState('');
 const [description,setDescription]=useState('');
 const [status,setStatus]=useState('draft');
 const [tutorId,setTutorId]=useState('');
 const [lessonTitle,setLessonTitle]=useState('');
 const [lessonContent,setLessonContent]=useState('');
 const [lessonFile,setLessonFile]=useState<File|null>(null);
 const [assignmentTitle,setAssignmentTitle]=useState('');
 const [editingAssignmentId,setEditingAssignmentId]=useState('');
 const [assignmentStatus,setAssignmentStatus]=useState('published');
 const [instructions,setInstructions]=useState('');
 const [maxPoints,setMaxPoints]=useState('30');
 const [categoryOutOf,setCategoryOutOf]=useState('20');
 const [marksCategory,setMarksCategory]=useState('CAT');
 const [dueAt,setDueAt]=useState('');
 const [csvRows,setCsvRows]=useState<Array<{courseId:string;title:string;description:string;status:string;sortOrder:number}>>([]);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [message,setMessage]=useState('');
 const [failure,setFailure]=useState('');
 const [assignmentPanel,setAssignmentPanel]=useState<'list'|'create'|'mark'>('list');
 const [aiDrafts,setAiDrafts]=useState<Record<string,{points:string;feedback:string}>>({});
 const [aiBusy,setAiBusy]=useState('');const [aiCreateBusy,setAiCreateBusy]=useState(false);
 const legacyModuleCleanupStarted=useRef(false);

 const load=async()=>{setLoading(true);try{const r=await fetch('/api/learning',{cache:'no-store',credentials:'same-origin'});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error((j.error||'Learning records could not be loaded.')+(j.reference?' Support reference: '+j.reference:''));setData({courses:j.courses||[],tutors:j.tutors||[],moduleTutorAssignments:j.moduleTutorAssignments||[],role:j.role||''});}finally{setLoading(false);}};
 useEffect(()=>{void load().catch(e=>setFailure(e.message||'Unable to load learning records.'));},[]);
 useEffect(()=>{
  if(data.role!=='admin'||legacyModuleCleanupStarted.current)return;
  const unwanted=data.courses.flatMap(course=>course.modules.filter(module=>module.title.trim().toLowerCase()==='practical 001'));
  legacyModuleCleanupStarted.current=true;
  if(!unwanted.length)return;
  void (async()=>{
   setBusy(true);setFailure('');setMessage('');
   let deleted=0,failed=0;
   for(const module of unwanted){
    try{
     const response=await fetch('/api/learning',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete_module',moduleId:module.id})});
     const result=await response.json();
     if(!response.ok)throw new Error((result.error||'Module cleanup failed.')+(result.reference?' Support reference: '+result.reference:'')+(result.detail?' ('+result.detail+')':''));
     if(result.deleted)deleted++;
    }catch(error){failed++;setFailure(error instanceof Error?error.message:'The legacy module could not be removed.');}
   }
   await load();
   if(!failed)setMessage('Removed the non-catalogue “Practical 001” module and permanently deleted its linked results, exams, attempts, questions, assignments, submissions, lessons, attendance, registrations and tutor allocations. Unrelated student accounts and admission numbers were left unchanged.');
   setBusy(false);
  })();
 },[data,load]);
 const allCourses=data.courses.length?data.courses:catalogue.map(c=>({...c,modules:[],assignments:[]}));
 useEffect(()=>{
  if(!allCourses.some(c=>c.id===courseId))setCourseId(allCourses[0]?.id||'');
 },[allCourses,courseId]);
 const selectedCourse=allCourses.find(c=>c.id===courseId)||allCourses[0];
 const modules=selectedCourse?.modules||[];
 useEffect(()=>{
  const course=data.courses.find(c=>c.id===courseId)||data.courses[0]||catalogue.find(c=>c.id===courseId)||catalogue[0];
  const availableModules='modules' in (course||{}) ? (course as LearningData['courses'][number]).modules : [];
  if(!availableModules.some(m=>m.id===moduleId))setModuleId(availableModules[0]?.id||'');
 },[courseId,data.courses,catalogue,moduleId]);
 const selectedModule=modules.find(m=>m.id===moduleId)||modules[0];
 const selectedModuleCourse=allCourses.find(c=>c.modules.some(m=>m.id===moduleId));
 const assignments=allCourses.flatMap(course=>(course.assignments||[]).map(a=>({...a,course_title:course.title})));
 const assigned=(id:string)=>data.moduleTutorAssignments.filter(a=>a.module_id===id);
 const workload=(id:string)=>data.moduleTutorAssignments.filter(a=>a.tutor_user_id===id).length;
 const run=async(payload:Record<string,unknown>,success:string)=>{setBusy(true);setMessage('');setFailure('');try{const r=await fetch('/api/learning',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const j=await r.json();if(!r.ok)throw new Error([j.error||'The learning action failed.',j.action?'Action: '+j.action:'',j.detail?'Database detail: '+j.detail:'',j.reference?'Support reference: '+j.reference:''].filter(Boolean).join(' '));await load();setMessage(success);return true;}catch(e){setFailure(e instanceof Error?e.message:'The learning action failed.');return false;}finally{setBusy(false);}};
 const addModule=async(e:FormEvent)=>{e.preventDefault();if(!courseId)return;const ok=await run({action:'create_module',courseId,title,description,status,sortOrder:modules.length+1},'Module saved successfully.');if(ok){setTitle('');setDescription('');setEditingModuleId('');}};
 const saveModule=async(m:Module)=>{const ok=await run({action:'update_module',moduleId:m.id,title:m.title,description:m.description,status:m.status},'Module details updated.');return ok;};
 const removeModule=async(m:Module)=>{
  if(!window.confirm('PERMANENTLY DELETE “'+m.title+'” AND ALL DATA LINKED TO IT? This removes its module results/manual marks, exams and questions, attempts, assignments and submissions, lessons and progress, timetable sessions and attendance, live classes, registrations, tutor allocations and linked import mappings. Student accounts, enrolments, admission numbers and other modules will remain unchanged. This action cannot be undone.'))return;
  setBusy(true);setFailure('');setMessage('');
  try{const r=await fetch('/api/learning',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete_module',moduleId:m.id})});const j=await r.json();if(!r.ok)throw new Error((j.error||'Module could not be removed.')+(j.reference?' Support reference: '+j.reference:'')+(j.detail?' ('+j.detail+')':''));await load();setMessage('Module permanently deleted with '+Number(j.deletedTotal||0)+' linked record(s). Student accounts and unrelated modules were preserved.');}
  catch(e){setFailure(e instanceof Error?e.message:'Module could not be removed.');}
  finally{setBusy(false);}
 };
 const addLesson=async(e:FormEvent)=>{e.preventDefault();if(!moduleId)return;let resourceUrl='';if(lessonFile){try{const stored=await uploadNavstarFile(lessonFile,{module:'course-notes',recordId:moduleId,onProgress:percent=>setMessage('Uploading course resource: '+percent+'%')});resourceUrl='/api/storage/preview/'+stored.id;}catch(cause){setFailure(cause instanceof Error?cause.message:'The learning resource upload failed.');return;}}const ok=await run({action:'create_lesson',moduleId,title:lessonTitle,content:lessonContent,resourceUrl,status:'published',estimatedMinutes:15},'Lesson and private course resource saved and published.');if(ok){setLessonTitle('');setLessonContent('');setLessonFile(null);}};
 const assignmentSequence=(selectedCourse?.assignments||[]).filter(a=>a.module_id===moduleId&&a.id!==editingAssignmentId).length+1;
 const assignmentTitlePreview=[selectedCourse?.course_code||'COURSE',selectedModule?.module_code||'',selectedModule?.title||'Module','Assignment '+String(assignmentSequence).padStart(2,'0')].filter(Boolean).join(' · ');
 const addAssignment=async(e:FormEvent)=>{e.preventDefault();const course=selectedModuleCourse||selectedCourse;if(!course||!moduleId)return;const editing=Boolean(editingAssignmentId);const finalTitle=editing?assignmentTitle:assignmentTitlePreview;const ok=await run({action:editing?'update_assignment':'create_assignment',assignmentId:editingAssignmentId||undefined,courseId:course.id,moduleId,title:finalTitle,instructions,maxPoints:Number(maxPoints),categoryOutOf:Number(categoryOutOf),marksCategory,dueAt:dueAt?new Date(dueAt).toISOString():null,status:assignmentStatus},editing?'Assignment changes saved.':'Assignment saved to the selected course and module.');if(ok){setAssignmentTitle('');setInstructions('');setDueAt('');setMaxPoints('30');setCategoryOutOf('20');setMarksCategory('CAT');setAssignmentStatus('published');setEditingAssignmentId('');}};
 const generateAssignmentWithAI=async()=>{
  const course=selectedModuleCourse||selectedCourse,mod=course?.modules.find(m=>m.id===moduleId);
  if(!course||!mod){setFailure('Select a course and module before generating an assignment.');return;}
  setAiCreateBusy(true);setFailure('');setMessage('');
  try{
   const prompt=[
    'You are Navstar Digital Hub academic assessment designer. Create a clear, rigorous, student-ready assignment for a vocational computer/digital skills programme.',
    'Return ONLY valid JSON: {"title":"...","instructions":"..."}',
    'Instructions must be readable Markdown with a short purpose, learning outcomes, numbered questions/tasks, marks allocated to each question adding exactly to the maximum marks, practical deliverables where relevant, submission format, and a concise marking rubric. Do not include HTML tags. Avoid ambiguous wording and avoid claiming a tool or resource is supplied unless stated.',
    'Course: '+course.title,'Module code: '+(mod.module_code||''),'Module title: '+mod.title,
    'Marks category: '+marksCategory,'Maximum raw marks: '+maxPoints,'Category contributes: '+categoryOutOf+' marks to the module.',
    'Tutor guidance or subject focus: '+(assignmentTitle.trim()||instructions.trim()||'Design a balanced assignment aligned to this module.')
   ].join('\n\n');
   const response=await fetch('/api/assistant',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({messages:[{role:'user',content:prompt}]})});
   const result=await response.json();if(!response.ok)throw new Error(result.error||'Navstar AI could not create the assignment draft.');
   const raw=String(result.answer||''),match=raw.match(/\{[\s\S]*\}/);if(!match)throw new Error('AI did not return a valid assignment draft.');
   const parsed=JSON.parse(match[0]);if(typeof parsed.title!=='string'||typeof parsed.instructions!=='string'||parsed.instructions.trim().length<80)throw new Error('The generated assignment was incomplete. Try again.');
   setAssignmentTitle(parsed.title.trim());setInstructions(parsed.instructions.trim());setMessage('AI assignment draft generated. Review the questions, marks and instructions before publishing.');
  }catch(e){setFailure(e instanceof Error?e.message:'AI assignment generation failed.');}
  finally{setAiCreateBusy(false);}
 };
 const editAssignment=(a:Assignment)=>{setCourseId(a.course_id);setModuleId(a.module_id||'');setEditingAssignmentId(a.id);setAssignmentTitle(a.title);setInstructions(a.instructions||'');setMaxPoints(String(a.max_points));setCategoryOutOf(String(a.category_out_of||20));setMarksCategory(a.marks_category||'CAT');setAssignmentStatus(a.status);setDueAt(a.due_at?new Date(a.due_at).toISOString().slice(0,16):'');setAssignmentPanel('create');};
 const archiveAssignment=async(a:Assignment)=>{if(!window.confirm('Archive this assignment? Existing student submissions and marks will be preserved.'))return;await run({action:'archive_assignment',assignmentId:a.id},'Assignment archived; student submissions and marks preserved.');};
 const importCsv=async(file:File)=>{setFailure('');setMessage('');try{const rows=parseCsv(await file.text());if(rows.length<2)throw new Error('CSV must include a header and at least one module row.');const headers=rows[0].map(x=>x.toLowerCase().replace(/[^a-z0-9]/g,''));const index=(...names:string[])=>headers.findIndex(h=>names.includes(h));const ci=index('courseid','coursecode','coursename','course');const ti=index('title','modulename','module');const di=index('description');const si=index('status');const oi=index('sortorder','moduleorder','order');if(ci<0||ti<0)throw new Error('CSV needs Course ID or Course Code/Name and Module Name/Title columns.');const mapped=rows.slice(1).filter(r=>r.some(x=>x.trim())).map((r,i)=>{const ref=r[ci]||'';const course=catalogue.find(x=>x.id===ref||x.course_code?.toLowerCase()===ref.toLowerCase()||x.title.toLowerCase()===ref.toLowerCase());if(!course)throw new Error('Course could not be matched for CSV row '+(i+2)+': '+ref);return {courseId:course.id,title:r[ti]||'',description:di>=0?r[di]||'':'',status:si>=0?r[si]||'draft':'draft',sortOrder:oi>=0?Number(r[oi])||i+1:i+1};});if(mapped.some(x=>!x.title.trim()))throw new Error('Every row must include a module title.');setCsvRows(mapped);setMessage(mapped.length+' module rows ready for import. Review the preview and confirm.');}catch(e){setFailure(e instanceof Error?e.message:'CSV could not be read.');setCsvRows([]);}};
 const importModules=async()=>{const ok=await run({action:'bulk_create_modules_multi',rows:csvRows},csvRows.length+' modules imported.');if(ok)setCsvRows([]);};
 const aiMarkSubmission=async(assignment:Assignment,submission:NonNullable<Assignment['submissions']>[number])=>{
  setAiBusy(submission.id);setFailure('');setMessage('');
  try{
   const prompt=[
    'You are an experienced, fair academic marker. Assess the learner response against the assignment instructions and maximum marks.',
    'Return ONLY valid JSON with this exact shape: {"pointsAwarded": number, "feedback": "clear marking reasons, strengths, errors and how the score was reached"}.',
    'Award only marks supported by the submitted response. Do not assume unseen attachment contents. If the response is only an attachment link and no readable answer text is present, award 0 provisionally and state that the attachment must be opened and reviewed by a human.',
    'Be constructive, specific, consistent and do not exceed the maximum marks.',
    'Assignment: '+assignment.title,
    'Instructions / marking question: '+assignment.instructions,
    'Maximum marks: '+assignment.max_points,
    'Learner: '+submission.learner_name,
    'Submitted response:\n'+(submission.response_text||'[No written response provided]'),
    'Attachment URL (not automatically readable by you): '+(submission.attachment_url||'None')
   ].join('\n\n');
   const response=await fetch('/api/assistant',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({messages:[{role:'user',content:prompt}]})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Navstar AI could not mark this submission.');
   const raw=String(result.answer||'');
   const match=raw.match(/\{[\s\S]*\}/);
   if(!match)throw new Error('AI returned an unclear marking result. Please retry or mark manually.');
   const parsed=JSON.parse(match[0]);
   const score=Number(parsed.pointsAwarded);
   const feedback=String(parsed.feedback||'').trim();
   if(!Number.isInteger(score)||score<0||score>assignment.max_points||!feedback)throw new Error('AI returned an invalid score or missing marking reasons. No marks were saved.');
   setAiDrafts(current=>({...current,[submission.id]:{points:String(score),feedback}}));
   setMessage('AI marking suggestion prepared. Review the score and reasons, then save the final mark.');
  }catch(e){setFailure(e instanceof Error?e.message:'AI marking failed.');}
  finally{setAiBusy('');}
 };
 const saveAiMark=async(submissionId:string)=>{
  const draft=aiDrafts[submissionId];if(!draft)return;
  const points=Number(draft.points);
  if(!Number.isInteger(points)||points<0){setFailure('Enter a valid non-negative mark.');return;}
  const ok=await run({action:'grade_submission',submissionId,pointsAwarded:points,feedback:draft.feedback},'Final mark and marking reasons saved.');
  if(ok)setAiDrafts(current=>{const next={...current};delete next[submissionId];return next;});
 };

 return <div className="space-y-5 text-slate-900">
  <section className="rounded-2xl bg-gradient-to-r from-[#071a35] via-blue-950 to-[#16477e] p-5 text-white"><p className="text-xs font-black uppercase tracking-[.2em] text-amber-300">NAVSTAR DIGITAL HUB · LEARNING MANAGEMENT</p><h2 className="mt-1 text-2xl font-black">{subtab}</h2><p className="mt-1 text-sm text-blue-100">Select a course first. All module activity and learner access is scoped to the selected course and module.</p><div className="mt-4 grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-blue-100">Courses</p><p className="text-2xl font-black">{allCourses.length}</p></div><div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-blue-100">Modules</p><p className="text-2xl font-black">{allCourses.reduce((n,c)=>n+c.modules.length,0)}</p></div><div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-blue-100">Tutors</p><p className="text-2xl font-black">{data.tutors.length}</p></div></div></section>
  {(message||failure)&&<div role="status" className={failure?'rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800':'rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800'}>{failure||message}{failure&&<button type="button" className="ml-3 font-bold underline" onClick={()=>{setFailure('');void load().catch(e=>setFailure(e instanceof Error?e.message:'Learning records could not be loaded.'));}}>Retry loading</button>}</div>}
  {loading&&<div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm font-medium text-blue-900">Loading course, module and learning records…</div>}
  <section className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2"><label className="text-sm font-bold">Course<select className={inputClass+' mt-1'} value={courseId||selectedCourse?.id||''} onChange={e=>{setCourseId(e.target.value);setModuleId('');}}><option value="">Select course</option>{allCourses.map(c=><option key={c.id} value={c.id}>{c.course_code?c.course_code+' · ':''}{c.title}</option>)}</select></label>{!['Module Catalogue','Module Administration'].includes(subtab)&&<label className="text-sm font-bold">Module<select className={inputClass+' mt-1'} value={moduleId||selectedModule?.id||''} onChange={e=>setModuleId(e.target.value)}><option value="">Select module</option>{modules.map(m=><option key={m.id} value={m.id}>{m.sort_order?String(m.sort_order).padStart(2,'0')+' · ':''}{m.title}</option>)}</select></label>}</section>

  {subtab==='View Modules'&&<section className="overflow-hidden rounded-2xl border bg-white"><div className="border-b p-4"><h3 className="font-bold">Module register · {selectedCourse?.title||'Select a course'}</h3><p className="text-xs text-slate-500">A single course is displayed at a time to prevent overlapping module lists.</p></div><div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Module code</th><th className="p-3">Module title</th><th className="p-3">Tutor assigned</th><th className="p-3">Status</th></tr></thead><tbody>{modules.map(m=><tr key={m.id} className="border-t"><td className="p-3 font-mono text-xs">{m.module_code||'—'}</td><td className="p-3 font-semibold">{m.title}</td><td className="p-3">{assigned(m.id).map(a=>a.tutor_name).join(', ')||'Not allocated'}</td><td className="p-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold">{m.status}</span></td></tr>)}{!modules.length&&<tr><td colSpan={4} className="p-8 text-center text-sm text-slate-500">{loading?'Loading modules…':'No modules exist for this course yet.'}</td></tr>}</tbody></table></div></section>}

  {(subtab==='Module Catalogue'||subtab==='Module Administration')&&<section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold">{selectedCourse?.title||'Select a course'} · Modules</h3><p className="text-xs text-slate-500">Select a module to edit its details. The editor opens only when requested.</p></div><button type="button" className={btn} onClick={()=>{setEditingModuleId('new');setTitle('');setDescription('');setStatus('draft');}}>+ Add Module</button></div>{editingModuleId==='new'&&<form onSubmit={async e=>{await addModule(e);}} className="grid gap-3 rounded-2xl border bg-white p-5"><div className="flex items-center justify-between"><h3 className="font-bold">Add module to {selectedCourse?.title||'selected course'}</h3><button type="button" className={secondary} onClick={()=>setEditingModuleId('')}>Close</button></div><label className="text-sm font-semibold">Module title<input className={inputClass+' mt-1'} value={title} onChange={e=>setTitle(e.target.value)} required/></label><label className="text-sm font-semibold">Description and learning outcomes<textarea className={inputClass+' mt-1'} rows={3} value={description} onChange={e=>setDescription(e.target.value)}/></label><label className="text-sm font-semibold">Publication status<select className={inputClass+' mt-1'} value={status} onChange={e=>setStatus(e.target.value)}><option value="draft">Draft</option><option value="published">Published</option></select></label><button className={btn} disabled={busy||!selectedCourse}>Save module</button></form>}<div className="overflow-hidden rounded-2xl border bg-white"><div className="divide-y">{modules.map(m=><div key={m.id}><button type="button" className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-slate-50" onClick={()=>setEditingModuleId(editingModuleId===m.id?'':m.id)}><span><span className="block font-semibold">{m.title}</span><span className="mt-1 block text-xs text-slate-500">{m.module_code||'No module code'} · {m.status} · {assigned(m.id).length} tutor(s)</span></span><span className="text-xs font-bold text-blue-800">{editingModuleId===m.id?'Close editor':'Edit module'} </span></button>{editingModuleId===m.id&&<div className="border-t bg-slate-50 p-3"><ModuleEditor key={m.id} module={m} onSave={saveModule} onDelete={removeModule} busy={busy}/></div>}</div>)}{!modules.length&&<p className="p-6 text-center text-sm text-slate-500">{loading?'Loading modules…':'No modules exist for this course yet.'}</p>}</div></div></section>}

  {subtab==='Lessons & Resources'&&<><form onSubmit={addLesson} className="space-y-3 rounded-2xl border bg-white p-5"><h3 className="font-bold">Publish notes and learning resources</h3><p className="text-xs text-slate-500">Learners enrolled in this course can open private files from their module. Files upload directly to the central R2 bucket and are verified before publication.</p><label className="text-sm font-semibold">Lesson / resource title<input className={inputClass+' mt-1'} value={lessonTitle} onChange={e=>setLessonTitle(e.target.value)} required/></label><label className="text-sm font-semibold">Notes / lesson content<textarea className={inputClass+' mt-1'} rows={7} value={lessonContent} onChange={e=>setLessonContent(e.target.value)} placeholder="Write notes, explanations and instructions here. You can also attach a complete document below."/></label><label className="text-sm font-semibold">Upload learning document<input className={inputClass+' mt-1'} type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt" onChange={e=>setLessonFile(e.target.files?.[0]||null)}/></label><button className={btn} disabled={busy||!moduleId}>Save and publish to this module</button></form><div className="rounded-2xl border bg-white p-5"><h3 className="font-bold">Saved resources in selected module</h3>{selectedModule?.lessons.map(l=><div key={l.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3"><div><p className="font-semibold">{l.title}</p><p className="text-xs text-slate-500">{l.status}</p></div>{l.resource_url&&<a className="text-sm font-bold text-blue-800 underline" href={l.resource_url} target="_blank" rel="noreferrer">Open / download</a>}</div>)}{!selectedModule?.lessons.length&&<p className="mt-3 text-sm text-slate-500">No saved resources in this module yet.</p>}</div></>}

  {subtab==='Assignments'&&<div className="space-y-4">
   <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3"><div><h3 className="font-bold">Assignments register</h3><p className="text-xs text-slate-500">All assignments across the courses and modules available to your account.</p></div><div className="flex flex-wrap gap-2"><button type="button" className={assignmentPanel==='list'?btn:secondary} onClick={()=>setAssignmentPanel('list')}>All Assignments</button><button type="button" className={assignmentPanel==='mark'?btn:secondary} onClick={()=>setAssignmentPanel('mark')}>Grade Submissions</button></div></div>
   <form onSubmit={addAssignment} className="space-y-3 rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{editingAssignmentId?'Edit module assignment':'Create module assignment'}</h3>{editingAssignmentId&&<button type="button" className={secondary} onClick={()=>{setEditingAssignmentId('');setAssignmentTitle('');setInstructions('');setDueAt('');setAssignmentStatus('published');}}>Cancel edit</button>}</div><p className="text-xs text-slate-500">Only accepted students in this course can access the published assignment. Tutors see submissions for their assigned modules.</p><label className="text-sm font-semibold">Automatic assignment name<input className={inputClass+' mt-1 bg-slate-100 font-semibold'} value={editingAssignmentId?assignmentTitle:assignmentTitlePreview} readOnly/><small className="mt-1 block text-xs font-normal text-slate-500">Generated from course code, module code, module title and the next assignment number. It cannot be manually renamed.</small></label><label className="text-sm font-semibold">Instructions / questions<div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-500">Use the formatting toolbar to add headings, lists, tables, links and pictures.</span><button type="button" onClick={()=>void generateAssignmentWithAI()} disabled={aiCreateBusy||busy} className="rounded-lg bg-violet-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{aiCreateBusy?'Drafting with AI…':'✦ Generate assignment with Navstar AI'}</button></div><RichTextEditor value={instructions} onChange={setInstructions} rows={12} placeholder="Set out the task clearly. Add headings, numbered questions, bullet points, formulas, examples and submission requirements." onImageUpload={async file=>{const stored=await uploadNavstarFile(file,{module:'assignments',recordId:moduleId,visibility:'public',description:'Image embedded in a course assignment'});return '/api/storage/preview/'+stored.id;}}/></label><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Marks category<select className={inputClass+' mt-1'} value={marksCategory} onChange={e=>setMarksCategory(e.target.value)}><option value="CAT">CAT</option><option value="Practical">Practical</option><option value="Final">Final</option></select></label><label className="text-sm font-semibold">Maximum marks<input className={inputClass+' mt-1'} type="number" min="1" max="10000" value={maxPoints} onChange={e=>setMaxPoints(e.target.value)}/></label><label className="text-sm font-semibold">Category marks out of<input className={inputClass+' mt-1'} type="number" min="1" max="10000" value={categoryOutOf} onChange={e=>setCategoryOutOf(e.target.value)}/><small className="mt-1 block text-xs font-normal text-slate-500">Published marks scale to this category maximum.</small></label><label className="text-sm font-semibold">Due date<input className={inputClass+' mt-1'} type="datetime-local" value={dueAt} onChange={e=>setDueAt(e.target.value)}/></label><label className="text-sm font-semibold">Publication status<select className={inputClass+' mt-1'} value={assignmentStatus} onChange={e=>setAssignmentStatus(e.target.value)}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label></div><button className={btn} disabled={busy||!moduleId||!selectedCourse}>{busy?'Saving…':editingAssignmentId?'Save assignment changes':'Save assignment'}</button></form>
   {assignmentPanel==='list'&&<section className="rounded-2xl border bg-white p-5">
 <h3 className="font-bold">All assignments · {assignments.length}</h3>
 <div className="mt-2 space-y-3">
  {assignments.map((a)=>(
   <article key={a.id} className="border-t py-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
     <div><strong>{a.title}</strong><p className="mt-1 text-xs text-slate-500">{(a as any).course_title||'Course'} · {allCourses.flatMap(c=>c.modules).find(m=>m.id===a.module_id)?.title||'Module'} · {a.status} · {a.marks_category||'CAT'} · {a.max_points} raw marks / {a.category_out_of||20} category marks</p></div>
     <div className="flex flex-wrap gap-2">
      <button type="button" className={secondary} onClick={()=>editAssignment(a)}>Edit</button>
      <button type="button" className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700" onClick={()=>void archiveAssignment(a)}>Archive</button>
     </div>
    </div>
    <RichTextDisplay value={a.instructions} className="mt-3 text-sm leading-7 text-slate-700"/>
    <p className="mt-1 text-xs text-slate-500">{a.submissions?.length||0} submissions</p>
   </article>
  ))}
  {!assignments.length&&<p className="mt-3 text-sm text-slate-500">No assignments are recorded for the courses available to this account.</p>}
 </div>
</section>}
   {assignmentPanel==='mark'&&<section className="space-y-4 rounded-2xl border bg-white p-5"><div><h3 className="font-bold">AI-assisted assignment marking</h3><p className="mt-1 text-xs text-slate-500">AI prepares a suggested score and explains the reasons. A tutor or administrator must review and save the final mark. Attachments must be opened separately if their contents are not included in the written response.</p></div>{assignments.map(a=><article key={a.id} className="space-y-3 rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><div><h4 className="font-bold">{a.title}</h4><p className="text-xs text-slate-500">Maximum: {a.max_points} marks · {a.submissions?.length||0} submission(s)</p></div></div><RichTextDisplay value={a.instructions} className="text-sm leading-7 text-slate-700"/>{(a.submissions||[]).map(s=><div key={s.id} className="space-y-3 rounded-lg bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-bold text-sm">{s.learner_name}</p><p className="text-xs text-slate-500">{s.approval_status==='pending'?'Pending admin approval':s.status} · {s.submitted_at?new Date(s.submitted_at+'Z').toLocaleString('en-KE',{timeZone:'Africa/Nairobi'}):'Submission date unavailable'}</p></div><span className="text-xs font-bold">{s.points_awarded===null||s.points_awarded===undefined?'Not marked':(s.raw_points_awarded??s.points_awarded)+' / '+a.max_points+' raw · '+(s.published_points_awarded??'—')+' / '+(a.category_out_of||20)+' category'}</span></div>{s.response_text&&<div className="rounded-lg border bg-white p-3"><p className="mb-1 text-xs font-bold uppercase text-slate-500">Learner answer</p><p className="whitespace-pre-wrap text-sm text-slate-800">{s.response_text}</p></div>}{s.attachment_url&&<a href={s.attachment_url} target="_blank" rel="noreferrer" className="text-sm font-bold text-blue-800 underline">Open submitted attachment</a>}<button type="button" className={btn} disabled={!!aiBusy} onClick={()=>void aiMarkSubmission(a,s)}>{aiBusy===s.id?'AI is marking…':'Ask Navstar AI to mark'}</button>{aiDrafts[s.id]&&<div className="space-y-2 rounded-lg border border-cyan-200 bg-cyan-50 p-3"><p className="text-xs font-black uppercase text-cyan-900">AI suggested mark · review before saving</p><label className="block text-sm font-semibold">Awarded marks<input className={inputClass+' mt-1'} type="number" min="0" max={a.max_points} value={aiDrafts[s.id].points} onChange={e=>setAiDrafts(v=>({...v,[s.id]:{...v[s.id],points:e.target.value}}))}/></label><label className="block text-sm font-semibold">Reasons and feedback<textarea className={inputClass+' mt-1'} rows={5} value={aiDrafts[s.id].feedback} onChange={e=>setAiDrafts(v=>({...v,[s.id]:{...v[s.id],feedback:e.target.value}}))}/></label><button type="button" className={btn} disabled={busy} onClick={()=>void saveAiMark(s.id)}>Review complete · Save final marks</button></div>}{s.approval_status==='pending'&&data.role!=='tutor'&&<button type="button" className={btn} disabled={busy} onClick={()=>void run({action:'approve_assignment_mark',submissionId:s.id},'Assignment mark approved and published to the module result.')}>Approve & publish mark</button>}{s.feedback&&<p className="rounded-lg border bg-white p-3 text-sm text-slate-700"><strong>Saved feedback:</strong> {s.feedback}</p>}</div>)}{!(a.submissions||[]).length&&<p className="rounded-lg border border-dashed p-4 text-sm text-slate-500">No learner submissions yet.</p>}</article>)}{!assignments.length&&<p className="text-sm text-slate-500">No assignments exist for the courses available to this account yet.</p>}</section>}
  </div>}

  {subtab==='Tutor Allocation'&&<><form onSubmit={e=>{e.preventDefault();if(moduleId&&tutorId)void run({action:'assign_module_tutor',moduleId,tutorUserId:tutorId},'Tutor allocated to module.');}} className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2"><h3 className="sm:col-span-2 font-bold">Allocate tutor to module</h3><label className="text-sm font-semibold">Module<select className={inputClass+' mt-1'} value={moduleId||selectedModule?.id||''} onChange={e=>setModuleId(e.target.value)}><option value="">Select module</option>{allCourses.flatMap(c=>c.modules.map(m=><option key={m.id} value={m.id}>{c.title} · {m.title}</option>))}</select></label><label className="text-sm font-semibold">Tutor<select className={inputClass+' mt-1'} value={tutorId} onChange={e=>setTutorId(e.target.value)}><option value="">Select active tutor</option>{data.tutors.map(t=><option key={t.id} value={t.id}>{t.name} · {t.email}</option>)}</select></label><button className={btn+' sm:col-span-2'} disabled={busy||!moduleId||!tutorId}>Assign tutor</button></form><section className="rounded-2xl border bg-white p-5"><h3 className="font-bold">Tutor workload</h3>{data.tutors.map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3"><div><p className="font-semibold">{t.name}</p><p className="text-xs text-slate-500">{t.email}</p></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-900">{workload(t.id)} modules assigned</span></div>)}</section><section className="rounded-2xl border bg-white p-5"><h3 className="font-bold">Current module allocations</h3>{data.moduleTutorAssignments.map(a=><div key={a.module_id+a.tutor_user_id} className="flex flex-wrap justify-between gap-3 border-t py-3 text-sm"><span>{a.tutor_name} · {allCourses.flatMap(c=>c.modules).find(m=>m.id===a.module_id)?.title||a.module_id}</span><button className={secondary} onClick={()=>void run({action:'remove_module_tutor',moduleId:a.module_id,tutorUserId:a.tutor_user_id},'Tutor allocation removed.')}>Remove</button></div>)}</section></>}

  {subtab==='Bulk Module Import'&&<section className="space-y-4 rounded-2xl border bg-white p-5"><div><h3 className="font-bold">Bulk module import · CSV</h3><p className="mt-1 text-xs text-slate-500">Download a course-aware template, prepare module rows, preview every row, then save the import.</p></div><button className={secondary} onClick={()=>{const csv='courseId,moduleName,description,sortOrder,status\n'+catalogue.map(c=>c.id+',,,1,draft').join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='navstar-module-import-template.csv';a.click();URL.revokeObjectURL(a.href);}}>Download module CSV template</button><label className="block text-sm font-semibold">Choose CSV file<input className={inputClass+' mt-1'} type="file" accept=".csv,text/csv" onChange={e=>{const f=e.target.files?.[0];if(f)void importCsv(f);}}/></label>{csvRows.length>0&&<><div className="max-h-80 overflow-auto rounded-lg border"><table className="min-w-full text-left text-xs"><thead className="sticky top-0 bg-slate-100"><tr><th className="p-2">Course</th><th className="p-2">Module</th><th className="p-2">Order</th></tr></thead><tbody>{csvRows.map((r,i)=><tr key={i} className="border-t"><td className="p-2">{catalogue.find(c=>c.id===r.courseId)?.title}</td><td className="p-2">{r.title}</td><td className="p-2">{r.sortOrder}</td></tr>)}</tbody></table></div><button className={btn} disabled={busy} onClick={()=>void importModules()}>Save {csvRows.length} modules</button></>}</section>}

  {subtab==='Assign Modules'&&<section className="rounded-2xl border bg-white p-5"><h3 className="font-bold">Module allocation register</h3><p className="mt-1 text-sm text-slate-500">Every allocated module and responsible tutor.</p>{data.moduleTutorAssignments.map(a=><div className="border-t py-3 text-sm" key={a.module_id+a.tutor_user_id}><strong>{a.tutor_name}</strong> · {allCourses.find(c=>c.modules.some(m=>m.id===a.module_id))?.title} · {allCourses.flatMap(c=>c.modules).find(m=>m.id===a.module_id)?.title}</div>)}</section>}

  {subtab==='Auto-Assign Modules'&&<section className="space-y-3 rounded-2xl border bg-white p-5"><h3 className="font-bold">Automatic workload balancing</h3><p className="text-sm text-slate-600">The system can balance module allocations only after tutor specialisations are recorded in employee profiles. Current tutor profiles expose department and job title, but not a verified subject specialisation. No tutor will be assigned by guesswork.</p><div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Next requirement: add a specialisation field to Employee Details and Staff Applications. The automatic allocator will then match module subject areas and balance assigned module counts.</div><div className="grid gap-2 sm:grid-cols-2">{data.tutors.map(t=><div className="rounded-lg border p-3 text-sm" key={t.id}><strong>{t.name}</strong><p className="text-xs text-slate-500">{workload(t.id)} modules currently assigned</p></div>)}</div></section>}
 </div>;
}

function ModuleEditor({module,onSave,onDelete,busy}:{module:Module;onSave:(module:Module)=>Promise<boolean>;onDelete:(module:Module)=>Promise<void>;busy:boolean}){
 const [title,setTitle]=useState(module.title);const [description,setDescription]=useState(module.description);const [status,setStatus]=useState(module.status);
 useEffect(()=>{setTitle(module.title);setDescription(module.description);setStatus(module.status)},[module.id,module.title,module.description,module.status]);
 return <form onSubmit={e=>{e.preventDefault();void onSave({...module,title,description,status});}} className="grid gap-3 rounded-xl border bg-white p-4"><p className="font-bold">{module.module_code||'No module code'} · {module.title}</p><label className="text-sm font-semibold">Title<input className={inputClass+' mt-1'} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="text-sm font-semibold">Description<textarea className={inputClass+' mt-1'} rows={3} value={description} onChange={e=>setDescription(e.target.value)}/></label><label className="text-sm font-semibold">Status<select className={inputClass+' mt-1'} value={status} onChange={e=>setStatus(e.target.value)}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label><div className="flex flex-wrap gap-2"><button className={btn} disabled={busy}>Save changes</button><button type="button" className={secondary+' border-rose-200 text-rose-700 hover:bg-rose-50'} disabled={busy} onClick={()=>void onDelete(module)}>Remove / delete module</button></div></form>;
}
