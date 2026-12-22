/**
 * R7 Esports - Brawl Stars Ranked Tournament Scoring Engine
 *
 * Scoring Table (awarded for every Ranked match WON based on rank BEFORE the match):
 *   Bronze    -> 0 pts
 *   Silver    -> 10 pts
 *   Gold      -> 13 pts
 *   Diamond   -> 18 pts
 *   Mythic    -> 25 pts
 *   Legendary -> 38 pts
 *   Masters   -> 50 pts
 *   Pro       -> 70 pts
 *
 * Rules:
 * - A win awards points based on the player's rank before the match.
 * - A loss awards 0 points (never deducts points).
 * - Bronze wins award 0 points.
 * - Only Ranked matches (soloRanked / teamRanked) are eligible.
 * - Best-of-3 intermediate rounds (without starPlayer) are excluded so each completed Ranked match counts once.
 */

const RANKED_TIERS = [
  { tier: 'Bronze', pointsPerWin: 0, minIndex: 1, maxIndex: 3 },
  { tier: 'Silver', pointsPerWin: 10, minIndex: 4, maxIndex: 6 },
  { tier: 'Gold', pointsPerWin: 13, minIndex: 7, maxIndex: 9 },
  { tier: 'Diamond', pointsPerWin: 18, minIndex: 10, maxIndex: 12 },
  { tier: 'Mythic', pointsPerWin: 25, minIndex: 13, maxIndex: 15 },
  { tier: 'Legendary', pointsPerWin: 38, minIndex: 16, maxIndex: 18 },
  { tier: 'Masters', pointsPerWin: 50, minIndex: 19, maxIndex: 21 },
  { tier: 'Pro', pointsPerWin: 70, minIndex: 22, maxIndex: Infinity }
];

const ROMAN_DIVISIONS = ['I', 'II', 'III'];

/**
 * Converts a Brawl Stars API numeric Ranked index (1..22+) into tier & division label.
 * Empirically verified against RoyaleAPI proxy (`rankedRank` & `rankedRankName`):
 *   1-3: Bronze I-III, 4-6: Silver I-III, 7-9: Gold I-III,
 *   10-12: Diamond I-III, 13-15: Mythic I-III, 16-18: Legendary I-III,
 *   19-21: Masters I-III, 22+: Pro
 */
function rankIndexToInfo(rankIndex) {
  const num = Number(rankIndex);
  if (!Number.isFinite(num) || num < 1) {
    return null;
  }

  for (const t of RANKED_TIERS) {
    if (num >= t.minIndex && num <= t.maxIndex) {
      const divOffset = num - t.minIndex;
      const label = t.tier === 'Pro'
        ? 'Pro'
        : `${t.tier} ${ROMAN_DIVISIONS[divOffset] || ''}`.trim();
      return {
        tier: t.tier,
        label,
        rankIndex: num,
        pointsPerWin: t.pointsPerWin
      };
    }
  }
  return null;
}

/**
 * Normalizes a rank input (number 1..22+, or string like "Legendary", "LEGENDARY II", "Pro")
 * into canonical { tier, label, rankIndex, pointsPerWin }.
 */
function normalizeRankedTier(input) {
  if (input === null || input === undefined || input === '') {
    return null;
  }

  if (typeof input === 'number' || /^\d+$/.test(String(input).trim())) {
    return rankIndexToInfo(Number(input));
  }

  const raw = String(input).trim();
  const lower = raw.toLowerCase();

  for (const t of RANKED_TIERS) {
    const tierLower = t.tier.toLowerCase();
    if (lower === tierLower || lower.startsWith(tierLower + ' ')) {
      const suffix = raw.slice(t.tier.length).trim().toUpperCase();
      const validDiv = ROMAN_DIVISIONS.includes(suffix) ? suffix : null;
      const divOffset = validDiv ? ROMAN_DIVISIONS.indexOf(validDiv) : 0;
      const label = t.tier === 'Pro'
        ? 'Pro'
        : validDiv
          ? `${t.tier} ${validDiv}`
          : t.tier;
      return {
        tier: t.tier,
        label,
        rankIndex: t.minIndex + divOffset,
        pointsPerWin: t.pointsPerWin
      };
    }
  }

  return null;
}

/**
 * Normalizes a match result string ('victory' / 'win' vs 'defeat' / 'loss' / 'draw').
 */
