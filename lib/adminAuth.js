const admin = require('firebase-admin');
const crypto = require('crypto');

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

async function isAdminAuthorized(req) {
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

module.exports = {
  isAdminAuthorized,
  generateSessionToken,
  verifySessionToken
};
