import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, MessageCircle, Trophy, ExternalLink } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import CopyLink from "@/components/CopyLink";
import RegisterTeamForm, { CopyText, WithdrawButton } from "@/components/RegisterTeamForm";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";
import { featureOn } from "@/lib/feature-flags";
import { BALL_LABEL } from "@/lib/poster-dates";
import { PAYMENT_LABEL, registrationState, rupees, type PaymentMethod } from "@/lib/registration";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team registration" };

const FORMAT: Record<string, string> = { FRIENDLY_SERIES: "Series", SINGLE_ROUND_ROBIN: "Round robin", DOUBLE_ROUND_ROBIN: "Double round robin", KNOCKOUT: "Knockout", GROUP_STAGE_KNOCKOUT: "Pools + playoffs" };
const STATUS: Record<string, { label: string; cls: string }> = {
  SUBMITTED: { label: "Waiting for approval", cls: "bg-amberx/15 text-amberx-soft" },
  APPROVED: { label: "Approved", cls: "bg-pitch/15 text-pitch-deep" },
  REJECTED: { label: "Changes needed", cls: "bg-leather/10 text-leather" },
  DRAFT: { label: "Draft", cls: "bg-black/5 text-steel-700" },
  INVITED: { label: "Invited", cls: "bg-black/5 text-steel-700" },
};
const day = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric" });
const wa = (n: string) => `https://wa.me/${n.replace(/\D/g, "").replace(/^0/, "92")}`;

