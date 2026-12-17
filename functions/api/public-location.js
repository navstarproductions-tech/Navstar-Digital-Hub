import { json } from '../_shared/http.js';

const defaults = {
  physicalAddress: 'Bungoma, Kenya',
  mapListingUrl: 'https://www.google.com/maps/search/?api=1&query=Navstar+Digital+Bungoma+Kenya',
  mapEmbedUrl: 'https://www.google.com/maps?q=Navstar%20Digital%2C%20Bungoma%2C%20Kenya&output=embed',
};

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ location: defaults });
  const row = await env.DB.prepare("SELECT value FROM system_state WHERE key = 'admin-configuration'").first();
  if (!row?.value) return json({ location: defaults });
  try {
    const all = JSON.parse(row.value);
    const profile = all?.['institute-profile'] || {};
    const location = {};
    for (const key of Object.keys(defaults)) {
      const value = profile[key];
      location[key] = typeof value === 'string' && value.trim() ? value.trim() : defaults[key];
      if (key === 'physicalAddress' && /raphael|shaban|agorom|ack nambale|hostels/i.test(location[key])) location[key] = defaults.physicalAddress;
    }
    return json({ location });
  } catch {
    return json({ location: defaults });
  }
}
