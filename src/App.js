import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import HomeComponent from './routes/Home';
import ContactUsComponent from './routes/ContactUs';
import AdminDashboardComponent from './routes/AdminDashboard';
import MyTournamentComponent from './routes/MyTournaments';
import MyAccount from './routes/MyAccount';
import TournamentOverview from './routes/TournamentOverview';
import LeaderboardPage from './routes/LeaderboardPage';
import NewsPage from './routes/NewsPage';
import ArticlePage from './routes/ArticlePage';
import AboutUs from './routes/AboutUs';
import PrivacyPolicy from './routes/PrivacyPolicy';
import Terms from './routes/Terms';
import Disclaimer from './routes/Disclaimer';
import DiscordCallback from './routes/DiscordCallback';
import Footer from './components/Footer';

const CANONICAL_HOST = 'https://r7esports.in';

function RouteEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);

    // ArticlePage manages its own article canonical & OpenGraph metadata
    if (pathname.startsWith('/news/') && pathname.length > 6) {
      return;
    }

    const normalizedPath = (pathname === '/' || pathname === '/home' || pathname === '/tournaments')
      ? '/'
      : pathname.replace(/\/+$/, '') || '/';
    const canonicalUrl = `${CANONICAL_HOST}${normalizedPath}`;

    let canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);

    const ogUrlEl = document.querySelector('meta[property="og:url"]');
    if (ogUrlEl) {
      ogUrlEl.setAttribute('content', canonicalUrl);
    }
  }, [pathname]);
  return null;
}

export function AppRoutes() {
  return (
    <div className="App min-h-screen flex flex-col bg-slate-950 font-poppins">
      <RouteEffects />
      <div className="flex-1 flex flex-col">
        <Routes>
          {/* Main User Flow */}
          <Route path="/" element={<HomeComponent />} />
          <Route path="/home" element={<HomeComponent />} />
          <Route path="/tournaments" element={<HomeComponent />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:slug" element={<ArticlePage />} />
          <Route path="/my-account" element={<MyAccount />} />
          <Route path="/my-tournaments" element={<MyTournamentComponent />} />
          <Route path="/contactus" element={<ContactUsComponent />} />
          <Route path="/tournament/:id" element={<TournamentOverview />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/auth/discord/callback" element={<DiscordCallback />} />

          {/* Secret Admin Route */}
          <Route path="/admin" element={<AdminDashboardComponent />} />
          <Route path="/about-us" element={<AboutUs />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/disclaimer" element={<Disclaimer />} />

          {/* Catch-all Redirect to Home */}
          <Route path="*" element={<HomeComponent />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
