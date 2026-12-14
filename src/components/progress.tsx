"use client";

import clsx from "clsx";
import { Check, Code2, Loader2, PenLine, ScanSearch } from "lucide-react";
import { useEffect, useState } from "react";

import type { Stage } from "@/lib/api-client";
import type { Country } from "@/lib/schemas";
import { Card } from "./ui";

function useElapsed() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return s;
}

export function AnalyzeProgress({ country }: { country: Country }) {
  const elapsed = useElapsed();
  const messages = [
    `Reading your resume the way a recruiter in ${country} would…`,
    "Spotting employers, titles and degrees that need context…",
    "Finding jargon a recruiter might not recognize…",
    "Writing questions that bring out your scale and impact…",
  ];
  const msg = messages[Math.min(Math.floor(elapsed / 6), messages.length - 1)];
  return (
    <Card className="mx-auto mt-10 max-w-2xl overflow-hidden p-8 text-center sm:p-12">
      <div className="relative mx-auto size-20">
        <span className="absolute inset-0 animate-ping rounded-full bg-indigo-400/20" />
        <span className="relative grid size-20 place-items-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
          <ScanSearch className="size-9" aria-hidden />
        </span>
      </div>
      <h2 className="mt-8 font-display text-3xl text-slate-900">Building your Recruiter&apos;s View</h2>
      <p aria-live="polite" className="mt-3 text-slate-600">{msg}</p>
      <div className="mt-8 space-y-2.5">
        {[90, 70, 80].map((w, i) => (
          <div key={i} className="shimmer mx-auto h-3 rounded-full" style={{ width: `${w}%` }} />
        ))}
      </div>
      <p className="mt-6 text-xs text-slate-400">{elapsed}s · usually under a minute</p>
    </Card>
  );
}

const STAGES: { id: Stage; icon: typeof PenLine; title: string; detail: string }[] = [
  { id: "writing", icon: PenLine, title: "Writing your bullets", detail: "Using only your resume, your answers, and context you confirmed." },
  { id: "verifying", icon: ScanSearch, title: "AI fact-check", detail: "A separate Claude pass audits every line against your evidence." },
  { id: "checking", icon: Code2, title: "Code checks", detail: "Quotes, numbers and seniority words verified in plain code." },
];

export function TranslateProgress({ stage }: { stage: Stage }) {
  const elapsed = useElapsed();
  const current = STAGES.findIndex((s) => s.id === stage);
  return (
    <Card className="mx-auto mt-10 max-w-xl p-8 sm:p-10">
      <h2 className="font-display text-3xl text-slate-900">Translating your experience</h2>
      <p className="mt-2 text-sm text-slate-500">Three layers, so nothing invented reaches your resume.</p>
      <ol className="mt-8 space-y-5">
        {STAGES.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={s.id} className="flex gap-4">
              <span
                className={clsx(
                  "grid size-10 shrink-0 place-items-center rounded-full transition",
                  done ? "bg-emerald-500 text-white" : active ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/30" : "bg-slate-100 text-slate-400",
                )}
              >
                {done ? <Check className="size-5" /> : active ? <Loader2 className="size-5 animate-spin" /> : <s.icon className="size-5" />}
              </span>
              <div className={clsx("pt-1", !done && !active && "opacity-50")}>
                <p className="font-medium text-slate-900">{s.title}</p>
                <p className="text-sm text-slate-500">{s.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <p aria-live="polite" className="mt-8 text-center text-xs text-slate-400">{elapsed}s</p>
    </Card>
  );
}
