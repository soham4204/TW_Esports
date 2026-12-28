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

function injectPageMeta(templateHtml, { title, description, canonical, ogType = 'website', ogImage }) {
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
    `<meta property="og:site_name" content="R7 Esports" />`
  ];
  if (ogImage) {
    extraTags.push(`<meta property="og:image" content="${escapeHtml(ogImage)}" />`);
  }

  return html.replace('</title>', `</title>\n  ${extraTags.join('\n  ')}`);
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

      const art = snap.docs[0].data() || {};
      const spaHtml = readBuildHtml('_spa.html');
      if (!spaHtml) {
        return send404(res);
      }

      const canonical = `${BASE_URL}/news/${encodeURIComponent(slug)}`;
      const title = `${art.seoTitle || art.title || 'Article'} | R7 Esports`;
      const description = art.seoDescription || art.description || 'Read competitive Brawl Stars and esports news on R7 Esports.';
      const html = injectPageMeta(spaHtml, {
        title,
        description,
        canonical,
        ogType: 'article',
        ogImage: art.coverImage || `${BASE_URL}/logo512.png`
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
