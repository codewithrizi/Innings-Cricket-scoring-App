import Image from "next/image";
import { redirect } from "next/navigation";
import { auth, googleEnabled } from "@/auth";
import { loginWithGoogle } from "@/app/actions";
import { hasDatabase } from "@/lib/prisma";
import GoogleButton from "@/components/GoogleButton";
import PhoneAuthForm from "@/components/PhoneAuthForm";
import DbNotice from "@/components/DbNotice";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const session = await auth();
  if (session?.user) redirect(next && next.startsWith("/") ? next : "/");

  return (
    <div className="px-5 pt-10">
      <div className="flex flex-col items-center text-center">
        <Image src="/logo.png" alt="Innings" width={84} height={84} className="rounded-[20px] shadow-metal" priority />
        <h1 className="mt-5 text-[28px] font-bold tracking-tight">Welcome to Innings</h1>
        <p className="muted mt-1 text-[14px]">Sign in to run tournaments, captain a team or join a squad.</p>
      </div>

      {!hasDatabase && (
        <div className="-mx-4 mt-6">
          <DbNotice />
        </div>
      )}

      <div className="mt-8 space-y-4">
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
            {error === "app" ? "Google sign-in timed out. Tap Continue with Google again." : "Sign-in didn't work. Try again."}
          </p>
        )}
        {googleEnabled && (
          <GoogleButton action={loginWithGoogle} next={next ?? ""} />
        )}
        {googleEnabled && (
          <div className="flex items-center gap-3 text-[12px] text-steel-500">
            <span className="h-px flex-1 bg-black/[0.06]" /> or use your phone <span className="h-px flex-1 bg-black/[0.06]" />
          </div>
        )}
        <PhoneAuthForm next={next ?? ""} />
        <p className="text-center text-[11px] leading-relaxed text-steel-700">
          No SMS codes: sign in with your phone number and password. By continuing you agree to the{" "}
          <a href="/terms" className="font-semibold text-link">Terms</a> and <a href="/privacy" className="font-semibold text-link">Privacy Policy</a>.
        </p>
        <p className="text-center text-[11px] text-steel-700">Made with <span className="text-leather">♥</span> by codewithrizi</p>
      </div>
    </div>
  );
}
