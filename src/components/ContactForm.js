import React, { useState } from 'react';
import { MessageCircle, CheckCircle, AlertCircle, Send } from 'lucide-react';
import logo from '../assets/Logo.png';

const ContactForm = ({ defaultEmail = '', discordUsername = '' }) => {
  const [email, setEmail] = useState(defaultEmail);
  const [category, setCategory] = useState('Tournament Issue');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitted(false);
    setErrorMsg('');

    const fullSubject = discordUsername
      ? `[${category}] ${subject} (Discord: ${discordUsername})`
      : `[${category}] ${subject}`;

    try {
      const response = await fetch('https://formspree.io/f/xayrkvpp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email,
          subject: fullSubject,
          message
        })
      });
      if (response.ok) {
        setSubmitted(true);
        setEmail('');
        setSubject('');
        setMessage('');
      } else {
        throw new Error('Failed to submit form. Please try again.');
      }
    } catch (error) {
      console.error(error);
      setErrorMsg(error.message || 'Unable to send message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
      <div className="p-6 sm:p-8 border-b border-slate-800 bg-slate-950/50 flex flex-col sm:flex-row sm:items-center gap-4">
        <img src={logo} alt="R7 Esports Logo" className="h-14 w-14 object-contain shrink-0" />
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <MessageCircle className="text-blue-400" size={22} /> Contact R7 Esports Support
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Need help with tournament issues, account or Player Tag problems, or general enquiries? Send a message directly to our team.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Your Email
            </label>
            <input
              type="email"
              placeholder="player@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 w-full text-sm text-white focus:outline-none focus:border-blue-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Enquiry Type
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 w-full text-sm text-white focus:outline-none focus:border-blue-500 transition"
            >
              <option value="Tournament Issue">Tournament Issue</option>
              <option value="Account Problem">Account / Player Tag Problem</option>
              <option value="Scoring & Leaderboard">Scoring & Leaderboard</option>
              <option value="General Enquiry">General Enquiry</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Subject
          </label>
          <input
            type="text"
            placeholder="Brief summary of your issue or question"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
            className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 w-full text-sm text-white focus:outline-none focus:border-blue-500 transition"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Message
          </label>
          <textarea
            placeholder="Describe your tournament issue, player tag (#TAG), or question..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            rows={5}
            className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 w-full text-sm text-white focus:outline-none focus:border-blue-500 transition"
          />
        </div>

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-xs sm:text-sm px-4 py-3 rounded-xl flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {submitted && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm px-4 py-3 rounded-xl flex items-center gap-2 font-medium">
            <CheckCircle size={16} className="shrink-0" />
            <span>Message submitted successfully! Our team will review your request soon.</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white px-7 py-3 rounded-xl text-sm font-black transition shadow-lg shadow-blue-600/25 w-full sm:w-auto"
        >
          <Send size={16} />
          {submitting ? 'Submitting...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
};

export default ContactForm;
