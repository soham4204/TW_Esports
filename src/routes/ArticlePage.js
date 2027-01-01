import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { db, auth } from '../firebase-config';
import ArticleRenderer from '../components/ArticleRenderer';
import { getInitialData } from '../utils/prerenderData';
import { resolveArticleSeoTitle, resolveArticleSeoDescription } from '../utils/articleSeo';
import { 
  ArrowLeft, 
  Clock, 
  Share2, 
  Copy, 
  Check, 
  Newspaper, 
  Flame, 
  ChevronRight,
  Sparkles
} from 'lucide-react';

export default function ArticlePage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const initialData = getInitialData(slug ? `/news/${slug}` : null);
  const hasPreloaded = Boolean(initialData && initialData.article && initialData.article.slug === slug);

  const [article, setArticle] = useState(hasPreloaded ? initialData.article : null);
  const [relatedArticles, setRelatedArticles] = useState(hasPreloaded && Array.isArray(initialData.related) ? initialData.related : []);
  const [loading, setLoading] = useState(!hasPreloaded);
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedDiscord, setCopiedDiscord] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (!slug) {
      setError('Article not found');
      setLoading(false);
      return;
    }

    // Query article by slug via API with Firestore fallback
    const fetchArticle = async () => {
      try {
        if (!hasPreloaded) {
          setLoading(true);
        }
        setError('');

        let adminToken = sessionStorage.getItem('r7_admin_token') || '';
        if (!adminToken && auth.currentUser) {
          try {
            adminToken = await auth.currentUser.getIdToken();
          } catch (e) {}
        }
        const headers = adminToken ? { Authorization: `Bearer ${adminToken}` } : {};
        const apiRes = await fetch(`/api/articles/manage?action=get_by_slug&slug=${encodeURIComponent(slug)}`, { headers });

        if (apiRes.ok) {
          const data = await apiRes.json();
          setArticle(data);
          setRelatedArticles(Array.isArray(data.related) ? data.related : []);
          setLoading(false);
          return;
        }

        if (apiRes.status === 404) {
          setError('Article not found');
          setLoading(false);
          return;
        }

        const snap = await db.collection('articles')
          .where('slug', '==', slug)
          .get();

        if (snap.empty) {
          setError('Article not found');
          setLoading(false);
          return;
        }

        const docData = snap.docs[0].data();
        const articleId = snap.docs[0].id;

        if (docData.status !== 'published' && !adminToken) {
          setError('Article not found');
          setLoading(false);
          return;
        }

        const art = { id: articleId, ...docData };
        setArticle(art);

        try {
          const relatedSnap = await db.collection('articles')
            .where('status', '==', 'published')
            .where('category', '==', art.category || 'Esports News')
            .limit(4)
            .get();

          const relatedList = [];
          relatedSnap.forEach(d => {
            if (d.id !== articleId && d.data().slug !== slug) {
              relatedList.push({ id: d.id, ...d.data() });
            }
          });
          setRelatedArticles(relatedList.slice(0, 3));
        } catch (rErr) {
          console.warn('Could not fetch related articles:', rErr);
        }

        setLoading(false);
      } catch (err) {
        console.error('Failed to load article:', err);
        if (!hasPreloaded) {
          setError('Article not found');
        }
        setLoading(false);
      }
    };

    fetchArticle();
  }, [slug, hasPreloaded]);

  // Dynamic SEO Metadata Injection
  useEffect(() => {
    if (error || (!loading && !article)) {
      document.title = 'Article Not Found | R7 Esports';
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.remove();
      let robotsMeta = document.querySelector('meta[name="robots"]');
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta');
        robotsMeta.setAttribute('name', 'robots');
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.setAttribute('content', 'noindex, nofollow');
      return;
    }
    if (!article) return;

    const existingRobots = document.querySelector('meta[name="robots"]');
    if (existingRobots && existingRobots.getAttribute('content')?.includes('noindex')) {
      existingRobots.remove();
    }

    const pageTitle = resolveArticleSeoTitle(article);
    document.title = pageTitle;

    const currentUrl = `https://r7esports.in/news/${article.slug}`;
    const desc = resolveArticleSeoDescription(article);
    const imgUrl = article.coverImage || 'https://r7esports.in/favicon.ico';

    // Helper: update or create meta tag
    const setMeta = (nameAttr, nameVal, contentVal) => {
      let el = document.querySelector(`meta[${nameAttr}="${nameVal}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(nameAttr, nameVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', contentVal);
    };

    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', pageTitle);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', currentUrl);
    setMeta('property', 'og:image', imgUrl);
    setMeta('property', 'og:type', 'article');
    setMeta('property', 'og:site_name', 'R7 Esports');
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', pageTitle);
    setMeta('name', 'twitter:description', desc);
    setMeta('name', 'twitter:image', imgUrl);

    // Canonical link
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', currentUrl);

    // JSON-LD Structured Data
    const pubDate = article.publishedAt
      ? (article.publishedAt.toDate ? article.publishedAt.toDate().toISOString() : new Date(article.publishedAt).toISOString())
      : new Date().toISOString();

    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      'headline': article.title,
      'description': desc,
      'image': [imgUrl],
      'datePublished': pubDate,
      'dateModified': article.updatedAt ? (article.updatedAt.toDate ? article.updatedAt.toDate().toISOString() : pubDate) : pubDate,
      'author': [{
        '@type': 'Organization',
        'name': article.author || 'R7 Esports',
        'url': 'https://r7esports.in'
      }],
      'publisher': {
        '@type': 'Organization',
        'name': 'R7 Esports',
        'logo': {
          '@type': 'ImageObject',
          'url': 'https://r7esports.in/favicon.ico'
        }
      },
      'mainEntityOfPage': {
        '@type': 'WebPage',
        '@id': currentUrl
      }
    };

    let scriptTag = document.getElementById('article-json-ld');
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = 'article-json-ld';
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }
    scriptTag.text = JSON.stringify(jsonLd);

    return () => {
      // Clean up script on unmount
      const existing = document.getElementById('article-json-ld');
      if (existing) existing.remove();
    };
  }, [article, error, loading]);

  const formatDate = (val) => {
    if (!val) return 'Recent';
    try {
      const d = val.toDate ? val.toDate() : new Date(val);
      return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    } catch {
      return 'Recent';
    }
  };

  const getArticleUrl = () => {
    if (typeof window !== 'undefined') {
      return window.location.href;
    }
    return `https://r7esports.in/news/${slug}`;
  };

  // Social Sharing Handlers
  const handleCopyLink = () => {
    navigator.clipboard.writeText(getArticleUrl());
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 3000);
  };

  const handleCopyDiscord = () => {
    const text = `**${article?.title}**\n${getArticleUrl()}`;
    navigator.clipboard.writeText(text);
    setCopiedDiscord(true);
    setTimeout(() => setCopiedDiscord(false), 3000);
  };

  const shareToTwitter = () => {
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(article?.title || 'R7 Esports News')}&url=${encodeURIComponent(getArticleUrl())}&via=R7Esports`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const shareToWhatsApp = () => {
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(`${article?.title}\n\n${getArticleUrl()}`)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const shareToFacebook = () => {
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(getArticleUrl())}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white font-poppins flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-8">
          <div className="text-center space-y-3">
            <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-slate-400 font-medium">Loading story...</p>
          </div>
        </main>
      </div>
    );
  }

  // Error / 404 State
  if (error || !article) {
    return (
      <div className="min-h-screen bg-slate-950 text-white font-poppins flex flex-col">
        <Navbar />
        <main className="flex-1 max-w-xl mx-auto px-4 py-24 text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-600">
            <Newspaper size={40} />
          </div>
          <h1 className="text-3xl font-black text-white">Article Not Found</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            The story you are looking for does not exist, has been removed, or is currently unpublished.
          </p>
          <div className="pt-2">
            <Link
              to="/news"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-black font-black text-xs uppercase tracking-wider transition shadow-lg shadow-yellow-500/20"
            >
              <ArrowLeft size={14} /> Back to News Hub
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white font-poppins flex flex-col selection:bg-yellow-500 selection:text-black">
      <Navbar />

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 w-full space-y-8">
        {/* ========================================================================= */}
        {/* BREADCRUMB & BACK BUTTON */}
        {/* ========================================================================= */}
        <div className="flex items-center justify-between gap-4">
          <button
            onClick={() => navigate('/news')}
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition group bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl"
          >
            <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-1" />
            <span>All Articles</span>
          </button>

          <nav className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            <Link to="/" className="hover:text-slate-300">Home</Link>
            <ChevronRight size={12} />
            <Link to="/news" className="hover:text-slate-300">News</Link>
            <ChevronRight size={12} />
            <span className="text-yellow-400 font-bold truncate max-w-[150px]">{article.category || 'Article'}</span>
          </nav>
        </div>

        {/* ========================================================================= */}
        {/* ARTICLE HEADER & METADATA */}
        {/* ========================================================================= */}
        <header className="space-y-5">
          {/* Category & Game Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs px-3.5 py-1 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 font-black uppercase tracking-wider shadow">
              {article.game || 'All Games'}
            </span>
            <span className="text-xs px-3.5 py-1 rounded-full bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 font-bold shadow">
              {article.category || 'Esports'}
            </span>
            {article.isFeatured && (
              <span className="text-xs px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold flex items-center gap-1">
                <Sparkles size={12} /> Featured Story
              </span>
            )}
          </div>

          {/* Headline H1 */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
            {article.title}
          </h1>

          {/* Short Introduction Lead */}
          {article.description && (
            <p className="text-lg sm:text-xl text-slate-300 leading-relaxed font-medium border-l-4 border-yellow-500 pl-4 py-1">
              {article.description}
            </p>
          )}

          {/* Author Ribbon & Social Sharing Trigger */}
          <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-yellow-500 to-amber-600 flex items-center justify-center font-black text-sm text-black shadow-lg">
                R7
              </div>
              <div>
                <p className="text-sm font-bold text-white leading-none">{article.author || 'R7 Esports'}</p>
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono mt-1.5">
                  <span>{formatDate(article.publishedAt)}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-slate-300">
                    <Clock size={12} /> {article.readingTime || 3} min read
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Share Buttons Bar */}
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1.5 rounded-2xl">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 hidden md:inline">
                Share:
              </span>
              <button
                onClick={shareToTwitter}
                className="p-2 hover:bg-slate-800 text-slate-300 hover:text-blue-400 rounded-xl transition"
                title="Share on X (Twitter)"
              >
                <span className="font-bold text-xs">𝕏</span>
              </button>
              <button
                onClick={shareToWhatsApp}
                className="p-2 hover:bg-slate-800 text-slate-300 hover:text-emerald-400 rounded-xl transition text-xs font-bold"
                title="Share on WhatsApp"
              >
                WA
              </button>
              <button
                onClick={shareToFacebook}
                className="p-2 hover:bg-slate-800 text-slate-300 hover:text-blue-500 rounded-xl transition text-xs font-bold"
                title="Share on Facebook"
              >
                FB
              </button>
              <button
                onClick={handleCopyDiscord}
                className="p-2 hover:bg-slate-800 text-slate-300 hover:text-indigo-400 rounded-xl transition text-xs font-bold"
                title="Copy Discord Formatted Link"
              >
                {copiedDiscord ? <Check size={14} className="text-emerald-400" /> : 'DC'}
              </button>
              <button
                onClick={handleCopyLink}
                className="p-2 hover:bg-slate-800 text-slate-300 hover:text-yellow-400 rounded-xl transition"
                title="Copy Direct Link"
              >
                {copiedLink ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              </button>
            </div>
          </div>
        </header>

        {/* ========================================================================= */}
        {/* LARGE COVER IMAGE */}
        {/* ========================================================================= */}
        {article.coverImage && (
          <div className="rounded-3xl overflow-hidden border border-slate-800 shadow-2xl relative aspect-[16/9] bg-slate-950">
            <img
              src={article.coverImage}
              alt={article.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* ========================================================================= */}
        {/* FULL ARTICLE BODY */}
        {/* ========================================================================= */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6 sm:p-10 shadow-2xl">
          <ArticleRenderer content={article.content} />
        </div>

        {/* ========================================================================= */}
        {/* SOCIAL SHARING FOOTER BAR */}
        {/* ========================================================================= */}
        <section className="bg-gradient-to-r from-slate-900 to-indigo-950/40 border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-yellow-400">
              <Share2 size={20} />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">Enjoyed this esports story?</h3>
              <p className="text-xs text-slate-400">Share it with your teammates and competitive club!</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={shareToWhatsApp}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition shadow-md"
            >
              WhatsApp
            </button>
            <button
              onClick={shareToTwitter}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl border border-slate-700 transition"
            >
              Share on 𝕏
            </button>
            <button
              onClick={handleCopyDiscord}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition shadow-md flex items-center gap-1.5"
            >
              {copiedDiscord ? <Check size={14} /> : null}
              <span>{copiedDiscord ? 'Copied for Discord!' : 'Copy for Discord'}</span>
            </button>
            <button
              onClick={handleCopyLink}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-yellow-400 border border-yellow-500/30 text-xs font-bold rounded-xl transition flex items-center gap-1.5"
            >
              {copiedLink ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copiedLink ? 'Link Copied!' : 'Copy Link'}</span>
            </button>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* RELATED STORIES SECTION */}
        {/* ========================================================================= */}
        {relatedArticles.length > 0 && (
          <section className="space-y-4 pt-6 border-t border-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                <Flame size={20} className="text-yellow-400" />
                <span>Related Stories</span>
              </h2>
              <Link to="/news" className="text-xs font-bold text-yellow-400 hover:underline">
                View all stories →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedArticles.map(rel => (
                <Link
                  key={rel.id}
                  to={`/news/${rel.slug}`}
                  className="group rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all p-4 flex flex-col justify-between space-y-3 shadow-lg"
                >
                  <div className="space-y-2.5">
                    {rel.coverImage && (
                      <div className="aspect-video rounded-xl overflow-hidden bg-slate-950">
                        <img src={rel.coverImage} alt={rel.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      </div>
                    )}
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 inline-block">
                      {rel.category || 'Esports'}
                    </span>
                    <h3 className="font-bold text-sm text-white group-hover:text-yellow-400 transition-colors line-clamp-2 leading-snug">
                      {rel.title}
                    </h3>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 flex items-center justify-between pt-2 border-t border-slate-800/60">
                    <span>{formatDate(rel.publishedAt)}</span>
                    <span>{rel.readingTime || 3}m read</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
