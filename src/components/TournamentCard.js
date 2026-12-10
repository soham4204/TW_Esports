import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../firebase-config';
import { Users, ChevronRight, Trophy, Clock, Coins, Swords } from 'lucide-react';

function parseDate(val) {
  if (!val) return null;
  if (typeof val.toDate === 'function') return val.toDate();
  if (val.seconds) return new Date(val.seconds * 1000);
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

const TournamentCard = ({ tournament }) => {
  const [registeredCount, setRegisteredCount] = useState(0);

  useEffect(() => {
    if (!tournament?.id) return;
    const unsub = db
      .collection('tournaments')
      .doc(tournament.id)
      .collection('teams')
      .onSnapshot(
        (snap) => setRegisteredCount(snap.size),
        () => {}
      );
    return () => unsub();
  }, [tournament?.id]);

  const now = Date.now();
  const startDate = parseDate(tournament.startsAt);
  const endDate = parseDate(tournament.endsAt);

  let phase = 'live';
  if (startDate && now < startDate.getTime()) {
    phase = 'upcoming';
  } else if (endDate && now > endDate.getTime()) {
    phase = 'completed';
  }

  const totalSlots = Number(tournament.slots) || 100;
  const availableSlots = Math.max(0, totalSlots - registeredCount);
  const isFull = availableSlots === 0 && phase !== 'completed';
  const isRanked = tournament.category === 'ranked';

  const statusText =
    phase === 'completed'
      ? 'Completed'
      : isFull
      ? 'Slots Full'
      : 'Registration Open';

  return (
    <Link
      to={`/tournament/${tournament.id}`}
      className="w-full h-full flex flex-col bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-xl hover:border-blue-500/70 transition-all hover:-translate-y-1 hover:shadow-blue-500/15 group"
    >
      {/* Thumbnail Banner */}
      <div className="relative h-44 w-full overflow-hidden bg-slate-950">
        <img
          src={
            tournament.thumbnail ||
            'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800'
          }
          alt={tournament.name || 'Tournament'}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider backdrop-blur-md ${
              phase === 'live'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : phase === 'upcoming'
                ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                : 'bg-slate-900/80 text-slate-300 border border-slate-700'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                phase === 'live'
                  ? 'bg-emerald-400 animate-pulse'
                  : phase === 'upcoming'
                  ? 'bg-yellow-400 animate-pulse'
                  : 'bg-slate-400'
              }`}
            />
            {phase === 'live' ? 'Active Now' : phase === 'upcoming' ? 'Upcoming' : 'Completed'}
          </span>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase backdrop-blur-md ${
              isRanked
                ? 'bg-purple-600/30 text-purple-200 border border-purple-500/40'
                : 'bg-blue-600/30 text-blue-200 border border-blue-500/40'
            }`}
          >
            {isRanked ? <Swords size={11} /> : <Trophy size={11} />}
            {isRanked ? 'Ranked' : 'Trophy Ladder'}
          </span>
        </div>

        {/* Title Overlay at bottom of thumbnail */}
        <div className="absolute bottom-3 left-4 right-4">
          <h3 className="text-lg font-black text-white leading-snug line-clamp-1 group-hover:text-blue-400 transition-colors">
            {tournament.name || 'Brawl Stars Cup'}
          </h3>
          <p className="text-xs text-blue-300 font-semibold uppercase tracking-wider mt-0.5">
            {tournament.type || 'Solo'} Mode • Brawl Stars
          </p>
        </div>
      </div>

      {/* Info & Registration Status */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-2.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">
              Available Slots
            </span>
            <div className="flex items-center gap-1.5 mt-1 text-slate-200 font-bold font-mono">
              <Users size={13} className="text-blue-400 shrink-0" />
              <span>
                {availableSlots} / {totalSlots}
              </span>
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-2.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold block">
              Prize Pool
            </span>
            <div className="flex items-center gap-1.5 mt-1 text-yellow-400 font-black font-mono">
              <Coins size={13} className="shrink-0" />
              <span>{tournament.prizePool || 5000} R7 Tokens</span>
            </div>
          </div>
        </div>

        {/* Status & CTA Row */}
        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Clock
              size={13}
              className={
                phase === 'completed'
                  ? 'text-slate-500'
                  : isFull
                  ? 'text-rose-400'
                  : 'text-emerald-400'
              }
            />
            <span
              className={
                phase === 'completed'
                  ? 'text-slate-400'
                  : isFull
                  ? 'text-rose-400'
                  : 'text-emerald-400'
              }
            >
              {statusText}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-black bg-blue-600 group-hover:bg-blue-500 text-white transition shadow-md shadow-blue-600/20">
            {phase === 'completed' ? 'View Results' : 'View / Join'}
            <ChevronRight size={14} />
          </span>
        </div>
      </div>
    </Link>
  );
};

export default TournamentCard;
