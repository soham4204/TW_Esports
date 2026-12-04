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
      <div className="max-w-4xl mx-auto px-4 sm:px-6 mt-10 sm:mt-12">
        <div className="flex items-start sm:items-center gap-4 mb-8">
          <ShieldCheck size={40} className="text-blue-500 shrink-0 mt-1 sm:mt-0" />
          <div>
            <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight">
              Privacy Policy – R7 Esports
            </h1>
            <p className="text-sm text-slate-400 font-medium mt-1">
              Last Updated: December 4, 2026
            </p>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 sm:p-10 rounded-3xl space-y-8 text-slate-300 leading-relaxed shadow-2xl">
          {/* Intro */}
          <div className="space-y-3 border-b border-slate-800 pb-6">
            <p>
              R7 Esports (&quot;R7&quot;, &quot;we&quot;, &quot;our&quot; or &quot;us&quot;) respects the privacy of its visitors, registered players and tournament participants. This Privacy Policy explains what information we collect, how we use it, where it is stored and how third-party services support our platform.
            </p>
            <p className="font-medium text-white">
              By accessing or using our website, you acknowledge this Privacy Policy.
            </p>
          </div>

          {/* 1. Information We Collect */}
          <section className="space-y-5">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              1. Information We Collect
            </h2>
            <p>We may collect the following categories of information when you use R7 Esports.</p>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-blue-400">A. Discord Account Information</h3>
              <p>When you sign in using Discord, we receive basic profile information through Discord OAuth2, including:</p>
              <ul className="list-disc ml-6 space-y-1">
                <li>Discord User ID</li>
                <li>Discord username</li>
                <li>Profile avatar</li>
              </ul>
              <p>We use this information to authenticate players, maintain accounts and coordinate tournament participation.</p>
              <p className="font-bold text-white">We do not collect your Discord password.</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-blue-400">B. Brawl Stars Player Information</h3>
              <p>When you link your Brawl Stars account, we may collect publicly available game information through the official Brawl Stars API, including:</p>
              <ul className="list-disc ml-6 space-y-1">
                <li>Brawl Stars Player Tag</li>
                <li>In-game player name</li>
                <li>Current and highest trophies</li>
                <li>Linked account information</li>
                <li>Public battle history and match statistics</li>
              </ul>
              <p>This information helps us verify player profiles and calculate tournament scores.</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-blue-400">C. Tournament Registration Information</h3>
              <p>When you register for a tournament, we may collect:</p>
              <ul className="list-disc ml-6 space-y-1">
                <li>Discord username and ID</li>
                <li>Player name and avatar</li>
                <li>Brawl Stars Player Tag</li>
                <li>Brawl Stars in-game name</li>
                <li>Team name, where applicable</li>
                <li>Tournament registration date and time</li>
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-blue-400">D. Tournament, Match and Leaderboard Data</h3>
              <p>To operate our tournaments, we store information such as:</p>
              <ul className="list-disc ml-6 space-y-1">
                <li>Tournament registration records</li>
                <li>Match history and eligible battles</li>
                <li>Player standings and leaderboard positions</li>
                <li>Scores and trophy changes</li>
                <li>Matches played and eligible battle counts</li>
                <li>Tournament participation records</li>
              </ul>
              <p>Some tournament results and leaderboard information may be publicly displayed on our website.</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-blue-400">E. Contact Information</h3>
              <p>When you contact us through our Contact Us form, we may collect:</p>
              <ul className="list-disc ml-6 space-y-1">
                <li>Email address</li>
                <li>Subject of your enquiry</li>
                <li>Message content</li>
              </ul>
              <p>This information is used to respond to your questions and support requests.</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-blue-400">F. Automatically Collected Information</h3>
              <p>
                When you visit our website, certain technical information may be collected by our hosting, analytics, advertising or other service providers. This may include browser information, device information, IP address, cookies and website usage data, depending on the services enabled.
              </p>
            </div>
          </section>

          {/* 2. How We Use Your Information */}
          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              2. How We Use Your Information
            </h2>
            <p>R7 Esports uses collected information for the following purposes:</p>
            <ul className="list-disc ml-6 space-y-1.5">
              <li>Creating and managing player accounts.</li>
              <li>Authenticating users through Discord.</li>
              <li>Verifying linked Brawl Stars player profiles.</li>
              <li>Managing tournament registrations and team participation.</li>
              <li>Tracking eligible battles and calculating tournament scores.</li>
              <li>Maintaining leaderboards and tournament results.</li>
              <li>Communicating tournament announcements and updates.</li>
              <li>Responding to contact and support requests.</li>
              <li>Managing digital prizes and tournament-related activities.</li>
              <li>Improving website functionality, security and user experience.</li>
              <li>Displaying and managing advertisements.</li>
            </ul>
          </section>

          {/* 3. How We Store Your Information */}
          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              3. How We Store Your Information
            </h2>
            <p>R7 Esports uses third-party infrastructure to operate its website and manage player information.</p>

            <div className="space-y-3">
              <h3 className="text-lg font-bold text-blue-400">Google Firebase</h3>
              <p>We use Google Firebase services, including:</p>

              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div>
                  <h4 className="font-bold text-white mb-1">Firebase Authentication</h4>
                  <ul className="list-disc ml-6 space-y-1 text-sm">
                    <li>Manages player authentication through Firebase custom authentication tokens.</li>
                    <li>Supports administrator authentication.</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold text-white mb-1">Cloud Firestore</h4>
                  <ul className="list-disc ml-6 space-y-1 text-sm">
                    <li>Stores player profiles and linked game information.</li>
                    <li>Maintains tournament registrations.</li>
                    <li>Stores tournament details, scoring records, battle logs and leaderboards.</li>
                    <li>Stores article and news content.</li>
                  </ul>
                </div>
              </div>

              <p>
                Some basic Discord profile information may also be temporarily stored in your browser&apos;s local storage to maintain the client-side session.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-blue-400">Data Security</h3>
              <p>
                We take reasonable measures to protect information stored on our platform. However, no internet-based service or electronic storage system can guarantee complete security.
              </p>
            </div>
          </section>

          {/* 4. Third-Party Services */}
          <section className="space-y-4">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              4. Third-Party Services
            </h2>
            <p>
              R7 Esports integrates with third-party services to provide its features and maintain its website. These services may process certain information according to their own privacy policies.
            </p>
            <p>Our third-party services include:</p>

            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-white">Google Firebase (Google LLC)</h3>
                <p className="text-sm text-slate-300">Used for player authentication and database hosting through Firebase Authentication and Cloud Firestore.</p>
              </div>
              <div>
                <h3 className="font-bold text-white">Discord (Discord Inc.)</h3>
                <p className="text-sm text-slate-300">Used for player login through Discord OAuth2 and retrieval of basic Discord profile information.</p>
              </div>
              <div>
                <h3 className="font-bold text-white">Supercell / Brawl Stars API</h3>
                <p className="text-sm text-slate-300">Used to verify Brawl Stars player tags and retrieve publicly available player statistics and battle information for tournament scoring.</p>
              </div>
              <div>
                <h3 className="font-bold text-white">Vercel</h3>
                <p className="text-sm text-slate-300">Used for website hosting and serverless API execution.</p>
              </div>
              <div>
                <h3 className="font-bold text-white">Cloudinary</h3>
                <p className="text-sm text-slate-300">Used to host and deliver tournament banners, article cover images and other website images.</p>
              </div>
              <div>
                <h3 className="font-bold text-white">Formspree</h3>
                <p className="text-sm text-slate-300">Used to process Contact Us form submissions, including email addresses, subjects and messages.</p>
              </div>
              <div>
                <h3 className="font-bold text-white">Google AdSense and Ezoic</h3>
                <p className="text-sm text-slate-300">
                  Our website integrates advertising services, including Google AdSense and Ezoic. These services and their advertising partners may use cookies, identifiers or similar technologies to deliver advertisements, measure performance and personalize advertising where permitted.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-white">Gatekeeper Consent</h3>
                <p className="text-sm text-slate-300">Our website uses consent-management technology to help manage applicable advertising and cookie consent preferences.</p>
              </div>
            </div>

            <p className="text-sm text-slate-400">
              We do not control the independent privacy practices of these third-party providers. Users should review their respective privacy policies for further information.
            </p>
          </section>

          {/* 5. Cookies and Advertising Technologies */}
          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              5. Cookies and Advertising Technologies
            </h2>
            <p>R7 Esports and its third-party advertising partners may use cookies and similar technologies for:</p>
            <ul className="list-disc ml-6 space-y-1.5">
              <li>Website functionality.</li>
              <li>Remembering user preferences.</li>
              <li>Measuring website traffic and performance.</li>
              <li>Delivering and measuring advertisements.</li>
              <li>Personalizing advertising where permitted.</li>
            </ul>
            <p>Users may manage their advertising and cookie preferences through the available consent-management interface and browser settings.</p>
            <p className="text-sm text-slate-400">Disabling certain cookies may affect some website functionality.</p>
          </section>

          {/* 6. Information Sharing */}
          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              6. Information Sharing
            </h2>
            <p className="font-bold text-white">R7 Esports does not sell users&apos; personal information.</p>
            <p>We may share or allow access to relevant information with service providers when necessary to:</p>
            <ul className="list-disc ml-6 space-y-1.5">
              <li>Operate and maintain our website.</li>
              <li>Authenticate player accounts.</li>
              <li>Manage tournament registrations.</li>
              <li>Process support requests.</li>
              <li>Provide advertising and website functionality.</li>
              <li>Meet applicable legal obligations.</li>
            </ul>
            <p>Tournament-related information, including player names, standings and scores, may be publicly displayed as part of tournament operations.</p>
          </section>

          {/* 7. Data Retention and Deletion */}
          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              7. Data Retention and Deletion
            </h2>
            <p>
              We retain information for as long as reasonably necessary to provide our services, maintain tournament records, resolve disputes and meet applicable legal obligations.
            </p>
            <p>
              Users may <Link to="/contactus" className="text-blue-400 hover:underline font-medium">contact us</Link> to request access to, correction of or deletion of their personal information.
            </p>
            <p>Some information may need to be retained where necessary for legitimate operational, security or legal purposes.</p>
          </section>

          {/* 8. Children's Privacy */}
          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              8. Children&apos;s Privacy
            </h2>
            <p>R7 Esports does not knowingly collect personal information from children in violation of applicable privacy laws.</p>
            <p>Where parental consent is required by applicable law, it must be obtained before collecting or processing the relevant personal information.</p>
            <p>
              If you believe a child has provided personal information to us without the required consent, please <Link to="/contactus" className="text-blue-400 hover:underline font-medium">contact us</Link> so that we can review the request.
            </p>
          </section>

          {/* 9. Third-Party Websites */}
          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              9. Third-Party Websites
            </h2>
            <p>
              Our website may contain links to external websites, gaming platforms and community services, including Discord and Supercell-related services.
            </p>
            <p>These external platforms operate independently and have their own privacy policies and terms of service.</p>
            <p>R7 Esports is not responsible for the privacy practices or content of external websites.</p>
          </section>

          {/* 10. Changes to This Privacy Policy */}
          <section className="space-y-3">
            <h2 className="text-2xl font-bold text-white border-b border-slate-800 pb-2">
              10. Changes to This Privacy Policy
            </h2>
            <p>We may update this Privacy Policy when our website features, services or data-handling practices change.</p>
            <p>Any updates will be published on this page with a revised Last Updated date.</p>
            <p>We encourage users to review this page periodically.</p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
