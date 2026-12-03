const admin = require('firebase-admin');
const crypto = require('crypto');

// Initialize Firebase Admin SDK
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
      const serviceAccount = require('../../../functions/serviceAccountKey.json');
      adminConfig = { credential: admin.credential.cert(serviceAccount) };
    } catch (e) {}
  }
  admin.initializeApp(adminConfig);
}

const db = admin.firestore();

// Admin auth helpers matching api/admin/auth.js
const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'r7esports';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'r7esports@gmail.com').toLowerCase();
const SESSION_SALT = process.env.ADMIN_SESSION_SALT || 'r7-esports-admin-salt-2026';

function generateSessionToken() {
  const dayStamp = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  return crypto.createHmac('sha256', SESSION_SALT)
    .update(`r7-admin-session:${dayStamp}`)
    .digest('hex');
}

function verifySessionToken(token) {
  if (!token) return false;
  const currentToken = generateSessionToken();
  const prevDayStamp = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) - 1;
  const prevToken = crypto.createHmac('sha256', SESSION_SALT)
    .update(`r7-admin-session:${prevDayStamp}`)
    .digest('hex');
  return token === currentToken || token === prevToken;
}

async function verifyFirebaseAdminToken(idToken) {
  if (!idToken || typeof idToken !== 'string' || idToken.split('.').length !== 3) {
    return false;
  }
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    if (decoded && decoded.email && decoded.email.toLowerCase() === ADMIN_EMAIL) {
      return true;
    }
  } catch (err) {
    // Ignore invalid or expired Firebase ID token
  }
  return false;
}

async function isAuthorized(req) {
  const candidates = [];

  // Check Authorization Bearer header
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (verifySessionToken(bearerToken)) return true;
    candidates.push(bearerToken);
  }

  // Check explicit Firebase token header
  const firebaseHeader = req.headers['x-firebase-token'];
  if (firebaseHeader) {
    candidates.push(String(firebaseHeader).trim());
  }

  // Check body or query token / secretKey
  const bodyToken = req.body?.token || req.query?.token;
  if (verifySessionToken(bodyToken)) return true;
  if (bodyToken) candidates.push(String(bodyToken).trim());

  const secretKey = req.body?.secretKey || req.query?.secretKey || req.headers['x-admin-key'];
  if (secretKey && String(secretKey).trim() === String(ADMIN_SECRET_KEY).trim()) {
    return true;
  }

  // Validate Firebase ID token if admin signed in via email/password on /admin
  for (const candidate of candidates) {
    if (await verifyFirebaseAdminToken(candidate)) {
      return true;
    }
  }

  return false;
}

