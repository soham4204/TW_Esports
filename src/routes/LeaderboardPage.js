import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import LeaderboardTable from '../components/LeaderboardTable';
import LinkBrawlStarsModal from '../components/LinkBrawlStarsModal';
import { db, auth } from '../firebase-config';
import { Trophy, Shield, ArrowLeft, ExternalLink } from 'lucide-react';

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
  return 'live';
}

export default function LeaderboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQueryId = searchParams.get('tournament');

  const [tournaments, setTournaments] = useState([]);
  const [selectedTournament, setSelectedTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [brawlStarsTag, setBrawlStarsTag] = useState('');
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);

  useEffect(() => {
    document.title = 'Live Tournament Leaderboards | R7 Esports';

    const unsubscribeAuth = auth.onAuthStateChanged(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userDoc = await db.collection('users').doc(currentUser.uid).get();
          if (userDoc.exists && userDoc.data().brawlStarsTag) {
            setBrawlStarsTag(userDoc.data().brawlStarsTag);
          }
        } catch (e) {
          console.error(e);
        }
      } else {
        setBrawlStarsTag('');
      }
    });

    const unsubscribeTourneys = db.collection('tournaments').onSnapshot((snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const phaseOrder = { live: 0, upcoming: 1, completed: 2 };
      docs.sort((a, b) => {
        const pDiff = (phaseOrder[getTournamentPhase(a)] ?? 3) - (phaseOrder[getTournamentPhase(b)] ?? 3);
        if (pDiff !== 0) return pDiff;
        const startA = parseDate(a.startsAt)?.getTime() || 0;
        const startB = parseDate(b.startsAt)?.getTime() || 0;
        return startB - startA;
      });

      setTournaments(docs);
      setSelectedTournament((prev) => {
        if (prev) {
          const refreshed = docs.find((d) => d.id === prev.id);
          if (refreshed) return refreshed;
        }
        if (initialQueryId) {
          const matched = docs.find((d) => d.id === initialQueryId);
          if (matched) return matched;
        }
        return docs[0] || null;
      });
      setLoading(false);
    }, (err) => {
      console.error(err);
      setLoading(false);
    });

    return () => {
      unsubscribeAuth();
      unsubscribeTourneys();
    };
  }, [initialQueryId]);

  const handleSelectTournament = (t) => {
    setSelectedTournament(t);
    setSearchParams({ tournament: t.id }, { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white pb-20 flex-1">
      <Navbar />

      <div className="max-w-6xl mx-auto px-4 mt-6">
        {/* Clean Back & Quick Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft size={16} /> Back to Tournaments
          </Link>

          {selectedTournament && (
            <Link
              to={`/tournament/${selectedTournament.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-blue-400 transition"
            >
              View Tournament Details <ExternalLink size={14} />
            </Link>
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-white flex items-center gap-3">
              <Trophy className="text-yellow-500" size={34} /> Live Tournament Leaderboards
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Real-time standings for Brawl Stars Trophy & Ranked Tournaments
            </p>
          </div>

          <div className="flex items-center gap-3">
            {brawlStarsTag ? (
              <div className="bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl flex items-center gap-2">
                <span className="text-xs text-slate-400">Your Tag:</span>
                <span className="font-mono text-yellow-400 font-bold text-sm">{brawlStarsTag}</span>
                <button
                  onClick={() => setIsLinkModalOpen(true)}
                  className="text-[11px] text-blue-400 hover:underline ml-2"
                >
                  Change
                </button>
              </div>
            ) : user ? (
              <button
                onClick={() => setIsLinkModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-sm rounded-xl transition shadow-lg shadow-yellow-500/20"
              >
                <Shield size={16} /> Link Player Tag
              </button>
            ) : null}
          </div>
        </div>

        {/* Tournament Selector Tabs */}
        {tournaments.length > 0 && (
          <div className="flex items-center gap-2.5 mt-6 overflow-x-auto pb-2 no-scrollbar">
            {tournaments.map((t) => {
              const phase = getTournamentPhase(t);
              const startD = parseDate(t.startsAt);
              const dateLabel = startD ? startD.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
              const isSelected = selectedTournament?.id === t.id;

              return (
                <button
                  key={t.id}
                  onClick={() => handleSelectTournament(t)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition whitespace-nowrap border ${
                    isSelected
                      ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/30'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${
                    phase === 'live' ? 'bg-emerald-400 animate-pulse' :
                    phase === 'upcoming' ? 'bg-yellow-400' : 'bg-slate-500'
                  }`} />
                  <span>{t.name || 'Tournament'}</span>
                  {dateLabel && (
                    <span className={`text-[11px] font-mono ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                      ({dateLabel})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="p-16 text-center text-slate-500">Loading tournaments...</div>
        ) : selectedTournament ? (
          <div className="mt-4">
            <LeaderboardTable
              tournamentId={selectedTournament.id}
              tournamentCategory={selectedTournament.category || 'trophy'}
              currentPlayerTag={brawlStarsTag}
            />
          </div>
        ) : (
          <div className="p-16 text-center text-slate-500 bg-slate-900/50 rounded-2xl border border-slate-800 mt-8">
            <Trophy size={48} className="mx-auto text-slate-700 mb-4" />
            <p className="text-xl font-bold">No Active Tournaments Found</p>
            <p className="text-sm text-slate-400 mt-1">Check back soon for upcoming Brawl Stars cups!</p>
          </div>
        )}

        {/* Informational Scoring Overview (crawlable static overview without freezing live standings) */}
        <section className="mt-10 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-sm text-slate-300 space-y-3">
          <h2 className="text-base font-black text-white uppercase tracking-wide">
            How R7 Esports Tournament Leaderboards Work
          </h2>
          <p className="text-slate-400 leading-relaxed">
            Standings update automatically from verified Brawl Stars battle logs collected during each tournament&apos;s active window.
            In <strong className="text-amber-300">Trophy Ladder</strong> events, points scale with each brawler&apos;s starting trophy bracket, while{' '}
            <strong className="text-purple-300">Ranked Mode</strong> cups award tier-based points for every Ranked win from Bronze through Pro.
          </p>
        </section>
      </div>

      <LinkBrawlStarsModal
        isOpen={isLinkModalOpen}
        onClose={() => setIsLinkModalOpen(false)}
        user={user}
        onLinked={(data) => setBrawlStarsTag(data.tag)}
      />
    </div>
  );
}
