import Image from "next/image";
import { redirect } from "next/navigation";
import { auth, googleEnabled } from "@/auth";
import { loginWithGoogle } from "@/app/actions";
import { hasDatabase } from "@/lib/prisma";
import PhoneAuthForm from "@/components/PhoneAuthForm";
import DbNotice from "@/components/DbNotice";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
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
        {googleEnabled && (
          <form action={loginWithGoogle}>
            <input type="hidden" name="next" value={next ?? ""} />
            <button className="flex w-full items-center justify-center gap-3 rounded-xl border border-black/15 bg-white px-5 py-3.5 text-[15px] font-semibold text-ink shadow-metal active:scale-[0.98]">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
              Continue with Google
            </button>
          </form>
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
