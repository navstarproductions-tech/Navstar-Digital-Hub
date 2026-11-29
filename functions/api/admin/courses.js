import { requireRole } from '../../_shared/auth.js';
import { error, isSameOrigin, json, safeString, uuid } from '../../_shared/http.js';
import { permanentlyDeleteCourse } from '../../_shared/course-delete.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error('Course database is unavailable.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  const officialIds = ['computer-programming','advanced-programming','web-design','graphic-design','robotics-automation','video-editing','html-css','computer-maintenance','integrated-digital-services','python-programming'];
  const placeholders = officialIds.map(() => '?').join(',');
  const rows = await env.DB.prepare(`SELECT id,title,description,duration,image_url AS image,category,price,status,level,course_code FROM courses WHERE status != 'active' OR id NOT IN (${placeholders}) ORDER BY status,title`).bind(...officialIds).all();
  return json({ courses: rows.results ?? [] });
}

export async function onRequestDelete({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Course database is unavailable.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  let body = {};
  try { body = await request.json(); } catch { /* id is supplied in the body */ }
  const id = safeString(body.id, 80);
  if (!id) return error('Course ID is required.');
  try {
    const outcome = await permanentlyDeleteCourse(env.DB, id, access.user.id);
    return outcome.response || outcome.result;
  } catch (cause) {
    const reference = uuid();
    console.error('Navstar archived course deletion failed', JSON.stringify({reference,courseId:id,message:String(cause?.message||cause),stack:String(cause?.stack||'').slice(0,1800)}));
    return json({error:'The course and its linked records could not be deleted. Existing records were preserved.',reference,detail:String(cause?.message||'Database operation failed.').slice(0,300)},500);
  }
}
