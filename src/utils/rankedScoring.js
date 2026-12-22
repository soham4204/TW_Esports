export const RANKED_TIERS = [
  { tier: 'Bronze', pointsPerWin: 0, badgeClass: 'bg-amber-900/30 text-amber-300 border-amber-700/40' },
  { tier: 'Silver', pointsPerWin: 10, badgeClass: 'bg-slate-400/20 text-slate-200 border-slate-400/40' },
  { tier: 'Gold', pointsPerWin: 13, badgeClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40' },
  { tier: 'Diamond', pointsPerWin: 18, badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  { tier: 'Mythic', pointsPerWin: 25, badgeClass: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40' },
  { tier: 'Legendary', pointsPerWin: 38, badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  { tier: 'Masters', pointsPerWin: 50, badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40' },
  { tier: 'Pro', pointsPerWin: 70, badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50' }
];

export function getRankedPointsForTier(rankInput) {
  if (!rankInput) return 0;
  const lower = String(rankInput).trim().toLowerCase();
  const matched = RANKED_TIERS.find(
    (t) => lower === t.tier.toLowerCase() || lower.startsWith(t.tier.toLowerCase() + ' ')
  );
  return matched ? matched.pointsPerWin : 0;
}

export function getRankedTierBadgeClass(rankInput) {
  if (!rankInput) return 'bg-slate-800 text-slate-400 border-slate-700';
  const lower = String(rankInput).trim().toLowerCase();
  const matched = RANKED_TIERS.find(
    (t) => lower === t.tier.toLowerCase() || lower.startsWith(t.tier.toLowerCase() + ' ')
  );
  return matched ? matched.badgeClass : 'bg-slate-800 text-slate-300 border-slate-700';
}

export function previewRankedMatchPoints(rankInput, result) {
  const r = String(result || '').trim().toLowerCase();
  const isWin = r === 'win' || r === 'victory';
  return isWin ? getRankedPointsForTier(rankInput) : 0;
}
