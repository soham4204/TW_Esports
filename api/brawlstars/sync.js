const admin = require('firebase-admin');
const axios = require('axios');
const {
  rankIndexToInfo,
  normalizeRankedTier,
  calculateRankedPoints,
  isCompletedRankedBattle,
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

const PROXY_URL = process.env.BRAWL_STARS_API_URL || 'https://bsproxy.royaleapi.dev/v1';
const API_KEY = process.env.BRAWL_STARS_API_KEY;

// =============================================================================
// TROPHY SCORING BRACKETS TABLE
// =============================================================================
const TROPHY_BRACKETS = [
  { min: 0, max: 800, multiplier: 0, label: 'Below 800' },
  { min: 800, max: 1000, multiplier: 1, label: '800–999' },
  { min: 1000, max: 1200, multiplier: 1.5, label: '1000–1199' },
  { min: 1200, max: 1400, multiplier: 2, label: '1200–1399' },
  { min: 1400, max: 1600, multiplier: 3.5, label: '1400–1599' },
  { min: 1600, max: 1800, multiplier: 5, label: '1600–1799' },
  { min: 1800, max: 2000, multiplier: 8, label: '1800–1999' },
  { min: 2000, max: 2200, multiplier: 14, label: '2000–2199' },
  { min: 2200, max: 2400, multiplier: 20, label: '2200–2399' },
  { min: 2400, max: 2600, multiplier: 28, label: '2400–2599' },
  { min: 2600, max: 2800, multiplier: 36, label: '2600–2799' },
  { min: 2800, max: Infinity, multiplier: 48, label: '2800 and above' }
];

function calculateTrophyPoints(startTrophies, trophyChange) {
  const safeStart = Number(startTrophies) || 0;
  const safeChange = Number(trophyChange) || 0;

  if (safeChange === 0) {
    return {
      points: 0,
      breakdown: [],
      startTrophies: safeStart,
      endTrophies: safeStart,
      trophyChange: 0
    };
  }

  // Handle Trophy Loss: Fixed penalty of -1 point per trophy lost regardless of bracket
  if (safeChange < 0) {
    const endTrophies = Math.max(0, safeStart + safeChange);
    return {
      points: safeChange, // e.g. -5 -> -5 pts
      breakdown: [{
        range: 'Loss Penalty',
        trophies: Math.abs(safeChange),
        multiplier: -1,
        points: safeChange
      }],
      startTrophies: safeStart,
      endTrophies,
      trophyChange: safeChange
    };
  }

  // Handle Trophy Gain: Split proportionally across brackets
  const endTrophies = safeStart + safeChange;
  let current = safeStart;
  let totalPoints = 0;
  const breakdown = [];

  for (const b of TROPHY_BRACKETS) {
    if (current >= endTrophies) break;
    if (endTrophies <= b.min) continue;
    if (current >= b.max) continue;

    const segmentStart = Math.max(current, b.min);
    const segmentEnd = Math.min(endTrophies, b.max);
    const trophiesInBracket = segmentEnd - segmentStart;

    if (trophiesInBracket > 0) {
      const pts = trophiesInBracket * b.multiplier;
      totalPoints += pts;
      breakdown.push({
        range: b.label,
        trophies: trophiesInBracket,
        multiplier: b.multiplier,
        points: pts
      });
      current = segmentEnd;
    }
  }

  return {
    points: totalPoints,
    breakdown,
    startTrophies: safeStart,
    endTrophies,
    trophyChange: safeChange
  };
}

function toCanonicalSupercellTag(rawTag) {
  return String(rawTag || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0');
}

function parseBattleTime(timeStr) {
  if (!timeStr) return new Date();
  const match = timeStr.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
  if (!match) return new Date(timeStr);
  return new Date(Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5], +match[6]));
}

