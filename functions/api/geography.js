import { json } from '../_shared/http.js';

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ locationOptions: [], subLocationOptions: [] });
  const [row, siteRow] = await Promise.all([env.DB.prepare("SELECT value FROM system_state WHERE key = 'admin-configuration'").first(), env.DB.prepare("SELECT value FROM system_state WHERE key = 'site-settings'").first()]);
  let config = {};
  try { config = JSON.parse(row?.value || '{}'); } catch { config = {}; }
  let site = {}; try { site = JSON.parse(siteRow?.value || '{}'); } catch { site = {}; }
  const campuses = config.campuses || {};
  const lines = value => String(value || '').split(/\r?\n/).map(item => item.trim()).filter(Boolean).slice(0, 2000);
  return json({ divisionOptions: lines(site.divisionOptions?.length ? site.divisionOptions : campuses.divisionOptions), locationOptions: lines(site.locationOptions?.length ? site.locationOptions : campuses.locationOptions), subLocationOptions: lines(site.subLocationOptions?.length ? site.subLocationOptions : campuses.subLocationOptions) });
}
