import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { AlertCircle, Home, Newspaper } from 'lucide-react';

const NotFound = () => {
  useEffect(() => {
    document.title = '404 - Page Not Found | R7 Esports';

    const existingCanonical = document.querySelector('link[rel="canonical"]');
    if (existingCanonical) {
      existingCanonical.remove();
    }

    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute('content', 'noindex, nofollow');
  }, []);

  return (
    <div className="min-h-screen flex-1 bg-slate-950 text-white font-poppins flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-xl mx-auto px-4 py-20 sm:py-28 text-center flex flex-col items-center justify-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-red-400 shadow-lg">
          <AlertCircle size={40} />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-black uppercase tracking-[0.25em] text-red-400">Error 404</p>
          <h1 className="text-3xl sm:text-4xl font-black text-white">Page Not Found</h1>
          <p className="text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
            The page you are looking for does not exist or may have been moved.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm transition shadow-lg shadow-blue-600/25"
          >
            <Home size={16} /> Back to Home
          </Link>
          <Link
            to="/news"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm transition"
          >
            <Newspaper size={16} /> Browse News
          </Link>
        </div>
      </main>
    </div>
  );
};

export default NotFound;
