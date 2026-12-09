const fs = require('fs');
const path = require('path');
const babel = require('@babel/core');

const ROOT_DIR = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const BUILD_DIR = path.join(ROOT_DIR, 'build');
const BASE_URL = 'https://r7esports.in';

function loadAssetManifest() {
  const manifestPath = path.join(BUILD_DIR, 'asset-manifest.json');
  if (!fs.existsSync(manifestPath)) return {};
  try {
    const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    return data.files || {};
  } catch (e) {
    console.warn('Warning: could not parse asset-manifest.json:', e.message);
    return {};
  }
}

function registerSsrHooks(assetFiles) {
  const mediaKeys = Object.keys(assetFiles);

  const assetExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico'];
  for (const ext of assetExtensions) {
    require.extensions[ext] = (module, filename) => {
      const baseName = path.basename(filename, ext);
      const matchKey = mediaKeys.find((k) => {
        const keyBase = path.basename(k);
        return keyBase === baseName + ext || keyBase.startsWith(baseName + '.');
      });
      module.exports = matchKey ? assetFiles[matchKey] : `/static/media/${baseName}${ext}`;
    };
  }

  require.extensions['.css'] = (module) => {
    module.exports = {};
  };

  const originalJsHandler = require.extensions['.js'];
  require.extensions['.js'] = (module, filename) => {
    if (!filename.startsWith(SRC_DIR)) {
      return originalJsHandler(module, filename);
    }
    const source = fs.readFileSync(filename, 'utf8');
    const compiled = babel.transformSync(source, {
      filename,
      presets: [
        ['@babel/preset-env', { modules: 'commonjs', targets: { node: 'current' } }],
        ['@babel/preset-react', { runtime: 'automatic' }]
      ],
      babelrc: false,
      configFile: false
    });
    return module._compile(compiled.code, filename);
  };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonForHtml(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

function toIsoDate(val) {
  if (!val) return null;
  try {
    if (typeof val.toDate === 'function') return val.toDate().toISOString();
    if (val._seconds) return new Date(val._seconds * 1000).toISOString();
    if (val.seconds) return new Date(val.seconds * 1000).toISOString();
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString();
  } catch (e) {
    return null;
  }
}

function getAdminFirestore() {
  try {
    const admin = require('firebase-admin');
    let initialized = admin.apps.length > 0;
    if (!initialized && process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      admin.initializeApp({ credential: admin.credential.cert(sa) });
      initialized = true;
    } else if (!initialized) {
      const localKeyPath = path.join(ROOT_DIR, 'functions', 'serviceAccountKey.json');
      if (fs.existsSync(localKeyPath)) {
        admin.initializeApp({ credential: admin.credential.cert(require(localKeyPath)) });
        initialized = true;
      }
    }
    return initialized ? admin.firestore() : null;
  } catch (err) {
    console.warn('[prerender] Admin SDK init skipped:', err.message);
    return null;
  }
}

async function fetchPublishedArticles() {
  // 1. Try Firebase Admin SDK directly if credentials are present in build env
  try {
    const adminDb = getAdminFirestore();
    if (adminDb) {
      const snap = await adminDb.collection('articles').where('status', '==', 'published').get();
      const articles = [];
      snap.forEach((doc) => {
        const d = doc.data() || {};
        articles.push({
          id: doc.id,
          ...d,
          publishedAt: toIsoDate(d.publishedAt),
          updatedAt: toIsoDate(d.updatedAt),
          createdAt: toIsoDate(d.createdAt)
        });
      });
      articles.sort((a, b) => new Date(b.publishedAt || b.createdAt || 0) - new Date(a.publishedAt || a.createdAt || 0));
      console.log(`[prerender] Loaded ${articles.length} published article(s) via Firebase Admin SDK.`);
      return articles;
    }
  } catch (err) {
    console.warn('[prerender] Admin SDK article fetch skipped:', err.message);
  }

  // 2. Fallback to public production API for published articles
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch('https://r7esports.in/api/articles/manage?action=list_published', {
      signal: controller.signal
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.articles)) {
        console.log(`[prerender] Loaded ${data.articles.length} published article(s) via public API.`);
        return data.articles;
      }
    }
  } catch (err) {
    console.warn('[prerender] Public API article fetch skipped:', err.message);
  }

  return [];
}

