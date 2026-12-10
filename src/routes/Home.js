import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import TournamentCard from '../components/TournamentCard';
import { db } from '../firebase-config';
import { getInitialData } from '../utils/prerenderData';
import AdComponent from '../components/AdComponent';
import {
  Newspaper,
  Trophy,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  Flame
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
  return 'live';
}

const HomeComponent = () => {
  const initialData = getInitialData();
  const hasPreloadedArticles = Boolean(initialData && Array.isArray(initialData.articles));

  const [articles, setArticles] = useState(hasPreloadedArticles ? initialData.articles : []);
  const [articlesLoading, setArticlesLoading] = useState(!hasPreloadedArticles);
  const [tournaments, setTournaments] = useState([]);
  const [tournamentsLoading, setTournamentsLoading] = useState(true);
  const [tournamentFilter, setTournamentFilter] = useState('all');

  // Mobile News & Articles horizontal carousel state
  const newsTrackRef = useRef(null);
  const newsPrevBtnRef = useRef(null);
  const newsNextBtnRef = useRef(null);
  const pendingSlideRef = useRef(null);
  const settledSlideRef = useRef(0);
  const [activeSlide, setActiveSlide] = useState(0);
  const [slideAnnouncement, setSlideAnnouncement] = useState('');

  useEffect(() => {
    document.title = 'R7 Esports | Brawl Stars Tournaments, News & Leaderboards';

    // 1. Fetch published news articles for top showcase
    let cancelled = false;
    const fetchNews = async () => {
      try {
        const res = await fetch('/api/articles/manage?action=list_published');
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && Array.isArray(data.articles)) {
            setArticles(data.articles);
          }
        }
      } catch (err) {
        console.warn('Could not load homepage news:', err);
      } finally {
        if (!cancelled) setArticlesLoading(false);
      }
    };
    fetchNews();

    // 2. Real-time tournaments listener
    const unsubscribeTournaments = db.collection('tournaments').onSnapshot(
      (snapshot) => {
        const docs = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data()
        }));

        const orderWeight = { live: 0, upcoming: 1, completed: 2 };
        docs.sort((a, b) => {
          const weightDiff =
            (orderWeight[getTournamentPhase(a)] ?? 3) -
            (orderWeight[getTournamentPhase(b)] ?? 3);
          if (weightDiff !== 0) return weightDiff;
          const startA = parseDate(a.startsAt)?.getTime() || 0;
          const startB = parseDate(b.startsAt)?.getTime() || 0;
          return startB - startA;
        });

        setTournaments(docs);
        setTournamentsLoading(false);
      },
      (error) => {
        console.error('Error fetching tournaments: ', error);
        setTournamentsLoading(false);
      }
    );

    return () => {
      cancelled = true;
      unsubscribeTournaments();
    };
  }, []);

  const featuredHomeArticles = articles.slice(0, 4);
  const slideCount = featuredHomeArticles.length;
  const canLoopSlides = slideCount >= 3;

  // Keep mobile News & Articles carousel indicators synced with native scroll snap
  useEffect(() => {
    const track = newsTrackRef.current;
    if (!track || slideCount <= 1) return;

    let rafId = null;
    let debounceTimer = null;
    const supportsScrollEnd = typeof window !== 'undefined' && 'onscrollend' in window;

    const findNearestSlideIndex = () => {
      const children = Array.from(track.children);
      if (children.length === 0) return 0;
      const trackLeft = track.offsetLeft;
      const scrollLeft = track.scrollLeft;
      let nearestIdx = 0;
      let minDist = Infinity;
      children.forEach((child, idx) => {
        const dist = Math.abs((child.offsetLeft - trackLeft) - scrollLeft);
        if (dist < minDist) {
          minDist = dist;
          nearestIdx = idx;
        }
      });
      return nearestIdx;
    };

    const handleScroll = () => {
      if (pendingSlideRef.current !== null) return;
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const nearest = findNearestSlideIndex();
        setActiveSlide((prev) => (prev !== nearest ? nearest : prev));
      });
    };

    const handleSettled = () => {
      const settled = findNearestSlideIndex();
      pendingSlideRef.current = null;
      setActiveSlide(settled);
      if (settled !== settledSlideRef.current) {
        settledSlideRef.current = settled;
        setSlideAnnouncement(`Slide ${settled + 1} of ${slideCount}`);
      }
      if (!canLoopSlides && typeof document !== 'undefined') {
        if (settled === 0 && document.activeElement === newsPrevBtnRef.current) {
          newsNextBtnRef.current?.focus();
        } else if (settled === slideCount - 1 && document.activeElement === newsNextBtnRef.current) {
          newsPrevBtnRef.current?.focus();
        }
      }
    };

    const handleScrollFallback = () => {
      handleScroll();
      if (!supportsScrollEnd) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(handleSettled, 130);
      }
    };

    track.addEventListener('scroll', handleScrollFallback, { passive: true });
    if (supportsScrollEnd) {
      track.addEventListener('scrollend', handleSettled);
    }

    return () => {
      track.removeEventListener('scroll', handleScrollFallback);
      if (supportsScrollEnd) {
        track.removeEventListener('scrollend', handleSettled);
      }
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      clearTimeout(debounceTimer);
    };
  }, [slideCount, canLoopSlides]);

  const scrollToArticleSlide = (targetIdx) => {
    const track = newsTrackRef.current;
    if (!track || slideCount === 0) return;

    const normalized = canLoopSlides
      ? ((targetIdx % slideCount) + slideCount) % slideCount
      : Math.max(0, Math.min(slideCount - 1, targetIdx));

    const slideEl = track.children[normalized];
    if (!slideEl) return;

    pendingSlideRef.current = normalized;
    setActiveSlide(normalized);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    track.scrollTo({
      left: slideEl.offsetLeft - track.offsetLeft,
      behavior: prefersReducedMotion ? 'auto' : 'smooth'
    });
  };

  const filteredTournaments = tournaments.filter((t) => {
    const phase = getTournamentPhase(t);
    if (tournamentFilter === 'active') {
      return phase === 'live' || phase === 'upcoming';
    }
    if (tournamentFilter === 'completed') {
      return phase === 'completed';
    }
    return true;
  });

  const formatArticleDate = (val) => {
    const d = parseDate(val);
    if (!d) return 'Recent';
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    });
  };

  return (
    <div className="min-h-screen flex-1 flex flex-col bg-slate-950 text-white font-poppins">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-12">
        {/* ================================================================ */}
        {/* A. NEWS & ARTICLES SECTION (TOP)                                 */}
        {/* ================================================================ */}
        <section aria-labelledby="home-news-heading" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-[11px] font-black uppercase tracking-wider mb-2">
                <Sparkles size={12} /> Esports Headlines
              </div>
              <h1
                id="home-news-heading"
                className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5"
              >
                <Newspaper className="text-yellow-400" size={28} />
                News & Articles
              </h1>
            </div>

            <Link
              to="/news"
              className="inline-flex items-center gap-2 text-sm font-bold text-yellow-400 hover:text-yellow-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 px-4 py-2 rounded-xl transition self-start sm:self-auto"
            >
              View All News <ArrowRight size={16} />
            </Link>
          </div>

          {articlesLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden animate-pulse"
                >
                  <div className="h-44 bg-slate-800" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3 bg-slate-800 rounded w-1/2" />
                    <div className="h-5 bg-slate-800 rounded w-5/6" />
                  </div>
                </div>
              ))}
            </div>
          ) : featuredHomeArticles.length > 0 ? (
            <div
              role="region"
              aria-roledescription="carousel"
              aria-label="Latest News and Articles"
              className="space-y-4"
            >
              <div
                ref={newsTrackRef}
                tabIndex={0}
                role="group"
                aria-label="News and article cards"
                className="r7-carousel-track md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500 rounded-2xl"
              >
                {featuredHomeArticles.map((article, idx) => (
                  <Link
                    key={article.id || article.slug}
                    to={`/news/${article.slug}`}
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`${idx + 1} of ${featuredHomeArticles.length}: ${article.title}`}
                    className="r7-carousel-slide group bg-slate-900 border border-slate-800 hover:border-yellow-500/60 rounded-2xl overflow-hidden shadow-xl transition-all md:hover:-translate-y-1 flex flex-col"
                  >
                    {/* Thumbnail Container */}
                    <div className="relative h-44 w-full overflow-hidden bg-slate-950">
                      {article.coverImage ? (
                        <img
                          src={article.coverImage}
                          alt={article.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/60 text-slate-600">
                          <Newspaper size={40} />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />

                      <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                        {article.isFeatured && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-yellow-500 text-black">
                            <Flame size={10} /> Featured
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-600/80 backdrop-blur-sm text-white">
                          {article.category || 'Esports News'}
                        </span>
                      </div>
                    </div>

                    {/* Title & Meta Below Thumbnail */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <h2 className="text-base font-bold text-white group-hover:text-yellow-400 transition-colors line-clamp-2 leading-snug">
                          {article.title}
                        </h2>
                        {article.description && (
                          <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                            {article.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-800/80">
                        <span>{formatArticleDate(article.publishedAt || article.createdAt)}</span>
                        <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                          <Clock size={11} /> {article.readingTime || 2} min read
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Mobile Carousel Navigation & Pagination Dots */}
              {featuredHomeArticles.length > 1 && (
                <div className="flex md:hidden items-center justify-between gap-3 pt-1">
                  <button
                    ref={newsPrevBtnRef}
                    type="button"
                    onClick={() => scrollToArticleSlide(activeSlide - 1)}
                    disabled={!canLoopSlides && activeSlide === 0}
                    aria-label="Previous article slide"
                    className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:border-yellow-500/60 hover:text-yellow-400 disabled:opacity-35 disabled:pointer-events-none transition touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                  >
                    <ChevronLeft size={18} />
                  </button>

                  <nav aria-label="Choose an article slide" className="flex items-center justify-center gap-1">
                    {featuredHomeArticles.map((article, idx) => {
                      const isActive = activeSlide === idx;
                      return (
                        <button
                          key={article.id || article.slug || idx}
                          type="button"
                          onClick={() => scrollToArticleSlide(idx)}
                          aria-label={`Go to article ${idx + 1} of ${featuredHomeArticles.length}`}
                          aria-current={isActive ? 'true' : undefined}
                          className="min-w-[24px] min-h-[24px] flex items-center justify-center cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 rounded-full"
                        >
                          <span
                            className={`block h-2 rounded-full transition-all duration-300 ${
                              isActive
                                ? 'w-6 bg-yellow-400 ring-1 ring-yellow-300/60'
                                : 'w-2 bg-slate-600 hover:bg-slate-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </nav>

                  <button
                    ref={newsNextBtnRef}
                    type="button"
                    onClick={() => scrollToArticleSlide(activeSlide + 1)}
                    disabled={!canLoopSlides && activeSlide === featuredHomeArticles.length - 1}
                    aria-label="Next article slide"
                    className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:border-yellow-500/60 hover:text-yellow-400 disabled:opacity-35 disabled:pointer-events-none transition touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}

              <p className="sr-only" role="status" aria-live="polite">
                {slideAnnouncement}
              </p>
            </div>
          ) : (
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-8 text-center">
              <Newspaper size={36} className="mx-auto text-slate-600 mb-3" />
              <h2 className="text-lg font-bold text-white">No Published Articles Yet</h2>
              <p className="text-sm text-slate-400 mt-1">
                Competitive guides, patch breakdowns, and R7 Esports updates will appear here soon.
              </p>
            </div>
          )}
        </section>

        {/* ================================================================ */}
        {/* B. TOURNAMENTS SECTION (BELOW NEWS)                              */}
        {/* ================================================================ */}
        <section aria-labelledby="home-tournaments-heading" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[11px] font-black uppercase tracking-wider mb-2">
                <Trophy size={12} /> Competitive Play
              </div>
              <h2
                id="home-tournaments-heading"
                className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5"
              >
                <Trophy className="text-blue-500" size={28} />
                Tournaments
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Join active & upcoming Brawl Stars tournaments and compete on the live leaderboard.
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { key: 'all', label: 'All Tournaments' },
                { key: 'active', label: 'Active & Upcoming' },
                { key: 'completed', label: 'Completed' }
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setTournamentFilter(tab.key)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition border ${
                    tournamentFilter === tab.key
                      ? 'bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-600/20'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {tournamentsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden animate-pulse"
                >
                  <div className="h-44 bg-slate-800" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-slate-800 rounded w-2/3" />
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="h-12 bg-slate-800/80 rounded-xl" />
                      <div className="h-12 bg-slate-800/80 rounded-xl" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredTournaments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTournaments.map((tournament) => (
                <TournamentCard key={tournament.id} tournament={tournament} />
              ))}
            </div>
          ) : (
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-12 text-center">
              <Trophy size={40} className="mx-auto text-slate-600 mb-3" />
              <h3 className="text-lg font-bold text-white">No Tournaments in This View</h3>
              <p className="text-sm text-slate-400 mt-1">
                {tournamentFilter !== 'all'
                  ? 'Switch to "All Tournaments" to see completed and past events.'
                  : 'New Brawl Stars tournaments will be announced soon.'}
              </p>
            </div>
          )}
        </section>
      </main>

      {/* Ad Component */}
      <div className="bg-slate-900/80 border-t border-slate-800/80 p-4 text-center mt-8">
        <AdComponent adSlot={3058069917} />
      </div>
    </div>
  );
};

export default HomeComponent;
