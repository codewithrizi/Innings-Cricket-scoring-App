import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import ClubForm from "@/components/ClubForm";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create club" };

export default async function NewClubPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (!hasDatabase) return <DbNotice />;
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/clubs/new");
  return (
    <div>
      <PageHeader title="Create club" subtitle={next === "/leagues/new" ? "Step 1: your club. Step 2: the tournament" : undefined} back="/clubs" />
      <ClubForm next={next === "/leagues/new" ? "tournament" : null} clubId={null} initial={{ name: "", city: "", year: "", balls: [], about: "", color: "#12A150", logo: null }} />
    </div>
  );
}