function normalizeMatchResult(result) {
  const r = String(result || '').trim().toLowerCase();
  if (r === 'win' || r === 'victory' || r === 'won') {
    return { isWin: true, isLoss: false, matchResult: 'Win', apiResult: 'victory' };
  }
  if (r === 'loss' || r === 'defeat' || r === 'lost') {
    return { isWin: false, isLoss: true, matchResult: 'Loss', apiResult: 'defeat' };
  }
  return { isWin: false, isLoss: false, matchResult: 'Draw', apiResult: r || 'draw' };
}

/**
 * Calculates Ranked tournament points for a single match.
 * Losses and Bronze wins always yield 0 points (never negative).
 */
function calculateRankedPoints(rankBeforeMatch, result) {
  const tierInfo = normalizeRankedTier(rankBeforeMatch);
  const resInfo = normalizeMatchResult(result);

  if (!tierInfo) {
    return {
      valid: false,
      error: `Invalid Ranked tier: "${rankBeforeMatch}"`,
      pointsAwarded: 0
    };
  }

  const pointsAwarded = resInfo.isWin ? tierInfo.pointsPerWin : 0;

  return {
    valid: true,
    isWin: resInfo.isWin,
    isLoss: resInfo.isLoss,
    matchResult: resInfo.matchResult,
    result: resInfo.apiResult,
    rankBeforeMatch: tierInfo.tier,
    rankBeforeLabel: tierInfo.label,
    rankIndexBefore: tierInfo.rankIndex,
    pointsPerWin: tierInfo.pointsPerWin,
    pointsAwarded
  };
}

/**
 * Determines if a Supercell battlelog item is a completed Ranked match.
 * Standard Trophy matches have battle.type === 'ranked'; competitive Ranked matches
 * have battle.type === 'soloRanked' or 'teamRanked'.
 * Intermediate Best-of-3 rounds do not have battle.starPlayer; only the final deciding
 * round includes starPlayer.
 */
function isCompletedRankedBattle(battleItem) {
  const bType = String(battleItem?.battle?.type || '').toLowerCase();
  const isRankedType = bType === 'soloranked' || bType === 'teamranked';
  if (!isRankedType) return false;
  if (battleItem?.battle?.type === 'friendly') return false;
  // Require starPlayer on deciding match so Bo3 rounds are not scored multiple times
  return Boolean(battleItem?.battle?.starPlayer);
}

/**
 * Converts Date or ISO string to Supercell compact UTC format YYYYMMDDTHHMMSS.000Z.
 */
