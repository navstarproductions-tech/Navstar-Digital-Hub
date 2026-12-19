const PUBLIC_SEO = {
  "/": { title: "Navstar Digital Hub | Home of Technocrats | Kenya", description: "Official Navstar Digital Hub website. Explore computer and ICT training, professional courses, digital services, Navstar AI, school analytics, payments, donations, news and secure student, tutor and admin portal gateways in Kenya.", priority: "1.0" },
  "/about": { title: "About Navstar Digital Hub | Founder, History & Vision", description: "Discover the story of Navstar Digital Hub, founded in September 2024 after an idea that began in 2023. Meet founder and CEO Haron Simiyu, explore our history, mission, values and technology vision.", priority: "0.9" },
  "/courses": { title: "Computer & ICT Courses in Kenya | Navstar Digital Hub", description: "Explore computer programming, advanced programming, web design, graphic design, automation and robotics, video editing, HTML, CSS and Python courses at Navstar Digital Hub.", priority: "0.9" },
  "/services": { title: "Digital, Cyber & Professional Services | Navstar Digital Hub", description: "Find digital support, printing, document processing, online applications, computer services and professional technology solutions at Navstar Digital Hub.", priority: "0.9" },
  "/enrollment": { title: "Apply & Enrol for ICT Training | Navstar Digital Hub", description: "View current intake information and apply for practical computer and ICT training at Navstar Digital Hub in Kenya.", priority: "0.8" },
  "/portals": { title: "Official Navstar Portals | Student, Tutor, Admin & Staff", description: "Find official secure Navstar Digital Hub portal links for students, tutors, administrators, finance, admissions and principals. Open the correct portal gateway from one directory.", priority: "0.9" },
  "/cv-builder": { title: "Professional CV Builder | Navstar CV Studio", description: "Create a professional CV with modern templates, AI writing assistance, PDF and Word formats using Navstar CV Studio.", priority: "0.8" },
  "/ai": { title: "Navstar AI | Artificial Intelligence & Digital Learning", description: "Explore AI tools, practical artificial intelligence learning and digital assistance from Navstar Digital Hub.", priority: "0.8" },
  "/analytics": { title: "Navstar Analytics | School Data, Insight & Impact", description: "Navstar Analytics helps partner schools organise education data, academic reporting and school performance insight. Data, insight and impact.", priority: "0.8" },
  "/campus-life": { title: "Campus Life & Student Activities | Navstar Digital Hub", description: "Explore campus life, student activities, learning experiences and community highlights from Navstar Digital Hub.", priority: "0.7" },
  "/gallery": { title: "Photo Gallery | Navstar Digital Hub", description: "Explore official Navstar Digital Hub photos, founder moments, training activities, events and milestones.", priority: "0.7" },
  "/learning": { title: "Learning Resources | Navstar Digital Hub", description: "Explore learning information, study resources and digital learning opportunities from Navstar Digital Hub.", priority: "0.7" },
  "/events": { title: "Events & Activities | Navstar Digital Hub", description: "Discover public events, activities and announcements from Navstar Digital Hub.", priority: "0.7" },
  "/news": { title: "News, Announcements & Updates | Navstar Digital Hub", description: "Read the latest public news, announcements, notices and updates from Navstar Digital Hub.", priority: "0.8" },
  "/polls": { title: "Navstar Polls | Public Elections, Polls & Surveys", description: "Explore public polls, surveys, opinion polls and digital election experiences with Navstar Polls.", priority: "0.7" },
  "/fee-structure": { title: "Course Fees & Fee Structure | Navstar Digital Hub", description: "View published course fees, charges and fee information for Navstar Digital Hub training programmes.", priority: "0.7" },
  "/resources/course-booklet": { title: "Official Course Booklet | Navstar Digital Hub", description: "Read the Navstar Digital Hub course booklet and explore available computer and ICT training programmes.", priority: "0.7" },
  "/resources/calendar": { title: "Academic Calendar | Navstar Digital Hub", description: "View important dates, academic schedules and calendar information from Navstar Digital Hub.", priority: "0.6" },
  "/resources/posters": { title: "Intake Posters & Course Promotions | Navstar Digital Hub", description: "Explore official Navstar Digital Hub intake posters, course promotions and digital campaign materials.", priority: "0.6" },
  "/music": { title: "Music | Navstar Digital Hub", description: "Visit the music section of Navstar Digital Hub.", priority: "0.5" },
  "/donations": { title: "Donate & Support Digital Learning | Navstar Digital Hub", description: "Support Navstar Digital Hub initiatives, technology access and digital learning programmes through the official donations page.", priority: "0.8" },
  "/pay": { title: "Secure Service Payments | Navstar Digital Hub", description: "Make official Navstar Digital Hub service payments using supported payment methods, including M-Pesa. Verify your payment and service reference securely.", priority: "0.8" },
  "/staff-application": { title: "Careers & Staff Applications | Navstar Digital Hub", description: "Explore opportunities and submit a staff application to Navstar Digital Hub.", priority: "0.6" },
  "/admissions-letters": { title: "Admissions Letters & Applicant Information | Navstar Digital Hub", description: "Access public admissions information and admissions letter services from Navstar Digital Hub.", priority: "0.6" },
  "/forum": { title: "Community Forum | Navstar Digital Hub", description: "Join public discussions, share ideas and connect with the Navstar Digital Hub community.", priority: "0.6" }
};

