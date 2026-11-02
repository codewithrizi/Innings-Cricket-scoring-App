import LegalPage from "@/components/LegalPage";
import { SITE } from "@/lib/site";

export const metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" updated={SITE.updated}>
      <p>By using {SITE.name} you agree to these terms.</p>
      <h2>Using the app</h2>
      <ul>
        <li>{SITE.name} is free. Scores, tables and statistics are provided as entered by scorers and organisers; we do not guarantee they are accurate.</li>
        <li>Only upload names and photos you have the right to share. Do not upload offensive or unlawful content.</li>
        <li>Organisers and captains are responsible for the teams, players and tournaments they create.</li>
        <li>{SITE.name} must not be used for betting or gambling.</li>
      </ul>
      <h2>Predictions, statistics and fantasy points</h2>
      <p>
        Win chance, score projections, match rates, statistics and fantasy points are estimates worked out from the match and are for information and entertainment only. They may be wrong. Innings does not offer betting, wagering, real-money games or prizes, and you must not use the app or its figures for gambling.
      </p>
      <h2>Accounts</h2>
      <p>Keep your password private. You can delete your account at any time from Account → Delete account. We may remove content or accounts that break these terms.</p>
      <h2>Liability</h2>
      <p>The app is provided as is. To the extent allowed by law, we are not liable for losses arising from its use.</p>
      <h2>Contact</h2>
      <p>{SITE.supportEmail ? <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a> : "Contact the developer through the Google Play listing."}</p>
    </LegalPage>
  );
}
