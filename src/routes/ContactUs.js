import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ContactForm from '../components/ContactForm';
import { ArrowLeft } from 'lucide-react';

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
    } catch (e) {}
  }, []);

  return (
    <div className="min-h-screen flex-1 bg-slate-950 text-white pb-16 font-poppins">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/my-account?tab=contact"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft size={16} /> My Account
          </Link>
          <Link
            to="/home"
            className="text-xs font-bold text-blue-400 hover:text-blue-300 transition"
          >
            Back to Tournaments
          </Link>
        </div>

        <ContactForm discordUsername={discordUsername} />
      </div>
    </div>
  );
};

export default ContactUsComponent;
