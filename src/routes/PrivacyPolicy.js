import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { ShieldCheck } from 'lucide-react';

const PrivacyPolicy = () => {
  useEffect(() => {
    document.title = 'Privacy Policy | R7 Esports';
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-white pb-16 font-poppins">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 mt-10 sm:mt-12">
        <header className="flex items-start gap-4 mb-8">
          <ShieldCheck size={38} className="text-blue-500 shrink-0 mt-1" />
          <div>
            <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight">
              Privacy Policy
            </h1>
            <p className="text-sm text-slate-500 mt-2">R7 Esports · Last updated: 12 December 2026</p>
          </div>
        </header>

        <div className="bg-slate-900 border border-slate-800 p-6 sm:p-10 rounded-3xl space-y-8 text-slate-300 leading-relaxed shadow-2xl">
          <section className="space-y-3 border-b border-slate-800 pb-6">
            <p>
              This Privacy Policy explains how R7 Esports (“R7”, “we”, “us” or “our”)
              handles information when you visit r7esports.in, create or use an account,
              enter a community tournament, read our articles or contact us.
            </p>
            <p>
              R7 Esports is independently operated by an individual. We aim to collect
              only information that is relevant to running the website, supporting
              players and organising community activities. This policy should be read
              together with our <Link to="/terms" className="text-blue-400 hover:underline">Terms &amp; Conditions</Link>.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">1. Information we may collect</h2>
            <div className="space-y-2">
              <h3 className="font-bold text-blue-400">Account and Discord information</h3>
              <p>
                If you sign in using Discord, the sign-in process may provide basic
                account details such as your Discord user ID, username and avatar.
                R7 does not ask for or receive your Discord password through this
                sign-in process. Some profile details may be cached in your browser
                to support the signed-in experience.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-blue-400">Brawl Stars profile information</h3>
              <p>
                If you link or submit a Brawl Stars player profile for a feature or
                tournament, we may process your player tag, in-game name and game
                statistics or battle information made available through the relevant
                game data service. This can be used for profile checks, tournament
                eligibility, scoring and leaderboards.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-blue-400">Tournament and activity information</h3>
              <p>
                When you register or take part in an R7 event, we may process your
                registration details, team information where relevant, submitted player
                tag, match or battle records, scores, standings and participation history.
                Tournament standings or player names may be displayed publicly so that
                participants can follow event results.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-blue-400">R7 Tokens and reward redemptions</h3>
              <p>
                If you earn or redeem R7 Tokens, we may process your token balance,
                tournament earnings, Discord giveaway or chat-activity awards, related
                activity records and redemption history. This information is used to
                maintain accurate balances, verify eligibility, administer rewards,
                prevent misuse and fulfil in-game reward redemptions.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-blue-400">Messages sent to us</h3>
              <p>
                If you use the Contact Us form, we receive the email address, enquiry
                category, subject and message that you submit. If a Discord username is
                available in your signed-in browser session, it may be included with
                your enquiry to help us identify the relevant account.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-blue-400">Technical and usage information</h3>
              <p>
                Our hosting, security, analytics, consent-management or advertising
                providers may collect technical information such as IP address, browser
                type, device details, cookie identifiers and pages visited. The exact
                information depends on which services and features are active when you
                use the website.
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">2. How we use information</h2>
            <p>Information may be used to:</p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>create, authenticate and maintain player accounts;</li>
              <li>link or verify submitted Brawl Stars player profiles;</li>
              <li>administer tournament registrations, teams, matches and results;</li>
              <li>calculate scores, maintain leaderboards and track R7 Token balances and redemptions;</li>
              <li>respond to questions, reports and support requests;</li>
              <li>publish relevant tournament information and community updates;</li>
              <li>maintain website security, troubleshoot issues and improve features;</li>
              <li>operate consent, analytics and advertising features where enabled; and</li>
              <li>comply with applicable legal requirements and address disputes or misuse.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">3. Where information is stored</h2>
            <p>
              The website uses Google Firebase services, including Firebase
              Authentication and Cloud Firestore, for account-related and platform
              data. Some basic profile information may also be stored in your browser's
              local storage. Contact form submissions are sent to Formspree for
              processing. Website hosting and delivery are provided through the
              platform's hosting provider.
            </p>
            <p>
              These providers may process or store information on systems located in
              different countries. Their own privacy terms and security practices also
              apply to the services they provide.
            </p>
            <p>
              We take reasonable steps to protect information, but no website,
              transmission method or electronic storage system can be guaranteed to be
              completely secure.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">4. Third-party services</h2>
            <p>
              R7 relies on third-party services to provide parts of the website. These
              may include:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong className="text-white">Discord:</strong> account sign-in and community-related features.</li>
              <li><strong className="text-white">Google Firebase:</strong> authentication and database services.</li>
              <li><strong className="text-white">Brawl Stars game data services:</strong> player profile or battle information used for relevant features.</li>
              <li><strong className="text-white">Formspree:</strong> delivery and processing of Contact Us form submissions.</li>
              <li><strong className="text-white">Vercel:</strong> website hosting and deployment infrastructure.</li>
              <li><strong className="text-white">Gatekeeper Consent and Ezoic:</strong> consent-management and advertising-related technology loaded by the website.</li>
            </ul>
            <p>
              The website's features and providers may change. Third-party providers
              handle information under their own policies; we do not control their
              independent practices. Please review their privacy notices where you use
              their services.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">5. Cookies, local storage and advertising</h2>
            <p>
              Cookies and similar technologies may be used to keep the website working,
              remember preferences, support sign-in, measure usage, prevent abuse and
              deliver or measure advertisements. Local storage may be used to retain
              limited session or profile information in your browser.
            </p>
            <p>
              Advertising and consent-management providers may use cookies, device
              identifiers or similar technologies subject to their settings and
              applicable consent requirements. You can manage available consent choices
              through the consent interface where presented and through your browser
              settings. Blocking essential storage may affect some website features.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">6. When information may be shared</h2>
            <p>
              We do not sell personal information. We may make relevant information
              available to service providers that help operate the website, process
              form submissions, provide authentication, host data, support advertising
              or protect the platform. We may also disclose information where required
              by law or where reasonably necessary to protect users, the website or
              the integrity of an event.
            </p>
            <p>
              Tournament-related details such as player names, team names, scores and
              standings may be visible to other users or the public as part of running
              and reporting on an event. Do not submit information you do not want
              included in a public tournament display.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">7. Data retention and your choices</h2>
            <p>
              We keep information for as long as reasonably needed to provide the
              website, maintain account and tournament records, respond to requests,
              resolve disputes, protect the platform or meet legal obligations.
              Retention periods can differ depending on the type of information and
              the reason it was collected.
            </p>
            <p>
              You may request access to, correction of or deletion of personal
              information by contacting us through the <Link to="/contactus" className="text-blue-400 hover:underline">Contact Us page</Link>.
              We may need to verify your request before acting. Some records may need
              to be retained where permitted or required by law or where they are
              necessary for legitimate security, event-integrity or dispute purposes.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">8. Children and younger players</h2>
            <p>
              R7 tournament participation is intended for people aged 13 or older.
              Some services or local laws may set a higher minimum age or require
              parent or guardian involvement. If you are under the age at which you
              can legally provide consent in your location, ask a parent or guardian
              to review this policy and assist before you provide personal information.
            </p>
            <p>
              If you believe personal information has been provided to R7 in a way
              that is not permitted, please contact us so we can review the concern.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">9. Links to other websites</h2>
            <p>
              R7 may link to third-party websites, games, platforms or community
              services. Those services are operated independently and have their own
              terms and privacy policies. We are not responsible for their content or
              privacy practices.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white border-b border-slate-800 pb-2">10. Changes to this policy</h2>
            <p>
              We may update this policy when the website, its features, service
              providers or applicable requirements change. The revised date at the
              top of this page indicates when the policy was most recently updated.
              Please check this page from time to time.
            </p>
          </section>

          <section className="space-y-3 border-t border-slate-800 pt-6">
            <h2 className="text-xl sm:text-2xl font-bold text-white">11. Contact</h2>
            <p>
              For privacy questions or requests about your information, contact R7
              through the <Link to="/contactus" className="text-blue-400 hover:underline">Contact Us page</Link>.
              Please select the most relevant enquiry type and include enough detail
              for us to identify your request. Do not include passwords or private
              authentication codes.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
};

export default PrivacyPolicy;
