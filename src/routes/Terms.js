import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { FileText } from 'lucide-react';

const Terms = () => {
  useEffect(() => {
    document.title = 'Terms & Conditions | R7 Esports';
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-white pb-16 font-poppins">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 mt-10 sm:mt-12">
        <header className="flex items-start gap-4 mb-8">
          <FileText size={38} className="text-blue-500 shrink-0 mt-1" />
          <div>
            <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight">
              Terms &amp; Conditions
            </h1>
            <p className="text-sm text-slate-500 mt-2">R7 Esports · Last updated: 12 December 2026</p>
          </div>
        </header>

        <div className="bg-slate-900 border border-slate-800 p-6 sm:p-10 rounded-3xl space-y-8 text-slate-300 leading-relaxed shadow-2xl">
          <section className="space-y-3 border-b border-slate-800 pb-6">
            <p>
              These Terms &amp; Conditions apply to your access to and use of r7esports.in,
              including player accounts, community tournaments, leaderboards, news,
              articles and related features (“R7” or the “website”).
            </p>
            <p>
              R7 Esports is independently operated by an individual and is not an
              official Supercell, Brawl Stars or Discord service. By using the website,
              you agree to these terms. If you do not agree, do not use the website.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">1. Eligibility and younger users</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>You must be at least 13 years old to participate in R7 tournaments.</li>
              <li>If the law where you live requires a higher minimum age or parent/guardian consent for your use of an online service, that requirement also applies.</li>
              <li>Some individual events may have additional eligibility requirements. Check the event page and rules before registering.</li>
              <li>You are responsible for ensuring that the information you submit is accurate and that you are allowed to participate.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">2. Accounts and account security</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>Some website features require an account or Discord sign-in.</li>
              <li>Provide accurate information and keep your account access secure.</li>
              <li>Do not impersonate another player, create misleading registrations or use another person's account without permission.</li>
              <li>Tell us through the <Link to="/contactus" className="text-blue-400 hover:underline">Contact Us page</Link> if you believe your account has been accessed or used without your permission.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">3. Tournament participation</h2>
            <p>
              R7 may organise free-to-enter online community tournaments. Event
              availability, format, registration limits, team requirements, schedules,
              scoring methods and any rewards are determined by the rules published
              for that particular event. Those event-specific rules form part of these
              terms for that event.
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Read the event rules and make sure you meet the requirements before entering.</li>
              <li>Submit the correct player tag, account details and team information requested for registration.</li>
              <li>Follow match instructions, deadlines, reporting procedures and directions from event organisers.</li>
              <li>Do not cheat, exploit bugs, manipulate scores, falsify results, collude or interfere with another participant's ability to compete fairly.</li>
              <li>Do not harass, threaten or abuse players, organisers or community members.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">4. Scores, results and event decisions</h2>
            <p>
              Scores and standings may be calculated using the scoring method stated
              in the relevant event rules and information available from game data
              services. Participants should review their registration details and
              results and report a suspected error through the contact page.
            </p>
            <p>
              R7 may review registrations, match records and reported issues to protect
              event integrity. Where there is evidence of rule-breaking, inaccurate
              information or disruptive conduct, R7 may correct a result, remove an
              entry, disqualify a participant or restrict access to an event. Decisions
              will be made with the aim of applying the published event rules fairly.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">5. R7 Tokens, rewards and virtual points</h2>
            <p>
              R7 Tokens are virtual reward points used within the R7 Esports community.
              On the R7 website, players can earn R7 Tokens through eligible tournaments.
              In the R7 Discord community, tokens may also be awarded through giveaways
              and chat activities, subject to the rules announced for those activities.
            </p>
            <p>
              Players may use their available R7 Token balance to redeem in-game rewards
              offered by R7. The available rewards, token cost, eligibility requirements,
              redemption steps and fulfilment timelines will be communicated when a
              reward is offered. Redemptions are subject to availability and verification;
              having enough tokens does not guarantee that every reward will always be
              available.
            </p>
            <p>
              R7 Tokens have no cash value, are not money or cryptocurrency, and cannot
              be exchanged for cash or transferred or sold unless R7 expressly announces
              an approved feature allowing it. Tokens obtained through cheating,
              manipulation, duplicate accounts or violations of event or community rules
              may be withheld, adjusted or cancelled. R7 may correct token balances to
              resolve verified errors or misuse.
            </p>
            <p>
              Any other prize or event benefit is subject to the details and conditions
              published for the relevant event. Do not assume a reward is guaranteed
              unless it is clearly stated in the applicable announcement and its
              conditions have been met.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">6. Acceptable use</h2>
            <p>You agree not to:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>use the website for unlawful, fraudulent or harmful activity;</li>
              <li>attempt to gain unauthorised access to accounts, systems or data;</li>
              <li>interfere with website operation, security or availability;</li>
              <li>submit malicious code, spam or misleading information;</li>
              <li>scrape, copy or republish substantial website content without permission; or</li>
              <li>use R7 to harass, threaten, discriminate against or target others.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">7. Content and intellectual property</h2>
            <p>
              Website layout, original R7 branding, original articles and other
              materials created for R7 are owned by their respective rights holders
              and may not be copied or reused commercially without permission.
              Trademarks, game assets, names and content belonging to Supercell,
              Discord or other third parties remain the property of their respective
              owners.
            </p>
            <p>
              If you submit text, images, team names or other material to R7, you
              confirm that you have the right to submit it. You allow R7 to display
              that material as reasonably necessary to operate, administer and report
              on the relevant website feature or event. You retain ownership of your
              material.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">8. Third-party services and game rules</h2>
            <p>
              The website may use or link to third-party services, including Discord,
              Firebase, hosting providers and Brawl Stars game data services. Their
              services are governed by their own terms and policies. You are also
              responsible for following the applicable game rules and third-party
              platform terms when using those services.
            </p>
            <p>
              R7 is an independent community platform. It is not sponsored, endorsed
              or administered by Supercell. “Brawl Stars” and related game names and
              assets belong to their respective owners.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">9. Website availability and changes</h2>
            <p>
              We may update, suspend or discontinue a website feature or event when
              reasonably necessary, including for maintenance, security, technical
              issues, low participation or circumstances outside our control. We do
              not guarantee that the website will always be available or error-free.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">10. Disclaimers and limitation</h2>
            <p>
              The website and its content are provided on an “as available” basis.
              Game data, external services, schedules and online features may be
              delayed, interrupted or inaccurate. R7 does not guarantee uninterrupted
              access or the accuracy or availability of third-party services.
            </p>
            <p>
              To the extent permitted by applicable law, R7 is not responsible for
              indirect or consequential loss arising from use of the website or
              inability to use it. Nothing in these terms excludes rights or
              responsibilities that cannot legally be excluded or limited.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">11. Privacy</h2>
            <p>
              Our handling of personal information is explained in the{' '}
              <Link to="/privacy-policy" className="text-blue-400 hover:underline">Privacy Policy</Link>.
              By using features that require personal information, you should review
              that policy before submitting your details.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white border-b border-slate-800 pb-2">12. Changes to these terms</h2>
            <p>
              We may revise these terms as the website, events or applicable
              requirements change. Updated terms will be posted on this page with a
              revised date. Continued use of the website after an update means you
              accept the revised terms to the extent permitted by applicable law.
            </p>
          </section>

          <section className="space-y-3 border-t border-slate-800 pt-6">
            <h2 className="text-xl font-bold text-white">13. Contact</h2>
            <p>
              If you have a question about these terms, an event or your account,
              contact us through the <Link to="/contactus" className="text-blue-400 hover:underline">Contact Us page</Link>.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
};

export default Terms;