function extractPlayerBattleInfo(battleItem, cleanTag) {
  const normTag = toCanonicalSupercellTag(cleanTag);
  let found = null;

  if (battleItem.battle?.teams) {
    for (const team of battleItem.battle.teams) {
      for (const p of team) {
        if (toCanonicalSupercellTag(p.tag) === normTag) {
          found = p;
          break;
        }
      }
      if (found) break;
    }
  }

  if (!found && battleItem.battle?.players) {
    for (const p of battleItem.battle.players) {
      if (toCanonicalSupercellTag(p.tag) === normTag) {
        found = p;
        break;
      }
    }
  }

  const mode = (battleItem.battle?.mode || battleItem.event?.mode || '').toLowerCase();
  const isDuels = mode.includes('duel');
  const isFriendly = battleItem.battle?.type === 'friendly';
  const hasTrophyChange = typeof battleItem.battle?.trophyChange === 'number';

  return {
    player: found,
    brawler: found?.brawler || null,
    brawlerId: found?.brawler?.id || null,
    brawlerName: found?.brawler?.name || 'Unknown',
    startTrophies: found?.brawler?.trophies ?? null,
    trophyChange: battleItem.battle?.trophyChange,
    hasTrophyChange,
    mode,
    isDuels,
    isFriendly,
    battleType: battleItem.battle?.type,
    result: battleItem.battle?.result || (battleItem.battle?.rank ? `Rank #${battleItem.battle.rank}` : 'Completed'),
    rank: battleItem.battle?.rank
  };
}

