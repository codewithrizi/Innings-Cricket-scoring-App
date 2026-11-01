import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut, Shield, Trophy, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { logout } from "@/app/actions";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/account");
  return (
    <div>
      <PageHeader title={user.name ?? "Your account"} subtitle={user.email ?? "Signed in"} back="/" />
      <div className="space-y-2 p-4">
        {[
          { href: "/teams", label: "My teams", icon: Users },
          { href: "/clubs?mine=1", label: "My clubs", icon: Shield },
          { href: "/leagues?mine=1", label: "My tournaments", icon: Trophy },
        ].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="metal-card flex items-center gap-3 px-4 py-3.5 text-[15px] font-semibold text-ink">
            <Icon size={19} className="text-link" /> {label}
          </Link>
        ))}
        <form action={logout} className="pt-3">
          <button className="btn-ghost w-full text-leather">
            <LogOut size={18} /> Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
