import { error } from '../../_shared/http.js';

const supportedTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
]);

export async function onRequestGet({ request, env, params }) {
  if (!env.DB) return error('Media storage is not configured.', 503);

  // Central R2 assets are explicitly public in metadata. PowerPoint files
  // must be served here as well as images so the Office web viewer can fetch
  // the original PPTX without receiving an HTML/404 response.
  if (env.NAVSTAR_STORAGE) {
    const stored = await env.DB.prepare(
      'SELECT object_key,mime_type,visibility,status,original_name FROM stored_files WHERE id=?'
    ).bind(params.id).first().catch(() => null);

    if (stored && stored.status === 'active' && stored.visibility === 'public' && supportedTypes.has(stored.mime_type)) {
      const object = await env.NAVSTAR_STORAGE.get(stored.object_key);
      if (!object) return error('Media file not found.', 404);

      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('Content-Type', stored.mime_type);
      headers.set('Cache-Control', 'public, max-age=3600');
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Access-Control-Allow-Origin', '*');

      const download = new URL(request.url).searchParams.get('download') === '1';
      const safeName = String(stored.original_name || (stored.mime_type.includes('presentation') ? 'certificate-template.pptx' : 'media-file'))
        .replace(/[\r\n"]/g, '')
        .slice(0, 180);
      headers.set('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${safeName}"`);
      return new Response(object.body, { headers });
    }
  }

  // Legacy MEDIA binding supports image assets only.
  if (!env.MEDIA) return error('Media storage is not configured.', 503);
  const asset = await env.DB.prepare(
    'SELECT object_key, mime_type FROM media_assets WHERE id = ?'
  ).bind(params.id).first();
  if (!asset || !['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(asset.mime_type)) {
    return error('Media file not found.', 404);
  }
  const object = await env.MEDIA.get(asset.object_key);
  if (!object) return error('Media file not found.', 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('Content-Type', asset.mime_type);
  headers.set('Cache-Control', 'public, max-age=3600');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(object.body, { headers });
}
