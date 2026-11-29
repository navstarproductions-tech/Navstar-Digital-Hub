import { requireRole } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../../_shared/http.js';
import { permanentlyDeleteCourse } from '../../_shared/course-delete.js';

export async function onRequestPut({ request, env, params }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Course database is not configured.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  let body;
  try { body = await readJson(request, 4096); } catch { return error('Invalid request body.'); }
  const id = safeString(params.id, 80);
  const title = safeString(body.title, 120);
  const description = safeString(body.description, 1000);
  const duration = safeString(body.duration, 80);
  const image = safeString(body.image, 500);
  const category = safeString(body.category, 60) || 'Professional';
  const level = safeString(body.level, 24) || 'Beginner';
  const price = Number(body.price);
  const courseCode = safeString(body.courseCode, 8).toUpperCase();
  if (courseCode && !/^[A-Z]{1,4}\d{3}$/.test(courseCode)) return error('Course code must use letters followed by three digits, for example CP003.');
  if (title.length < 2 || !Number.isSafeInteger(price) || price < 0 || price > 1000000) return error('Valid course title and whole-KSh fee are required.');
  const existing = await env.DB.prepare("SELECT id FROM courses WHERE id = ? AND status = 'active'").bind(id).first();
  if (!existing) return error('Active course not found.', 404);
  const configuredFees = await env.DB.prepare('SELECT COUNT(*) AS count,COALESCE(SUM(amount),0) AS total FROM course_fee_items WHERE course_id=? AND active=1').bind(id).first();
  if (Number(configuredFees?.total||0)>0 && Number(configuredFees.total)!==price) return error('The updated course fee must equal the total of its active fee items. Update the fee structure to match, or change the course fee to KSh '+Number(configuredFees.total).toLocaleString('en-KE')+'.',409);
  await env.DB.prepare('UPDATE courses SET title = ?, description = ?, duration = ?, image_url = ?, category = ?, price = ?, level = ?, course_code = ? WHERE id = ?')
    .bind(title, description, duration, image, category, price, level, courseCode || null, id).run();
  await env.DB.prepare('INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?, ?)')
    .bind(uuid(), access.user.id, 'course_updated', 'course', id).run();
  return json({ id, title, description, duration, image, category, price, level, course_code:courseCode || null, status: 'active' });
}

export async function onRequestPatch({ request, env, params }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Course database is not configured.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  let body;
  try { body = await readJson(request, 4096); } catch { return error('Invalid course action.'); }
  const id = safeString(params?.id, 80);
  const action = safeString(body.action, 20).toLowerCase();
  if (!id || !['archive','restore'].includes(action)) return error('Choose archive or restore for a valid course.');
  const current = await env.DB.prepare('SELECT id,title,status FROM courses WHERE id=?').bind(id).first();
  if (!current) return error('Course not found.', 404);
  const status = action === 'archive' ? 'archived' : 'active';
  await env.DB.prepare('UPDATE courses SET status=? WHERE id=?').bind(status,id).run();
  await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)')
    .bind(uuid(),access.user.id,action==='archive'?'course_archived':'course_restored','course',id).run();
  return json({ id, title: current.title, status, archived: status==='archived', restored: status==='active', recordsPreserved: true });
}

export async function onRequestDelete({ request, env, params }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Course database is not configured.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  const id = safeString(params.id, 80);
  if (!id) return error('Course ID is required.');
  try {
    const outcome = await permanentlyDeleteCourse(env.DB, id, access.user.id);
    return outcome.response || outcome.result;
  } catch (cause) {
    const reference = uuid();
    console.error('Navstar course deletion failed', JSON.stringify({reference,courseId:id,message:String(cause?.message||cause),stack:String(cause?.stack||'').slice(0,1800)}));
    return json({error:'The course and its linked records could not be deleted. The database operation was not completed; existing records were preserved.',reference,detail:String(cause?.message||'Database operation failed.').slice(0,300)},500);
  }
}