// Single player sync logic
async function syncPlayerTrophies(db, tournamentId, cleanTag, tourney, teamsMap) {
  const formattedTag = '#' + cleanTag;
  const tourneyStart = tourney.startsAt ? new Date(tourney.startsAt.toDate ? tourney.startsAt.toDate() : tourney.startsAt) : null;
  const tourneyEnd = tourney.endsAt ? new Date(tourney.endsAt.toDate ? tourney.endsAt.toDate() : tourney.endsAt) : null;

  // Player registration time check: battles before registration do NOT count
  const regDoc = teamsMap[cleanTag] || null;
  const playerRegTime = regDoc?.registeredAt
    ? (regDoc.registeredAt.toDate ? regDoc.registeredAt.toDate() : new Date(regDoc.registeredAt))
    : null;

  let discordUsername = (regDoc?.discordUsername && !String(regDoc.discordUsername).startsWith('#'))
    ? regDoc.discordUsername
    : null;
  let discordId = regDoc?.discordId || (regDoc?.id?.startsWith('discord:') ? regDoc.id.slice(8) : null);

  // Fallback: look up linked user account by Brawl Stars tag so Discord username is never lost
  if (!discordUsername || !discordId) {
    try {
      const userSnap = await db.collection('users')
        .where('brawlStarsTag', 'in', [formattedTag, cleanTag])
        .limit(1)
        .get();
      if (!userSnap.empty) {
        const uDoc = userSnap.docs[0];
        const uData = uDoc.data() || {};
        if (!discordUsername && uData.username && !String(uData.username).startsWith('#')) {
          discordUsername = uData.username;
        }
        if (!discordId) {
          discordId = uData.discordId || (uDoc.id.startsWith('discord:') ? uDoc.id.slice(8) : null);
        }
      }
    } catch (lookupErr) {
      console.warn('Users Discord lookup warning:', lookupErr.message);
    }
  }

  if (!discordUsername && regDoc?.teamName && !String(regDoc.teamName).startsWith('#')) {
    discordUsername = regDoc.teamName;
  }

  // Fetch battle log from Supercell API
  const response = await axios.get(`${PROXY_URL}/players/%23${cleanTag}/battlelog`, {
    headers: { Authorization: `Bearer ${API_KEY}` }
  });
  const battles = response.data.items || [];

  let newlyAddedPoints = 0;
  let newTrophiesGained = 0;
  let newTrophiesLost = 0;
  let newEligibleMatches = 0;

  const batch = db.batch();
  const battleLogsRef = db.collection('tournaments').doc(tournamentId).collection('battle_logs');

  for (const b of battles) {
    const bTimeStr = b.battleTime; // YYYYMMDDTHHMMSS.000Z
    if (!bTimeStr) continue;

    const bDate = parseBattleTime(bTimeStr);

    // 1. Tournament start/end window check
    if (tourneyStart && bDate < tourneyStart) continue;
    if (tourneyEnd && bDate > tourneyEnd) continue;

    // 2. Player registration check: do not count battles played before registration
    if (playerRegTime && bDate < playerRegTime) continue;

    // 3. Deduplication check: check if battle was already processed
    const docId = `${cleanTag}_${bTimeStr}`;
    const docSnap = await battleLogsRef.doc(docId).get();
    if (docSnap.exists) continue; // Already counted!

    // 4. Extract player & brawler info
    const info = extractPlayerBattleInfo(b, cleanTag);
    if (!info.player || !info.brawler) continue;

    // 5. Exclude non-trophy matches: friendly, practice, or missing trophy change
    if (info.isFriendly || !info.hasTrophyChange || info.startTrophies === -1) {
      continue;
    }

    // 6. Handle Duels Mode: Duels must NOT count
    if (info.isDuels) {
      // Record as excluded so admin can inspect and verify
      batch.set(battleLogsRef.doc(docId), {
        playerTag: formattedTag,
        cleanTag: cleanTag,
        brawlerId: info.brawlerId,
        brawlerName: info.brawlerName,
        gameMode: info.mode,
        battleTime: bTimeStr,
        battleDate: bDate,
        startTrophies: info.startTrophies,
        endTrophies: info.startTrophies,
        trophyChange: info.trophyChange || 0,
        trophyRange: 'Excluded (Duels)',
        pointsAwarded: 0,
        score: 0,
        breakdown: [],
        result: info.result,
        isExcluded: true,
        exclusionReason: 'Duels mode is excluded',
        recordedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      continue;
    }

    // 7. Calculate points based on brawler trophy bracket table
    const calc = calculateTrophyPoints(info.startTrophies, info.trophyChange);
    const pts = calc.points;

    batch.set(battleLogsRef.doc(docId), {
      playerTag: formattedTag,
      cleanTag: cleanTag,
      brawlerId: info.brawlerId,
      brawlerName: info.brawlerName,
      gameMode: info.mode,
      battleTime: bTimeStr,
      battleDate: bDate,
      startTrophies: calc.startTrophies,
      endTrophies: calc.endTrophies,
      trophyChange: calc.trophyChange,
      trophyRange: calc.breakdown.map(x => x.range).join(', ') || 'Below 800',
      pointsAwarded: pts,
      score: pts, // backward compatibility
      breakdown: calc.breakdown,
      result: info.result,
      isExcluded: false,
      exclusionReason: null,
      recordedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    newlyAddedPoints += pts;
    if (info.trophyChange > 0) {
      newTrophiesGained += info.trophyChange;
    } else if (info.trophyChange < 0) {
      newTrophiesLost += Math.abs(info.trophyChange);
    }
    newEligibleMatches += 1;
  }

  // Update Leaderboard document
  const leaderboardRef = db.collection('tournaments').doc(tournamentId).collection('leaderboard').doc(formattedTag);

  const lbUpdate = {
    playerTag: formattedTag,
    cleanTag: cleanTag,
    totalScore: admin.firestore.FieldValue.increment(newlyAddedPoints),
    totalTrophiesGained: admin.firestore.FieldValue.increment(newTrophiesGained),
    totalTrophiesLost: admin.firestore.FieldValue.increment(newTrophiesLost),
    matchesPlayed: admin.firestore.FieldValue.increment(newEligibleMatches),
    eligibleBattlesCount: admin.firestore.FieldValue.increment(newEligibleMatches),
    lastSyncedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  if (discordUsername) {
    lbUpdate.discordUsername = discordUsername;
    lbUpdate.playerName = discordUsername;
  }
  if (discordId) {
    lbUpdate.discordId = discordId;
  }

  batch.set(leaderboardRef, lbUpdate, { merge: true });
  await batch.commit();

  // Read back latest leaderboard doc
  const updatedSnap = await leaderboardRef.get();
  const lbData = updatedSnap.data() || {};

  return {
    playerTag: formattedTag,
    cleanTag: cleanTag,
    newMatchesFound: newEligibleMatches,
    pointsAdded: newlyAddedPoints,
    trophiesGainedAdded: newTrophiesGained,
    trophiesLostAdded: newTrophiesLost,
    totalScore: lbData.totalScore || 0,
    totalTrophiesGained: lbData.totalTrophiesGained || 0,
    totalTrophiesLost: lbData.totalTrophiesLost || 0,
    eligibleBattlesCount: lbData.eligibleBattlesCount || lbData.matchesPlayed || 0,
    matchesPlayed: lbData.matchesPlayed || 0
  };
}

// Single player sync logic for Ranked tournaments
async function syncPlayerRanked(db, tournamentId, cleanTag, tourney, teamsMap) {
  const formattedTag = '#' + cleanTag;
  const tourneyStart = tourney.startsAt ? new Date(tourney.startsAt.toDate ? tourney.startsAt.toDate() : tourney.startsAt) : null;
  const tourneyEnd = tourney.endsAt ? new Date(tourney.endsAt.toDate ? tourney.endsAt.toDate() : tourney.endsAt) : null;

  const regDoc = teamsMap[cleanTag] || null;
  const playerRegTime = regDoc?.registeredAt
    ? (regDoc.registeredAt.toDate ? regDoc.registeredAt.toDate() : new Date(regDoc.registeredAt))
    : null;

  const identity = await resolvePlayerIdentity(db, tournamentId, cleanTag, teamsMap);

  const [profileRes, battlelogRes] = await Promise.all([
    axios.get(`${PROXY_URL}/players/%23${cleanTag}`, {
      headers: { Authorization: `Bearer ${API_KEY}` }
    }).catch(() => null),
    axios.get(`${PROXY_URL}/players/%23${cleanTag}/battlelog`, {
      headers: { Authorization: `Bearer ${API_KEY}` }
    })
  ]);

  const profileData = profileRes?.data || null;
  const canonicalMatchTag = profileData?.tag || cleanTag;
  const battles = battlelogRes?.data?.items || [];

  let newlyAddedPoints = 0;
  let newWins = 0;
  let newLosses = 0;
  let newEligibleMatches = 0;

  const batch = db.batch();
  const battleLogsRef = db.collection('tournaments').doc(tournamentId).collection('battle_logs');

  for (const b of battles) {
    const bTimeStr = b.battleTime;
    if (!bTimeStr) continue;

    const bDate = parseBattleTime(bTimeStr);
    if (tourneyStart && bDate < tourneyStart) continue;
    if (tourneyEnd && bDate > tourneyEnd) continue;

    if (!isCompletedRankedBattle(b)) continue;

    const docId = `${cleanTag}_${bTimeStr}`;
    const docSnap = await battleLogsRef.doc(docId).get();
    if (docSnap.exists) continue;

    const info = extractPlayerBattleInfo(b, canonicalMatchTag);
    if (!info.player || !info.brawler) continue;

    // In Supercell soloRanked/teamRanked battle logs, brawler.trophies stores Ranked rank index (1..22+)
    const rankBeforeInput = (info.startTrophies && info.startTrophies >= 1)
      ? info.startTrophies
      : (profileData?.rankedRank >= 1 ? profileData.rankedRank : null);
    if (!rankBeforeInput) continue;

    const calc = calculateRankedPoints(rankBeforeInput, info.result);
    if (!calc.valid) continue;

    batch.set(battleLogsRef.doc(docId), {
      playerId: identity.playerId,
      playerTag: formattedTag,
      cleanTag,
      brawlerId: info.brawlerId,
      brawlerName: info.brawlerName,
      gameMode: info.mode || 'ranked',
      battleType: info.battleType || 'soloRanked',
      battleTime: bTimeStr,
      matchTimestamp: bDate.toISOString(),
      battleDate: bDate,
      matchResult: calc.matchResult,
      result: calc.result,
      rankBeforeMatch: calc.rankBeforeMatch,
      rankBeforeLabel: calc.rankBeforeLabel,
      rankIndexBefore: calc.rankIndexBefore,
      pointsAwarded: calc.pointsAwarded,
      score: calc.pointsAwarded,
      isExcluded: false,
      exclusionReason: null,
      source: 'brawlstars_api',
      recordedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    newlyAddedPoints += calc.pointsAwarded;
    if (calc.isWin) newWins += 1;
    else if (calc.isLoss) newLosses += 1;
    newEligibleMatches += 1;
  }

  if (newEligibleMatches > 0) {
    await batch.commit();
  }

  let rankUpdate = null;
  if (profileData && (profileData.rankedRank || profileData.rankedRankName)) {
    const parsed = normalizeRankedTier(profileData.rankedRankName) || rankIndexToInfo(profileData.rankedRank);
    if (parsed) {
      rankUpdate = {
        tier: parsed.tier,
        label: parsed.label,
        rankIndex: profileData.rankedRank || parsed.rankIndex,
        rankedElo: profileData.rankedElo ?? null,
        rankVerified: true,
        rankVerifiedAt: new Date().toISOString()
      };
    }
  }

  const lbData = await recalculateRankedLeaderboardForPlayer(db, admin, tournamentId, cleanTag, {
    teamsMap,
    rankUpdate
  });

  return {
    playerTag: formattedTag,
    cleanTag,
    category: 'ranked',
    newMatchesFound: newEligibleMatches,
    pointsAdded: newlyAddedPoints,
    rankedWinsAdded: newWins,
    rankedLossesAdded: newLosses,
    totalScore: lbData.totalScore || 0,
    rankedWins: lbData.rankedWins || 0,
    rankedLosses: lbData.rankedLosses || 0,
    currentRankedTier: lbData.currentRankedTier || null,
    currentRankedLabel: lbData.currentRankedLabel || null,
    eligibleBattlesCount: lbData.eligibleBattlesCount || lbData.matchesPlayed || 0,
    matchesPlayed: lbData.matchesPlayed || 0
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  const { tournamentId, playerTag, syncAll, syncStale } = req.body || {};
  if (!tournamentId) {
    return res.status(400).json({ error: 'Missing tournamentId' });
  }

  const db = admin.firestore();

  try {
    // 1. Fetch Tournament details
    const tourneyRef = db.collection('tournaments').doc(tournamentId);
    const tourneyDoc = await tourneyRef.get();
    if (!tourneyDoc.exists) {
      return res.status(404).json({ error: 'Tournament not found' });
    }
    const tourney = tourneyDoc.data();

    // 2. Fetch all registered teams to get registration time & Discord data
    const teamsSnap = await tourneyRef.collection('teams').get();
    const teamsMap = {};
    teamsSnap.docs.forEach(doc => {
      const data = doc.data();
      const rawTag = data.playerTag || data.player1Id || '';
      if (rawTag) {
        const c = rawTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
        teamsMap[c] = { id: doc.id, ...data };
      }
    });

    const syncFn = tourney.category === 'ranked' ? syncPlayerRanked : syncPlayerTrophies;

    // 3. If syncAll or syncStale: iterate through all registered players in the tournament
    if (syncAll || syncStale) {
      if (syncStale && !syncAll) {
        const nowMs = Date.now();
        const startDate = tourney.startsAt ? new Date(tourney.startsAt.toDate ? tourney.startsAt.toDate() : tourney.startsAt) : null;
        const endDate = tourney.endsAt ? new Date(tourney.endsAt.toDate ? tourney.endsAt.toDate() : tourney.endsAt) : null;

        if (startDate && nowMs < startDate.getTime()) {
          return res.status(200).json({ success: true, tournamentId, skipped: true, reason: 'Tournament has not started' });
        }
        if (endDate && nowMs > endDate.getTime() + 24 * 60 * 60 * 1000) {
          return res.status(200).json({ success: true, tournamentId, skipped: true, reason: 'Tournament archive' });
        }

        const lastAutoMs = tourney.lastAutoSyncedAt
          ? (tourney.lastAutoSyncedAt.toDate ? tourney.lastAutoSyncedAt.toDate().getTime() : new Date(tourney.lastAutoSyncedAt).getTime())
          : 0;
        if (lastAutoMs && nowMs - lastAutoMs < 60000) {
          return res.status(200).json({ success: true, tournamentId, skipped: true, reason: 'Cooldown active' });
        }

        await tourneyRef.set({ lastAutoSyncedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      }

      const results = [];
      const tags = Object.keys(teamsMap);
      for (let i = 0; i < tags.length; i += 4) {
        const chunk = tags.slice(i, i + 4);
        const batchResults = await Promise.all(
          chunk.map(async (cTag) => {
            try {
              return await syncFn(db, tournamentId, cTag, tourney, teamsMap);
            } catch (err) {
              console.error(`Error syncing ${cTag}:`, err.message);
              return { cleanTag: cTag, error: err.message };
            }
          })
        );
        results.push(...batchResults);
      }

      return res.status(200).json({
        success: true,
        tournamentId,
        syncedPlayersCount: results.length,
        results
      });
    }

    // 4. Single player sync
    if (!playerTag) {
      return res.status(400).json({ error: 'Missing playerTag or syncAll' });
    }

    const cleanTag = playerTag.trim().toUpperCase().replace(/[^0-9A-Z]/g, '');
    const result = await syncFn(db, tournamentId, cleanTag, tourney, teamsMap);

    return res.status(200).json({
      success: true,
      ...result
    });

  } catch (error) {
    console.error('Sync Error:', error);
    return res.status(500).json({ error: error.message || 'Sync failed' });
  }
};
