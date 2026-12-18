const escapeHtml = value => String(value || '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export async function onRequest(context) {
  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return response;

  const url = new URL(context.request.url);
  const origin = url.origin;
  const pathMatch = url.pathname.match(/^\\/polls\\/([^/]+)\\/?$/);\n  let pollId = '';\n  try { pollId = decodeURIComponent(pathMatch?.[1] || url.searchParams.get('poll') || '').slice(0, 80); } catch { pollId = ''; }
  let title = 'Navstar Polls | Elections, Polls & Results';
  let description = 'An independent digital portal for public elections, community polls and transparent results.';
  if (pollId && context.env.DB) {
    try {
      const poll = await context.env.DB.prepare(
        "SELECT election_title, question, description FROM institution_polls WHERE id = ? AND audience = 'public' AND status IN ('open','closed') LIMIT 1"
      ).bind(pollId).first();
      if (poll) {
        title = (poll.election_title || poll.question || 'Public poll') + ' | Navstar Polls';
        description = poll.description || poll.question || description;
      }
    } catch {
      // Keep the branded generic preview if poll metadata cannot be read.
    }
  }

  const canonical = origin + '/polls' + (pollId ? '/' + encodeURIComponent(pollId) : '');
  const logo = origin + '/navstar-polls-mark.svg';
  const tags = [
    '<meta property="og:type" content="website">',
    '<meta property="og:url" content="' + escapeHtml(canonical) + '">',
    '<meta property="og:title" content="' + escapeHtml(title) + '">',
    '<meta property="og:description" content="' + escapeHtml(description) + '">',
    '<meta property="og:site_name" content="Navstar Polls">',
    '<meta name="author" content="Navstar Polls">',
    '<meta name="theme-color" content="#0b1f3a">',
    '<meta name="apple-mobile-web-app-title" content="Navstar Polls">',
    '<link rel="icon" type="image/svg+xml" href="' + escapeHtml(logo) + '">',
    '<link rel="apple-touch-icon" href="' + escapeHtml(logo) + '">',
    '<meta property="og:image" content="' + escapeHtml(logo) + '">',
    '<meta property="og:image:alt" content="Navstar Polls official logo">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + escapeHtml(title) + '">',
    '<meta name="twitter:description" content="' + escapeHtml(description) + '">',
    '<meta name="twitter:image" content="' + escapeHtml(logo) + '">',
    '<link rel="canonical" href="' + escapeHtml(canonical) + '">',
    '<title>' + escapeHtml(title) + '</title>'
  ].join('\n    ');

  let html = await response.text();
  html = html.replace(/<meta\s+(?:property|name)=["'](?:og:(?:type|url|title|description|site_name|image|image:alt)|twitter:(?:card|title|description|image))["'][^>]*>/gi, '');
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/gi, '');
  html = html.replace(/<title>[^<]*<\/title>/i, '');
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/i, '');
  html = html.replace(/<meta\s+(?:name|property)=["'](?:author|description|keywords|theme-color|apple-mobile-web-app-title)["'][^>]*>/gi, '');
  html = html.replace(/<link\s+rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*>/gi, '');
  const schema = '<script type="application/ld+json">' + JSON.stringify({ '@context':'https://schema.org', '@type':'WebSite', name:'Navstar Polls', url:origin+'/polls', description:'An independent digital portal for public elections, community polls and transparent results.' }) + '</script>';
  html = html.replace('</head>', '    ' + tags + '\n    ' + schema + '\n  </head>');
  const headers = new Headers(response.headers);
  headers.set('cache-control', 'public, max-age=60, s-maxage=180');
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
}
