"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

export default function BottomSheet({
  open,
  title,
  subtitle,
  onClose,
  dismissible = true,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose?: () => void;
  dismissible?: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        aria-label="Close"
        className="absolute inset-0 bg-navy/60 backdrop-blur-sm"
        onClick={() => dismissible && onClose?.()}
        tabIndex={-1}
      />
      <div
        className="glass relative w-full max-w-md animate-pop rounded-t-[28px] border-b-0 bg-white px-5 pt-3"
        style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom))", maxHeight: "88dvh", overflowY: "auto" }}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-black/10" />
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="display text-[26px] font-bold leading-tight">{title}</h2>
            {subtitle && <p className="muted mt-0.5 text-[13px]">{subtitle}</p>}
          </div>
          {dismissible && onClose && (
            <button onClick={onClose} aria-label="Close" className="rounded-full bg-black/[0.04] p-2 text-steel-300 active:bg-black/[0.06]">
              <X size={18} />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export function ChoiceGrid<T extends string>({
  options,
  value,
  onChange,
  cols = 2,
}: {
  options: { value: T; label: string; hint?: string | null; disabled?: boolean }[];
  value: T | null;
  onChange: (v: T) => void;
  cols?: 2 | 3;
}) {
  return (
    <div className={`grid gap-2 ${cols === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`rounded-2xl border px-3 py-3 text-left text-[14px] font-medium transition active:scale-[0.98] disabled:opacity-35 ${
              active ? "border-pitch bg-pitch/10 text-ink ring-1 ring-pitch" : "border-black/10 bg-black/[0.03] text-steel-100"
            }`}
          >
            <span className="block truncate">{o.label}</span>
            {o.hint && <span className="mt-0.5 block truncate text-[11px] text-steel-500">{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}
