import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import firebase from 'firebase/compat/app';
import { auth, db } from '../firebase-config';
import {
  Trophy,
  CheckCircle,
  ArrowLeft,
  AlertCircle,
  Shield,
  Swords,
  Users,
  Clock,
  Coins,
  RefreshCw,
  Gift,
  Flame
} from 'lucide-react';
import Navbar from '../components/Navbar';
import LeaderboardTable from '../components/LeaderboardTable';
import LoginModal from '../components/LoginModal';
import LinkBrawlStarsModal from '../components/LinkBrawlStarsModal';
import axios from 'axios';
import { RANKED_TIERS, getRankedTierBadgeClass } from '../utils/rankedScoring';

function parseDate(val) {
  if (!val) return null;
  if (typeof val.toDate === 'function') return val.toDate();
  if (val.seconds) return new Date(val.seconds * 1000);
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

const TournamentOverview = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [registeredTeams, setRegisteredTeams] = useState(0);
  const [isAlreadyRegistered, setIsAlreadyRegistered] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auth & Brawl Stars Profile
  const [user, setUser] = useState(null);
  const [discordProfile, setDiscordProfile] = useState(null);
  const [brawlStarsTag, setBrawlStarsTag] = useState('');
  const [brawlStarsName, setBrawlStarsName] = useState('');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);

  // Sync & personal match history
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [myMatches, setMyMatches] = useState([]);

  // Real-time 1-second interval timer for countdown
  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Track Authentication & Linked Tag
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        let localProfile = null;
        const cachedProfile = localStorage.getItem('discordUser');
        if (cachedProfile) {
          try {
            localProfile = JSON.parse(cachedProfile);
            setDiscordProfile(localProfile);
          } catch (e) {}
        }

        try {
          const userDoc = await db.collection('users').doc(currentUser.uid).get();
          if (userDoc.exists) {
            const uData = userDoc.data();
            if (uData.brawlStarsTag) {
              setBrawlStarsTag(uData.brawlStarsTag);
              setBrawlStarsName(uData.brawlStarsName || '');
            }
            if (uData.username && (!localProfile || !localProfile.username || !localProfile.discordId)) {
              const mergedProfile = {
                uid: currentUser.uid,
                discordId: uData.discordId || (currentUser.uid.startsWith('discord:') ? currentUser.uid.slice(8) : null),
                username: uData.username,
                avatar: uData.avatar || localProfile?.avatar || null
              };
              setDiscordProfile(mergedProfile);
              try {
                localStorage.setItem('discordUser', JSON.stringify(mergedProfile));
              } catch (e) {}
            }
          }
        } catch (e) {
          console.error('Error fetching user brawl stars tag:', e);
        }
      } else {
        setDiscordProfile(null);
        setBrawlStarsTag('');
        setBrawlStarsName('');
      }
    });
    return unsubscribe;
  }, []);

  // Fetch Tournament Details & Real-time Registered Count
  useEffect(() => {
    if (!id) return;

    setLoading(true);
    setTournament(null);
    setErrorMessage('');
    setRegisteredTeams(0);
    setMyMatches([]);

    const fetchTournament = async () => {
      try {
        const doc = await db.collection('tournaments').doc(id).get();
        if (doc.exists) {
          const tData = { id: doc.id, ...doc.data() };
          setTournament(tData);
          document.title = `${tData.name || 'Tournament'} | R7 Esports`;
        } else {
          setErrorMessage('Tournament not found');
          document.title = 'Tournament Not Found | R7 Esports';
          const canonical = document.querySelector('link[rel="canonical"]');
          if (canonical) canonical.remove();
          let robotsMeta = document.querySelector('meta[name="robots"]');
          if (!robotsMeta) {
            robotsMeta = document.createElement('meta');
            robotsMeta.setAttribute('name', 'robots');
            document.head.appendChild(robotsMeta);
          }
          robotsMeta.setAttribute('content', 'noindex, nofollow');
        }
      } catch (err) {
        setErrorMessage('Failed to load tournament');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchTournament();

    const unsubscribeTeams = db
      .collection('tournaments')
      .doc(id)
      .collection('teams')
      .onSnapshot(
        (snap) => setRegisteredTeams(snap.size),
        (err) => console.error('Error listening to teams:', err)
      );

    return () => {
      unsubscribeTeams();
    };
  }, [id]);

  // Check if user is already registered
  useEffect(() => {
    if (!user || !id) {
      setIsAlreadyRegistered(false);
      return;
    }

    const checkReg = async () => {
      try {
        const registrationDoc = await db
          .collection('tournaments')
          .doc(id)
          .collection('teams')
          .doc(user.uid)
          .get();
        setIsAlreadyRegistered(registrationDoc.exists);
      } catch (err) {
        console.error('Registration check error:', err);
      }
    };
    checkReg();
  }, [user, id]);

  // Fetch User's Scored Matches in this Tournament
  useEffect(() => {
    if (!brawlStarsTag || !id) return;
    const cTag = (brawlStarsTag || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!cTag) return;
    const tagCandidates = Array.from(new Set([cTag, cTag.replace(/O/g, '0')]));

    const unsubscribeMatches = db
      .collection('tournaments')
      .doc(id)
      .collection('battle_logs')
      .where('cleanTag', 'in', tagCandidates)
      .onSnapshot(
        (snap) => {
          const list = [];
          snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
          list.sort((a, b) => {
            const timeA = a.battleTime || '';
            const timeB = b.battleTime || '';
            if (timeB !== timeA) return timeB.localeCompare(timeA);
            const recA = a.recordedAt?.seconds || 0;
            const recB = b.recordedAt?.seconds || 0;
            return recB - recA;
          });
          setMyMatches(list);
        },
        (err) => console.error(err)
      );

    return () => unsubscribeMatches();
  }, [brawlStarsTag, id]);

  // Handle Join Tournament
  const handleRegister = async () => {
    if (!user || !discordProfile) {
      setIsLoginModalOpen(true);
      return;
    }

    if (!brawlStarsTag) {
      setIsLinkModalOpen(true);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const cleanCandidate = brawlStarsTag.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0');
      const existingTeamsSnap = await db.collection('tournaments').doc(id).collection('teams').get();
      const duplicateOwner = existingTeamsSnap.docs.find((d) => {
        if (d.id === user.uid) return false;
        const dTag = (d.data()?.playerTag || d.data()?.player1Id || '')
          .toUpperCase()
          .replace(/[^0-9A-Z]/g, '')
          .replace(/O/g, '0');
        return Boolean(dTag && dTag === cleanCandidate);
      });
      if (duplicateOwner) {
        setErrorMessage(`Player tag ${brawlStarsTag} is already registered in this tournament by another player.`);
        setIsSubmitting(false);
        return;
      }

      const resolvedDiscordId =
        discordProfile.discordId ||
        (user?.uid?.startsWith('discord:') ? user.uid.slice(8) : null);

      await db.collection('tournaments').doc(id).collection('teams').doc(user.uid).set({
        teamName: brawlStarsName || discordProfile.username,
        discordUsername: discordProfile.username,
        discordId: resolvedDiscordId,
        avatar: discordProfile.avatar || null,
        playerTag: brawlStarsTag,
        brawlStarsName: brawlStarsName || '',
        registeredAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      await db.collection('tournaments').doc(id).collection('leaderboard').doc(brawlStarsTag).set(
        {
          playerTag: brawlStarsTag,
          playerName: discordProfile.username || brawlStarsName,
          discordUsername: discordProfile.username,
          discordId: resolvedDiscordId,
          totalScore: 0,
          matchesPlayed: 0,
          lastSyncedAt: firebase.firestore.FieldValue.serverTimestamp()
        },
        { merge: true }
      );

      await db.collection('users').doc(user.uid).collection('myTournaments').doc(id).set({
        joinedAt: firebase.firestore.FieldValue.serverTimestamp(),
        tournamentId: id
      });

      setIsAlreadyRegistered(true);
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Sync My Score
  const handleSync = useCallback(async () => {
    if (!brawlStarsTag || syncing || !id) return;
    setSyncing(true);
    setSyncMsg('');

    try {
      const res = await axios.post('/api/brawlstars/sync', {
        tournamentId: id,
        playerTag: brawlStarsTag
      });

      if (res.data.newMatchesFound > 0) {
        setSyncMsg(`🎉 Synced ${res.data.newMatchesFound} new matches! (+${res.data.pointsAdded} pts)`);
      } else {
        setSyncMsg('All matches are already tracked & scored!');
      }
    } catch (err) {
      setSyncMsg(err.response?.data?.error || 'Failed to sync. Please try again.');
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncMsg(''), 6000);
    }
  }, [brawlStarsTag, syncing, id]);

  // Auto-poll matches every 60s while viewing active tournament if registered
  useEffect(() => {
    if (!isAlreadyRegistered || !brawlStarsTag || !tournament) return;
    const start = parseDate(tournament.startsAt);
    const end = parseDate(tournament.endsAt);
    const now = Date.now();
    const isLive = (!start || now >= start.getTime()) && (!end || now <= end.getTime());
    if (!isLive) return;

    const pollTimer = setInterval(() => {
      handleSync();
    }, 60000);
    return () => clearInterval(pollTimer);
  }, [isAlreadyRegistered, brawlStarsTag, tournament, handleSync]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col text-white">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <RefreshCw size={32} className="animate-spin text-yellow-500" />
        </div>
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 mt-12 text-center">
          <AlertCircle size={56} className="mx-auto text-red-500 mb-4" />
          <h2 className="text-2xl font-bold">{errorMessage || 'Tournament Not Found'}</h2>
          <button onClick={() => navigate('/')} className="mt-6 px-6 py-2.5 bg-blue-600 rounded-xl font-bold">
            Back to Tournaments
          </button>
        </div>
      </div>
    );
  }

  const isRanked = tournament.category === 'ranked';
  const startDate = parseDate(tournament.startsAt);
  const endDate = parseDate(tournament.endsAt);

  let timerPhase = 'open';
  let targetTime = null;

  if (startDate && currentTime < startDate.getTime()) {
    timerPhase = 'upcoming';
    targetTime = startDate.getTime();
  } else if (endDate && currentTime > endDate.getTime()) {
    timerPhase = 'completed';
    targetTime = null;
  } else if (endDate) {
    timerPhase = 'live';
    targetTime = endDate.getTime();
  } else if (startDate && currentTime >= startDate.getTime()) {
    timerPhase = 'live';
    targetTime = null;
  }

  const diff = targetTime ? Math.max(0, targetTime - currentTime) : 0;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  return (
    <div className="min-h-screen bg-slate-950 text-white pb-24 font-poppins">
      <Navbar />

      {/* Back Button */}
      <div className="max-w-6xl mx-auto px-4 pt-5 flex items-center justify-between gap-4">
        <Link to="/" className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition text-sm font-semibold">
          <ArrowLeft size={16} /> Back to Tournaments
        </Link>

        <Link
          to={`/leaderboard?tournament=${id}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-yellow-400 hover:text-yellow-300 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg transition"
        >
          <Trophy size={14} /> Full Leaderboard View
        </Link>
      </div>

      {/* HERO HEADER */}
      <div className="max-w-6xl mx-auto px-4 mt-4">
        <div className="relative rounded-3xl overflow-hidden border border-slate-800 bg-slate-900 shadow-2xl">
          <div className="relative h-64 md:h-80 w-full overflow-hidden">
            <img
              src={tournament.thumbnail || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200'}
              alt={tournament.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-transparent to-transparent" />
          </div>

          <div className="absolute inset-0 p-6 md:p-10 flex flex-col justify-end">
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                timerPhase === 'live'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : timerPhase === 'upcoming'
                  ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                  : 'bg-red-500/20 text-red-400 border border-red-500/30'
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  timerPhase === 'live' ? 'bg-emerald-400 animate-pulse' :
                  timerPhase === 'upcoming' ? 'bg-yellow-400 animate-pulse' : 'bg-red-400'
                }`} />
                {timerPhase === 'live' ? 'Live Tournament' : timerPhase === 'upcoming' ? 'Upcoming Tournament' : 'Tournament Completed'}
              </span>
              <span className="px-3 py-1 bg-blue-600/30 text-blue-300 border border-blue-500/30 rounded-full text-xs font-black uppercase tracking-wider">
                Brawl Stars
              </span>
              <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                isRanked
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                  : 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30'
              }`}>
                {isRanked ? <Swords size={12} /> : <Trophy size={12} />}
                {isRanked ? 'Ranked Mode' : 'Trophy Ladder'}
              </span>
            </div>

            <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight leading-none mb-4 drop-shadow-md">
              {tournament.name}
            </h1>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl bg-slate-950/80 backdrop-blur-md p-3.5 rounded-2xl border border-slate-800/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-yellow-500/10 text-yellow-500">
                  <Coins size={20} />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Prize Pool</p>
                  <p className="text-lg font-black text-yellow-400 font-mono">{tournament.prizePool || 5000} R7 Tokens</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
                  <Users size={20} />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Registered</p>
                  <p className="text-lg font-black text-white font-mono">{registeredTeams} / {tournament.slots || 100}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-500">
                  <Flame size={20} />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Scoring</p>
                  <p className="text-xs font-black text-purple-300 uppercase">Cumulative</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl ${
                  timerPhase === 'live' ? 'bg-emerald-500/10 text-emerald-400' :
                  timerPhase === 'upcoming' ? 'bg-yellow-500/10 text-yellow-400' :
                  'bg-slate-800 text-slate-400'
                }`}>
                  <Clock size={20} />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Status</p>
                  <p className={`text-xs font-black uppercase ${
                    timerPhase === 'live' ? 'text-emerald-400' :
                    timerPhase === 'upcoming' ? 'text-yellow-400' :
                    timerPhase === 'completed' ? 'text-red-400' : 'text-slate-300'
                  }`}>
                    {timerPhase === 'live' ? 'Live Now' :
                     timerPhase === 'upcoming' ? 'Upcoming' :
                     timerPhase === 'completed' ? 'Completed' : 'Active'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Registration / Sync Action Ribbon */}
        <div className="mt-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          {isAlreadyRegistered ? (
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
                <CheckCircle size={22} />
              </div>
              <div>
                <p className="text-sm font-bold text-white flex items-center gap-2">
                  You are entered in this tournament!
                </p>
                <p className="text-xs font-mono text-slate-400">
                  Tracking in-game tag: <strong className="text-yellow-400">{brawlStarsTag}</strong>
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="p-2.5 bg-yellow-500/10 text-yellow-400 rounded-xl border border-yellow-500/20">
                <Trophy size={22} />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Join the Competition</p>
                <p className="text-xs text-slate-400">Play Brawl Stars, earn points, and climb the leaderboard!</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {isAlreadyRegistered ? (
              <button
                onClick={handleSync}
                disabled={syncing}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white font-black text-sm rounded-xl transition shadow-lg shadow-blue-600/30"
              >
                <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Syncing...' : 'Sync My Score'}
              </button>
            ) : !user ? (
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="w-full sm:w-auto px-6 py-3 bg-[#5865F2] hover:bg-[#4752C4] text-white font-black text-sm rounded-xl transition shadow-lg shadow-indigo-500/30"
              >
                Login with Discord to Join
              </button>
            ) : !brawlStarsTag ? (
              <button
                onClick={() => setIsLinkModalOpen(true)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm rounded-xl transition shadow-lg shadow-yellow-500/30"
              >
                <Shield size={16} /> Link Player Tag to Join
              </button>
            ) : (
              <button
                onClick={handleRegister}
                disabled={isSubmitting}
                className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-black text-sm rounded-xl transition shadow-lg shadow-blue-600/30"
              >
                {isSubmitting ? 'Entering...' : 'Join Tournament (Free)'}
              </button>
            )}
          </div>
        </div>

        {errorMessage && (
          <div className="mt-3 bg-red-500/10 border border-red-500/20 text-red-300 text-xs px-4 py-2.5 rounded-xl text-center font-bold">
            {errorMessage}
          </div>
        )}

        {syncMsg && (
          <div className="mt-3 bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs px-4 py-2.5 rounded-xl text-center font-bold">
            {syncMsg}
          </div>
        )}
      </div>

      {/* LIVE COUNTDOWN TIMER */}
      <div className="max-w-6xl mx-auto px-4 mt-8">
        <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-yellow-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl mx-auto text-center">
            {timerPhase === 'upcoming' && (
              <>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-xs font-black uppercase tracking-wider mb-4 shadow-lg shadow-yellow-500/10">
                  <Clock size={14} className="animate-pulse" /> Tournament Starts In
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">Get Ready to Compete</h2>
                <p className="text-xs sm:text-sm text-slate-400 mb-6">
                  Matches will start tracking automatically once the countdown reaches zero.
                </p>
                <div className="grid grid-cols-4 gap-2 sm:gap-4">
                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-2xl p-3 sm:p-4 shadow-inner">
                    <span className="text-2xl sm:text-4xl font-black font-mono text-yellow-400">{String(days).padStart(2, '0')}</span>
                    <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400 mt-1">Days</p>
                  </div>
                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-2xl p-3 sm:p-4 shadow-inner">
                    <span className="text-2xl sm:text-4xl font-black font-mono text-yellow-400">{String(hours).padStart(2, '0')}</span>
                    <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400 mt-1">Hours</p>
                  </div>
                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-2xl p-3 sm:p-4 shadow-inner">
                    <span className="text-2xl sm:text-4xl font-black font-mono text-yellow-400">{String(minutes).padStart(2, '0')}</span>
                    <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400 mt-1">Minutes</p>
                  </div>
                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-2xl p-3 sm:p-4 shadow-inner">
                    <span className="text-2xl sm:text-4xl font-black font-mono text-yellow-400">{String(seconds).padStart(2, '0')}</span>
                    <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400 mt-1">Seconds</p>
                  </div>
                </div>
              </>
            )}

            {timerPhase === 'live' && (
              <>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-black uppercase tracking-wider mb-4 shadow-lg shadow-emerald-500/10">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  Tournament Live — Time Remaining
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">Tournament is Live!</h2>
                <p className="text-xs sm:text-sm text-slate-400 mb-6">
                  Play your Brawl Stars matches now and click <strong className="text-white">Sync My Score</strong> to add your points.
                </p>
                <div className="grid grid-cols-4 gap-2 sm:gap-4">
                  <div className="bg-slate-950/90 border border-emerald-500/30 rounded-2xl p-3 sm:p-4 shadow-inner">
                    <span className="text-2xl sm:text-4xl font-black font-mono text-emerald-400">{String(days).padStart(2, '0')}</span>
                    <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400 mt-1">Days</p>
                  </div>
                  <div className="bg-slate-950/90 border border-emerald-500/30 rounded-2xl p-3 sm:p-4 shadow-inner">
                    <span className="text-2xl sm:text-4xl font-black font-mono text-emerald-400">{String(hours).padStart(2, '0')}</span>
                    <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400 mt-1">Hours</p>
                  </div>
                  <div className="bg-slate-950/90 border border-emerald-500/30 rounded-2xl p-3 sm:p-4 shadow-inner">
                    <span className="text-2xl sm:text-4xl font-black font-mono text-emerald-400">{String(minutes).padStart(2, '0')}</span>
                    <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400 mt-1">Minutes</p>
                  </div>
                  <div className="bg-slate-950/90 border border-emerald-500/30 rounded-2xl p-3 sm:p-4 shadow-inner">
                    <span className="text-2xl sm:text-4xl font-black font-mono text-emerald-400">{String(seconds).padStart(2, '0')}</span>
                    <p className="text-[10px] sm:text-xs uppercase font-bold text-slate-400 mt-1">Seconds</p>
                  </div>
                </div>
              </>
            )}

            {timerPhase === 'completed' && (
              <div className="py-2">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-black uppercase tracking-wider mb-4 shadow-lg shadow-red-500/10">
                  <CheckCircle size={14} /> Tournament Completed
                </div>
                <h2 className="text-2xl sm:text-4xl font-black text-white mb-2">Tournament Completed</h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                  The tournament window has ended. All match results, final scores, and rankings are recorded and finalized below.
                </p>
              </div>
            )}

            {timerPhase === 'open' && (
              <div className="py-2">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-black uppercase tracking-wider mb-4">
                  <Trophy size={14} /> Open Tournament
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">Tournament In Progress</h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                  Play Brawl Stars matches and sync your scores to climb the leaderboard!
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* LEADERBOARD STANDINGS (Shared LeaderboardTable component: Podium + All Registered Players) */}
      <div className="max-w-6xl mx-auto px-4 mt-4 space-y-8">
        <LeaderboardTable
          tournamentId={id}
          tournamentCategory={tournament.category || 'trophy'}
          currentPlayerTag={brawlStarsTag}
        />

        {/* MY MATCHES SECTION (Personal Match Stream for Registered Players) */}
        {isAlreadyRegistered && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-5 bg-slate-950/70 border-b border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="font-black text-lg text-white flex items-center gap-2">
                  <Flame size={20} className="text-blue-400" /> Your Scored Matches ({myMatches.length})
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Matches played in Brawl Stars during the tournament window that contributed points to your score.
                </p>
              </div>
              <button
                onClick={handleSync}
                disabled={syncing}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white rounded-xl text-xs font-bold transition shadow-md"
              >
                <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Syncing...' : 'Sync Now'}
              </button>
            </div>

            {myMatches.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                No matches logged yet. Play games in Brawl Stars, then click "Sync Now"!
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60 max-h-96 overflow-y-auto">
                {myMatches.map((m, idx) => {
                  const isExcluded = m.isExcluded || (m.gameMode || m.mode || '').toLowerCase().includes('duel');
                  const pts = m.pointsAwarded !== undefined ? m.pointsAwarded : (m.score || 0);
                  const isRankedMatch = isRanked || Boolean(m.rankBeforeMatch || m.matchResult);

                  if (isRankedMatch) {
                    const resLabel = m.matchResult || ((m.result || '').toLowerCase() === 'victory' ? 'Win' : (m.result || '').toLowerCase() === 'defeat' ? 'Loss' : (m.result || 'Match'));
                    const isWin = resLabel.toLowerCase() === 'win' || resLabel.toLowerCase() === 'victory';
                    const isLoss = resLabel.toLowerCase() === 'loss' || resLabel.toLowerCase() === 'defeat';
                    const rankBefore = m.rankBeforeLabel || m.rankBeforeMatch || 'Ranked';

                    return (
                      <div key={m.id || idx} className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800/30 transition text-sm ${isExcluded ? 'bg-red-950/10 opacity-75' : ''}`}>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {isExcluded ? (
                              <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/30 font-bold">
                                Excluded: {m.exclusionReason || 'Not eligible'} (0 pts)
                              </span>
                            ) : (
                              <span className={`text-xs px-2.5 py-0.5 rounded font-bold border ${
                                isWin
                                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                  : isLoss
                                    ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                                    : 'bg-slate-800 text-slate-300 border-slate-700'
                              }`}>
                                {resLabel}
                              </span>
                            )}
                            <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${getRankedTierBadgeClass(rankBefore)}`}>
                              Rank Before: {rankBefore}
                            </span>
                            {m.brawlerName && (
                              <span className="font-bold text-white text-sm">
                                {m.brawlerName}
                              </span>
                            )}
                            <span className="text-xs px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 capitalize">
                              {m.gameMode || m.mode || 'Ranked'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 flex-wrap">
                            <span className="font-mono">Match Time: {m.matchTimestamp ? new Date(m.matchTimestamp).toLocaleString() : m.battleTime}</span>
                            {m.source === 'admin_manual' && (
                              <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/20">
                                Admin Recorded
                              </span>
                            )}
                            {m.note && (
                              <span className="text-slate-400 italic">{m.note}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right sm:self-center shrink-0">
                          {isExcluded ? (
                            <span className="text-base font-black font-mono text-slate-500">0 pts</span>
                          ) : (
                            <>
                              <span className={`text-lg font-black font-mono ${pts > 0 ? 'text-emerald-400' : 'text-slate-400'}`}>
                                {pts > 0 ? `+${pts}` : pts}
                              </span>
                              <span className="text-xs text-slate-500 ml-1">pts</span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  }

                  const isGain = (m.trophyChange || 0) > 0;
                  const isLoss = (m.trophyChange || 0) < 0;

                  return (
                    <div key={m.id || idx} className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800/30 transition text-sm ${isExcluded ? 'bg-red-950/10 opacity-75' : ''}`}>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-white text-base">
                            {m.brawlerName || 'Brawler'}
                          </span>
                          {m.brawlerId && (
                            <span className="text-[10px] text-slate-500 font-mono">
                              ID: {m.brawlerId}
                            </span>
                          )}
                          {m.startTrophies !== undefined && m.endTrophies !== undefined && (
                            <span className="text-xs px-2 py-0.5 rounded bg-slate-800 font-mono text-slate-300">
                              🏆 {m.startTrophies} → {m.endTrophies} ({isGain ? `+${m.trophyChange}` : m.trophyChange})
                            </span>
                          )}
                          <span className="text-xs px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 capitalize">
                            {m.gameMode || m.mode || 'Battle'}
                          </span>
                          {isExcluded ? (
                            <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/30 font-bold">
                              ❌ Excluded: {m.exclusionReason || 'Duels mode'} (0 pts)
                            </span>
                          ) : (
                            <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                              isGain ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                              isLoss ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                              'bg-slate-800 text-slate-400'
                            }`}>
                              {m.result || (isGain ? 'Gain' : isLoss ? 'Drop' : 'Draw')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 flex-wrap">
                          <span className="font-mono">Match Time: {m.battleTime}</span>
                          {m.trophyRange && !isExcluded && (
                            <span className="text-slate-500">Bracket: {m.trophyRange}</span>
                          )}
                          {m.breakdown && m.breakdown.length > 0 && !isExcluded && (
                            <span className="text-blue-400 font-mono text-[11px]">
                              {m.breakdown.map(b => `${b.trophies}🏆 × ${b.multiplier}x = ${b.points}pts`).join(' + ')}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right sm:self-center shrink-0">
                        {isExcluded ? (
                          <span className="text-base font-black font-mono text-slate-500">0 pts</span>
                        ) : (
                          <>
                            <span className={`text-lg font-black font-mono ${pts > 0 ? 'text-emerald-400' : pts < 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                              {pts > 0 ? `+${pts}` : pts}
                            </span>
                            <span className="text-xs text-slate-500 ml-1">pts</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SCORING RULES & GUIDELINES */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {isRanked ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-black flex items-center gap-2 text-purple-400">
                  <Swords size={20} /> Ranked Tournament Scoring System
                </h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                  Ranked Wins
                </span>
              </div>

              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                Points are awarded for every Ranked match won based on your Ranked tier before the match starts. Promoting to a higher rank increases points earned on subsequent wins.
              </p>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono mb-4">
                {RANKED_TIERS.map((t) => (
                  <div key={t.tier} className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between">
                    <span className={t.pointsPerWin === 0 ? 'text-slate-400' : 'text-slate-200 font-bold'}>
                      {t.tier}
                    </span>
                    <strong className={t.pointsPerWin === 0 ? 'text-slate-500' : 'text-yellow-400'}>
                      {t.pointsPerWin} pts / win
                    </strong>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-xs text-slate-400 bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
                <p className="flex items-start gap-1.5">
                  <span className="text-emerald-400 font-bold">Total Score:</span>
                  <span>Sum of points earned from all eligible Ranked match wins.</span>
                </p>
                <p className="flex items-start gap-1.5">
                  <span className="text-rose-400 font-bold">Losses:</span>
                  <span>A loss awards <strong>0 points</strong>. Points are never deducted for losses.</span>
                </p>
                <p className="flex items-start gap-1.5">
                  <span className="text-blue-400 font-bold">Eligibility & Tiebreaker:</span>
                  <span>Only Ranked matches count (Bronze wins = 0 pts). Ties break by total Ranked wins.</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-black flex items-center gap-2 text-yellow-400">
                  <Flame size={20} /> Brawl Stars Trophy Scoring System
                </h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 font-bold border border-blue-500/30">
                  Brawler Trophies
                </span>
              </div>

              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                Points are awarded based on trophies gained or lost by the specific brawler used in each match. Matches crossing bracket boundaries are calculated separately per range.
              </p>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono mb-4">
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-400">Below 800</span>
                  <strong className="text-slate-500">0 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">800–999</span>
                  <strong className="text-yellow-400">1 pt / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">1000–1199</span>
                  <strong className="text-yellow-400">1.5 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">1200–1399</span>
                  <strong className="text-yellow-400">2 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">1400–1599</span>
                  <strong className="text-yellow-400">3.5 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">1600–1799</span>
                  <strong className="text-yellow-400">5 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">1800–1999</span>
                  <strong className="text-yellow-400">8 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">2000–2199</span>
                  <strong className="text-yellow-400">14 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">2200–2399</span>
                  <strong className="text-yellow-400">20 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">2400–2599</span>
                  <strong className="text-yellow-400">28 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-slate-300">2600–2799</span>
                  <strong className="text-yellow-400">36 pts / trophy</strong>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex justify-between">
                  <span className="text-amber-400 font-bold">2800 and above</span>
                  <strong className="text-amber-400 font-bold">48 pts / trophy</strong>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-400 bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
                <p className="flex items-start gap-1.5">
                  <span className="text-rose-400 font-bold">🔻 Trophy Loss:</span>
                  <span>Fixed penalty of <strong>-1 tournament point</strong> per trophy lost regardless of bracket.</span>
                </p>
                <p className="flex items-start gap-1.5">
                  <span className="text-blue-400 font-bold">⚖️ Split Ranges:</span>
                  <span>If a match crosses brackets (e.g. 990 to 1010), points are calculated proportionally for each segment (10×1 + 10×1.5 = 25 pts).</span>
                </p>
                <p className="flex items-start gap-1.5">
                  <span className="text-red-400 font-bold">🚫 Mode Restrictions:</span>
                  <span><strong>Duels mode does NOT count.</strong> Solo/Duo Showdown, Brawl Ball, Gem Grab, Knockout, Heist, Hot Zone, Bounty qualify. Non-trophy & friendly matches are excluded.</span>
                </p>
              </div>
            </div>
          )}

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <Gift className="text-yellow-500" size={20} /> Prize Pool Distribution
                </h3>
                <span className="text-xl font-black font-mono text-yellow-400">
                  {tournament.prizePool || 5000} R7 Tokens
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-gradient-to-b from-yellow-500/20 to-slate-950 border border-yellow-500/40 rounded-xl p-3.5 text-center">
                  <span className="text-2xl">🥇</span>
                  <p className="font-black text-yellow-400 text-sm mt-1">1st Place</p>
                  <p className="text-base sm:text-lg font-black text-white font-mono mt-0.5">{Math.round((tournament.prizePool || 5000) * 0.5)} R7 Tokens</p>
                  <p className="text-[10px] text-slate-400">50%</p>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-center">
                  <span className="text-2xl">🥈</span>
                  <p className="font-black text-slate-300 text-sm mt-1">2nd Place</p>
                  <p className="text-base sm:text-lg font-black text-white font-mono mt-0.5">{Math.round((tournament.prizePool || 5000) * 0.3)} R7 Tokens</p>
                  <p className="text-[10px] text-slate-400">30%</p>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-center">
                  <span className="text-2xl">🥉</span>
                  <p className="font-black text-amber-600 text-sm mt-1">3rd Place</p>
                  <p className="text-base sm:text-lg font-black text-white font-mono mt-0.5">{Math.round((tournament.prizePool || 5000) * 0.2)} R7 Tokens</p>
                  <p className="text-[10px] text-slate-400">20%</p>
                </div>
              </div>
            </div>

            {tournament.description && (
              <div className="mt-4 pt-3 border-t border-slate-800 text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">
                <strong className="text-slate-300 block mb-1">Tournament Rules:</strong>
                {tournament.description}
              </div>
            )}
          </div>
        </div>
      </div>

      <LoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} />
      <LinkBrawlStarsModal
        isOpen={isLinkModalOpen}
        onClose={() => setIsLinkModalOpen(false)}
        user={user}
        onLinked={(data) => {
          setBrawlStarsTag(data.tag);
          setBrawlStarsName(data.name);
        }}
      />
    </div>
  );
};

export default TournamentOverview;
