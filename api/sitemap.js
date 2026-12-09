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

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDay(val, fallback) {
  if (!val) return fallback;
  try {
    const dateObj = typeof val.toDate === 'function'
      ? val.toDate()
      : val._seconds
        ? new Date(val._seconds * 1000)
        : val.seconds
          ? new Date(val.seconds * 1000)
          : new Date(val);
    if (!isNaN(dateObj.getTime())) {
      return dateObj.toISOString().split('T')[0];
    }
  } catch (e) {}
  return fallback;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');

  const BASE_URL = 'https://r7esports.in';
  const today = new Date().toISOString().split('T')[0];

  const staticPublicUrls = [
    { loc: `${BASE_URL}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
    { loc: `${BASE_URL}/news`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${BASE_URL}/leaderboard`, lastmod: today, changefreq: 'hourly', priority: '0.9' },
    { loc: `${BASE_URL}/about-us`, lastmod: today, changefreq: 'monthly', priority: '0.6' },
    { loc: `${BASE_URL}/contactus`, lastmod: today, changefreq: 'monthly', priority: '0.6' },
    { loc: `${BASE_URL}/privacy-policy`, lastmod: today, changefreq: 'monthly', priority: '0.4' },
    { loc: `${BASE_URL}/terms`, lastmod: today, changefreq: 'monthly', priority: '0.4' },
    { loc: `${BASE_URL}/disclaimer`, lastmod: today, changefreq: 'monthly', priority: '0.4' }
  ];

  const seenLocs = new Set(staticPublicUrls.map((u) => u.loc));
  const allUrls = [...staticPublicUrls];

  // 1. Fetch public tournament pages dynamically from Firestore
  try {
    const tourneySnap = await db.collection('tournaments').get();
    const tournamentEntries = [];
    tourneySnap.forEach((doc) => {
      const d = doc.data() || {};
      const cleanId = encodeURIComponent(doc.id);
      const loc = `${BASE_URL}/tournament/${cleanId}`;
      if (seenLocs.has(loc)) return;
      seenLocs.add(loc);

      const lastmod = toIsoDay(d.updatedAt || d.createdAt || d.startsAt, today);
      tournamentEntries.push({
        loc,
        lastmod,
        changefreq: 'daily',
        priority: '0.8'
      });
    });

    tournamentEntries.sort((a, b) => b.lastmod.localeCompare(a.lastmod));
    allUrls.push(...tournamentEntries);
  } catch (err) {
    console.error('Sitemap tournaments query warning:', err);
  }

  // 2. Fetch published news/article pages dynamically from Firestore (excludes drafts & unpublished)
  try {
    const snap = await db.collection('articles')
      .where('status', '==', 'published')
      .get();

    const articleEntries = [];
    snap.forEach((doc) => {
      const d = doc.data() || {};
      const rawSlug = String(d.slug || '').trim();
      if (!rawSlug) return;

      const cleanSlug = encodeURIComponent(rawSlug).replace(/%2F/g, '');
      const loc = `${BASE_URL}/news/${cleanSlug}`;
      if (seenLocs.has(loc)) return;
      seenLocs.add(loc);

      const lastmod = toIsoDay(d.updatedAt || d.publishedAt || d.createdAt, today);
      articleEntries.push({
        loc,
        lastmod,
        changefreq: 'weekly',
        priority: '0.8'
      });
    });

    articleEntries.sort((a, b) => b.lastmod.localeCompare(a.lastmod));
    allUrls.push(...articleEntries);
  } catch (err) {
    console.error('Sitemap articles query warning:', err);
  }

  const urlNodes = allUrls
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
    <changefreq>${escapeXml(entry.changefreq)}</changefreq>
    <priority>${escapeXml(entry.priority)}</priority>
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>`;

  return res.status(200).send(xml);
};
