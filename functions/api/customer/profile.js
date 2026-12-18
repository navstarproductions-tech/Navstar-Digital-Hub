import { getCustomerSession } from '../../_shared/customer-auth.js';
import { error, isSameOrigin, json, readJson, safeString, normalizePhone } from '../../_shared/http.js';

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Customer profile storage is not configured.', 503);
  const customer = await getCustomerSession(request, env);
  if (!customer) return error('Sign in to update your profile.', 401);
  let body;
  try { body = await readJson(request, 8192); } catch { return error('Invalid profile details.'); }
  const fullName = safeString(body.fullName, 120);
  if (fullName.length < 2) return error('Enter your full name.');
  const profile = {
    dob: safeString(body.dob, 20),
    gender: safeString(body.gender, 30),
    alternativePhone: safeString(body.alternativePhone, 30),
    province: safeString(body.province, 120),
    county: safeString(body.county, 120),
    subcounty: safeString(body.subcounty, 120),
    constituency: safeString(body.constituency, 120),
    ward: safeString(body.ward, 120),
    district: safeString(body.district, 120),
    division: safeString(body.division, 120),
    location: safeString(body.location, 120),
    sublocation: safeString(body.sublocation, 120),
    area: safeString(body.area, 120)
  };
  if (profile.dob && !/^\d{4}-\d{2}-\d{2}$/.test(profile.dob)) return error('Enter a valid date of birth.');
  if (profile.alternativePhone && !normalizePhone(profile.alternativePhone)) return error('Enter a valid alternative phone number.');
  const existing = await env.DB.prepare('SELECT profile_json FROM customer_profiles WHERE customer_id=?').bind(customer.id).first();
  let saved = {};
  try { saved = JSON.parse(existing?.profile_json || '{}'); } catch { saved = {}; }
  const nextProfile = { ...saved, ...profile, alternativePhone: profile.alternativePhone ? normalizePhone(profile.alternativePhone) : '' };
  await env.DB.batch([
    env.DB.prepare("UPDATE customer_accounts SET full_name=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(fullName, customer.id),
    env.DB.prepare("INSERT INTO customer_profiles (customer_id,profile_json,updated_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(customer_id) DO UPDATE SET profile_json=excluded.profile_json,updated_at=CURRENT_TIMESTAMP").bind(customer.id, JSON.stringify(nextProfile))
  ]);
  return json({ customer: { ...customer, fullName, profile: nextProfile }, message: 'Your profile details have been updated. Your registered email and phone number were not changed.' });
}
