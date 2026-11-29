const DEFAULT_REQUIREMENTS = [
  { key: 'accepted_enrolment', label: 'Accepted enrolment for this course', enabled: true, locked: true },
  { key: 'published_module_results', label: 'All module results published', enabled: true },
  { key: 'fees_cleared', label: 'All course fees fully paid', enabled: true },
  { key: 'published_report_card', label: 'Published report card available', enabled: true }
];

export async function getGraduationRequirements(db) {
  const row = await db.prepare('SELECT settings_json FROM certificate_settings WHERE id=1').first();
  let settings = {};
  try { settings = JSON.parse(row?.settings_json || '{}'); } catch {}
  const saved = Array.isArray(settings.graduationRequirements) ? settings.graduationRequirements : DEFAULT_REQUIREMENTS;
  const allowed = new Map(DEFAULT_REQUIREMENTS.map(item => [item.key, item]));
  const requirements = saved.filter(item => item && allowed.has(item.key)).map(item => ({
    ...allowed.get(item.key), enabled: item.key === 'accepted_enrolment' ? true : item.enabled !== false
  }));
  for (const item of DEFAULT_REQUIREMENTS) if (item.locked && !requirements.some(r => r.key === item.key)) requirements.unshift(item);
  return requirements;
}

export async function checkGraduationRequirements(db, userId, courseId) {
  const requirements = await getGraduationRequirements(db);
  const enabled = new Set(requirements.filter(item => item.enabled).map(item => item.key));
  const checks = {};
  const enrollment = await db.prepare(`
    SELECT e.id, c.price,
      CASE WHEN EXISTS(SELECT 1 FROM enrollment_fee_items fi WHERE fi.enrollment_id=e.id)
        THEN (SELECT COALESCE(SUM(fi.amount),0) FROM enrollment_fee_items fi WHERE fi.enrollment_id=e.id)
        ELSE c.price END AS billed,
      COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.purpose='enrollment' AND p.reference_id=e.id AND p.status='paid'),0) AS paid
    FROM enrollments e JOIN courses c ON c.id=e.course_id
    WHERE e.course_id=? AND lower(e.email)=lower((SELECT email FROM users WHERE id=?)) AND e.status='accepted'
    ORDER BY e.created_at DESC LIMIT 1
  `).bind(courseId,userId).first();
  checks.accepted_enrolment = Boolean(enrollment);
  if (enabled.has('published_module_results')) {
    const totals = await db.prepare(`
      SELECT COUNT(*) AS total,
        SUM(CASE WHEN r.id IS NOT NULL AND r.status='published' THEN 1 ELSE 0 END) AS published
      FROM course_modules m
      LEFT JOIN student_module_results r ON r.module_id=m.id AND r.user_id=?
      WHERE m.course_id=? AND COALESCE(m.status,'published')!='archived'
    `).bind(userId,courseId).first();
    checks.published_module_results = Number(totals?.total || 0) > 0 && Number(totals?.published || 0) === Number(totals?.total || 0);
  }
  if (enabled.has('fees_cleared')) {
    checks.fees_cleared = Boolean(enrollment) && Number(enrollment.paid || 0) + 0.01 >= Number(enrollment.billed || 0);
  }
  if (enabled.has('published_report_card')) {
    const report = await db.prepare("SELECT id FROM academic_report_cards WHERE user_id=? AND course_id=? AND status='published' LIMIT 1").bind(userId,courseId).first();
    checks.published_report_card = Boolean(report);
  }
  const failed = requirements.filter(item => item.enabled && checks[item.key] !== true);
  return { ok: failed.length === 0, requirements, checks, failed: failed.map(item => item.label) };
}

export const DEFAULT_GRADUATION_REQUIREMENTS = DEFAULT_REQUIREMENTS;
