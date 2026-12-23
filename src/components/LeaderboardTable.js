import React, { useState, useEffect, useRef } from 'react';
import { auth, db } from '../firebase-config';
import { Trophy, RefreshCw, Swords, ChevronLeft, ChevronRight, User, LogIn } from 'lucide-react';
import axios from 'axios';
import LoginModal from './LoginModal';
import { getRankedTierBadgeClass } from '../utils/rankedScoring';

const PLAYERS_PER_PAGE = 10;

export default function LeaderboardTable({ tournamentId, tournamentCategory, currentPlayerTag }) {
  const [rawTeams, setRawTeams] = useState([]);
  const [rawScores, setRawScores] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [teamsMap, setTeamsMap] = useState({});
  const [userProfilesMap, setUserProfilesMap] = useState({});
  const fetchedUserTagsRef = useRef(new Set());
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Viewer authentication & profile state for the "Your Score" banner
  const [authUser, setAuthUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [viewerProfile, setViewerProfile] = useState(null);
  const [viewerTag, setViewerTag] = useState('');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  useEffect(() => {
    const unsubscribeAuth = auth.onAuthStateChanged(async (currentUser) => {
      setAuthUser(currentUser);
      if (currentUser) {
        let localProfile = null;
        try {
          const cached = localStorage.getItem('discordUser');
          if (cached) {
            localProfile = JSON.parse(cached);
            setViewerProfile(localProfile);
          }
        } catch (e) {}

        try {
          const userDoc = await db.collection('users').doc(currentUser.uid).get();
          if (userDoc.exists) {
            const uData = userDoc.data() || {};
            if (uData.brawlStarsTag) {
              setViewerTag(uData.brawlStarsTag);
            }
            if (uData.username && (!localProfile || !localProfile.username || !localProfile.discordId)) {
              setViewerProfile({
                uid: currentUser.uid,
                discordId: uData.discordId || (currentUser.uid.startsWith('discord:') ? currentUser.uid.slice(8) : null),
                username: uData.username,
                avatar: uData.avatar || localProfile?.avatar || null
              });
            }
          }
        } catch (err) {
          console.error('Viewer profile lookup error:', err);
        }
      } else {
        setViewerProfile(null);
        setViewerTag('');
      }
      setAuthChecked(true);
    });

    return () => unsubscribeAuth();
  }, []);

  // Real-time listeners for registered teams and score entries
  useEffect(() => {
    if (!tournamentId) {
      setLoading(false);
      return;
    }

    // Reset previous tournament state cleanly when switching tournaments
    setLoading(true);
    setRawTeams([]);
    setRawScores([]);
    setTeamsMap({});
    setUserProfilesMap({});
    fetchedUserTagsRef.current = new Set();
    setLeaderboard([]);
    setCurrentPage(1);
    setSyncMsg('');

    const unsubscribeTeams = db
      .collection('tournaments')
      .doc(tournamentId)
      .collection('teams')
      .onSnapshot((snapshot) => {
        const list = [];
        const map = {};
        snapshot.forEach((doc) => {
          const data = doc.data();
          list.push({ id: doc.id, ...data });
          const rawTag = data.playerTag || data.player1Id || '';
          if (rawTag) {
            const clean = rawTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
            map[clean] = data;
          }
        });
        setTeamsMap(map);
        setRawTeams(list);
      }, (err) => console.error('Teams map error:', err));

    const unsubscribeLeaderboard = db
      .collection('tournaments')
      .doc(tournamentId)
      .collection('leaderboard')
      .onSnapshot((snapshot) => {
        const rows = [];
        snapshot.forEach((doc) => rows.push({ id: doc.id, ...doc.data() }));
        setRawScores(rows);
        setLoading(false);
      }, (err) => {
        console.error('Leaderboard error:', err);
        setLoading(false);
      });

    return () => {
      unsubscribeTeams();
      unsubscribeLeaderboard();
    };
  }, [tournamentId]);

  // Throttled all-player auto-sync when viewing active or recently completed tournaments
  useEffect(() => {
    if (!tournamentId) return;
    let cancelled = false;
    const triggerStaleSync = () => {
      Promise.resolve(
        axios.post('/api/brawlstars/sync', { tournamentId, syncStale: true })
      ).catch(() => {});
    };
    triggerStaleSync();
    const timer = setInterval(() => {
      if (!cancelled) triggerStaleSync();
    }, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [tournamentId]);

  // Merge registered teams with leaderboard scores: guarantees EVERY registered player appears
  useEffect(() => {
    const playerMap = new Map();
    const keysByTag = new Map();

    // 1. Seed with ALL registered players from teams (0 points by default), keyed by registration ID
    rawTeams.forEach((team) => {
      const rawTag = team.playerTag || team.player1Id || '';
      const cleanTag = rawTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (!cleanTag) return;

      const entryKey = team.id || cleanTag;
      const formattedTag = '#' + cleanTag;
      playerMap.set(entryKey, {
        id: entryKey,
        cleanTag,
        playerTag: formattedTag,
        discordUsername: team.discordUsername || null,
        discordId: team.discordId || null,
        teamName: team.teamName || null,
        brawlStarsName: team.brawlStarsName || null,
        playerName: team.discordUsername || team.teamName || team.brawlStarsName || formattedTag,
        totalScore: 0,
        totalTrophiesGained: 0,
        totalTrophiesLost: 0,
        rankedWins: 0,
        rankedLosses: 0,
        currentRankedTier: null,
        currentRankedLabel: null,
        rankVerified: false,
        eligibleBattlesCount: 0,
        matchesPlayed: 0,
        registeredAt: team.registeredAt || null
      });

      const list = keysByTag.get(cleanTag) || [];
      list.push(entryKey);
      keysByTag.set(cleanTag, list);
    });

    // 2. Merge score documents from leaderboard
    rawScores.forEach((entry) => {
      const rawTag = entry.playerTag || entry.id || '';
      const cleanTag = rawTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (!cleanTag) return;

      const score = typeof entry.totalScore === 'number'
        ? entry.totalScore
        : parseInt(entry.totalScore || 0, 10);
      const matches = typeof entry.matchesPlayed === 'number'
        ? entry.matchesPlayed
        : parseInt(entry.matchesPlayed || 0, 10);

      const matchingKeys = keysByTag.get(cleanTag) || [];

      // Skip orphaned 0-score docs left behind after a player changed tags / left
      if (
        rawTeams.length > 0 &&
        matchingKeys.length === 0 &&
        (isNaN(score) || score === 0) &&
        (isNaN(matches) || matches === 0)
      ) {
        return;
      }

      // If multiple registrations share a Brawl Stars tag, attach the score only to its matching account
      let targetKey = cleanTag;
      if (matchingKeys.length > 0) {
        targetKey = matchingKeys.find((k) => {
          const item = playerMap.get(k);
          if (!item) return false;
          if (entry.playerId && item.id === entry.playerId) return true;
          if (entry.discordId && item.discordId === entry.discordId) return true;
          if (entry.discordUsername && item.discordUsername === entry.discordUsername) return true;
          return false;
        }) || matchingKeys[0];
      }

      const existing = playerMap.get(targetKey) || {
        id: entry.id || cleanTag,
        cleanTag,
        playerTag: '#' + cleanTag,
        discordUsername: null,
        discordId: null,
        teamName: null,
        brawlStarsName: null,
        playerName: '#' + cleanTag,
        totalScore: 0,
        totalTrophiesGained: 0,
        totalTrophiesLost: 0,
        rankedWins: 0,
        rankedLosses: 0,
        currentRankedTier: null,
        currentRankedLabel: null,
        rankVerified: false,
        eligibleBattlesCount: 0,
        matchesPlayed: 0,
        registeredAt: null
      };

      const discordName = (existing.discordUsername && !existing.discordUsername.startsWith('#'))
        ? existing.discordUsername
        : (entry.discordUsername && !entry.discordUsername.startsWith('#') ? entry.discordUsername : null);

      playerMap.set(targetKey, {
        ...existing,
        ...entry,
        id: existing.id,
        cleanTag,
        playerTag: '#' + cleanTag,
        discordUsername: discordName,
        discordId: existing.discordId || entry.discordId,
        teamName: existing.teamName || entry.teamName,
        brawlStarsName: existing.brawlStarsName || entry.brawlStarsName,
        totalScore: isNaN(score) ? 0 : score,
        totalTrophiesGained: Number(entry.totalTrophiesGained) || 0,
        totalTrophiesLost: Number(entry.totalTrophiesLost) || 0,
        rankedWins: Number(entry.rankedWins) || 0,
        rankedLosses: Number(entry.rankedLosses) || 0,
        currentRankedTier: entry.currentRankedTier || existing.currentRankedTier || null,
        currentRankedLabel: entry.currentRankedLabel || existing.currentRankedLabel || null,
        rankVerified: Boolean(entry.rankVerified ?? existing.rankVerified),
        eligibleBattlesCount: Number(entry.eligibleBattlesCount) || (isNaN(matches) ? 0 : matches),
        matchesPlayed: isNaN(matches) ? 0 : matches,
        lastSyncedAt: entry.lastSyncedAt || existing.lastSyncedAt || null
      });
    });

    // 3. Sort by totalScore desc; for Ranked break ties by rankedWins desc, then matchesPlayed desc
    const isRankedCategory = tournamentCategory === 'ranked';
    const sorted = Array.from(playerMap.values()).sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (isRankedCategory && (b.rankedWins || 0) !== (a.rankedWins || 0)) {
        return (b.rankedWins || 0) - (a.rankedWins || 0);
      }
      if (b.matchesPlayed !== a.matchesPlayed) return b.matchesPlayed - a.matchesPlayed;
      return (a.cleanTag || '').localeCompare(b.cleanTag || '');
    });

    setLeaderboard(sorted);
  }, [rawTeams, rawScores, tournamentCategory]);

  // Backfill missing Discord usernames from registered `users` profiles by brawlStarsTag
  useEffect(() => {
    const missingTags = [];
    for (const row of leaderboard) {
      const hasValidDiscord =
        (row.discordUsername && !row.discordUsername.startsWith('#')) ||
        (teamsMap[row.cleanTag]?.discordUsername && !teamsMap[row.cleanTag].discordUsername.startsWith('#'));

      if (!hasValidDiscord && row.cleanTag && !fetchedUserTagsRef.current.has(row.cleanTag)) {
        missingTags.push(row.cleanTag);
        fetchedUserTagsRef.current.add(row.cleanTag);
      }
    }

    if (missingTags.length === 0) return;

    let cancelled = false;
    (async () => {
      const candidates = [];
      for (const cTag of missingTags) {
        candidates.push(`#${cTag}`, cTag);
      }

      const foundProfiles = {};
      for (let i = 0; i < candidates.length; i += 10) {
        const chunk = candidates.slice(i, i + 10);
        try {
          const snap = await db.collection('users').where('brawlStarsTag', 'in', chunk).get();
          snap.forEach((doc) => {
            const u = doc.data() || {};
            const cTag = (u.brawlStarsTag || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
            if (!cTag) return;
            const resolvedDiscordId = u.discordId || (doc.id.startsWith('discord:') ? doc.id.slice(8) : null);
            if (u.username || resolvedDiscordId) {
              foundProfiles[cTag] = {
                username: u.username || null,
                discordId: resolvedDiscordId || null
              };
            }
          });
        } catch (err) {
          console.error('User profile lookup error:', err);
        }
      }

      if (!cancelled && Object.keys(foundProfiles).length > 0) {
        setUserProfilesMap((prev) => ({ ...prev, ...foundProfiles }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [leaderboard, teamsMap]);

  // Display helper: Discord username on top in bold white, Supercell Player Tag on line 2
  const getPlayerDisplayName = (row) => {
    if (!row) return 'Player';
    if (row.discordUsername && !row.discordUsername.startsWith('#')) {
      return row.discordUsername;
    }
    const cleanTag = (row.playerTag || row.id || row.cleanTag || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    const team = teamsMap[cleanTag];
    if (team?.discordUsername && !team.discordUsername.startsWith('#')) {
      return team.discordUsername;
    }

    const userProfile = userProfilesMap[cleanTag];
    if (userProfile?.username && !userProfile.username.startsWith('#')) {
      return userProfile.username;
    }

    const isMe = currentPlayerTag && cleanTag === currentPlayerTag.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (isMe) {
      try {
        const cached = localStorage.getItem('discordUser');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.username) return parsed.username;
        }
      } catch (e) {}
    }

    if (row.discordId) return row.discordId;
    if (team?.discordId) return team.discordId;
    if (userProfile?.discordId) return userProfile.discordId;

    if (row.teamName && !row.teamName.startsWith('#')) return row.teamName;
    if (team?.teamName && !team.teamName.startsWith('#')) return team.teamName;
    if (row.brawlStarsName && !row.brawlStarsName.startsWith('#')) return row.brawlStarsName;
    if (row.playerName && !row.playerName.startsWith('#') && row.playerName !== row.playerTag) {
      return row.playerName;
    }

    return row.playerTag || 'Player';
  };

  const handleSync = async () => {
    if (!currentPlayerTag || syncing) return;
    setSyncing(true);
    setSyncMsg('');

    try {
      const res = await axios.post('/api/brawlstars/sync', {
        tournamentId,
        playerTag: currentPlayerTag
      });
      if (res.data.newMatchesFound > 0) {
        setSyncMsg(`Synced ${res.data.newMatchesFound} new matches! (+${res.data.pointsAdded} pts)`);
      } else {
        setSyncMsg('All matches are already up to date!');
      }
    } catch (err) {
      setSyncMsg(err.response?.data?.error || 'Failed to sync. Please try again.');
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncMsg(''), 5000);
    }
  };

  const isRanked = tournamentCategory === 'ranked';
  const effectivePlayerTag = currentPlayerTag || viewerTag;
  const cleanCurrentTag = (effectivePlayerTag || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  const isCurrentPlayerRegistered = Boolean(cleanCurrentTag && teamsMap[cleanCurrentTag]);
  const showPodium = leaderboard.length >= 3 && leaderboard.some((r) => (r.totalScore || 0) > 0);
  const top1 = leaderboard[0];
  const top2 = leaderboard[1];
  const top3 = leaderboard[2];

  // Pagination calculation (10 players per page)
  const totalPages = Math.max(1, Math.ceil(leaderboard.length / PLAYERS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PLAYERS_PER_PAGE;
  const paginatedLeaderboard = leaderboard.slice(startIndex, startIndex + PLAYERS_PER_PAGE);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // Identify logged-in player's rank & entry across ALL pages
  const viewerDiscordId = viewerProfile?.discordId || (authUser?.uid?.startsWith('discord:') ? authUser.uid.slice(8) : null);
  const myIndex = authUser
    ? leaderboard.findIndex((row) => {
        if (cleanCurrentTag && row.cleanTag === cleanCurrentTag) return true;
        if (viewerDiscordId && (row.discordId === viewerDiscordId || row.id === `discord:${viewerDiscordId}`)) return true;
        if (authUser?.uid && row.id === authUser.uid) return true;
        return false;
      })
    : -1;
  const myEntry = myIndex !== -1 ? leaderboard[myIndex] : null;
  const myRank = myIndex !== -1 ? myIndex + 1 : null;
  const myPage = myIndex !== -1 ? Math.floor(myIndex / PLAYERS_PER_PAGE) + 1 : null;
  const myDisplayName = myEntry
    ? getPlayerDisplayName(myEntry)
    : (viewerProfile?.username || 'Player');
  const myHasZeroBattles = myEntry
    ? (myEntry.totalScore || 0) === 0 && (myEntry.eligibleBattlesCount || myEntry.matchesPlayed || 0) === 0
    : true;

  return (
    <div className="space-y-6 mt-6 text-white">
      {/* Top 3 Champion Podium Highlight */}
      {!loading && showPodium && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-4xl mx-auto pt-4">
          {/* 2nd Place */}
          <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 text-center order-2 md:order-1 shadow-lg">
            <div className="w-11 h-11 rounded-full bg-slate-300 text-slate-950 font-black text-base flex items-center justify-center mx-auto mb-2 shadow-md">
              2
            </div>
            <p className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">2nd Place</p>
            <p className="text-base font-black text-white truncate mt-1">{getPlayerDisplayName(top2)}</p>
            <p className="text-xs font-mono text-slate-400">{top2?.playerTag}</p>
            {isRanked && (top2?.currentRankedLabel || top2?.currentRankedTier) && (
              <span className={`inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${getRankedTierBadgeClass(top2.currentRankedLabel || top2.currentRankedTier)}`}>
                {top2.currentRankedLabel || top2.currentRankedTier}
              </span>
            )}
            <div className="mt-3 bg-slate-950 py-2 px-3 rounded-xl border border-slate-800">
              <span className="text-xl font-black font-mono text-slate-200">{(top2?.totalScore || 0).toLocaleString()}</span>
              <span className="text-xs text-slate-400 ml-1">pts</span>
            </div>
          </div>

          {/* 1st Place Champion */}
          <div className="bg-gradient-to-b from-yellow-500/20 via-slate-900 to-slate-900 border-2 border-yellow-500/60 rounded-2xl p-6 text-center order-1 md:order-2 shadow-2xl shadow-yellow-500/10 md:-translate-y-3">
            <div className="w-14 h-14 rounded-full bg-yellow-400 text-black font-black text-2xl flex items-center justify-center mx-auto mb-2 shadow-xl shadow-yellow-500/40 border-2 border-yellow-300">
              1
            </div>
            <p className="text-[11px] uppercase font-black text-yellow-400 tracking-widest">1st Champion</p>
            <p className="text-lg font-black text-white truncate mt-1">{getPlayerDisplayName(top1)}</p>
            <p className="text-xs font-mono text-yellow-400/80">{top1?.playerTag}</p>
            {isRanked && (top1?.currentRankedLabel || top1?.currentRankedTier) && (
              <span className={`inline-block mt-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getRankedTierBadgeClass(top1.currentRankedLabel || top1.currentRankedTier)}`}>
                {top1.currentRankedLabel || top1.currentRankedTier}
              </span>
            )}
            <div className="mt-3 bg-slate-950 py-2.5 px-3 rounded-xl border border-yellow-500/30">
              <span className="text-2xl font-black font-mono text-yellow-400">{(top1?.totalScore || 0).toLocaleString()}</span>
              <span className="text-xs text-yellow-500 ml-1 font-bold">pts</span>
            </div>
          </div>

          {/* 3rd Place */}
          <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 text-center order-3 shadow-lg">
            <div className="w-11 h-11 rounded-full bg-amber-700 text-white font-black text-base flex items-center justify-center mx-auto mb-2 shadow-md">
              3
            </div>
            <p className="text-[11px] uppercase font-bold text-amber-500 tracking-wider">3rd Place</p>
            <p className="text-base font-black text-white truncate mt-1">{getPlayerDisplayName(top3)}</p>
            <p className="text-xs font-mono text-slate-400">{top3?.playerTag}</p>
            {isRanked && (top3?.currentRankedLabel || top3?.currentRankedTier) && (
              <span className={`inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${getRankedTierBadgeClass(top3.currentRankedLabel || top3.currentRankedTier)}`}>
                {top3.currentRankedLabel || top3.currentRankedTier}
              </span>
            )}
            <div className="mt-3 bg-slate-950 py-2 px-3 rounded-xl border border-slate-800">
              <span className="text-xl font-black font-mono text-amber-500">{(top3?.totalScore || 0).toLocaleString()}</span>
              <span className="text-xs text-slate-400 ml-1">pts</span>
            </div>
          </div>
        </div>
      )}

      {/* Your Score Section (always visible above leaderboard pagination/table) */}
      <section
        aria-label="Your Tournament Score"
        className="bg-slate-900/95 border border-blue-500/30 rounded-2xl p-4 sm:p-5 shadow-xl"
      >
        {!authChecked ? (
          <div className="text-xs text-slate-400">Checking your tournament standing...</div>
        ) : !authUser ? (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#5865F2]/20 border border-[#5865F2]/40 flex items-center justify-center text-[#8ea1e1] shrink-0">
                <User size={20} />
              </div>
              <div>
                <p className="text-xs uppercase font-black tracking-wider text-blue-400">Your Score</p>
                <p className="text-sm text-slate-300 mt-0.5">
                  Log in with Discord to view your current rank and total tournament score.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsLoginModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#5865F2] hover:bg-[#4752C4] text-white font-black text-xs rounded-xl transition shadow-lg shadow-indigo-500/20 shrink-0"
            >
              <LogIn size={15} /> Login with Discord
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center font-black text-blue-400 shrink-0">
                  {myRank ? `#${myRank}` : '—'}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase font-black tracking-wider text-blue-400">Your Score</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-black text-white truncate">{myDisplayName}</span>
                    {(myEntry?.playerTag || effectivePlayerTag) && (
                      <span className="text-xs font-mono text-slate-400">
                        {myEntry?.playerTag || effectivePlayerTag}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-3 sm:gap-5">
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl px-3.5 py-2 text-center">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Rank</span>
                  <span className="text-base font-black font-mono text-white">
                    {myRank ? `#${myRank}` : 'Unranked'}
                    {myRank && leaderboard.length > 0 && (
                      <span className="text-[11px] text-slate-500 font-normal"> / {leaderboard.length}</span>
                    )}
                  </span>
                </div>

                <div className="bg-slate-950/90 border border-yellow-500/30 rounded-xl px-3.5 py-2 text-center">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Total Score</span>
                  <span className="text-base font-black font-mono text-yellow-400">
                    {(myEntry?.totalScore || 0).toLocaleString()}
                    <span className="text-[11px] text-yellow-500/80 ml-1">pts</span>
                  </span>
                </div>

                {isRanked && (
                  <>
                    <div className="bg-slate-950/90 border border-slate-800 rounded-xl px-3.5 py-2 text-center">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Ranked Tier</span>
                      <span className={`inline-block mt-0.5 text-xs font-bold px-2 py-0.5 rounded-full border ${getRankedTierBadgeClass(myEntry?.currentRankedLabel || myEntry?.currentRankedTier)}`}>
                        {myEntry?.currentRankedLabel || myEntry?.currentRankedTier || 'Unverified'}
                      </span>
                    </div>
                    <div className="bg-slate-950/90 border border-slate-800 rounded-xl px-3.5 py-2 text-center">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">W / L</span>
                      <span className="text-sm font-black font-mono">
                        <span className="text-emerald-400">{myEntry?.rankedWins || 0}W</span>
                        <span className="text-slate-600 mx-1">/</span>
                        <span className="text-rose-400">{myEntry?.rankedLosses || 0}L</span>
                      </span>
                    </div>
                  </>
                )}

                {myPage && myPage !== safePage && (
                  <button
                    type="button"
                    onClick={() => setCurrentPage(myPage)}
                    className="px-3 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-bold transition"
                  >
                    Jump to Page {myPage}
                  </button>
                )}
              </div>
            </div>

            {!myEntry ? (
              <p className="text-xs text-slate-400 border-t border-slate-800/80 pt-2">
                {!effectivePlayerTag
                  ? 'No tournament score yet — link your Brawl Stars Player Tag and join this tournament to track points.'
                  : 'No tournament score recorded yet — register for this tournament and sync your eligible matches.'}
              </p>
            ) : myHasZeroBattles ? (
              <p className="text-xs text-slate-400 border-t border-slate-800/80 pt-2">
                No tournament score yet — play eligible Brawl Stars modes during the tournament window and click Sync My Score.
              </p>
            ) : null}
          </div>
        )}
      </section>

      {/* Full Leaderboard Table Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 bg-slate-950/70 border-b border-slate-800 gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                <Trophy className="text-yellow-500" size={24} /> Live Tournament Leaderboard
              </h2>
              <span className="text-xs bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-full font-bold">
                {leaderboard.length} Players
              </span>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                isRanked ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              }`}>
                {isRanked ? <Swords size={12} /> : <Trophy size={12} />}
                {isRanked ? 'Ranked Mode' : 'Trophy Ladder'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Showing all registered players. Cumulative points from tournament matches.
            </p>
          </div>

          {isCurrentPlayerRegistered && (
            <button
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white font-black text-sm rounded-xl transition shadow-lg shadow-blue-600/20"
            >
              <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Syncing Battles...' : 'Sync My Score'}
            </button>
          )}
        </div>

        {syncMsg && (
          <div className="bg-blue-500/10 border-b border-blue-500/20 text-blue-300 text-xs px-6 py-2 text-center font-medium">
            {syncMsg}
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-slate-500">Loading live standings...</div>
        ) : leaderboard.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            No players registered yet. Be the first to join!
          </div>
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tournament leaderboard table" className="overflow-x-auto focus:outline-none">
              <table className="w-full text-left">
                <thead className="text-xs uppercase bg-slate-950/40 text-slate-400 font-bold border-b border-slate-800">
                  <tr>
                    <th scope="col" className="py-3 px-4 text-center w-16">Rank</th>
                    <th scope="col" className="py-3 px-4">Player</th>
                    {isRanked ? (
                      <>
                        <th scope="col" className="py-3 px-4 text-center text-purple-300">Current Tier</th>
                        <th scope="col" className="py-3 px-4 text-center text-emerald-400">Wins</th>
                        <th scope="col" className="py-3 px-4 text-center text-rose-400">Losses</th>
                      </>
                    ) : (
                      <>
                        <th scope="col" className="py-3 px-4 text-center text-emerald-400">Trophies +</th>
                        <th scope="col" className="py-3 px-4 text-center text-rose-400">Trophies -</th>
                        <th scope="col" className="py-3 px-4 text-center">Eligible Battles</th>
                      </>
                    )}
                    <th scope="col" className="py-3 px-4 text-right">Total Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {paginatedLeaderboard.map((row, index) => {
                    const rank = startIndex + index + 1;
                    const isMe = cleanCurrentTag && row.cleanTag === cleanCurrentTag;
                    const rankDisplay = row.currentRankedLabel || row.currentRankedTier;

                    return (
                      <tr
                        key={row.id || row.cleanTag || row.playerTag}
                        className={`hover:bg-slate-800/40 transition ${
                          isMe ? 'bg-blue-600/10 border-l-4 border-blue-500' : ''
                        }`}
                      >
                        <td className="py-4 px-4 text-center font-black">
                          {rank === 1 ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-yellow-500 text-black text-xs font-black shadow-md shadow-yellow-500/30">
                              1
                            </span>
                          ) : rank === 2 ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-300 text-black text-xs font-black">
                              2
                            </span>
                          ) : rank === 3 ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-700 text-white text-xs font-black">
                              3
                            </span>
                          ) : (
                            <span className="text-slate-500">#{rank}</span>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">{getPlayerDisplayName(row)}</span>
                            {isMe && (
                              <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded font-mono font-bold">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-mono text-slate-400 mt-0.5">
                            {row.playerTag}
                          </div>
                        </td>
                        {isRanked ? (
                          <>
                            <td className="py-4 px-4 text-center">
                              <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border ${getRankedTierBadgeClass(rankDisplay)}`}>
                                {rankDisplay || 'Unverified'}
                              </span>
                            </td>
                            <td className="py-4 px-4 text-center font-mono font-bold text-emerald-400">
                              {row.rankedWins || 0}
                            </td>
                            <td className="py-4 px-4 text-center font-mono font-bold text-rose-400">
                              {row.rankedLosses || 0}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-4 px-4 text-center font-mono font-bold text-emerald-400">
                              +{row.totalTrophiesGained || 0}
                            </td>
                            <td className="py-4 px-4 text-center font-mono font-bold text-rose-400">
                              -{row.totalTrophiesLost || 0}
                            </td>
                            <td className="py-4 px-4 text-center font-mono text-slate-300">
                              {row.eligibleBattlesCount || row.matchesPlayed || 0}
                            </td>
                          </>
                        )}
                        <td className="py-4 px-4 text-right">
                          <span className="text-lg font-black font-mono text-yellow-500">
                            {(row.totalScore || 0).toLocaleString()}
                          </span>
                          <span className="text-xs text-slate-500 ml-1">pts</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Leaderboard Pagination Controls */}
            <nav
              aria-label="Leaderboard pagination"
              className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 bg-slate-950/60 border-t border-slate-800"
            >
              <p className="text-xs text-slate-400">
                Showing <span className="font-bold text-slate-200">{startIndex + 1}</span>–
                <span className="font-bold text-slate-200">{Math.min(startIndex + PLAYERS_PER_PAGE, leaderboard.length)}</span>{' '}
                of <span className="font-bold text-slate-200">{leaderboard.length}</span> players
              </p>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 disabled:opacity-40 disabled:pointer-events-none transition"
                >
                  <ChevronLeft size={15} /> Previous
                </button>

                <span className="text-xs font-mono text-slate-300 px-2">
                  Page <strong className="text-white">{safePage}</strong> of <strong className="text-white">{totalPages}</strong>
                </span>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 disabled:opacity-40 disabled:pointer-events-none transition"
                >
                  Next <ChevronRight size={15} />
                </button>
              </div>
            </nav>
          </>
        )}
      </div>

      <LoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} />
    </div>
  );
}
