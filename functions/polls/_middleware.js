const escapeHtml = value => String(value || '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export async function onRequest(context) {
  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return response;

  const url = new URL(context.request.url);
  const origin = url.origin;
  const pollId = (url.searchParams.get('poll') || '').slice(0, 80);
  let title = 'Navstar Polls | Elections, Community Votes & Results';
  let description = 'The official Navstar Polls platform. Create and share polls, participate in elections and view published results.';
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

  const canonical = origin + '/polls' + (pollId ? '?poll=' + encodeURIComponent(pollId) : '');
  const logo = origin + '/Navstar_Official_Logo.jpg';
  const tags = [
    '<meta property="og:type" content="website">',
    '<meta property="og:url" content="' + escapeHtml(canonical) + '">',
    '<meta property="og:title" content="' + escapeHtml(title) + '">',
    '<meta property="og:description" content="' + escapeHtml(description) + '">',
    '<meta property="og:site_name" content="Navstar Polls">',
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
  html = html.replace(/<meta\\s+(?:property|name)=["'](?:og:(?:type|url|title|description|site_name|image|image:alt)|twitter:(?:card|title|description|image))["'][^>]*>/gi, '');
  html = html.replace(/<link\\s+rel=["']canonical["'][^>]*>/gi, '');
  html = html.replace(/<title>[^<]*<\\/title>/i, '');
  html = html.replace('</head>', '    ' + tags + '\\n  </head>');
  const headers = new Headers(response.headers);
  headers.set('cache-control', 'public, max-age=60, s-maxage=180');
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
}