async function fetchTournaments() {
  // 1. Try Firebase Admin SDK directly if credentials are present in build env
  try {
    const adminDb = getAdminFirestore();
    if (adminDb) {
      const snap = await adminDb.collection('tournaments').get();
      const tournaments = [];
      snap.forEach((doc) => {
        const d = doc.data() || {};
        tournaments.push({
          id: doc.id,
          name: d.name || 'Tournament',
          description: d.description || '',
          bannerImage: d.bannerImage || d.image || ''
        });
      });
      console.log(`[prerender] Loaded ${tournaments.length} tournament(s) via Firebase Admin SDK.`);
      return tournaments;
    }
  } catch (err) {
    console.warn('[prerender] Admin SDK tournament fetch skipped:', err.message);
  }

  // 2. Fallback to public Firestore REST API for tournament metadata
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      'https://firestore.googleapis.com/v1/projects/tw-esports-46ca3/databases/(default)/documents/tournaments?pageSize=100',
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const docs = Array.isArray(data.documents) ? data.documents : [];
      const tournaments = docs
        .map((doc) => {
          const id = String(doc.name || '').split('/').pop();
          const f = doc.fields || {};
          return {
            id,
            name: f.name?.stringValue || 'Tournament',
            description: f.description?.stringValue || '',
            bannerImage: f.bannerImage?.stringValue || f.image?.stringValue || ''
          };
        })
        .filter((t) => Boolean(t.id));
      console.log(`[prerender] Loaded ${tournaments.length} tournament(s) via Firestore REST API.`);
      return tournaments;
    }
  } catch (err) {
    console.warn('[prerender] Firestore REST tournament fetch skipped:', err.message);
  }

  return [];
}

function buildHtmlFromTemplate(templateHtml, { appHtml, meta, initialData }) {
  let html = templateHtml;

  // Remove the blocking full-screen loader overlay and its startup overlay CSS/script from pre-rendered HTML
  // so crawlers and users immediately see real page content before JS executes.
  html = html.replace(/<div id="loader-wrapper">[\s\S]*?(?=<noscript>)/i, '');
  html = html.replace(/<script>window\.addEventListener\("load"[\s\S]*?loader-wrapper[\s\S]*?<\/script>/i, '');
  html = html.replace(/<style>#loader-wrapper[\s\S]*?<\/style>/i, '');

  // Replace <title>
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);

  // Replace meta description
  html = html.replace(
    /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );

  // Inject canonical, OpenGraph, Twitter, and optional JSON-LD tags before </head>
  const extraHeadTags = [
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`,
    `<meta property="og:type" content="${escapeHtml(meta.ogType || 'website')}" />`,
    `<meta property="og:site_name" content="R7 Esports" />`,
    `<meta name="twitter:card" content="${meta.ogImage ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
  ];

  if (meta.ogImage) {
    extraHeadTags.push(`<meta property="og:image" content="${escapeHtml(meta.ogImage)}" />`);
    extraHeadTags.push(`<meta name="twitter:image" content="${escapeHtml(meta.ogImage)}" />`);
  }

  if (meta.jsonLd) {
    extraHeadTags.push(
      `<script id="article-json-ld" type="application/ld+json">${safeJsonForHtml(meta.jsonLd)}</script>`
    );
  }

  html = html.replace('</head>', `  ${extraHeadTags.join('\n  ')}\n  </head>`);

  // Inject pre-rendered markup inside #root
  html = html.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);

  // Inject serialized initial state for exact React 18 hydration
  if (initialData) {
    const dataTag = `<script id="__R7_INITIAL_DATA__" type="application/json">${safeJsonForHtml(initialData)}</script>`;
    html = html.replace('</body>', `  ${dataTag}\n  </body>`);
  }

  return html;
}

