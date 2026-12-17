import { json } from '../_shared/http.js';

const fallback = {
  enabled: true,
  messages: [
    'WELCOME TO NAVSTAR DIGITAL HUB — HOME OF TECHNOCRATS',
    'PROFESSIONAL COMPUTER TRAINING • CYBER SERVICES • PRINTING & BRANDING • DIGITAL SOLUTIONS',
    'CALL US: 0797 688576 / 0706 637485',
    'EMAIL: NAVSTARDIGITALHUB@GMAIL.COM',
  ],
};

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ ticker: fallback });
  const row = await env.DB.prepare("SELECT value FROM system_state WHERE key = 'admin-configuration'").first();
  if (!row?.value) return json({ ticker: fallback });
  try {
    const configuration = JSON.parse(row.value);
    const settings = configuration?.ticker || {};
    const messages = String(settings.tickerMessages || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean).slice(0, 30);
    return json({ ticker: { enabled: settings.tickerEnabled !== false, messages: messages.length ? messages : fallback.messages } });
  } catch {
    return json({ ticker: fallback });
  }
}
