const admin = require('firebase-admin');
const crypto = require('crypto');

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
      const serviceAccount = require('../../functions/serviceAccountKey.json');
      adminConfig = { credential: admin.credential.cert(serviceAccount) };
    } catch (e) {}
  }
  admin.initializeApp(adminConfig);
}

const db = admin.firestore();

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
  } catch (err) {}
  return false;
}

async function isAuthorized(req) {
  const candidates = [];

  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (verifySessionToken(bearerToken)) return true;
    candidates.push(bearerToken);
  }

  const firebaseHeader = req.headers['x-firebase-token'];
  if (firebaseHeader) {
    candidates.push(String(firebaseHeader).trim());
  }

  const bodyToken = req.body?.token || req.query?.token;
  if (verifySessionToken(bodyToken)) return true;
  if (bodyToken) candidates.push(String(bodyToken).trim());

  const secretKey = req.body?.secretKey || req.query?.secretKey || req.headers['x-admin-key'];
  if (secretKey && String(secretKey).trim() === String(ADMIN_SECRET_KEY).trim()) {
    return true;
  }

  for (const candidate of candidates) {
    if (await verifyFirebaseAdminToken(candidate)) {
      return true;
    }
  }

  return false;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Admin-Key,X-Firebase-Token');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    if (!(await isAuthorized(req))) {
      return res.status(401).json({ error: 'Unauthorized. Admin credentials required.' });
    }

    const { action, id, tournamentData } = req.body || {};

    if (action === 'delete') {
      if (!id) return res.status(400).json({ error: 'Missing tournament ID' });
      await db.collection('tournaments').doc(id).delete();
      return res.status(200).json({ success: true, message: 'Tournament deleted successfully', id });
    }

    if (action === 'save' || action === 'create' || action === 'update') {
      if (!tournamentData || !tournamentData.name || !String(tournamentData.name).trim()) {
        return res.status(400).json({ error: 'Tournament name is required' });
      }
      if (!tournamentData.thumbnail) {
        return res.status(400).json({ error: 'Tournament thumbnail is required' });
      }

      const now = admin.firestore.FieldValue.serverTimestamp();
      const docPayload = {
        name: String(tournamentData.name).trim(),
        description: String(tournamentData.description || '').trim(),
        thumbnail: String(tournamentData.thumbnail),
        slots: Number(tournamentData.slots) || 0,
        discordlink: String(tournamentData.discordlink || '').trim(),
        type: String(tournamentData.type || '1v1'),
        category: String(tournamentData.category || 'trophy'),
        prizePool: Number(tournamentData.prizePool) || 0,
        startsAt: tournamentData.startsAt || null,
        endsAt: tournamentData.endsAt || null,
        updatedAt: now
      };

      if (id) {
        await db.collection('tournaments').doc(id).set(docPayload, { merge: true });
        return res.status(200).json({
          success: true,
          message: 'Tournament updated successfully',
          id
        });
      }

      docPayload.createdAt = now;
      const docRef = await db.collection('tournaments').add(docPayload);
      return res.status(200).json({
        success: true,
        message: 'Tournament published successfully',
        id: docRef.id
      });
    }

    return res.status(400).json({ error: `Unknown action: ${action}` });
  } catch (err) {
    console.error('Tournament Manage Error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
};