const PRIVATE_PATHS = [
  /^\/admin(?:\/|$)/, /^\/login$/, /^\/portals\//, /^\/student-portal$/,
  /^\/student-recovery$/, /^\/change-password$/, /^\/set-password$/,
  /^\/setup$/, /^\/my-account$/, /^\/account$/, /^\/payment-receipt\//
];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function replaceMeta(html, selector, attribute, value) {
  const escaped = value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const pattern = new RegExp(`(<meta\\b(?=[^>]*\\b${selector})[^>]*\\b${attribute}=["'])[^"']*(["'][^>]*>)`, "i");
  if (pattern.test(html)) return html.replace(pattern, `$1${escaped}$2`);
  return html.replace("</head>", `<meta ${selector} ${attribute}="${escaped}" />\n</head>`);
}

function applyPublicSeo(html, pathname, metadata) {
  const canonical = "https://navstardigitalhub.co.ke" + (pathname === "/" ? "/" : pathname);
  const title = metadata.title;
  const description = metadata.description;
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = replaceMeta(html, 'name="description"', "content", description);
  html = replaceMeta(html, 'name="robots"', "content", "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1");
  html = html.replace(/<link[^>]*rel=["\']canonical["\'][^>]*>/i, `<link rel="canonical" href="${canonical}" />`);
  html = replaceMeta(html, 'property="og:title"', "content", title);
  html = replaceMeta(html, 'property="og:description"', "content", description);
  html = replaceMeta(html, 'property="og:url"', "content", canonical);
  html = replaceMeta(html, 'property="og:site_name"', "content", "Navstar Digital Hub");
  html = replaceMeta(html, 'property="og:image"', "content", "https://navstardigitalhub.co.ke/Navstar_Official_Logo.jpg");
  html = replaceMeta(html, 'name="twitter:title"', "content", title);
  html = replaceMeta(html, 'name="twitter:description"', "content", description);
  html = replaceMeta(html, 'name="twitter:image"', "content", "https://navstardigitalhub.co.ke/Navstar_Official_Logo.jpg");
  const pageSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": title,
    "description": description,
    "url": canonical,
    "isPartOf": { "@type": "WebSite", "name": "Navstar Digital Hub", "url": "https://navstardigitalhub.co.ke/" },
    "publisher": { "@type": "Organization", "name": "Navstar Digital Hub", "url": "https://navstardigitalhub.co.ke/", "logo": "https://navstardigitalhub.co.ke/Navstar_Official_Logo.jpg" },
    "inLanguage": "en-KE"
  };
  if (pathname === "/portals") {
    pageSchema.mainEntity = {
      "@type": "ItemList",
      "name": "Official Navstar Digital Hub portals",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Student Portal", "url": "https://student.navstardigitalhub.co.ke/" },
        { "@type": "ListItem", "position": 2, "name": "Tutor Portal", "url": "https://tutor.navstardigitalhub.co.ke/" },
        { "@type": "ListItem", "position": 3, "name": "Admin Portal", "url": "https://admin.navstardigitalhub.co.ke/" }
      ]
    };
  }
  const schema = '<script type="application/ld+json">' + JSON.stringify(pageSchema).replace(/</g, "\\u003c") + "</script>";
  const mainLinks = [
    ["/courses", "Courses & training"],
    ["/services", "Digital services"],
    ["/about", "About Navstar & founder"],
    ["/portals", "Official portal directory"],
    ["/pay", "Service payments"],
    ["/donations", "Donations & support"],
    ["/news", "News & updates"],
    ["/analytics", "Navstar Analytics"]
  ];
  const navLinks = mainLinks.map(([href, label]) => '<a href="' + href + '">' + label + '</a>').join(' · ');
  let pageDetails = '<p>' + escapeHtml(description) + '</p>';
  if (pathname === "/about") {
    pageDetails += '<h2>Founder & CEO: Haron Simiyu</h2><p>Navstar Digital Hub was founded in September 2024. The founding idea began in 2023. The organisation is built around technology, practical learning, entrepreneurship, digital services and innovation.</p>';
  } else if (pathname === "/portals") {
    pageDetails += '<h2>Official secure portal gateways</h2><ul><li><a href="https://student.navstardigitalhub.co.ke/">Student Portal</a></li><li><a href="https://tutor.navstardigitalhub.co.ke/">Tutor Portal</a></li><li><a href="https://admin.navstardigitalhub.co.ke/">Admin Portal</a></li><li><a href="/login?role=finance">Finance Portal</a></li><li><a href="/login?role=admissions">Admissions Portal</a></li><li><a href="/login?role=principal">Principal Portal</a></li></ul>';
  } else if (pathname === "/courses") {
    pageDetails += '<h2>Available training areas</h2><p>Computer Programming, Advanced Computer Programming, Web Design, Graphic Design, Automation & Robotics, Video Editing, HTML, CSS and Python.</p>';
  } else if (pathname === "/services") {
    pageDetails += '<h2>Digital and professional services</h2><p>Explore printing, document support, online applications, computer services and digital solutions. Visit the service directory or use secure online payment.</p>';
  } else if (pathname === "/pay") {
    pageDetails += '<h2>Official Navstar payments</h2><p>Use the official payment page for service requests and supported payment methods, including M-Pesa. Keep your payment reference for confirmation.</p>';
  } else if (pathname === "/donations") {
    pageDetails += '<h2>Support Navstar initiatives</h2><p>Visit the official donations page to learn how to support technology access, learning and community initiatives.</p>';
  }
  const crawlerFallback = '<main class="navstar-crawler-content" style="max-width:960px;margin:0 auto;padding:28px 20px;font-family:Arial,sans-serif;color:#10213d;line-height:1.6"><header style="display:flex;align-items:center;gap:16px"><img src="https://navstardigitalhub.co.ke/Navstar_Official_Logo.jpg" alt="Official Navstar Digital Hub logo" width="84" height="84" style="object-fit:contain"><div><p style="margin:0;color:#946b00;font-weight:700">Home of Technocrats</p><p style="margin:0;font-weight:700">Navstar Digital Hub</p></div></header><h1>' + escapeHtml(title) + '</h1>' + pageDetails + '<nav aria-label="Navstar public pages">' + navLinks + '</nav></main>';
  html = html.replace('<div id="root"></div>', '<div id="root">' + crawlerFallback + '</div>');
  return html.replace("</head>", schema + "\n</head>");
}

