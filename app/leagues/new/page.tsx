import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import NewTournamentForm from "@/components/NewTournamentForm";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create tournament" };

export default async function NewLeaguePage() {
  if (!hasDatabase) {
    return (
      <div>
        <PageHeader title="New tournament" />
        <DbNotice />
      </div>
    );
  }
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/leagues/new");
  return (
    <div>
      <PageHeader title="New tournament" subtitle="Tournament head" />
      <NewTournamentForm />
    </div>
  );
}
