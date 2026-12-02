import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { auth } from '../firebase-config';
import {
  Trophy,
  MessageCircle,
  Info,
  LogOut,
  User,
  Newspaper,
  Swords,
  Menu,
  X
} from 'lucide-react';
import logo from '../assets/Logo.png';
import LoginModal from './LoginModal';

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [discordProfile, setDiscordProfile] = useState(null);

  const location = useLocation();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const cachedProfile = localStorage.getItem('discordUser');
        if (cachedProfile) {
          try {
            setDiscordProfile(JSON.parse(cachedProfile));
          } catch (e) {}
        }
      } else {
        setDiscordProfile(null);
        localStorage.removeItem('discordUser');
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  const isTournamentsActive =
    location.pathname === '/' ||
    location.pathname === '/home' ||
    location.pathname === '/tournaments' ||
    location.pathname.startsWith('/tournament/');

  const isLeaderboardActive = location.pathname === '/leaderboard';
  const isNewsActive = location.pathname.startsWith('/news');
  const isAccountActive =
    location.pathname.startsWith('/my-account') ||
    location.pathname === '/my-tournaments' ||
    location.pathname === '/contactus';
  const isAboutActive = location.pathname === '/about-us';

  return (
    <nav
      className={`w-full z-50 transition-all duration-300 sticky top-0 border-b border-slate-800/80 ${
        scrolled ? 'bg-slate-900/95 backdrop-blur-md shadow-lg' : 'bg-slate-900'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo / Home Link */}
          <Link className="flex items-center group shrink-0" to="/home">
            <div className="flex items-center space-x-2.5">
              <div className="relative h-9 w-9 overflow-hidden">
                <img
                  src={logo}
                  alt="R7 Esports"
                  className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-110"
                />
              </div>
              <span className="text-white font-black text-lg sm:text-xl tracking-tight">
                R7 <span className="text-red-500">Esports</span>
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center space-x-1">
            <NavLink to="/home" active={isTournamentsActive}>
              <Swords size={17} />
              <span>Tournaments</span>
            </NavLink>

            <NavLink to="/leaderboard" active={isLeaderboardActive}>
              <Trophy size={17} className={isLeaderboardActive ? 'text-white' : 'text-yellow-400'} />
              <span className={isLeaderboardActive ? 'text-white font-bold' : 'text-yellow-400 font-bold'}>
                Leaderboard
              </span>
            </NavLink>

            <NavLink to="/news" active={isNewsActive}>
              <Newspaper size={17} />
              <span>News & Articles</span>
            </NavLink>

            <NavLink to="/my-account" active={isAccountActive}>
              <User size={17} />
              <span>My Account</span>
            </NavLink>

            <NavLink to="/about-us" active={isAboutActive}>
              <Info size={17} />
              <span className="hidden lg:inline">About</span>
            </NavLink>
          </div>

          {/* Right: User Profile / Login + Mobile Menu Toggle */}
          <div className="flex items-center space-x-2 sm:space-x-3 pl-2 md:pl-4 md:border-l border-slate-700">
            {user ? (
              <div className="flex items-center space-x-2">
                <Link
                  to="/my-account"
                  className="flex items-center space-x-2 px-2 py-1 rounded-lg hover:bg-slate-800 transition"
                  title="My Account"
                >
                  {discordProfile?.avatar ? (
                    <img
                      src={discordProfile.avatar}
                      alt="Profile"
                      className="w-8 h-8 rounded-full border border-indigo-500 object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center border border-indigo-500">
                      <User size={16} className="text-white" />
                    </div>
                  )}
                  <span className="hidden sm:inline text-sm font-bold text-white max-w-[110px] truncate">
                    {discordProfile?.username || 'Player'}
                  </span>
                </Link>

                <button
                  onClick={() => auth.signOut()}
                  className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
                  title="Logout"
                >
                  <LogOut size={18} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all shadow-lg shadow-indigo-500/30"
              >
                Login
              </button>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-slate-900 border-t border-slate-800 px-4 py-3 space-y-1.5 shadow-2xl">
          <MobileNavLink to="/home" active={isTournamentsActive}>
            <Swords size={18} />
            <span>Tournaments</span>
          </MobileNavLink>

          <MobileNavLink to="/leaderboard" active={isLeaderboardActive}>
            <Trophy size={18} className={isLeaderboardActive ? 'text-white' : 'text-yellow-400'} />
            <span>Leaderboard</span>
          </MobileNavLink>

          <MobileNavLink to="/news" active={isNewsActive}>
            <Newspaper size={18} />
            <span>News & Articles</span>
          </MobileNavLink>

          <MobileNavLink to="/my-account" active={isAccountActive && location.search !== '?tab=contact' && location.pathname !== '/contactus'}>
            <User size={18} />
            <span>My Account (My Tournaments)</span>
          </MobileNavLink>

          <MobileNavLink to="/my-account?tab=contact" active={location.search === '?tab=contact' || location.pathname === '/contactus'}>
            <MessageCircle size={18} />
            <span>Contact Us</span>
          </MobileNavLink>

          <MobileNavLink to="/about-us" active={isAboutActive}>
            <Info size={18} />
            <span>About Us</span>
          </MobileNavLink>
        </div>
      )}

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />
    </nav>
  );
};

const NavLink = ({ children, to, active }) => (
  <Link
    to={to}
    className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200 flex-shrink-0 ${
      active
        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`}
  >
    {children}
  </Link>
);

const MobileNavLink = ({ children, to, active }) => (
  <Link
    to={to}
    className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
      active
        ? 'bg-blue-600 text-white shadow-md'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`}
  >
    {children}
  </Link>
);

export default Navbar;
