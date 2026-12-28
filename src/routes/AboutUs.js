import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Info, Trophy, Newspaper, Users, ShieldCheck } from 'lucide-react';

const AboutUs = () => {
  useEffect(() => {
    document.title = 'About Us | R7 Esports';
  }, []);

  const features = [
    {
      icon: Trophy,
      title: 'Community tournaments',
      description:
        'We host online gaming events, with a focus on Brawl Stars. Tournament formats, eligibility, scoring and rewards are explained in the rules for each event.',
    },
    {
      icon: Newspaper,
      title: 'Gaming news and guides',
      description:
        'We publish gaming updates, explain changes that matter to players, and create guides and articles to help the community understand the game.',
    },
    {
      icon: Users,
      title: 'A place for players',
      description:
        'R7 brings players together around friendly competition, shared interests and community activities. We aim to keep participation welcoming and respectful.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-white pb-16">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 sm:mt-14">
        <header className="mb-8 sm:mb-10">
          <div className="flex items-center gap-3 mb-4">
            <Info size={32} className="text-blue-500 shrink-0" />
            <span className="text-sm font-bold uppercase tracking-[0.2em] text-blue-400">
              About R7
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight">
            Built around the <span className="text-blue-500">game</span> and its community.
          </h1>
          <p className="mt-5 max-w-3xl text-base sm:text-lg text-slate-300 leading-relaxed">
            R7 Esports is an independently operated gaming community and esports platform.
            We bring players together through online tournaments, gaming coverage and
            community-focused activities, with a particular interest in Brawl Stars.
          </p>
        </header>

        <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-9 mb-7">
          <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">What we're here to do</h2>
          <p className="text-slate-300 leading-relaxed">
            Competitive gaming is more enjoyable when players have places to take part,
            improve and connect with others. R7 was created to make community competition
            easier to access and to give players a place to follow the games they enjoy.
            We want our events to be clearly explained, our coverage to be useful, and our
            community spaces to encourage fair play and respect.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-7">
          {features.map(({ icon: Icon, title, description }) => (
            <article key={title} className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <Icon size={26} className="text-blue-400 mb-4" />
              <h2 className="text-lg font-bold text-white mb-2">{title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{description}</p>
            </article>
          ))}
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-9 mb-7">
          <div className="flex items-center gap-3 mb-4">
            <ShieldCheck size={25} className="text-blue-400" />
            <h2 className="text-xl sm:text-2xl font-bold text-white">Our approach</h2>
          </div>
          <ul className="list-disc pl-5 space-y-2 text-slate-300 leading-relaxed">
            <li><strong className="text-white">Fair participation:</strong> event rules and scoring criteria should be available to participants before they compete.</li>
            <li><strong className="text-white">Useful information:</strong> our articles aim to explain gaming news and topics rather than simply repeat announcements.</li>
            <li><strong className="text-white">Respectful community:</strong> harassment, cheating and disruptive behaviour have no place in our events or community spaces.</li>
            <li><strong className="text-white">Clear independence:</strong> R7 Esports is not an official Supercell or Brawl Stars organisation.</li>
          </ul>
        </section>

        <section className="border border-slate-800 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-2">Get in touch</h2>
          <p className="text-slate-400 leading-relaxed mb-5">
            Have a question about an event, your account, an article or the R7 community?
            Send us a message through our contact page.
          </p>
          <Link
            to="/contactus"
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-3 text-sm font-bold text-white transition"
          >
            Contact R7 Esports
          </Link>
        </section>
      </main>
    </div>
  );
};

export default AboutUs;
