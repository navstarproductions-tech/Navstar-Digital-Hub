import { DEFAULT_GRADUATION_REQUIREMENTS } from '../../_shared/graduation-requirements.js';
import { requireRole } from '../../_shared/auth.js';
import { error, isSameOrigin, json, readJson, uuid } from '../../_shared/http.js';

const defaults = {
  institutionName: 'NAVSTAR DIGITAL HUB',
  motto: 'HOME OF TECHNOCRATS',
  heading: 'CERTIFICATE OF COMPLETION',
  subheading: 'THIS CERTIFICATE IS PROUDLY PRESENTED TO',
  statement: 'For successfully completing the course of study in',
  closingStatement: 'and fulfilling the academic completion requirements of Navstar Digital Hub.',
  primaryColor: '#0a2447',
  accentColor: '#c79a2b',
  textColor: '#26364a',
  orientation: 'landscape',
  backgroundUrl: '',
  background2Url: '',
  logoUrl: '',
  badgeUrl: '',
  sealUrl: '',
  signatureUrl: '',
  showLogo: true,
  showSeal: true,
  showCertificateNumber: true,
  showVerificationUrl: true,
  showIssueDate: true,
  showStudentId: true,
  footerText: 'Verify this certificate using the official Navstar Digital Hub verification link.',
  graduationRequirements: DEFAULT_GRADUATION_REQUIREMENTS,
  serialProcessingDays: 0,
  graduateSerialProcessing: {},
  certificateTemplates: []
};

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error('Certificate settings are not configured.', 503);
  const access = await requireRole(request, env, ['admin','principal']);
  if (access.response) return access.response;
  const row = await env.DB.prepare('SELECT settings_json AS settingsJson, updated_at AS updatedAt FROM certificate_settings WHERE id=1').first();
  let settings = {};
  try { settings = JSON.parse(row?.settingsJson || '{}'); } catch {}
  return json({ settings: { ...defaults, ...settings }, updatedAt: row?.updatedAt || null });
}

