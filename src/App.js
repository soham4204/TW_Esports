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

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function AppRoutes() {
  return (
    <div className="App min-h-screen flex flex-col bg-slate-950 font-poppins">
      <ScrollToTop />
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