export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  const isApi = url.pathname.startsWith('/api/');
  const requestId = crypto.randomUUID();
  const siteEntryCookie = (request.headers.get('Cookie') || '').split(';').some(part => part.trim().startsWith('navstar_site_entry='));
  const portalHostEntries = {
    "admin.navstardigitalhub.co.ke": "/login?role=admin&returnTo=%2Fadmin",
    "tutor.navstardigitalhub.co.ke": "/login?role=tutor&returnTo=%2Fportals%2Ftutor",
    "student.navstardigitalhub.co.ke": "/login?role=student&returnTo=%2Fstudent-portal",
    "finance.navstardigitalhub.co.ke": "/login?role=finance&returnTo=%2Fportals%2Ffinance"
  };
  const portalHostEntry = portalHostEntries[url.hostname.toLowerCase()];
  const privateHost = Object.prototype.hasOwnProperty.call(portalHostEntries, url.hostname.toLowerCase());
  const privateCacheHeaders = {
    "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
    "CDN-Cache-Control": "no-store",
    "Cloudflare-CDN-Cache-Control": "no-store",
    "Pragma": "no-cache",
    "Expires": "0",
    "X-Robots-Tag": "noindex, nofollow"
  };
  if (portalHostEntry && url.pathname === "/" && request.method === "GET") {
    return new Response(null, {
      status: 302,
      headers: { ...privateCacheHeaders, "Location": new URL(portalHostEntry, url).toString() }
    });
  }
  try {
    let response = await next();
    // Cloudflare Pages can return a static 404 for client-side React routes.
    // For explicitly registered public pages, serve the SPA entry document with
    // HTTP 200 so React can render the real route and crawlers can read its SEO.
    const privateRoute = privateHost || PRIVATE_PATHS.some(pattern => pattern.test(url.pathname));
    const knownAppRoute = Boolean(PUBLIC_SEO[url.pathname]) || privateRoute;
    // Only rewrite browser page navigations to the SPA shell. Never rewrite
    // JavaScript, CSS, images, fonts, or other static assets as HTML.
    const acceptsHtml = (request.headers.get("Accept") || "").toLowerCase().includes("text/html");
    const isStaticFile = url.pathname.startsWith("/assets/") || /\.[a-z0-9]{1,12}$/i.test(url.pathname);
    if (!isApi && request.method === "GET" && acceptsHtml && !isStaticFile && knownAppRoute && url.pathname !== "/analytics" &&
        (response.status === 404 || !(response.headers.get("Content-Type") || "").toLowerCase().includes("text/html")) &&
        env?.ASSETS?.fetch) {
      const appRequest = new Request(new URL("/", url), { method: "GET", headers: request.headers });
      const appShell = await env.ASSETS.fetch(appRequest);
      if (appShell.ok && (appShell.headers.get("Content-Type") || "").toLowerCase().includes("text/html")) {
        response = new Response(appShell.body, { status: 200, headers: appShell.headers });
      }
    }
    if (!isApi) {
      if (request.method === "GET" && (response.headers.get("Content-Type") || "").toLowerCase().includes("text/html")) {
        const privateRoute = privateHost || PRIVATE_PATHS.some(pattern => pattern.test(url.pathname));
        const metadata = PUBLIC_SEO[url.pathname];
        if (privateRoute || metadata) {
          const html = await response.text();
          const output = privateRoute
            ? replaceMeta(html, 'name="robots"', "content", "noindex, nofollow")
            : applyPublicSeo(html, url.pathname, metadata);
          const headers = new Headers(response.headers);
          headers.set("Cache-Control", privateRoute ? "private, no-store, no-cache, must-revalidate, max-age=0" : "public, max-age=0, s-maxage=3600, must-revalidate");
          if (privateRoute) {
            // Explicitly disable browser and Cloudflare edge caching for authenticated portal shells.
            headers.set("CDN-Cache-Control", "no-store");
            headers.set("Cloudflare-CDN-Cache-Control", "no-store");
            headers.set("Pragma", "no-cache");
            headers.set("Expires", "0");
          }
          headers.set("X-Robots-Tag", privateRoute ? "noindex, nofollow" : "index, follow");
          headers.delete("Content-Length");
          return new Response(output, { status: response.status, statusText: response.statusText, headers });
        }
      }
      if (url.pathname === '/' && response.ok) {
        const headers = new Headers(response.headers);
        headers.append('Set-Cookie', 'navstar_site_entry=visited; Path=/; Max-Age=2592000; Secure; SameSite=Lax');
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
      }
      return response;
    }
    if ((/^\/api\/downloads?\/[^/]+$/.test(url.pathname) || /^\/api\/admin\/employee-documents\/[^/]+$/.test(url.pathname)) && response.ok) return response;
    if (response.ok && (response.headers.get('Content-Type') || '').toLowerCase().startsWith('image/')) return response;
    const contentType = response.headers.get('Content-Type') || '';
    if (contentType.toLowerCase().includes('application/json')) return response;
    console.error('Navstar API returned a non-JSON response:', requestId, request.method, url.pathname, response.status, contentType);
    return new Response(JSON.stringify({
      error: response.status === 404
        ? 'The requested service endpoint was not found. Please refresh the page and try again.'
        : 'The server returned an unexpected response. Please refresh and try again.',
      code: 'API_NON_JSON_RESPONSE',
      reference: requestId
    }), {
      status: response.status >= 400 ? response.status : 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Request-ID': requestId }
    });
  } catch (cause) {
    console.error('Navstar API request failed:', requestId, request.method, url.pathname, String(cause?.stack || cause));
    if (!isApi) throw cause;
    return new Response(JSON.stringify({
      error: 'The service could not save this change. Your existing records have not been deleted. Please retry and give Navstar support the reference below if it continues.',
      code: 'API_INTERNAL_ERROR',
      reference: requestId
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Request-ID': requestId }
    });
  }
}