async function run() {
  const indexPath = path.join(BUILD_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Missing build output at ${indexPath}. Run react-scripts build first.`);
  }

  const rawTemplateHtml = fs.readFileSync(indexPath, 'utf8');

  // Preserve clean unhydrated SPA shell for dynamic/private routes (/tournament/:id, /my-account, /admin, etc.)
  fs.writeFileSync(path.join(BUILD_DIR, '_spa.html'), rawTemplateHtml, 'utf8');
  console.log('[prerender] Saved dynamic SPA fallback shell -> build/_spa.html');

  const assetFiles = loadAssetManifest();
  registerSsrHooks(assetFiles);

  // Polyfill browser globals minimally if referenced safely at module top-level
  if (typeof global.window === 'undefined') {
    global.localStorage = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    };
  }

  const { renderRoute } = require(path.join(SRC_DIR, 'ssr-entry.js'));
  const [articles, tournaments] = await Promise.all([
    fetchPublishedArticles(),
    fetchTournaments()
  ]);

  const routesToRender = [
    {
      route: '/',
      outFile: 'index.html',
      initialData: { route: '/', articles },
      meta: {
        title: 'R7 Esports | Brawl Stars Tournaments, News & Leaderboards',
        description:
          'R7 Esports: Join free Brawl Stars tournaments, read competitive esports news and guides, and climb live tournament leaderboards.',
        canonical: `${BASE_URL}/`
      }
    },
    {
      route: '/home',
      outFile: 'home.html',
      initialData: { route: '/home', articles },
      meta: {
        title: 'R7 Esports | Brawl Stars Tournaments, News & Leaderboards',
        description:
          'R7 Esports: Join free Brawl Stars tournaments, read competitive esports news and guides, and climb live tournament leaderboards.',
        canonical: `${BASE_URL}/`
      }
    },
    {
      route: '/tournaments',
      outFile: 'tournaments.html',
      initialData: { route: '/tournaments', articles },
      meta: {
        title: 'R7 Esports | Brawl Stars Tournaments, News & Leaderboards',
        description:
          'R7 Esports: Join free Brawl Stars tournaments, read competitive esports news and guides, and climb live tournament leaderboards.',
        canonical: `${BASE_URL}/`
      }
    },
    {
      route: '/news',
      outFile: 'news.html',
      initialData: { route: '/news', articles },
      meta: {
        title: 'News & Articles | R7 Esports - Brawl Stars & Tournaments',
        description:
          'Read the latest Brawl Stars competitive updates, tournament announcements, strategy guides, and R7 Esports news.',
        canonical: `${BASE_URL}/news`
      }
    },
    {
      route: '/leaderboard',
      outFile: 'leaderboard.html',
      initialData: null, // Dynamic live standings are fetched client-side so scores are never frozen at build time
      meta: {
        title: 'Live Tournament Leaderboards | R7 Esports',
        description:
          'View real-time Brawl Stars Trophy and Ranked tournament leaderboards on R7 Esports.',
        canonical: `${BASE_URL}/leaderboard`
      }
    },
    {
      route: '/about-us',
      outFile: 'about-us.html',
      initialData: null,
      meta: {
        title: 'About Us | R7 Esports',
        description:
          'Learn about R7 Esports, our community-driven Brawl Stars gaming platform, fair play standards, and free tournaments.',
        canonical: `${BASE_URL}/about-us`
      }
    },
    {
      route: '/privacy-policy',
      outFile: 'privacy-policy.html',
      initialData: null,
      meta: {
        title: 'Privacy Policy | R7 Esports',
        description:
          'Read the R7 Esports Privacy Policy explaining how we collect and protect player information.',
        canonical: `${BASE_URL}/privacy-policy`
      }
    },
    {
      route: '/terms',
      outFile: 'terms.html',
      initialData: null,
      meta: {
        title: 'Terms & Conditions | R7 Esports',
        description:
          'Review R7 Esports eligibility requirements, fair play policies, and free-to-enter tournament terms.',
        canonical: `${BASE_URL}/terms`
      }
    },
    {
      route: '/disclaimer',
      outFile: 'disclaimer.html',
      initialData: null,
      meta: {
        title: 'Disclaimer | R7 Esports',
        description:
          'R7 Esports independent community platform disclaimer regarding Supercell and Discord.',
        canonical: `${BASE_URL}/disclaimer`
      }
    },
    {
      route: '/contactus',
      outFile: 'contactus.html',
      initialData: null,
      meta: {
        title: 'Contact Us | R7 Esports',
        description:
          'Contact the R7 Esports support team for tournament questions, Player Tag support, and general enquiries.',
        canonical: `${BASE_URL}/contactus`
      }
    }
  ];

  // Add individual pre-rendered route for every published news article
  for (const art of articles) {
    if (!art.slug) continue;
    const related = articles
      .filter((other) => other.slug !== art.slug && (other.category || 'Esports News') === (art.category || 'Esports News'))
      .slice(0, 3);

    const routePath = `/news/${art.slug}`;
    const desc = art.seoDescription || art.description || 'Read competitive Brawl Stars and esports news on R7 Esports.';
    const title = `${art.seoTitle || art.title} | R7 Esports`;

    routesToRender.push({
      route: routePath,
      outFile: path.join('news', `${art.slug}.html`),
      initialData: { route: routePath, article: art, related },
      meta: {
        title,
        description: desc,
        canonical: `${BASE_URL}${routePath}`,
        ogType: 'article',
        ogImage: art.coverImage || `${BASE_URL}/logo512.png`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'NewsArticle',
          headline: art.title,
          description: desc,
          image: art.coverImage ? [art.coverImage] : undefined,
          datePublished: art.publishedAt || art.createdAt || new Date().toISOString(),
          author: {
            '@type': 'Person',
            name: art.author || 'R7 Esports'
          },
          publisher: {
            '@type': 'Organization',
            name: 'R7 Esports',
            logo: {
              '@type': 'ImageObject',
              url: `${BASE_URL}/logo512.png`
            }
          }
        }
      }
    });
  }

  // Add pre-rendered shell + canonical metadata for every tournament page (live scores stay client-side)
  for (const t of tournaments) {
    if (!t.id) continue;
    const cleanId = encodeURIComponent(t.id);
    const routePath = `/tournament/${cleanId}`;
    const desc = t.description
      ? String(t.description).replace(/\s+/g, ' ').trim().slice(0, 155)
      : `Join ${t.name} on R7 Esports. View schedule, rules, registration status, and live tournament leaderboard.`;

    routesToRender.push({
      route: routePath,
      outFile: path.join('tournament', `${cleanId}.html`),
      initialData: null,
      meta: {
        title: `${t.name} | R7 Esports`,
        description: desc,
        canonical: `${BASE_URL}${routePath}`,
        ogImage: t.bannerImage || `${BASE_URL}/logo512.png`
      }
    });
  }

  for (const entry of routesToRender) {
    const appHtml = renderRoute(entry.route, entry.initialData);
    if (!appHtml || !appHtml.trim()) {
      throw new Error(`Empty SSR output produced for route ${entry.route}`);
    }

    const fullHtml = buildHtmlFromTemplate(rawTemplateHtml, {
      appHtml,
      meta: entry.meta,
      initialData: entry.initialData
    });

    const destPath = path.join(BUILD_DIR, entry.outFile);
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, fullHtml, 'utf8');
    console.log(`[prerender] Rendered ${entry.route} -> build/${entry.outFile.replace(/\\/g, '/')} (${Buffer.byteLength(fullHtml)} bytes)`);
  }

  console.log(`\n✅ Pre-rendered ${routesToRender.length} static public route(s) cleanly!`);
}

run().catch((err) => {
  console.error('❌ Prerender failed:', err);
  process.exit(1);
});
