import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { db } from '../firebase-config';
import { getInitialData } from '../utils/prerenderData';
import { 
  Newspaper, 
  Clock, 
  ArrowRight, 
  Search, 
  Sparkles, 
  Flame, 
  BookOpen,
  Filter
} from 'lucide-react';

const CATEGORIES = [
  'All',
  'Esports News',
  'Brawl Stars',
  'Tournament News',
  'Game Updates',
  'Guides & Tips',
  'R7 Announcements'
];

const GAMES = [
  'All Games',
  'Brawl Stars',
  'Other Games'
];

const PAGE_SIZE = 9;

export default function NewsPage() {
  const initialData = getInitialData('/news');
  const hasPreloaded = Boolean(initialData && Array.isArray(initialData.articles));

  const [articles, setArticles] = useState(hasPreloaded ? initialData.articles : []);
  const [loading, setLoading] = useState(!hasPreloaded);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedGame, setSelectedGame] = useState('All Games');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Fetch only PUBLISHED articles cleanly via API with Firestore fallback
  useEffect(() => {
    let cancelled = false;
    document.title = 'News & Articles | R7 Esports - Brawl Stars & Tournaments';

    const loadArticles = async () => {
      try {
        const res = await fetch('/api/articles/manage?action=list_published');
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && Array.isArray(data.articles)) {
            setArticles(data.articles);
            setLoading(false);
            return;
          }
        }
      } catch (apiErr) {
        console.warn('API articles fallback check:', apiErr);
      }

      try {
        const snapshot = await db.collection('articles')
          .where('status', '==', 'published')
          .get();
        const list = [];
        snapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
        list.sort((a, b) => {
          const tA = a.publishedAt?.toMillis ? a.publishedAt.toMillis() : (new Date(a.publishedAt || a.createdAt || 0).getTime());
          const tB = b.publishedAt?.toMillis ? b.publishedAt.toMillis() : (new Date(b.publishedAt || b.createdAt || 0).getTime());
          return tB - tA;
        });
        if (!cancelled) setArticles(list);
      } catch (err) {
        if (!cancelled) setArticles([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadArticles();
    return () => { cancelled = true; };
  }, []);

  // Filtered articles
  const filteredArticles = articles.filter(art => {
    // Category filter
    if (selectedCategory !== 'All' && art.category !== selectedCategory) return false;
    // Game filter
    if (selectedGame !== 'All Games' && art.game !== selectedGame) return false;
    // Search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (art.title || '').toLowerCase().includes(q);
      const matchDesc = (art.description || '').toLowerCase().includes(q);
      const matchAuthor = (art.author || '').toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchAuthor) return false;
    }
    return true;
  });

  // Featured Article: explicitly flagged as isFeatured or the most recent article
  const featuredArticle = articles.find(a => a.isFeatured) || articles[0] || null;

  // Remaining articles for card grid (exclude featured when on "All" filter to avoid duplicate hero display)
  const gridArticles = (selectedCategory === 'All' && selectedGame === 'All Games' && !searchQuery && featuredArticle)
    ? filteredArticles.filter(a => a.id !== featuredArticle.id)
    : filteredArticles;

  const paginatedArticles = gridArticles.slice(0, visibleCount);
  const hasMore = visibleCount < gridArticles.length;

  const formatDate = (val) => {
    if (!val) return 'Recent';
    try {
      const d = val.toDate ? val.toDate() : new Date(val);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    } catch {
      return 'Recent';
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white font-poppins flex flex-col selection:bg-yellow-500 selection:text-black">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 w-full space-y-12">
        {/* ========================================================================= */}
        {/* HEADER HERO BANNER */}
        {/* ========================================================================= */}
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 border border-slate-800 p-8 sm:p-12 shadow-2xl text-center sm:text-left flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-xs font-black uppercase tracking-wider shadow-sm">
              <Flame size={14} className="text-yellow-400" />
              <span>Official Esports Hub</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              R7 Esports <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-amber-500">News & Articles</span>
            </h1>
            <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
              Stay ahead with breaking tournament updates, competitive meta analysis, Brawl Stars patch guides, and R7 official announcements.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 text-center min-w-[120px] shadow-lg">
              <p className="text-2xl font-black text-yellow-400 font-mono">{articles.length}</p>
              <p className="text-[11px] text-slate-400 uppercase font-bold tracking-wider mt-0.5">Published Stories</p>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 text-center min-w-[120px] shadow-lg">
              <p className="text-2xl font-black text-emerald-400 font-mono">100%</p>
              <p className="text-[11px] text-slate-400 uppercase font-bold tracking-wider mt-0.5">Competitive</p>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* FEATURED STORY (HERO CARD) */}
        {/* ========================================================================= */}
        {!loading && featuredArticle && selectedCategory === 'All' && selectedGame === 'All Games' && !searchQuery && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-yellow-400" />
              <h2 className="text-lg font-black uppercase tracking-wider text-white">Featured Story</h2>
            </div>

            <div className="group relative rounded-3xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all duration-300 shadow-2xl grid grid-cols-1 lg:grid-cols-12">
              {/* Cover Image */}
              <div className="lg:col-span-7 relative overflow-hidden aspect-[16/10] sm:aspect-video lg:aspect-auto">
                {featuredArticle.coverImage ? (
                  <img
                    src={featuredArticle.coverImage}
                    alt={featuredArticle.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full min-h-[320px] bg-gradient-to-br from-indigo-950 to-slate-950 flex items-center justify-center">
                    <Newspaper size={64} className="text-slate-700" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent lg:hidden" />
              </div>

              {/* Story Content */}
              <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs px-3 py-1 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold uppercase tracking-wider">
                      {featuredArticle.game || 'All Games'}
                    </span>
                    <span className="text-xs px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 font-bold">
                      {featuredArticle.category || 'Featured'}
                    </span>
                    <span className="text-xs font-mono text-slate-400 flex items-center gap-1 ml-auto">
                      <Clock size={12} /> {featuredArticle.readingTime || 3} min read
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-black text-white group-hover:text-yellow-400 transition-colors leading-tight">
                    <Link to={`/news/${featuredArticle.slug}`}>
                      {featuredArticle.title}
                    </Link>
                  </h3>

                  {featuredArticle.description && (
                    <p className="text-slate-300 text-sm sm:text-base leading-relaxed line-clamp-3">
                      {featuredArticle.description}
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-yellow-500 to-amber-600 flex items-center justify-center font-black text-xs text-black">
                      R7
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white leading-none">{featuredArticle.author || 'R7 Esports'}</p>
                      <p className="text-[11px] font-mono text-slate-500 mt-1">{formatDate(featuredArticle.publishedAt)}</p>
                    </div>
                  </div>

                  <Link
                    to={`/news/${featuredArticle.slug}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-black font-black text-xs tracking-wider uppercase transition-all shadow-lg shadow-yellow-500/20 group/btn"
                  >
                    <span>Read Article</span>
                    <ArrowRight size={14} className="transition-transform group-hover/btn:translate-x-1" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* SEARCH & FILTERS BAR */}
        {/* ========================================================================= */}
        <div className="space-y-4 pt-4 border-t border-slate-900">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles by title, topic, or keyword..."
                className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-11 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-yellow-500 shadow-md"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs bg-slate-800 px-2 py-0.5 rounded"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Game Selector Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5 shrink-0">
                <Filter size={14} className="text-yellow-400" /> Game:
              </span>
              <select
                value={selectedGame}
                onChange={(e) => { setSelectedGame(e.target.value); setVisibleCount(PAGE_SIZE); }}
                className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 shadow-md"
              >
                {GAMES.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {CATEGORIES.map(cat => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => { setSelectedCategory(cat); setVisibleCount(PAGE_SIZE); }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 ${
                    active
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {cat === 'All' && <BookOpen size={13} />}
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* LATEST STORIES (GRID VIEW) */}
        {/* ========================================================================= */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <Newspaper size={22} className="text-yellow-400" />
              <span>{selectedCategory === 'All' ? 'Latest Stories' : `${selectedCategory}`}</span>
              <span className="text-xs bg-slate-900 border border-slate-800 text-slate-400 px-2.5 py-0.5 rounded-full font-bold ml-2">
                {gridArticles.length}
              </span>
            </h2>
          </div>

          {loading ? (
            <div className="py-24 text-center text-slate-500">
              <div className="w-10 h-10 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm font-medium">Fetching the latest esports stories...</p>
            </div>
          ) : gridArticles.length === 0 ? (
            <div className="py-20 text-center bg-slate-900/60 border border-dashed border-slate-800 rounded-3xl p-8 space-y-4">
              <Newspaper size={44} className="mx-auto text-slate-700" />
              <h3 className="text-lg font-bold text-slate-300">No articles found</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                No published articles match your current category, game, or search filter.
              </p>
              {(selectedCategory !== 'All' || selectedGame !== 'All Games' || searchQuery) && (
                <button
                  onClick={() => { setSelectedCategory('All'); setSelectedGame('All Games'); setSearchQuery(''); }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-yellow-400 rounded-xl text-xs font-bold transition"
                >
                  Reset all filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedArticles.map(art => (
                <article
                  key={art.id}
                  className="group rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700/80 transition-all duration-300 overflow-hidden flex flex-col shadow-xl hover:-translate-y-1 hover:shadow-2xl"
                >
                  {/* Thumbnail */}
                  <Link to={`/news/${art.slug}`} className="block relative aspect-video overflow-hidden bg-slate-950">
                    {art.coverImage ? (
                      <img
                        src={art.coverImage}
                        alt={art.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-700">
                        <Newspaper size={40} />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-blue-600/90 text-white backdrop-blur-sm shadow">
                        {art.game || 'All Games'}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-900/90 text-yellow-400 backdrop-blur-sm border border-slate-800 shadow">
                        {art.category || 'Esports'}
                      </span>
                    </div>
                  </Link>

                  {/* Body */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h3 className="font-bold text-lg text-white group-hover:text-yellow-400 transition-colors line-clamp-2 leading-snug">
                        <Link to={`/news/${art.slug}`}>
                          {art.title}
                        </Link>
                      </h3>
                      {art.description && (
                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                          {art.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-300 font-semibold truncate max-w-[100px]">{art.author || 'R7 Esports'}</span>
                        <span className="text-slate-600">•</span>
                        <span className="font-mono text-[11px]">{formatDate(art.publishedAt)}</span>
                      </div>

                      <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                        <Clock size={11} /> {art.readingTime || 3}m
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Load More Pagination */}
          {hasMore && (
            <div className="text-center pt-6">
              <button
                onClick={() => setVisibleCount(prev => prev + PAGE_SIZE)}
                className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl border border-slate-800 hover:border-yellow-500/40 transition shadow-lg inline-flex items-center gap-2"
              >
                <span>Load More Stories</span>
                <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded-full text-yellow-400 font-mono">
                  +{gridArticles.length - visibleCount} remaining
                </span>
              </button>
            </div>
          )}
        </section>
      </main>

      <footer className="mt-auto">
        {/* Simple inline footer or shared Footer component */}
      </footer>
    </div>
  );
}
