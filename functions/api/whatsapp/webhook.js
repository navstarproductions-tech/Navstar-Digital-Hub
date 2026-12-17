const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
const clean = (value, max = 4000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const apiVersion = env => clean(env.WHATSAPP_API_VERSION, 16) || 'v23.0';

async function verifySignature(rawBody, signature, secret) {
  if (!signature || !secret || !signature.startsWith('sha256=')) return false;
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody)));
  const expected = 'sha256=' + Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

async function sendWhatsAppText(env, to, body) {
  const version = apiVersion(env);
  const url = 'https://graph.facebook.com/' + version + '/' + env.WHATSAPP_PHONE_NUMBER_ID + '/messages';
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.WHATSAPP_ACCESS_TOKEN,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'text',
      text: { preview_url: false, body: clean(body, 4000) }
    })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('[navstar-whatsapp] send_failed', response.status, JSON.stringify(payload).slice(0, 800));
    throw new Error('WhatsApp message delivery failed (' + response.status + ').');
  }
  return payload?.messages?.[0]?.id || null;
}

async function makeAIReply(env, history, inboundText, profileName) {
  if (!env.AI || typeof env.AI.run !== 'function') throw new Error('Workers AI binding is not configured.');
  const model = clean(env.NAVSTAR_AI_MODEL, 120) || '@cf/google/gemma-4-26b-a4b-it';
  const system = [
    'You are Navstar AI, the official WhatsApp customer assistant for Navstar Digital Hub in Kenya.',
    'Brand exactly as Navstar AI / NAVSTAR DIGITAL HUB. Motto: Home of Technocrats. Be warm, concise, practical and professional.',
    'Help with Navstar services, courses, computer training, KRA support, HELB guidance, KUCCPS transfers, printing, website enquiries and customer support.',
    'Never invent prices, availability, application status or payment confirmations. If unsure, offer human support on +254797688576 or +254706637485.',
    'Never ask for passwords, M-Pesa PINs, OTPs, API keys or full national ID numbers. Do not request sensitive account information.',
    'If the customer asks for a CV, start a CV-building interview. Ask for one or two missing details at a time: full name, professional title, phone/email (only if they choose to share), location, career objective, education, work experience, skills, certifications and referees. Do not invent qualifications or experience. Once information is collected, prepare a polished CV draft in chat and explain that PDF delivery will be enabled in a later stage; do not claim to have attached or sent a PDF.',
    'If the customer asks for a human, staff member or agent, acknowledge and tell them the team can be reached on +254797688576.',
    'Use short WhatsApp-friendly paragraphs. Avoid markdown tables. Answer in the language the customer uses, including Kiswahili.'
  ].join('\n');
  const messages = [
    { role: 'system', content: system + (profileName ? '\nWhatsApp profile name (unverified): ' + clean(profileName, 80) : '') },
    ...history.slice(-8).map(item => ({ role: item.direction === 'inbound' ? 'user' : 'assistant', content: clean(item.body, 1800) })).filter(item => item.content),
    { role: 'user', content: clean(inboundText, 3000) }
  ];
  const result = await env.AI.run(model, {
    messages,
    max_completion_tokens: 500,
    temperature: 0.4,
    chat_template_kwargs: { enable_thinking: false }
  });
  const value = result?.choices?.[0]?.message?.content ?? result?.response ?? '';
  const answer = typeof value === 'string'
    ? value.trim()
    : Array.isArray(value) ? value.map(part => part?.text || '').join('\n').trim() : '';
  return answer || 'Thanks for contacting Navstar Digital Hub. Our AI assistant could not prepare a reply just now. Please try again or call +254797688576.';
}