function toBattleTimeFormat(input) {
  if (!input) {
    return toBattleTimeFormat(new Date());
  }
  const str = String(input).trim();
  if (/^\d{8}T\d{6}\.\d{3}Z$/.test(str)) return str;

  const d = input instanceof Date ? input : new Date(str);
  if (isNaN(d.getTime())) return null;

  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}.000Z`
  );
}

/**
 * Resolves Discord username, Discord ID, and registration UID for a clean player tag.
 */
async function resolvePlayerIdentity(db, tournamentId, cleanTag, teamsMap = null) {
  const formattedTag = '#' + cleanTag;
  let regDoc = teamsMap ? (teamsMap[cleanTag] || null) : null;

  if (!regDoc) {
    try {
      const teamsSnap = await db.collection('tournaments').doc(tournamentId).collection('teams').get();
      for (const d of teamsSnap.docs) {
        const data = d.data() || {};
        const raw = data.playerTag || data.player1Id || '';
        if (raw.toUpperCase().replace(/[^0-9A-Z]/g, '') === cleanTag) {
          regDoc = { id: d.id, ...data };
          break;
        }
      }
    } catch (e) {}
  }

  let discordUsername = (regDoc?.discordUsername && !String(regDoc.discordUsername).startsWith('#'))
    ? regDoc.discordUsername
    : null;
  let discordId = regDoc?.discordId || (regDoc?.id?.startsWith('discord:') ? regDoc.id.slice(8) : null);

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
    } catch (e) {}
  }

  if (!discordUsername && regDoc?.teamName && !String(regDoc.teamName).startsWith('#')) {
    discordUsername = regDoc.teamName;
  }

  return {
    regDoc,
    playerId: regDoc?.id || cleanTag,
    discordUsername,
    discordId,
    brawlStarsName: regDoc?.brawlStarsName || null
  };
}

/**
 * Recomputes a Ranked player's leaderboard summary directly from all non-excluded
 * battle_logs entries so totals remain consistent across API syncs and admin edits.
 */
async function recalculateRankedLeaderboardForPlayer(db, admin, tournamentId, cleanTag, opts = {}) {
  const formattedTag = '#' + cleanTag;
  const tourneyRef = db.collection('tournaments').doc(tournamentId);
  const leaderboardRef = tourneyRef.collection('leaderboard').doc(formattedTag);

  const [logsSnap, existingLbSnap, identity] = await Promise.all([
    tourneyRef.collection('battle_logs').where('cleanTag', '==', cleanTag).get(),
    leaderboardRef.get(),
    resolvePlayerIdentity(db, tournamentId, cleanTag, opts.teamsMap || null)
  ]);

  let totalScore = 0;
  let rankedWins = 0;
  let rankedLosses = 0;
  let matchesPlayed = 0;
  let latestBattleTime = '';
  let latestMatchRankInfo = null;

  logsSnap.forEach((doc) => {
    const d = doc.data() || {};
    if (d.isExcluded) return;

    const resInfo = normalizeMatchResult(d.matchResult || d.result);
    const pts = typeof d.pointsAwarded === 'number'
      ? d.pointsAwarded
      : (typeof d.score === 'number' ? d.score : Number(d.score || 0));

    totalScore += Number.isFinite(pts) ? pts : 0;
    if (resInfo.isWin) rankedWins += 1;
    else if (resInfo.isLoss) rankedLosses += 1;
    matchesPlayed += 1;

    const bTime = String(d.battleTime || '');
    if (bTime >= latestBattleTime) {
      latestBattleTime = bTime;
      const tier = normalizeRankedTier(d.rankBeforeLabel || d.rankBeforeMatch || d.rankIndexBefore);
      if (tier) latestMatchRankInfo = tier;
    }
  });

  const existingLb = existingLbSnap.exists ? (existingLbSnap.data() || {}) : {};
  const rankUpdate = opts.rankUpdate || null;

  const lbPayload = {
    playerId: identity.playerId,
    playerTag: formattedTag,
    cleanTag,
    totalScore,
    rankedWins,
    rankedLosses,
    matchesPlayed,
    eligibleBattlesCount: matchesPlayed,
    lastSyncedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  if (identity.discordUsername) {
    lbPayload.discordUsername = identity.discordUsername;
    lbPayload.playerName = identity.discordUsername;
  } else if (identity.brawlStarsName) {
    lbPayload.playerName = existingLb.playerName || identity.brawlStarsName;
  }
  if (identity.discordId) {
    lbPayload.discordId = identity.discordId;
  }

  if (rankUpdate) {
    lbPayload.currentRankedTier = rankUpdate.tier;
    lbPayload.currentRankedLabel = rankUpdate.label;
    lbPayload.currentRankedRankIndex = rankUpdate.rankIndex ?? existingLb.currentRankedRankIndex ?? null;
    if (rankUpdate.rankedElo !== undefined) lbPayload.rankedElo = rankUpdate.rankedElo;
    if (rankUpdate.rankVerified !== undefined) lbPayload.rankVerified = rankUpdate.rankVerified;
    if (rankUpdate.rankVerifiedAt !== undefined) lbPayload.rankVerifiedAt = rankUpdate.rankVerifiedAt;
  } else if (!existingLb.currentRankedTier && latestMatchRankInfo) {
    lbPayload.currentRankedTier = latestMatchRankInfo.tier;
    lbPayload.currentRankedLabel = latestMatchRankInfo.label;
    lbPayload.currentRankedRankIndex = latestMatchRankInfo.rankIndex;
  }

  await leaderboardRef.set(lbPayload, { merge: true });
  const freshSnap = await leaderboardRef.get();
  return freshSnap.data() || lbPayload;
}

module.exports = {
  RANKED_TIERS,
  rankIndexToInfo,
  normalizeRankedTier,
  normalizeMatchResult,
  calculateRankedPoints,
  isCompletedRankedBattle,
  toBattleTimeFormat,
  resolvePlayerIdentity,
  recalculateRankedLeaderboardForPlayer
};
