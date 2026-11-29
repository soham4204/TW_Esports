const admin = require('firebase-admin');
const axios = require('axios');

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

const syncHandler = require('./sync.js');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const db = admin.firestore();
  const now = new Date();

  try {
    const tourneysSnap = await db.collection('tournaments').get();
    const activeTournaments = [];

    for (const doc of tourneysSnap.docs) {
      const data = doc.data();
      const start = data.startsAt ? new Date(data.startsAt.toDate ? data.startsAt.toDate() : data.startsAt) : null;
      const end = data.endsAt ? new Date(data.endsAt.toDate ? data.endsAt.toDate() : data.endsAt) : null;

      // Active if started and not yet ended
      if (start && end && now >= start && now <= end) {
        activeTournaments.push({ id: doc.id, name: data.name });
      }
    }

    const pollResults = [];
    for (const t of activeTournaments) {
      try {
        const teamsSnap = await db.collection('tournaments').doc(t.id).collection('teams').get();
        const players = [];
        teamsSnap.docs.forEach(d => {
          const tag = d.data().playerTag || d.data().player1Id;
          if (tag) players.push(tag);
        });

        // Trigger sync for each player
        for (const tag of players) {
          const fakeReq = {
            method: 'POST',
            body: { tournamentId: t.id, playerTag: tag }
          };
          let resultData = null;
          const fakeRes = {
            setHeader: () => {},
            status: () => ({
              json: (data) => { resultData = data; return data; },
              end: () => {}
            })
          };
          await syncHandler(fakeReq, fakeRes);
          if (resultData) {
            pollResults.push({ tournamentId: t.id, playerTag: tag, ...resultData });
          }
        }
      } catch (err) {
        console.error(`Error polling tournament ${t.id}:`, err);
      }
    }

    return res.status(200).json({
      success: true,
      polledAt: now.toISOString(),
      activeTournamentsCount: activeTournaments.length,
      activeTournaments,
      totalPlayersPolled: pollResults.length,
      pollResults
    });
  } catch (error) {
    console.error('Polling Error:', error);
    return res.status(500).json({ error: error.message || 'Polling failed' });
  }
};
