import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { auth } from '../firebase-config';
import Navbar from '../components/Navbar';
import LoginModal from '../components/LoginModal';
import MyTournamentsPanel from '../components/MyTournamentsPanel';
import { ArrowLeft } from 'lucide-react';

const MyTournaments = () => {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  useEffect(() => {
    document.title = 'My Tournaments | R7 Esports';
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      setAuthChecked(true);
    });
    return () => unsubscribe();
  }, []);

  return (
    <div className="min-h-screen flex-1 bg-slate-950 text-white pb-16 font-poppins">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/my-account"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft size={16} /> My Account
          </Link>
          <Link
            to="/home"
            className="text-xs font-bold text-blue-400 hover:text-blue-300 transition"
          >
            Browse All Tournaments
          </Link>
        </div>

        <MyTournamentsPanel
          user={user}
          authChecked={authChecked}
          onOpenLogin={() => setIsLoginModalOpen(true)}
        />
      </div>

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />
    </div>
  );
};

export default MyTournaments;
