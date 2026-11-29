/**
 * R7 Esports - Brawl Stars Trophy-Based Tournament Scoring Engine
 * 
 * Rules:
 * 1. Brawler-specific trophy tracking: Uses brawler ID & brawler trophies at battle time.
 * 2. Trophy Gain Point Table:
 *    Below 800       -> 0 pts/trophy
 *    800–999         -> 1 pt/trophy
 *    1000–1199       -> 1.5 pts/trophy
 *    1200–1399       -> 2 pts/trophy
 *    1400–1599       -> 3.5 pts/trophy
 *    1600–1799       -> 5 pts/trophy
 *    1800–1999       -> 8 pts/trophy
 *    2000–2199       -> 14 pts/trophy
 *    2200–2399       -> 20 pts/trophy
 *    2400–2599       -> 28 pts/trophy
 *    2600–2799       -> 36 pts/trophy
 *    2800 and above  -> 48 pts/trophy
 *    (Calculated proportionally per bracket crossed if a battle spans multiple ranges).
 * 3. Trophy Loss:
 *    Fixed penalty: -1 tournament point per trophy lost, regardless of bracket.
 * 4. Game Modes:
 *    - Duels must NOT count (excluded with 0 points).
 *    - All other trophy-based modes count (Showdown, Brawl Ball, Gem Grab, Knockout, Heist, etc.).
 *    - Friendly, practice, and non-trophy matches excluded.
 * 5. Tournament Window:
 *    - Only battles played during active tournament period AND on or after player registration.
 */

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

/**
 * Calculates weighted tournament points for a brawler battle based on starting trophies and trophyChange.
 * 
 * @param {number} startTrophies Brawler trophies before the match (from API battle item)
 * @param {number} trophyChange Trophies won or lost in this battle
 * @returns {object} { points, breakdown, startTrophies, endTrophies, trophyChange }
 */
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

  // Handle Trophy Loss: Fixed penalty of -1 point per trophy lost, no multiplier
  if (safeChange < 0) {
    const endTrophies = Math.max(0, safeStart + safeChange);
    return {
      points: safeChange, // e.g. -5 -> -5 points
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

/**
 * Parses Supercell battleTime format 'YYYYMMDDTHHMMSS.000Z' into Date.
 */
function parseBattleTime(timeStr) {
  if (!timeStr) return new Date();
  const match = timeStr.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
  if (!match) return new Date(timeStr);
  return new Date(Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5], +match[6]));
}

/**
 * Extracts player and brawler info from a battle item for a specific clean player tag.
 */
function extractPlayerBattleInfo(battleItem, cleanTag) {
  const normTag = cleanTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
  let found = null;

  // 3v3 and team modes: battle.teams is an array of teams
  if (battleItem.battle?.teams) {
    for (const team of battleItem.battle.teams) {
      for (const p of team) {
        if ((p.tag || '').toUpperCase().replace(/[^0-9A-Z]/g, '') === normTag) {
          found = p;
          break;
        }
      }
      if (found) break;
    }
  }

  // Showdown and Solo modes: battle.players is an array of players
  if (!found && battleItem.battle?.players) {
    for (const p of battleItem.battle.players) {
      if ((p.tag || '').toUpperCase().replace(/[^0-9A-Z]/g, '') === normTag) {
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

module.exports = {
  TROPHY_BRACKETS,
  calculateTrophyPoints,
  parseBattleTime,
  extractPlayerBattleInfo
};
