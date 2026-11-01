import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DeleteAccountForm from "@/components/DeleteAccountForm";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delete account" };

export default async function DeleteAccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/account/delete");
  return (
    <div>
      <PageHeader title="Delete account" back="/account" />
      <div className="space-y-4 p-4">
        <div className="metal-card space-y-2 p-4 text-[14px] leading-relaxed text-ink-2">
          <p className="font-semibold text-ink">This permanently deletes:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Your sign-in details, name, phone/email and photo</li>
            <li>Your Player ID and career stats</li>
            <li>Teams and clubs you own, and tournaments you organise</li>
          </ul>
          <p className="pt-1">In teams you played for, your name stays on old scorecards as an unlinked player. Matches scored on this phone stay on this phone.</p>
        </div>
        <DeleteAccountForm />
      </div>
    </div>
  );
}