export async function onRequestPut({ request, env }) {
  if (!isSameOrigin(request)) return error('Cross-origin request rejected.', 403);
  if (!env.DB) return error('Certificate settings are not configured.', 503);
  const access = await requireRole(request, env, ['admin']);
  if (access.response) return access.response;
  let body;
  try { body = await readJson(request, 1000000); } catch { return error('Invalid certificate template settings.'); }
  const input = body?.settings;
  if (!input || typeof input !== 'object' || Array.isArray(input)) return error('Certificate template settings are required.');
  const textFields = ['institutionName','motto','heading','subheading','statement','closingStatement','footerText'];
  const settings = {};
  for (const key of textFields) settings[key] = String(input[key] ?? defaults[key]).trim().slice(0, 500);
  for (const key of ['backgroundUrl','background2Url','logoUrl','badgeUrl','sealUrl','signatureUrl']) {
    const value = String(input[key] || '').trim();
    if (value && (!value.startsWith('/api/media/') || value.length > 300)) return error('Template images must use a Navstar-managed media URL.');
    settings[key] = value;
  }
  for (const key of ['primaryColor','accentColor','textColor']) {
    const value = String(input[key] || defaults[key]);
    if (!/^#[0-9a-fA-F]{6}$/.test(value)) return error('Choose valid six-digit hexadecimal template colours.');
    settings[key] = value;
  }
  const allowedRequirements = new Map(DEFAULT_GRADUATION_REQUIREMENTS.map(item => [item.key,item]));
  const submitted = Array.isArray(input.graduationRequirements) ? input.graduationRequirements : DEFAULT_GRADUATION_REQUIREMENTS;
  const unique = new Map();
  for (const item of submitted) {
    if (!item || !allowedRequirements.has(item.key)) continue;
    const base = allowedRequirements.get(item.key);
    unique.set(item.key,{key:base.key,label:base.label,enabled:base.locked ? true : item.enabled !== false,...(base.locked?{locked:true}:{})});
  }
  for (const item of DEFAULT_GRADUATION_REQUIREMENTS) if (item.locked && !unique.has(item.key)) unique.set(item.key,{...item});
  settings.graduationRequirements = Array.from(unique.values());
  const serialDays = Number(input.serialProcessingDays ?? defaults.serialProcessingDays);
  if (!Number.isInteger(serialDays) || serialDays < 0 || serialDays > 3650) return error('The graduate serial processing period must be a whole number between 0 and 3650 days.');
  settings.serialProcessingDays = serialDays;
  const serialRecords = input.graduateSerialProcessing && typeof input.graduateSerialProcessing === 'object' && !Array.isArray(input.graduateSerialProcessing) ? input.graduateSerialProcessing : {};
  settings.graduateSerialProcessing = {};
  for (const [key, value] of Object.entries(serialRecords).slice(0, 1000)) {
    const recordKey = String(key).slice(0, 170);
    if (!recordKey || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    settings.graduateSerialProcessing[recordKey] = {
      processingApproved: value.processingApproved === true,
      reportCardNo: String(value.reportCardNo || '').slice(0, 80),
      approvedAt: String(value.approvedAt || '').slice(0, 40),
      approvedBy: String(value.approvedBy || '').slice(0, 120),
      fastTrackRequested: value.fastTrackRequested === true,
      fastTrackStartedAt: String(value.fastTrackStartedAt || '').slice(0, 40),
      fastTrackEvidence: String(value.fastTrackEvidence || '').slice(0, 120),
      fastTrackDetail: String(value.fastTrackDetail || '').slice(0, 1000),
      fastTrackedBy: String(value.fastTrackedBy || '').slice(0, 120),
      deliveredAt: String(value.deliveredAt || '').slice(0, 40),
      deliveredBy: String(value.deliveredBy || '').slice(0, 120),
      deliveryMethod: ['manual','envelope_qr'].includes(value.deliveryMethod) ? value.deliveryMethod : '',
      deliveredCertificateNo: String(value.deliveredCertificateNo || '').slice(0, 80)
    };
  }
  settings.orientation = input.orientation === 'portrait' ? 'portrait' : 'landscape';
  const library = Array.isArray(input.templateLibrary) ? input.templateLibrary.slice(0,100) : [];
  settings.templateLibrary = [];
  for (const item of library) {
    const id = String(item?.id || '').trim().slice(0,80);
    const name = String(item?.name || '').trim().slice(0,100);
    const url = String(item?.url || item?.backgroundUrl || '').trim();
    const backgroundUrl = String(item?.backgroundUrl || url).trim();
    const presentationUrl = String(item?.presentationUrl || '').trim();
    const presentationName = String(item?.presentationName || '').trim().slice(0,180);
    if (!id || !name || ((!backgroundUrl || !backgroundUrl.startsWith('/api/media/')) && (!presentationUrl || !presentationUrl.startsWith('/api/media/')) && !(item?.design && Array.isArray(item.design.elements))) || (backgroundUrl && (!backgroundUrl.startsWith('/api/media/') || backgroundUrl.length > 300)) || (presentationUrl && (!presentationUrl.startsWith('/api/media/') || presentationUrl.length > 300))) return error('Each library item needs a Navstar-managed PowerPoint file or background image.');
    const design = item.design && typeof item.design === 'object' && Array.isArray(item.design.elements) ? item.design : null;
    if (design && (design.elements.length > 250 || JSON.stringify(design).length > 750000)) return error('A saved certificate design is too large.');
    settings.templateLibrary.push({id,name,url:backgroundUrl||presentationUrl,backgroundUrl,presentationUrl,presentationName,orientation:item.orientation === 'portrait' ? 'portrait' : 'landscape',...(design ? {design} : {})});
  }
  const certificateTemplates = Array.isArray(input.certificateTemplates) ? input.certificateTemplates.slice(0,100) : [];
  settings.certificateTemplates = [];
  let activeCertificateTemplateSeen = false;
  for (const item of certificateTemplates) {
    const id = String(item?.id || '').trim().slice(0,80);
    const name = String(item?.name || '').trim().slice(0,100);
    if (!id || !name) return error('Each certificate template needs a name and unique identifier.');
    const artwork = {};
    for (const key of ['background_url','background2_url','badge_url','logo_url','seal_url']) {
      const value = String(item?.[key] || '').trim();
      const isNavstarMedia = value.startsWith('/api/media/') && value.length <= 300;
      const isImportedBase44Asset = value.startsWith('https://base44.app/api/apps/693621b68f6c4ba305ab4330/files/mp/public/693621b68f6c4ba305ab4330/') || value.startsWith('https://media.base44.com/images/public/693621b68f6c4ba305ab4330/');
      if (value && !isNavstarMedia && !isImportedBase44Asset) return error('Certificate artwork must use Navstar-managed media or an approved original Base44 artwork URL.');
      artwork[key] = value;
    }
    const primary = String(item.primary_color || '#1e3a5f'), accent = String(item.accent_color || '#b48c32');
    if (!/^#[0-9a-fA-F]{6}$/.test(primary) || !/^#[0-9a-fA-F]{6}$/.test(accent)) return error('Choose valid six-digit hexadecimal certificate colours.');
    const isActive = item.is_active === true && !activeCertificateTemplateSeen;
    if (isActive) activeCertificateTemplateSeen = true;
    settings.certificateTemplates.push({
      id,name,certificate_type:['Completion','Graduation','Achievement','Best Award','Leave'].includes(item.certificate_type) ? item.certificate_type : 'Completion',
      heading:String(item.heading || 'Certificate of Completion').slice(0,200),
      body_text:String(item.body_text || '').slice(0,10000),primary_color:primary,accent_color:accent,
      border_style:['double','single','none'].includes(item.border_style) ? item.border_style : 'double',
      orientation:item.orientation === 'portrait' ? 'portrait' : 'landscape',
      show_qr:item.show_qr !== false,show_signatures:item.show_signatures !== false,show_seal:item.show_seal !== false,
      is_active:isActive,notes:String(item.notes || '').slice(0,1000),version:Math.max(1,Math.min(100000,Number(item.version)||1)),layout:String(item.layout || '').slice(0,20000),font_family:['helvetica','times','courier'].includes(item.font_family) ? item.font_family : 'helvetica',...artwork
    });
  }
  const allowedTemplateIds = new Set(settings.templateLibrary.map(item => item.id));
  const assignments = input.courseTemplates && typeof input.courseTemplates === 'object' && !Array.isArray(input.courseTemplates) ? input.courseTemplates : {};
  settings.courseTemplates = {};
  for (const [courseId, templateId] of Object.entries(assignments).slice(0,300)) {
    const course = String(courseId).trim().slice(0,80), selected = String(templateId || '').trim().slice(0,80);
    if (course && selected && allowedTemplateIds.has(selected)) settings.courseTemplates[course] = selected;
  }
  for (const key of ['showLogo','showSeal','showCertificateNumber','showVerificationUrl','showIssueDate','showStudentId']) settings[key] = input[key] !== false;
  // Save the template first. Audit history is supplementary and must never
  // roll back a valid settings update if the audit table is unavailable or constrained.
  try {
    await env.DB.prepare(`INSERT INTO certificate_settings(id,settings_json,updated_by,updated_at)
      VALUES(1,?,?,CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET settings_json=excluded.settings_json,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP`)
      .bind(JSON.stringify(settings), access.user.id).run();
  } catch (cause) {
    console.error('Certificate template settings save failed:', String(cause?.stack || cause));
    return error('Certificate template settings could not be saved. Please retry; existing settings are unchanged.', 500);
  }
  try {
    await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)')
      .bind(uuid(),access.user.id,'certificate_template_updated','certificate_settings','1').run();
  } catch (cause) {
    console.error('Certificate template audit entry failed:', String(cause?.stack || cause));
  }
  return json({ saved: true, settings });
}
