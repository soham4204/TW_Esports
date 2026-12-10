import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../firebase-config';
import {
  Trophy,
  LogIn,
  ArrowRight,
  BarChart3,
  Clock,
  Coins,
  Swords,
  CheckCircle
} from 'lucide-react';

function parseDate(val) {
  if (!val) return null;
  if (typeof val.toDate === 'function') return val.toDate();
  if (val.seconds) return new Date(val.seconds * 1000);
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

function getTournamentPhase(t) {
  const now = Date.now();
  const start = parseDate(t.startsAt);
  const end = parseDate(t.endsAt);
  if (start && now < start.getTime()) return 'upcoming';
  if (end && now > end.getTime()) return 'completed';
  return 'ongoing';
}

export default function MyTournamentsPanel({ user, authChecked = true, onOpenLogin }) {
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (!authChecked) return;

    if (!user) {
      setTournaments([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchMyTournaments = async () => {
      setLoading(true);
      try {
        const registrationsSnapshot = await db
          .collection('users')
          .doc(user.uid)
          .collection('myTournaments')
          .get();

        if (registrationsSnapshot.empty) {
          if (!cancelled) {
            setTournaments([]);
            setLoading(false);
          }
          return;
        }

        const regIds = registrationsSnapshot.docs
          .map((doc) => doc.data()?.tournamentId || doc.id)
          .filter(Boolean);

        const uniqueIds = Array.from(new Set(regIds));

        const snapshots = await Promise.all(
          uniqueIds.map((tId) => db.collection('tournaments').doc(tId).get())
        );

        const list = snapshots
          .filter((snap) => snap.exists)
          .map((snap) => ({
            id: snap.id,
            ...snap.data()
          }));

        const orderWeight = { ongoing: 0, upcoming: 1, completed: 2 };
        list.sort((a, b) => {
          const wDiff =
            (orderWeight[getTournamentPhase(a)] ?? 3) -
            (orderWeight[getTournamentPhase(b)] ?? 3);
          if (wDiff !== 0) return wDiff;
          const sA = parseDate(a.startsAt)?.getTime() || 0;
          const sB = parseDate(b.startsAt)?.getTime() || 0;
          return sB - sA;
        });

        if (!cancelled) {
          setTournaments(list);
        }
      } catch (error) {
        console.error('Error fetching registered tournaments:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchMyTournaments();
    return () => {
      cancelled = true;
    };
  }, [user, authChecked]);

  if (!authChecked || loading) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
        <div className="animate-spin h-10 w-10 border-t-2 border-blue-500 rounded-full mx-auto mb-4" />
        <p className="text-slate-400 text-sm font-medium">Loading your registered tournaments...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 sm:p-12 text-center shadow-xl">
        <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center mx-auto mb-4 text-indigo-400">
          <LogIn size={30} />
        </div>
        <h3 className="text-xl font-black text-white mb-2">Login Required</h3>
        <p className="text-slate-400 text-sm max-w-md mx-auto mb-6">
          Sign in with your Discord account to view tournaments you have registered for and jump straight to live standings.
        </p>
        <button
          onClick={onOpenLogin}
          className="bg-[#5865F2] hover:bg-[#4752C4] text-white px-7 py-3 rounded-xl font-bold text-sm transition shadow-lg shadow-indigo-500/25"
        >
          Login with Discord
        </button>
      </div>
    );
  }

  const ongoingCount = tournaments.filter((t) => getTournamentPhase(t) === 'ongoing').length;
  const upcomingCount = tournaments.filter((t) => getTournamentPhase(t) === 'upcoming').length;
  const completedCount = tournaments.filter((t) => getTournamentPhase(t) === 'completed').length;

  const filtered = tournaments.filter((t) => {
    if (statusFilter === 'all') return true;
    return getTournamentPhase(t) === statusFilter;
  });

  const formatDate = (val) => {
    const d = parseDate(val);
    if (!d) return null;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
      {/* Header + Status Filters */}
      <div className="p-5 sm:p-6 bg-slate-950/60 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Trophy className="text-yellow-400" size={22} /> My Joined Tournaments ({tournaments.length})
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Track your ongoing, upcoming, and completed R7 Esports tournaments.
          </p>
        </div>

        {tournaments.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { key: 'all', label: `All (${tournaments.length})` },
              { key: 'ongoing', label: `Ongoing (${ongoingCount})` },
              { key: 'upcoming', label: `Upcoming (${upcomingCount})` },
              { key: 'completed', label: `Completed (${completedCount})` }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                  statusFilter === tab.key
                    ? 'bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-600/20'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tournament Cards List or Empty State */}
      <div className="p-5 sm:p-6">
        {tournaments.length === 0 ? (
          <div className="text-center py-12 px-4 bg-slate-950/50 rounded-2xl border border-slate-800/80">
            <Trophy className="h-12 w-12 mx-auto text-slate-600 mb-3" />
            <h3 className="text-lg font-black text-white mb-1">No Registered Tournaments Yet</h3>
            <p className="text-slate-400 text-sm max-w-md mx-auto mb-6">
              You haven&apos;t registered for any tournaments yet. Browse active events on the homepage to join your first competition!
            </p>
            <Link
              to="/home"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-black transition shadow-lg shadow-blue-600/25"
            >
              Browse Tournaments <ArrowRight size={16} />
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-10 bg-slate-950/40 rounded-xl border border-slate-800/80 text-slate-400 text-sm">
            No {statusFilter} tournaments found in your registrations.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map((t) => {
              const phase = getTournamentPhase(t);
              const isRanked = t.category === 'ranked';
              const startLabel = formatDate(t.startsAt);

              return (
                <div
                  key={t.id}
                  className="bg-slate-950/70 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col justify-between shadow-lg transition"
                >
                  <div>
                    {/* Banner */}
                    <div className="relative h-36 bg-slate-900 overflow-hidden">
                      <img
                        src={
                          t.thumbnail ||
                          'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800'
                        }
                        alt={t.name || 'Tournament'}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

                      <div className="absolute top-3 left-3 flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider backdrop-blur-md ${
                            phase === 'ongoing'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : phase === 'upcoming'
                              ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                              : 'bg-slate-900/80 text-slate-300 border border-slate-700'
                          }`}
                        >
                          {phase === 'ongoing' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                          {phase === 'upcoming' && <Clock size={11} />}
                          {phase === 'completed' && <CheckCircle size={11} />}
                          {phase === 'ongoing' ? 'Ongoing' : phase === 'upcoming' ? 'Upcoming' : 'Completed'}
                        </span>
                      </div>

                      <div className="absolute bottom-3 left-4 right-4">
                        <h3 className="text-lg font-black text-white truncate">
                          {t.name || t.id}
                        </h3>
                      </div>
                    </div>

                    {/* Tournament Details */}
                    <div className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-600/20 text-blue-300 border border-blue-500/30 font-bold uppercase">
                          {t.type || 'Solo'} Mode
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold uppercase ${
                            isRanked
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {isRanked ? <Swords size={11} /> : <Trophy size={11} />}
                          {isRanked ? 'Ranked' : 'Trophy Ladder'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 font-mono font-bold">
                          <Coins size={11} /> {t.prizePool || 5000} R7 Tokens
                        </span>
                      </div>

                      {startLabel && (
                        <p className="text-xs text-slate-400 flex items-center gap-1.5">
                          <Clock size={13} className="text-slate-500" /> Start Date: {startLabel}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Direct Actions */}
                  <div className="px-4 pb-4 pt-2 flex flex-wrap gap-2">
                    <Link
                      to={`/tournament/${t.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition shadow-md shadow-blue-600/20"
                    >
                      View Tournament <ArrowRight size={14} />
                    </Link>
                    <Link
                      to={`/leaderboard?tournament=${t.id}`}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-yellow-400 text-xs font-bold transition"
                    >
                      <BarChart3 size={14} /> Leaderboard
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
