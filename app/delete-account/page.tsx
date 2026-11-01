import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { SITE } from "@/lib/site";

export const metadata = { title: "Delete your account" };

export default function DeleteInfoPage() {
  return (
    <LegalPage title="Delete your Innings account" updated={SITE.updated}>
      <p>You can delete your {SITE.name} account and personal data yourself, at any time:</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Open the {SITE.name} app or website and sign in.</li>
        <li>Tap your name at the top of Home to open Account.</li>
        <li>Tap <strong>Delete account</strong>, type DELETE and confirm.</li>
      </ol>
      <p>
        <Link href="/account/delete">Go to Delete account</Link>
      </p>
      <h2>What is deleted</h2>
      <p>Your sign-in details (name, phone number or email, password hash), photo, Player ID, player profile and career statistics, plus teams and clubs you own and tournaments you organise. Deletion happens immediately.</p>
      <h2>What is kept</h2>
      <p>Scorecards of matches you played keep the player name entered by the scorer, without any link to your account. Matches saved on your own phone stay there until you remove them.</p>
      {SITE.supportEmail && (
        <p>
          Can&apos;t sign in? Email <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a> from your account&apos;s email or phone and we will delete it within 30 days.
        </p>
      )}
    </LegalPage>
  );
}
