const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

if (!admin.apps.length) {
  let adminConfig = {};
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    try {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      adminConfig = { credential: admin.credential.cert(serviceAccount) };
    } catch (e) {
      console.error('Error parsing FIREBASE_SERVICE_ACCOUNT_KEY', e);
    }
  } else {
    try {
      const serviceAccount = require('../functions/serviceAccountKey.json');
      adminConfig = { credential: admin.credential.cert(serviceAccount) };
    } catch (e) {}
  }
  admin.initializeApp(adminConfig);
}

const db = admin.firestore();
const BASE_URL = 'https://r7esports.in';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonForHtml(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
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

function serializeArticle(doc) {
  const data = doc.data() || {};
  return {
    id: doc.id,
    ...data,
    publishedAt: toIsoDate(data.publishedAt),
    updatedAt: toIsoDate(data.updatedAt),
    createdAt: toIsoDate(data.createdAt)
  };
}

function resolveArticleSeoTitle(article) {
  const rawTitle = String(article?.title || '').trim();
  const rawSeoTitle = String(article?.seoTitle || '').trim();
  if (!rawSeoTitle) {
    return `${rawTitle || 'Article'} | R7 Esports`;
  }
  const isGeneric =
    /^brawl\s*stars?$/i.test(rawSeoTitle) ||
    (rawSeoTitle.length < 15 && rawTitle.length > rawSeoTitle.length);
  const chosen = isGeneric && rawTitle ? rawTitle : rawSeoTitle;
  return `${chosen} | R7 Esports`;
}

function resolveArticleSeoDescription(article) {
  const fallback = 'Read competitive Brawl Stars and esports news on R7 Esports.';
  const rawDesc = String(article?.description || '').trim();
  const rawSeoDesc = String(article?.seoDescription || '').trim();
  if (!rawSeoDesc) return rawDesc || fallback;
  if (rawSeoDesc.length < 20 && rawDesc.length > rawSeoDesc.length) return rawDesc;
  return rawSeoDesc;
}

function readBuildHtml(filename) {
  const filePath = path.join(process.cwd(), 'build', filename);
  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, 'utf8');
  }
  return null;
}

function buildFallback404Html() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>404 - Page Not Found | R7 Esports</title><meta name="robots" content="noindex, nofollow" /></head><body style="background:#020617;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;"><div><h1>404 - Page Not Found</h1><p>The page you are looking for does not exist.</p><a href="/" style="color:#60a5fa;">Back to R7 Esports</a></div></body></html>`;
}

function injectPageMeta(templateHtml, { title, description, canonical, ogType = 'website', ogImage, jsonLd, initialData }) {
  let html = templateHtml;
  html = html.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/gi, '');
  html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/gi, '');
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );

  const extraTags = [
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
    `<meta property="og:site_name" content="R7 Esports" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  ];
  if (ogImage) {
    extraTags.push(`<meta property="og:image" content="${escapeHtml(ogImage)}" />`);
    extraTags.push(`<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`);
  }
  if (jsonLd) {
    extraTags.push(`<script type="application/ld+json">${safeJsonForHtml(jsonLd)}</script>`);
  }

  html = html.replace('</title>', `</title>\n  ${extraTags.join('\n  ')}`);

  if (initialData) {
    const dataTag = `<script id="__R7_INITIAL_DATA__" type="application/json">${safeJsonForHtml(initialData)}</script>`;
    html = html.replace('</body>', `  ${dataTag}\n  </body>`);
  }

  return html;
}

function send404(res) {
  const html404 = readBuildHtml('404.html') || buildFallback404Html();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
  return res.status(404).send(html404);
}

module.exports = async (req, res) => {
  const type = String(req.query?.type || '').trim();
  const slug = String(req.query?.slug || '').trim();
  const id = String(req.query?.id || '').trim();

  try {
    if (type === 'news' && slug) {
      const snap = await db.collection('articles')
        .where('slug', '==', slug)
        .where('status', '==', 'published')
        .limit(1)
        .get();

      if (snap.empty) {
        return send404(res);
      }

      const art = serializeArticle(snap.docs[0]);
      const spaHtml = readBuildHtml('_spa.html');
      if (!spaHtml) {
        return send404(res);
      }

      let related = [];
      try {
        const relSnap = await db.collection('articles')
          .where('status', '==', 'published')
          .where('category', '==', art.category || 'Esports News')
          .limit(5)
          .get();
        relSnap.forEach((d) => {
          if (d.id !== art.id && d.data()?.slug !== slug) {
            related.push(serializeArticle(d));
          }
        });
        related = related.slice(0, 3);
      } catch (e) {}

      const canonicalSlug = encodeURIComponent(art.slug || slug);
      const routePath = `/news/${canonicalSlug}`;
      const canonical = `${BASE_URL}${routePath}`;
      const title = resolveArticleSeoTitle(art);
      const description = resolveArticleSeoDescription(art);
      const ogImage = art.coverImage || `${BASE_URL}/logo512.png`;

      const html = injectPageMeta(spaHtml, {
        title,
        description,
        canonical,
        ogType: 'article',
        ogImage,
        initialData: { route: routePath, article: art, related },
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'NewsArticle',
          headline: art.title || 'Article',
          description,
          image: [ogImage],
          datePublished: art.publishedAt || art.createdAt || new Date().toISOString(),
          dateModified: art.updatedAt || art.publishedAt || art.createdAt || new Date().toISOString(),
          author: [{
            '@type': 'Organization',
            name: art.author || 'R7 Esports',
            url: BASE_URL
          }],
          publisher: {
            '@type': 'Organization',
            name: 'R7 Esports',
            logo: {
              '@type': 'ImageObject',
              url: `${BASE_URL}/logo512.png`
            }
          },
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': canonical
          }
        }
      });

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
      return res.status(200).send(html);
    }

    if (type === 'tournament' && id) {
      const doc = await db.collection('tournaments').doc(id).get();
      if (!doc.exists) {
        return send404(res);
      }

      const t = doc.data() || {};
      const spaHtml = readBuildHtml('_spa.html');
      if (!spaHtml) {
        return send404(res);
      }

      const canonical = `${BASE_URL}/tournament/${encodeURIComponent(doc.id)}`;
      const title = `${t.name || 'Tournament'} | R7 Esports`;
      const description = t.description
        ? String(t.description).replace(/\s+/g, ' ').trim().slice(0, 155)
        : `Join ${t.name || 'this tournament'} on R7 Esports. View schedule, rules, and live leaderboard.`;
      const html = injectPageMeta(spaHtml, {
        title,
        description,
        canonical,
        ogImage: t.thumbnail || t.bannerImage || `${BASE_URL}/logo512.png`
      });

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).send(html);
    }

    return send404(res);
  } catch (err) {
    console.error('Dynamic route resolution error:', err);
    return send404(res);
  }
};