async function processIncoming(env, value, message) {
  const waId = clean(message.from, 32);
  const messageId = clean(message.id, 180);
  if (!waId || !messageId || !env.DB) return;
  const type = clean(message.type, 30) || 'unknown';
  const body = type === 'text'
    ? clean(message.text?.body, 3000)
    : type === 'button'
      ? clean(message.button?.text, 3000)
      : type === 'interactive'
        ? clean(message.interactive?.button_reply?.title || message.interactive?.list_reply?.title, 3000)
        : '';
  const profileName = clean(value.contacts?.find(contact => contact.wa_id === waId)?.profile?.name, 100);

  await env.DB.prepare(
    'INSERT INTO whatsapp_contacts (wa_id, profile_name, last_inbound_at, updated_at) VALUES (?, ?, ?, ?) ' +
    'ON CONFLICT(wa_id) DO UPDATE SET profile_name = COALESCE(excluded.profile_name, whatsapp_contacts.profile_name), last_inbound_at = excluded.last_inbound_at, updated_at = excluded.updated_at'
  ).bind(waId, profileName || null, new Date().toISOString(), new Date().toISOString()).run();

  const inserted = await env.DB.prepare(
    "INSERT OR IGNORE INTO whatsapp_messages (id, wa_message_id, wa_id, direction, message_type, body, delivery_status) VALUES (?, ?, ?, 'inbound', ?, ?, 'received')"
  ).bind(crypto.randomUUID(), messageId, waId, type, body || '[' + type + ' message]').run();
  if (Number(inserted?.meta?.changes || 0) === 0) return;

  const contact = await env.DB.prepare('SELECT ai_enabled FROM whatsapp_contacts WHERE wa_id = ?').bind(waId).first();
  if (Number(contact?.ai_enabled ?? 1) !== 1) return;

  let reply;
  if (!body) {
    reply = 'Thanks for your message. I can currently read text messages. Please type your question or describe what you need, and Navstar AI will assist you.';
  } else {
    const rows = await env.DB.prepare(
      'SELECT direction, body FROM whatsapp_messages WHERE wa_id = ? ORDER BY created_at DESC LIMIT 8'
    ).bind(waId).all();
    const history = (rows.results || []).reverse().filter(row => row.wa_message_id !== messageId);
    reply = await makeAIReply(env, history, body, profileName);
  }

  const outboundId = await sendWhatsAppText(env, waId, reply);
  await env.DB.prepare(
    "INSERT INTO whatsapp_messages (id, wa_message_id, wa_id, direction, message_type, body, delivery_status) VALUES (?, ?, ?, 'outbound', 'text', ?, 'sent')"
  ).bind(crypto.randomUUID(), outboundId, waId, reply).run();
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');
  if (mode === 'subscribe' && token && env.WHATSAPP_VERIFY_TOKEN && token === env.WHATSAPP_VERIFY_TOKEN && challenge) {
    return new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  return json({ ok: false, service: 'navstar-whatsapp-webhook', message: 'Webhook verification failed.' }, 403);
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.WHATSAPP_APP_SECRET || !env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID || !env.WHATSAPP_VERIFY_TOKEN) {
    return json({ ok: false, error: 'WhatsApp Cloud API secrets are not configured.' }, 503);
  }
  const rawBody = await request.text();
  const valid = await verifySignature(rawBody, request.headers.get('X-Hub-Signature-256'), env.WHATSAPP_APP_SECRET);
  if (!valid) return json({ ok: false, error: 'Invalid webhook signature.' }, 401);

  let payload;
  try { payload = JSON.parse(rawBody); } catch { return json({ ok: false, error: 'Invalid JSON payload.' }, 400); }
  if (payload.object !== 'whatsapp_business_account') return json({ ok: true, ignored: true });

  const jobs = [];
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      for (const message of value.messages || []) jobs.push(processIncoming(env, value, message));
    }
  }
  if (jobs.length) {
    const work = Promise.allSettled(jobs).then(results => {
      for (const result of results) if (result.status === 'rejected') {
        console.error('[navstar-whatsapp] inbound_processing_failed', clean(result.reason?.message, 300));
      }
    });
    if (typeof waitUntil === 'function') waitUntil(work);
    else await work;
  }
  return json({ ok: true, accepted: jobs.length });
}
