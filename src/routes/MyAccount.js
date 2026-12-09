import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { auth, db } from '../firebase-config';
import Navbar from '../components/Navbar';
import LoginModal from '../components/LoginModal';
import LinkBrawlStarsModal from '../components/LinkBrawlStarsModal';
import MyTournamentsPanel from '../components/MyTournamentsPanel';
import ContactForm from '../components/ContactForm';
import {
  User,
  Trophy,
  MessageCircle,
  Shield,
  LogOut,
  LogIn
} from 'lucide-react';

export default function MyAccount() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam === 'contact' ? 'contact' : 'tournaments';

  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [discordProfile, setDiscordProfile] = useState(null);
  const [brawlStarsTag, setBrawlStarsTag] = useState('');
  const [brawlStarsName, setBrawlStarsName] = useState('');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);

  useEffect(() => {
    document.title = activeTab === 'contact'
      ? 'Contact Us | My Account | R7 Esports'
      : 'My Account | My Tournaments | R7 Esports';
  }, [activeTab]);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        let localProfile = null;
        try {
          const cached = localStorage.getItem('discordUser');
          if (cached) {
            localProfile = JSON.parse(cached);
            setDiscordProfile(localProfile);
          }
        } catch (e) {}

        try {
          const userDoc = await db.collection('users').doc(currentUser.uid).get();
          if (userDoc.exists) {
            const uData = userDoc.data();
            if (uData.brawlStarsTag) {
              setBrawlStarsTag(uData.brawlStarsTag);
              setBrawlStarsName(uData.brawlStarsName || '');
            }
            if (uData.username && (!localProfile || !localProfile.username || !localProfile.discordId)) {
              setDiscordProfile({
                uid: currentUser.uid,
                discordId: uData.discordId || (currentUser.uid.startsWith('discord:') ? currentUser.uid.slice(8) : null),
                username: uData.username,
                avatar: uData.avatar || localProfile?.avatar || null
              });
            }
          }
        } catch (err) {
          console.error('Error loading user profile:', err);
        }
      } else {
        setDiscordProfile(null);
        setBrawlStarsTag('');
        setBrawlStarsName('');
      }
      setAuthChecked(true);
    });

    return () => unsubscribe();
  }, []);

  const switchTab = (tab) => {
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="min-h-screen flex-1 bg-slate-950 text-white pb-16 font-poppins">
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
        {/* Account Overview Header Card */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {user && discordProfile?.avatar ? (
              <img
                src={discordProfile.avatar}
                alt={discordProfile.username || 'Player Avatar'}
                className="w-16 h-16 rounded-2xl border-2 border-indigo-500 shadow-lg object-cover shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 text-blue-400">
                <User size={30} />
              </div>
            )}

            <div>
              <span className="text-[11px] font-black uppercase tracking-widest text-blue-400">
                My Account
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                {user ? discordProfile?.username || 'Registered Player' : 'Player Account & Support'}
              </h1>
              {user ? (
                <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                  {brawlStarsTag ? (
                    <span className="inline-flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1 rounded-lg font-mono text-yellow-400 font-bold">
                      <Shield size={12} /> {brawlStarsName ? `${brawlStarsName} (${brawlStarsTag})` : brawlStarsTag}
                    </span>
                  ) : (
                    <span className="text-amber-400 font-medium">No Brawl Stars Player Tag linked yet</span>
                  )}
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Log in with Discord to manage your registered tournaments or contact R7 Esports support.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {user ? (
              <>
                <button
                  onClick={() => setIsLinkModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-black transition shadow-lg shadow-yellow-500/20"
                >
                  <Shield size={14} /> {brawlStarsTag ? 'Change Player Tag' : 'Link Player Tag'}
                </button>
                <button
                  onClick={() => auth.signOut()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-red-400 text-xs font-bold transition"
                >
                  <LogOut size={14} /> Logout
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-sm font-bold transition shadow-lg shadow-indigo-500/25"
              >
                <LogIn size={16} /> Login with Discord
              </button>
            )}
          </div>
        </div>

        {/* Section Tabs inside My Account */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => switchTab('tournaments')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition border ${
              activeTab === 'tournaments'
                ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
            }`}
          >
            <Trophy size={16} /> My Tournaments
          </button>

          <button
            onClick={() => switchTab('contact')}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition border ${
              activeTab === 'contact'
                ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
            }`}
          >
            <MessageCircle size={16} /> Contact Us
          </button>
        </div>

        {/* Active Section */}
        {activeTab === 'tournaments' ? (
          <MyTournamentsPanel
            user={user}
            authChecked={authChecked}
            onOpenLogin={() => setIsLoginModalOpen(true)}
          />
        ) : (
          <ContactForm discordUsername={discordProfile?.username || ''} />
        )}
      </div>

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      <LinkBrawlStarsModal
        isOpen={isLinkModalOpen}
        onClose={() => setIsLinkModalOpen(false)}
        user={user}
        onLinked={(data) => {
          setBrawlStarsTag(data.tag);
          setBrawlStarsName(data.name);
        }}
      />
    </div>
  );
}
