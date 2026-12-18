import { getCustomerSession } from '../../_shared/customer-auth.js';
import { error,json } from '../../_shared/http.js';
export async function onRequestGet({request,env}) {
  if(!env.DB)return error('Customer accounts are not configured yet.',503);
  const customer=await getCustomerSession(request,env);
  if(!customer)return error('Sign in required.',401);
  const profileRow = await env.DB.prepare('SELECT profile_json FROM customer_profiles WHERE customer_id = ?').bind(customer.id).first();
  let profile = {};
  try {
    const saved = JSON.parse(profileRow?.profile_json || '{}');
    profile = {
      nationalIdLast4: saved.nationalIdLast4 || '',
      dob: saved.dob || '',
      gender: saved.gender || '',
      alternativePhone: saved.alternativePhone || '',
      province: saved.province || '',
      county: saved.county || '',
      subcounty: saved.subcounty || '',
      constituency: saved.constituency || '',
      ward: saved.ward || '',
      district: saved.district || '',
      division: saved.division || '',
      location: saved.location || '',
      sublocation: saved.sublocation || '',
      area: saved.area || '',
    };
  } catch { profile = {}; }
  return json({customer: {...customer, profile}});
}
