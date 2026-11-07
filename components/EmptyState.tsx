import Link from "next/link";

/** A friendly empty screen that tells people what to do next, with the button to do it. */
export default function EmptyState({
  icon,
  title,
  text,
  action,
  second,
}: {
  icon: string;
  title: string;
  text: string;
  action: { href: string; label: string };
  second?: { href: string; label: string };
}) {
  return (
    <div className="metal-card flex flex-col items-center p-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-pitch/10 text-[32px]">{icon}</span>
      <p className="mt-3 text-[17px] font-bold text-ink">{title}</p>
      <p className="mt-1 max-w-[300px] text-[14px] leading-snug text-steel-500">{text}</p>
      <Link href={action.href} className="btn-primary mt-4 w-full max-w-[300px]">
        {action.label}
      </Link>
      {second && (
        <Link href={second.href} className="mt-2 text-[14px] font-semibold text-link">
          {second.label}
        </Link>
      )}
    </div>
  );
}
