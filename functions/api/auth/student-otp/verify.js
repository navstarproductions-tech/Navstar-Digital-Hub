import { createSession, sha256 } from '../../../_shared/auth.js';
import { error, isSameOrigin, json, normalizePhone, readJson, safeString } from '../../../_shared/http.js';
import { rateLimited } from '../../../_shared/rate-limit.js';

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Student verification is not configured.', 503);
  if (await rateLimited(env.DB, request, 'student-login-otp-verify', { maximum: 10, minutes: 15 })) return error('Too many verification attempts. Request a new code later.', 429);
  let body;
  try { body = await readJson(request, 2048); } catch { return error('Enter your registered email or phone and six-digit code.'); }
  const identifier = safeString(body.identifier, 254).toLowerCase();
  const code = safeString(body.code, 6);
  if (!/^\d{6}$/.test(code)) return error('Enter the six-digit verification code.');
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
  const phone = isEmail ? '' : normalizePhone(identifier);
  if (!isEmail && !phone) return error('Use the same registered email or phone number used to request the code.');
  const user = isEmail
    ? await env.DB.prepare("SELECT id,name,email,must_change_password FROM users WHERE lower(trim(email))=? AND role='student' AND status='active' LIMIT 1").bind(identifier).first()
    : await (async () => {
        const variants = [phone, '0' + phone.slice(3), phone.slice(3), '00' + phone];
        return env.DB.prepare(`SELECT u.id,u.name,u.email,u.must_change_password,p.phone
          FROM users u JOIN user_profiles p ON p.user_id=u.id
          WHERE u.role='student' AND u.status='active'
          AND replace(replace(replace(replace(replace(trim(p.phone),'+',''),' ',''),'-',''),'(',''),')','') IN (?,?,?,?)
          LIMIT 1`).bind(...variants).first();
      })();
  if (!user) return error('The student account could not be verified. Request a new code.', 400);
  const channel = isEmail ? 'email' : 'sms';
  const pending = await env.DB.prepare("SELECT id,otp_hash,attempts,expires_at FROM student_login_otps WHERE user_id=? AND channel=? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(user.id,channel).first();
  if (!pending || Date.parse(pending.expires_at) <= Date.now()) return error('Your code has expired. Request a new one.', 410);
  if (Number(pending.attempts) >= 5) return error('Too many incorrect codes. Request a new one.', 429);
  if (await sha256(code) !== pending.otp_hash) {
    await env.DB.prepare('UPDATE student_login_otps SET attempts=attempts+1 WHERE id=?').bind(pending.id).run();
    return error('That verification code is incorrect. Please try again.', 400);
  }
  await env.DB.prepare("UPDATE student_login_otps SET consumed_at=datetime('now') WHERE id=? AND consumed_at IS NULL").bind(pending.id).run();
  const cookie = await createSession(env,user.id,request);
  return json({ user: { id:user.id,name:user.name,email:user.email,role:'student',mustChangePassword:Boolean(user.must_change_password) } },200,{'Set-Cookie':cookie});
}
