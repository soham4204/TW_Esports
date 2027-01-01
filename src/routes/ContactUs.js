import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ContactForm from '../components/ContactForm';
import { ArrowLeft, MessageCircle, ShieldCheck } from 'lucide-react';

const ContactUsComponent = () => {
  const [discordUsername, setDiscordUsername] = useState('');

  useEffect(() => {
    document.title = 'Contact Us | R7 Esports';
    try {
      const cached = localStorage.getItem('discordUser');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.username) setDiscordUsername(parsed.username);
      }
    } catch (error) {
      // Ignore invalid or unavailable cached profile data.
    }
  }, []);

  return (
    <div className="min-h-screen flex-1 bg-slate-950 text-white pb-16 font-poppins">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-7 sm:mt-10 space-y-7">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/my-account?tab=contact"
            rel="nofollow"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft size={16} /> My Account
          </Link>
          <Link
            to="/"
            className="text-xs sm:text-sm font-bold text-blue-400 hover:text-blue-300 transition"
          >
            Back to Tournaments
          </Link>
        </div>

        <header>
          <div className="flex items-center gap-3 mb-3">
            <MessageCircle size={29} className="text-blue-500" />
            <span className="text-sm font-bold uppercase tracking-[0.2em] text-blue-400">
              We're here to help
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white">
            Contact R7 Esports
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl">
            Contact us about tournament registrations, account access, Brawl Stars player
            tags, scores, leaderboards, articles or general questions. Include enough
            detail for us to understand what happened, but never send your password or
            private login codes.
          </p>
        </header>

        <ContactForm discordUsername={discordUsername} />

        <aside className="flex gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
          <ShieldCheck size={21} className="text-blue-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            When you submit the form, the information you provide is processed to respond
            to your enquiry. Read our{' '}
            <Link to="/privacy-policy" className="text-blue-400 hover:underline font-semibold">
              Privacy Policy
            </Link>{' '}
            to learn more about how contact details and other information are handled.
          </p>
        </aside>
      </main>
    </div>
  );
};

export default ContactUsComponent;
