import { json } from '../_shared/http.js';

// Expose only files explicitly published to the public gallery. General media_assets
// also contains system images (logos, login backgrounds and certificates).
export async function onRequestGet({ env }) {
  if (!env.DB) return json({ images: [] });
  const result = await env.DB.prepare(`
    SELECT id, description AS altText, created_at AS createdAt
    FROM stored_files
    WHERE module = 'gallery' AND visibility = 'public' AND status = 'active'
    ORDER BY created_at DESC
    LIMIT 40
  `).all().catch(() => ({ results: [] }));
  return json({ images: (result.results ?? []).map(image => ({
    ...image,
    altText: image.altText || 'Navstar Digital Hub gallery photograph',
    url: `/api/media/${image.id}`,
  })) });
}