// Slug generator
function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Calculate estimated reading time
function calculateReadingTime(content) {
  if (!content) return 1;
  const wordCount = content.replace(/<[^>]*>?/gm, '').trim().split(/\s+/).length;
  return Math.max(1, Math.ceil(wordCount / 200));
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Admin-Key,X-Firebase-Token');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const action = req.body?.action || req.query?.action || 'list';

    // 1. PUBLIC ACTIONS (no admin required)
    const serializeArticle = (doc) => {
      const data = doc.data() || {};
      const toIso = (val) => {
        if (!val) return null;
        if (typeof val.toDate === 'function') return val.toDate().toISOString();
        if (val._seconds) return new Date(val._seconds * 1000).toISOString();
        if (val.seconds) return new Date(val.seconds * 1000).toISOString();
        return val;
      };
      return {
        id: doc.id,
        ...data,
        publishedAt: toIso(data.publishedAt),
        updatedAt: toIso(data.updatedAt),
        createdAt: toIso(data.createdAt)
      };
    };

    // - List all published articles (Public view & homepage fallback)
    if (action === 'list_published') {
      const snap = await db.collection('articles')
        .where('status', '==', 'published')
        .get();

      const articles = [];
      snap.forEach(doc => articles.push(serializeArticle(doc)));
      articles.sort((a, b) => {
        const tA = new Date(a.publishedAt || a.createdAt || 0).getTime();
        const tB = new Date(b.publishedAt || b.createdAt || 0).getTime();
        return tB - tA;
      });

      return res.status(200).json({ success: true, articles });
    }

    // - Check slug availability
    if (action === 'check_slug') {
      const slugToCheck = slugify(req.query?.slug || req.body?.slug);
      const excludeId = req.query?.excludeId || req.body?.excludeId || null;

      if (!slugToCheck) {
        return res.status(400).json({ error: 'Slug is required' });
      }

      let q = db.collection('articles').where('slug', '==', slugToCheck);
      const snap = await q.get();

      let isAvailable = true;
      snap.forEach(doc => {
        if (doc.id !== excludeId) isAvailable = false;
      });

      return res.status(200).json({ slug: slugToCheck, available: isAvailable });
    }

    // - Get single published article by slug (Public view, or draft if authorized admin)
    if (action === 'get_by_slug') {
      const slug = slugify(req.query?.slug || req.body?.slug);
      if (!slug) return res.status(400).json({ error: 'Missing slug' });

      const adminView = await isAuthorized(req);
      let q = db.collection('articles').where('slug', '==', slug);
      if (!adminView) {
        q = q.where('status', '==', 'published');
      }
      const snap = await q.limit(1).get();

      if (snap.empty) {
        return res.status(404).json({ error: 'Article not found' });
      }

      const article = serializeArticle(snap.docs[0]);

      // Fetch up to 3 related published articles
      let related = [];
      try {
        const relSnap = await db.collection('articles')
          .where('status', '==', 'published')
          .where('category', '==', article.category || 'Esports News')
          .limit(5)
          .get();
        relSnap.forEach(d => {
          if (d.id !== article.id && d.data().slug !== slug) {
            related.push(serializeArticle(d));
          }
        });
      } catch (e) {}

      return res.status(200).json({
        ...article,
        related: related.slice(0, 3)
      });
    }

    // 2. ADMIN-PROTECTED ACTIONS
    if (!(await isAuthorized(req))) {
      return res.status(401).json({ error: 'Unauthorized. Admin credentials required.' });
    }

    // Admin List: Fetch all articles including drafts and unpublished
    if (action === 'list') {
      const snap = await db.collection('articles').get();
      const articles = [];
      snap.forEach(doc => {
        articles.push(serializeArticle(doc));
      });

      // Sort in memory by updatedAt/createdAt descending
      articles.sort((a, b) => {
        const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return timeB - timeA;
      });

      return res.status(200).json({ success: true, articles });
    }

    // Admin Save: Create or Update article
    if (action === 'save') {
      const {
        id,
        title,
        slug,
        description,
        content,
        coverImage,
        category,
        game,
        author,
        status = 'draft',
        isFeatured = false,
        seoTitle,
        seoDescription
      } = req.body || {};

      if (!title || !title.trim()) {
        return res.status(400).json({ error: 'Article title is required' });
      }

      let finalSlug = slugify(slug || title);
      if (!finalSlug) {
        finalSlug = 'article-' + Date.now();
      }

      // Check slug uniqueness
      const slugQuery = await db.collection('articles')
        .where('slug', '==', finalSlug)
        .get();

      let slugConflict = false;
      slugQuery.forEach(doc => {
        if (!id || doc.id !== id) {
          slugConflict = true;
        }
      });

      if (slugConflict) {
        // If conflict on create, auto-append short unique suffix or reject if user manually specified slug
        if (!id) {
          finalSlug = `${finalSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
        } else {
          return res.status(400).json({ error: `The slug "${finalSlug}" is already taken by another article. Please choose a different slug.` });
        }
      }

      const readingTime = calculateReadingTime(content);
      const now = admin.firestore.FieldValue.serverTimestamp();

      const articleData = {
        title: title.trim(),
        slug: finalSlug,
        description: (description || '').trim(),
        content: content || '',
        coverImage: coverImage || '',
        category: category || 'Esports News',
        game: game || 'All Games',
        author: (author || 'R7 Esports').trim(),
        status: ['draft', 'published', 'unpublished'].includes(status) ? status : 'draft',
        isFeatured: Boolean(isFeatured),
        seoTitle: (seoTitle || title).trim(),
        seoDescription: (seoDescription || description || '').trim(),
        readingTime,
        updatedAt: now
      };

      // Set publishedAt if publishing now
      if (articleData.status === 'published') {
        const existingDoc = id ? await db.collection('articles').doc(id).get() : null;
        if (!existingDoc || !existingDoc.exists || !existingDoc.data().publishedAt) {
          articleData.publishedAt = now;
        }
      }

      // If featured is true, optionally un-feature others if desired
      if (articleData.isFeatured) {
        try {
          const featuredSnap = await db.collection('articles').where('isFeatured', '==', true).get();
          const batch = db.batch();
          featuredSnap.forEach(d => {
            if (!id || d.id !== id) {
              batch.update(d.ref, { isFeatured: false });
            }
          });
          await batch.commit();
        } catch (e) {
          console.warn('Non-fatal: could not unset prior featured article:', e);
        }
      }

      let docRef;
      if (id) {
        docRef = db.collection('articles').doc(id);
        await docRef.set(articleData, { merge: true });
      } else {
        articleData.createdAt = now;
        docRef = await db.collection('articles').add(articleData);
      }

      const savedDoc = await docRef.get();
      return res.status(200).json({
        success: true,
        message: id ? 'Article updated successfully' : 'Article created successfully',
        id: docRef.id,
        article: { id: docRef.id, ...savedDoc.data() }
      });
    }

    // Admin Toggle Status: Publish, Unpublish, or Draft
    if (action === 'toggle_status') {
      const { id, status } = req.body || {};
      if (!id || !['draft', 'published', 'unpublished'].includes(status)) {
        return res.status(400).json({ error: 'Valid article ID and status (draft, published, unpublished) required' });
      }

      const docRef = db.collection('articles').doc(id);
      const docSnap = await docRef.get();
      if (!docSnap.exists) {
        return res.status(404).json({ error: 'Article not found' });
      }

      const updateData = {
        status,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      if (status === 'published' && !docSnap.data().publishedAt) {
        updateData.publishedAt = admin.firestore.FieldValue.serverTimestamp();
      }

      await docRef.update(updateData);
      return res.status(200).json({
        success: true,
        message: `Article status updated to ${status}`,
        id,
        status
      });
    }

    // Admin Delete: Delete article document
    if (action === 'delete') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing article ID' });

      await db.collection('articles').doc(id).delete();
      return res.status(200).json({
        success: true,
        message: 'Article deleted successfully',
        id
      });
    }

    return res.status(400).json({ error: `Unknown action: ${action}` });

  } catch (error) {
    console.error('Articles Manage Error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
};