export default async function RegisterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  if (!(await featureOn("registration"))) notFound();
  const user = await getSessionUser();
  const t = await prisma.tournament.findUnique({
    where: { id },
    include: { club: { select: { name: true } }, teams: { select: { id: true, name: true, teamId: true, captainId: true, registrationStatus: true, paymentStatus: true, reviewNote: true, selfRegistered: true } } },
  });
  if (!t) notFound();
  const taken = t.teams.filter((x) => x.registrationStatus === "APPROVED" || x.registrationStatus === "SUBMITTED").length;
  const st = registrationState(t, taken);
  const methods = (Array.isArray(t.paymentMethods) ? t.paymentMethods : []) as unknown as PaymentMethod[];
  const mine = user ? t.teams.filter((x) => x.captainId === user.id) : [];
  const myTeams = user
    ? (await prisma.team.findMany({ where: { ownerId: user.id }, select: { id: true, name: true, _count: { select: { players: true } } }, orderBy: { createdAt: "desc" } })).filter((x) => !t.teams.some((e) => e.teamId === x.id))
    : [];
  const kind = t.seriesType ? "series" : "tournament";

  return (
    <div className="pb-10">
      <PageHeader title="Team registration" subtitle={t.title} back={`/leagues/${id}`} />
      <div className="space-y-4 p-4">
        <section className="metal-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[20px] font-bold leading-tight text-ink">{t.title}</p>
              {t.club && <p className="text-[13px] text-steel-500">by {t.club.name}</p>}
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${st.open ? "bg-pitch/15 text-pitch-deep" : "bg-black/5 text-steel-700"}`}>{st.open ? "Open" : "Closed"}</span>
          </div>
          <ul className="mt-3 space-y-1.5 text-[14px] text-ink">
            {t.startDate && (
              <li className="flex items-center gap-2">
                <CalendarDays size={16} className="text-steel-500" /> {day(t.startDate)}
                {t.endDate ? ` – ${day(t.endDate)}` : ""}
              </li>
            )}
            <li className="flex items-center gap-2">
              <MapPin size={16} className="text-steel-500" /> {[t.venue, t.city].filter(Boolean).join(", ")}
            </li>
            <li className="text-[13px] text-steel-700">
              {[FORMAT[t.format], `${t.oversPerInnings} overs`, BALL_LABEL[t.ballType], `${t.playersPerSide} a side`].filter(Boolean).join(" · ")}
            </li>
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#FFF8E1] p-3">
              <p className="text-[12px] font-semibold text-[#7a5a00]">Entry fee</p>
              <p className="text-[22px] font-extrabold text-ink">{t.entryFee ? rupees(t.entryFee) : "Free"}</p>
            </div>
            <div className="rounded-xl bg-canvas p-3">
              <p className="text-[12px] font-semibold text-steel-500">Teams</p>
              <p className="text-[22px] font-extrabold text-ink">
                {taken}
                {t.targetTeams ? <span className="text-[15px] font-semibold text-steel-500"> / {t.targetTeams}</span> : ""}
              </p>
            </div>
          </div>
          {t.registrationDeadline && <p className="mt-2 text-[13px] font-semibold text-leather">Last date to register: {day(t.registrationDeadline)}</p>}
          {t.prizeInfo && (
            <p className="mt-3 flex items-start gap-2 text-[14px] font-semibold text-ink">
              <Trophy size={17} className="mt-0.5 shrink-0 text-[#c9a227]" /> {t.prizeInfo}
            </p>
          )}
          {t.registrationNote && <p className="mt-3 whitespace-pre-line text-[14px] leading-relaxed text-steel-700">{t.registrationNote}</p>}
        </section>

        {!!t.entryFee && (methods.length > 0 || t.paymentLink) && (
          <section className="metal-card p-4">
            <h2 className="text-[16px] font-bold text-ink">How to pay {rupees(t.entryFee)}</h2>
            <p className="text-[13px] text-steel-500">Pay first, then register below with the transaction ID or a screenshot.</p>
            <ul className="mt-3 space-y-2">
              {methods.map((m, i) => (
                <li key={i} className="flex items-center gap-3 rounded-xl border border-black/10 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-bold uppercase tracking-wide text-steel-500">{m.method}{m.bank ? ` · ${m.bank}` : ""}</p>
                    {m.account && <p className="break-all text-[17px] font-bold text-ink tabular">{m.account}</p>}
                    {m.title && <p className="text-[13px] text-steel-700">{m.title}</p>}
                  </div>
                  {m.account && <CopyText text={m.account} label={`Copy ${m.method} account`} />}
                </li>
              ))}
            </ul>
            {t.paymentLink && (
              <a href={t.paymentLink} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-3 w-full">
                <ExternalLink size={17} /> Pay online
              </a>
            )}
          </section>
        )}

        {t.contactPhone && (
          <a href={wa(t.contactPhone)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] py-3 text-[15px] font-bold text-white">
            <MessageCircle size={18} /> Ask the organiser on WhatsApp
          </a>
        )}

        {mine.length > 0 && (
          <section className="metal-card divide-y divide-black/[0.06]">
            <h2 className="px-4 py-3 text-[16px] font-bold text-ink">Your registration</h2>
            {mine.map((e) => (
              <div key={e.id} className="space-y-1.5 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-ink">{e.name}</p>
                  <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${STATUS[e.registrationStatus]?.cls ?? ""}`}>{STATUS[e.registrationStatus]?.label ?? e.registrationStatus}</span>
                </div>
                {!!t.entryFee && <p className="text-[13px] text-steel-500">Entry fee: {PAYMENT_LABEL[e.paymentStatus] ?? e.paymentStatus}</p>}
                {e.registrationStatus === "REJECTED" && e.reviewNote && <p className="rounded-lg bg-leather/10 px-3 py-2 text-[13px] text-leather">Organiser: {e.reviewNote}</p>}
                {e.selfRegistered && e.registrationStatus !== "APPROVED" && <WithdrawButton entryId={e.id} />}
              </div>
            ))}
          </section>
        )}

        <section className="metal-card p-4">
          <h2 className="mb-3 text-[16px] font-bold text-ink">Register your team</h2>
          {!st.open ? (
            <p className="text-[14px] text-steel-700">{st.reason}</p>
          ) : !user ? (
            <Link href={`/login?next=/leagues/${id}/register`} className="btn-primary w-full">
              Sign in to register
            </Link>
          ) : myTeams.length === 0 ? (
            <div className="space-y-2">
              <p className="text-[14px] text-steel-700">{mine.length ? "All your teams are registered." : "First create your team and add its players, then open this registration link again to register."}</p>
              <Link href="/squads/new" className="btn-primary w-full">
                Create a team
              </Link>
            </div>
          ) : (
            <RegisterTeamForm tournamentId={id} teams={myTeams.map((x) => ({ id: x.id, name: x.name, players: x._count.players }))} fee={t.entryFee} />
          )}
        </section>

        <CopyLink label={`Registration link — share it with teams`} path={`/leagues/${id}/register`} shareText={`Register your team for ${t.title}${t.entryFee ? ` (entry ${rupees(t.entryFee)})` : ""} on Innings`} />
        <p className="text-center text-[12px] text-steel-500">Payments go straight to the organiser. Innings doesn&apos;t take or hold any money for this {kind}.</p>
      </div>
    </div>
  );
}
