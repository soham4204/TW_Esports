const admin = require('firebase-admin');
const axios = require('axios');
const { isAdminAuthorized } = require('../../lib/adminAuth');
const {
  calculateRankedPoints,
  normalizeRankedTier,
  rankIndexToInfo,
  toBattleTimeFormat,
  resolvePlayerIdentity,
  recalculateRankedLeaderboardForPlayer
} = require('../../lib/rankedScoring');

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
const PROXY_URL = process.env.BRAWL_STARS_API_URL || 'https://bsproxy.royaleapi.dev/v1';
const API_KEY = process.env.BRAWL_STARS_API_KEY;

function cleanPlayerTag(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[^0-9A-Z]/g, '');
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Admin-Key,X-Firebase-Token');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    if (!(await isAdminAuthorized(req))) {
      return res.status(401).json({ error: 'Unauthorized. Admin credentials required.' });
    }

    const { action, tournamentId, playerTag, matchId, matchData, rankTier, verifySource } = req.body || {};
    if (!tournamentId) {
      return res.status(400).json({ error: 'Missing tournamentId' });
    }

    const tourneyRef = db.collection('tournaments').doc(tournamentId);
    const tourneySnap = await tourneyRef.get();
    if (!tourneySnap.exists) {
      return res.status(404).json({ error: 'Tournament not found' });
    }

    // 1. Add / record a Ranked match result
    if (action === 'add_match') {
      const cleanTag = cleanPlayerTag(playerTag || matchData?.playerTag);
      if (!cleanTag) {
        return res.status(400).json({ error: 'Valid Player Tag / ID is required' });
      }

      const calc = calculateRankedPoints(matchData?.rankBeforeMatch, matchData?.result);
      if (!calc.valid) {
        return res.status(400).json({ error: calc.error });
      }

      const battleTime = toBattleTimeFormat(matchData?.matchTimestamp || new Date());
      if (!battleTime) {
        return res.status(400).json({ error: 'Invalid match timestamp' });
      }

      const battleLogsRef = tourneyRef.collection('battle_logs');
      const docId = `${cleanTag}_${battleTime}`;
      const existingSnap = await battleLogsRef.doc(docId).get();
      if (existingSnap.exists) {
        return res.status(409).json({
          error: 'Duplicate match entry: a match with this Player ID and timestamp already exists.'
        });
      }

      const identity = await resolvePlayerIdentity(db, tournamentId, cleanTag);
      const formattedTag = '#' + cleanTag;
      const matchDate = new Date(
        Date.UTC(
          +battleTime.slice(0, 4),
          +battleTime.slice(4, 6) - 1,
          +battleTime.slice(6, 8),
          +battleTime.slice(9, 11),
          +battleTime.slice(11, 13),
          +battleTime.slice(13, 15)
        )
      );

      await battleLogsRef.doc(docId).set({
        playerId: identity.playerId,
        playerTag: formattedTag,
        cleanTag,
        brawlerName: String(matchData?.brawlerName || 'Ranked Match').trim(),
        gameMode: String(matchData?.gameMode || 'Ranked').trim(),
        battleType: 'soloRanked',
        battleTime,
        matchTimestamp: matchDate.toISOString(),
        battleDate: matchDate,
        matchResult: calc.matchResult,
        result: calc.result,
        rankBeforeMatch: calc.rankBeforeMatch,
        rankBeforeLabel: calc.rankBeforeLabel,
        rankIndexBefore: calc.rankIndexBefore,
        pointsAwarded: calc.pointsAwarded,
        score: calc.pointsAwarded,
        isExcluded: false,
        exclusionReason: null,
        note: String(matchData?.note || '').trim(),
        source: 'admin_manual',
        recordedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      const updatedLeaderboard = await recalculateRankedLeaderboardForPlayer(db, admin, tournamentId, cleanTag);

      return res.status(200).json({
        success: true,
        message: `Recorded ${calc.matchResult} (${calc.rankBeforeLabel}: +${calc.pointsAwarded} pts)`,
        matchId: docId,
        pointsAwarded: calc.pointsAwarded,
        leaderboard: updatedLeaderboard
      });
    }

    // 2. Correct / update an existing Ranked match entry
    if (action === 'update_match') {
      if (!matchId) return res.status(400).json({ error: 'Missing matchId' });
      const matchRef = tourneyRef.collection('battle_logs').doc(matchId);
      const matchSnap = await matchRef.get();
      if (!matchSnap.exists) {
        return res.status(404).json({ error: 'Match record not found' });
      }

      const prev = matchSnap.data() || {};
      const cleanTag = cleanPlayerTag(prev.cleanTag || prev.playerTag || playerTag);
      if (!cleanTag) {
        return res.status(400).json({ error: 'Unable to determine player tag for match' });
      }

      const nextRank = matchData?.rankBeforeMatch !== undefined
        ? matchData.rankBeforeMatch
        : (prev.rankBeforeLabel || prev.rankBeforeMatch || prev.rankIndexBefore);
      const nextResult = matchData?.result !== undefined
        ? matchData.result
        : (prev.matchResult || prev.result);

      const calc = calculateRankedPoints(nextRank, nextResult);
      if (!calc.valid) {
        return res.status(400).json({ error: calc.error });
      }

      const isExcluded = matchData?.isExcluded !== undefined ? Boolean(matchData.isExcluded) : Boolean(prev.isExcluded);
      const pointsAwarded = isExcluded ? 0 : calc.pointsAwarded;

      const updatePayload = {
        matchResult: calc.matchResult,
        result: calc.result,
        rankBeforeMatch: calc.rankBeforeMatch,
        rankBeforeLabel: calc.rankBeforeLabel,
        rankIndexBefore: calc.rankIndexBefore,
        pointsAwarded,
        score: pointsAwarded,
        isExcluded,
        exclusionReason: isExcluded ? (matchData?.exclusionReason || 'Excluded by admin') : null,
        correctedByAdmin: true,
        correctedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      if (matchData?.gameMode !== undefined) {
        updatePayload.gameMode = String(matchData.gameMode).trim() || 'Ranked';
      }
      if (matchData?.brawlerName !== undefined) {
        updatePayload.brawlerName = String(matchData.brawlerName).trim() || prev.brawlerName || 'Ranked Match';
      }
      if (matchData?.note !== undefined) {
        updatePayload.note = String(matchData.note).trim();
      }
      if (matchData?.matchTimestamp) {
        const nextBattleTime = toBattleTimeFormat(matchData.matchTimestamp);
        if (!nextBattleTime) {
          return res.status(400).json({ error: 'Invalid match timestamp' });
        }
        updatePayload.battleTime = nextBattleTime;
        const d = new Date(matchData.matchTimestamp);
        if (!isNaN(d.getTime())) {
          updatePayload.matchTimestamp = d.toISOString();
          updatePayload.battleDate = d;
        }
      }

      await matchRef.set(updatePayload, { merge: true });
      const updatedLeaderboard = await recalculateRankedLeaderboardForPlayer(db, admin, tournamentId, cleanTag);

      return res.status(200).json({
        success: true,
        message: 'Match record updated and leaderboard recalculated.',
        pointsAwarded,
        leaderboard: updatedLeaderboard
      });
    }

    // 3. Delete an incorrect Ranked match entry
    if (action === 'delete_match') {
      if (!matchId) return res.status(400).json({ error: 'Missing matchId' });
      const matchRef = tourneyRef.collection('battle_logs').doc(matchId);
      const matchSnap = await matchRef.get();
      if (!matchSnap.exists) {
        return res.status(404).json({ error: 'Match record not found' });
      }

      const prev = matchSnap.data() || {};
      const cleanTag = cleanPlayerTag(prev.cleanTag || prev.playerTag || playerTag);
      await matchRef.delete();

      const updatedLeaderboard = cleanTag
        ? await recalculateRankedLeaderboardForPlayer(db, admin, tournamentId, cleanTag)
        : null;

      return res.status(200).json({
        success: true,
        message: 'Match deleted and leaderboard recalculated.',
        leaderboard: updatedLeaderboard
      });
    }

    // 4. Verify or update player's Current Ranked Tier
    if (action === 'verify_rank') {
      const cleanTag = cleanPlayerTag(playerTag);
      if (!cleanTag) return res.status(400).json({ error: 'Player tag is required' });

      let rankUpdate = null;

      if (verifySource === 'api') {
        const response = await axios.get(`${PROXY_URL}/players/%23${cleanTag}`, {
          headers: { Authorization: `Bearer ${API_KEY}`, Accept: 'application/json' }
        });
        const pData = response.data || {};
        const apiInfo = rankIndexToInfo(pData.rankedRank) || normalizeRankedTier(pData.rankedRankName);
        if (!apiInfo) {
          return res.status(422).json({
            error: `Brawl Stars API did not return a valid Ranked tier for #${cleanTag}`
          });
        }
        rankUpdate = {
          tier: apiInfo.tier,
          label: apiInfo.label,
          rankIndex: apiInfo.rankIndex,
          rankedElo: pData.rankedElo ?? null,
          rankVerified: true,
          rankVerifiedAt: admin.firestore.FieldValue.serverTimestamp()
        };
      } else {
        const tierInfo = normalizeRankedTier(rankTier);
        if (!tierInfo) {
          return res.status(400).json({ error: `Invalid Ranked tier: "${rankTier}"` });
        }
        rankUpdate = {
          tier: tierInfo.tier,
          label: tierInfo.label,
          rankIndex: tierInfo.rankIndex,
          rankVerified: true,
          rankVerifiedAt: admin.firestore.FieldValue.serverTimestamp()
        };
      }

      const updatedLeaderboard = await recalculateRankedLeaderboardForPlayer(db, admin, tournamentId, cleanTag, {
        rankUpdate
      });

      return res.status(200).json({
        success: true,
        message: `Verified Ranked tier for #${cleanTag}: ${rankUpdate.label}`,
        leaderboard: updatedLeaderboard
      });
    }

    // 5. Recalculate a player's leaderboard totals cleanly
    if (action === 'recalculate_player') {
      const cleanTag = cleanPlayerTag(playerTag);
      if (!cleanTag) return res.status(400).json({ error: 'Player tag is required' });
      const updatedLeaderboard = await recalculateRankedLeaderboardForPlayer(db, admin, tournamentId, cleanTag);
      return res.status(200).json({ success: true, leaderboard: updatedLeaderboard });
    }

    return res.status(400).json({ error: `Unknown action: ${action}` });
  } catch (err) {
    console.error('Ranked Manage Error:', err);
    return res.status(500).json({ error: err.response?.data?.message || err.message || 'Internal server error' });
  }
};
