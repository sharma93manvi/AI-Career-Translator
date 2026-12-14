"use client";

import clsx from "clsx";
import { Check, Copy, Loader2 } from "lucide-react";
import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Category, Source } from "@/lib/schemas";

export function Button({
  variant = "primary",
  size = "md",
  className,
  loading,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "success";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "h-8 px-3 text-sm",
        size === "md" && "h-10 px-5 text-sm",
        size === "lg" && "h-12 px-7 text-base",
        variant === "primary" &&
          "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:brightness-110",
        variant === "secondary" && "border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        variant === "success" && "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700",
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ className, children, id }: { className?: string; children: ReactNode; id?: string }) {
  return (
    <div id={id} className={clsx("rounded-2xl border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur", className)}>
      {children}
    </div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx("text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600", className)}>{children}</p>;
}

export const CATEGORY_STYLE: Record<Category, { label: string; chip: string; mark: string; dot: string }> = {
  employer: { label: "Employer", chip: "bg-indigo-50 text-indigo-700 ring-indigo-200", mark: "bg-indigo-100/80 decoration-indigo-400", dot: "bg-indigo-500" },
  title: { label: "Job title", chip: "bg-violet-50 text-violet-700 ring-violet-200", mark: "bg-violet-100/80 decoration-violet-400", dot: "bg-violet-500" },
  degree: { label: "Degree", chip: "bg-sky-50 text-sky-700 ring-sky-200", mark: "bg-sky-100/80 decoration-sky-400", dot: "bg-sky-500" },
  certification: { label: "Certification", chip: "bg-teal-50 text-teal-700 ring-teal-200", mark: "bg-teal-100/80 decoration-teal-400", dot: "bg-teal-500" },
  jargon: { label: "Jargon", chip: "bg-amber-50 text-amber-800 ring-amber-200", mark: "bg-amber-100/80 decoration-amber-400", dot: "bg-amber-500" },
  personal_details: { label: "Personal details", chip: "bg-rose-50 text-rose-700 ring-rose-200", mark: "bg-rose-100/80 decoration-rose-400", dot: "bg-rose-500" },
  other: { label: "Needs context", chip: "bg-slate-100 text-slate-700 ring-slate-200", mark: "bg-slate-200/80 decoration-slate-400", dot: "bg-slate-500" },
};

export function CategoryChip({ category }: { category: Category }) {
  const s = CATEGORY_STYLE[category];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", s.chip)}>
      <span className={clsx("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

const SOURCE_STYLE: Record<Source["type"], { label: string; cls: string }> = {
  resume: { label: "Your resume", cls: "bg-slate-100 text-slate-700 ring-slate-200 hover:bg-slate-200/70" },
  answer: { label: "Your answer", cls: "bg-sky-50 text-sky-700 ring-sky-200 hover:bg-sky-100" },
  confirmed_context: { label: "You confirmed", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100" },
};

/** Provenance chips: click to reveal the exact words each line is built from. */
export function SourceChips({ sources }: { sources: Source[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="mt-1.5">
      <div className="flex flex-wrap gap-1.5">
        {sources.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpen(open === i ? null : i)}
            aria-expanded={open === i}
            className={clsx("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset transition", SOURCE_STYLE[s.type].cls)}
          >
            {SOURCE_STYLE[s.type].label}
          </button>
        ))}
      </div>
      {open !== null && sources[open] && (
        <p className="mt-1.5 border-l-2 border-slate-300 pl-2.5 font-display text-[15px] italic leading-snug text-slate-600">
          &ldquo;{sources[open].quote}&rdquo;
        </p>
      )}
    </div>
  );
}

export function CopyButton({ text, label, className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full text-xs font-medium text-slate-500 transition hover:text-indigo-600",
        className,
      )}
      aria-label={label ?? "Copy"}
    >
      {done ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      {label && <span>{done ? "Copied" : label}</span>}
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "rounded-full px-4 py-1.5 text-sm font-medium transition",
            value === o.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressRing({ value, total, size = 88 }: { value: number; total: number; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const pct = total ? value / total : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="8" className="stroke-slate-100" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        className="stroke-emerald-500 transition-[stroke-dashoffset] duration-1000"
      />
    </svg>
  );
}
