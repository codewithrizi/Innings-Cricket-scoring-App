import PageHeader from "@/components/PageHeader";
import { SITE } from "@/lib/site";

export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div>
      <PageHeader title={title} subtitle={`Last updated ${updated}`} back="/" />
      <article className="space-y-4 p-4 pb-10 text-[15px] leading-relaxed text-ink-2 [&_h2]:pt-2 [&_h2]:text-[17px] [&_h2]:font-bold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_a]:font-semibold [&_a]:text-link">{children}
        <p className="border-t border-black/[0.08] pt-4 text-[13px] text-steel-500">
          {SITE.name} is owned and published by codewithrizi dev ({SITE.owner}).
        </p>
      </article>
    </div>
  );
}
