import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { SITE } from "@/lib/site";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  const email = SITE.supportEmail;
  return (
    <LegalPage title="Privacy Policy" updated={SITE.updated}>
      <p>
        This policy explains what {SITE.name} (&quot;we&quot;, the app at {SITE.url} and the {SITE.name} Android app, published by {SITE.developer}) collects, why, and the choices you have. {SITE.name} is a cricket scoring and tournament
        app. You can score matches and follow live matches without an account.
      </p>

      <h2>Information we collect</h2>
      <ul>
        <li>
          <strong>Account details</strong> — when you sign in: your name and either your phone number and a password (stored only as a secure hash), or your Google account name, email address and profile picture.
        </li>
        <li>
          <strong>Player profile</strong> — optional details you enter: photo, city, playing role, batting hand and bowling style, and your public Player ID.
        </li>
        <li>
          <strong>Teams, clubs and tournaments</strong> — names, logos and player names and photos that you or a captain/organiser add.
        </li>
        <li>
          <strong>Match data</strong> — ball-by-ball scores, commentary and results of matches you score. Matches are published to the public live feed so others can follow them. Career statistics are calculated for linked players.
        </li>
        <li>
          <strong>Device data for ads</strong> — the Android app shows ads from Google AdMob, which may collect your device&apos;s advertising ID, IP address and app interactions to show and measure ads. See{" "}
          <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">
            how Google uses information
          </a>
          .
        </li>
        <li>
          <strong>Camera and microphone (Go Live and recording)</strong> — only when you open Go Live. The video and sound are sent directly from your phone to the streaming service you choose (for example YouTube or Facebook) using your own stream key, or saved as a video in your phone&apos;s gallery when you record. Innings does not receive, store or watch your video or audio. Your stream key is saved only on your phone.
        </li>
        <li>
          <strong>Notifications</strong> — if you allow notifications, we store a notification token for your phone to send match alerts, results and reminders. You can turn off reminders in Settings, or all notifications in your phone&apos;s settings.
        </li>
        <li>
          <strong>Photo cut-outs</strong> — when you add a player photo, a copy with the background removed is made on your phone and stored with the photo, for squad posters.
        </li>
        <li>
          <strong>On your phone only</strong> — matches you score, your mute, language and display settings are saved in your phone&apos;s storage.
        </li>
      </ul>
      <p>We do not collect your precise location, contacts, SMS, call logs or files other than photos you choose to upload.</p>

      <h2>How we use it</h2>
      <ul>
        <li>To run the app: sign-in, scoring, live scores, points tables, team approvals and player statistics.</li>
        <li>To show public pages such as live scorecards, tournament tables, team and player profiles.</li>
        <li>To show ads that keep the app free.</li>
        <li>To keep the service secure and fix problems.</li>
      </ul>
      <p>We do not sell your personal information.</p>

      <h2>Match predictions and statistics</h2>
      <p>
        Innings shows &quot;Who will win&quot;, score projections (over-wise runs, runs at 6 and 10 overs and at the end of an innings), match rates when they are switched on, tournament statistics and fantasy points. These are worked out only from the
        balls scored in the match and from teams&apos; past results on Innings. They use no personal information about you, and your choices for these views are saved only on your own phone.
      </p>
      <p>
        They are cricket analysis for fans and are for information only. Innings has no betting, wagering or real-money games: we do not take bets, pay out money, offer prizes or link to betting sites, and the figures must not be used for gambling. Fantasy points are for fun and carry no prize.
      </p>

      <h2>What is public</h2>
      <p>Live matches, scorecards, tournament tables, team pages, club pages and player profiles (name, photo, role, Player ID and statistics) can be seen by anyone. Phone numbers, email addresses and passwords are never shown publicly.</p>

      <h2>Service providers</h2>
      <ul>
        <li>Supabase — database, realtime updates and image storage</li>
        <li>Vercel — website and app hosting</li>
        <li>Google — sign-in with Google, Firebase Cloud Messaging (notifications) and AdMob advertising</li>
      </ul>
      <p>Data is transferred over encrypted connections (HTTPS) and stored with these providers.</p>

      <h2>How long we keep data</h2>
      <p>We keep your account and profile until you delete your account. Match records remain part of tournament history; when you delete your account your name on old scorecards is no longer linked to you.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Edit your profile at any time in Account → Player profile.</li>
        <li>
          Delete your account and personal data in the app: Account → Delete account, or see <Link href="/delete-account">how to delete your account</Link>.
        </li>
        <li>Reset or limit ad personalisation in your Android settings (Settings → Google → Ads).</li>
      </ul>

      <h2>Children</h2>
      <p>{SITE.name} is meant for a general audience and is not directed at children under 13. If you believe a child has given us personal information, contact us and we will delete it.</p>

      <h2>Changes</h2>
      <p>We will update this page when the policy changes and change the date above.</p>

      <h2>Contact</h2>
      <p>{email ? <>Email: <a href={`mailto:${email}`}>{email}</a></> : <>Use Account → Delete account for deletion requests, or contact the developer through the Google Play listing.</>}</p>
    </LegalPage>
  );
}
