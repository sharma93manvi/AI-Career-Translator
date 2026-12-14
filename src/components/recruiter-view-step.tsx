"use client";

import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, CircleAlert, GraduationCap, Sparkles } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { CREDENTIAL_POINTERS } from "@/lib/samples";
import type { Analysis, Category, Country, RecruiterItem } from "@/lib/schemas";
import { NONE_FIT, type Decision } from "./career-translator";
import { Button, CATEGORY_STYLE, Card, CategoryChip, Eyebrow } from "./ui";

const COUNT_LABEL: Record<Category, [string, string]> = {
  employer: ["employer", "employers"],
  title: ["job title", "job titles"],
  degree: ["degree", "degrees"],
  certification: ["certification", "certifications"],
  jargon: ["jargon term", "jargon terms"],
  personal_details: ["personal detail to remove", "personal details to remove"],
  other: ["item needing context", "items needing context"],
};

type Span = { start: number; end: number; item: RecruiterItem; n: number };

/** Locate each flagged phrase in the resume so it can be highlighted in place. */
function findSpans(resume: string, items: RecruiterItem[]): Span[] {
  const lower = resume.toLowerCase();
  const spans: Span[] = [];
  items.forEach((item, i) => {
    const needle = item.original_text.trim();
    if (!needle) return;
    let start = resume.indexOf(needle);
    if (start < 0) start = lower.indexOf(needle.toLowerCase());
    if (start >= 0) spans.push({ start, end: start + needle.length, item, n: i + 1 });
  });
  spans.sort((a, b) => a.start - b.start);
  return spans.filter((s, i) => i === 0 || s.start >= spans[i - 1].end); // drop overlaps
}

export function RecruiterViewStep(props: {
  analysis: Analysis;
  resume: string;
  country: Country;
  decisions: Record<string, Decision>;
  setDecision: (id: string, d: Partial<Decision>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const { analysis, resume, country, decisions, setDecision, onBack, onNext } = props;
  const [active, setActive] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const spans = useMemo(() => findSpans(resume, analysis.items), [resume, analysis.items]);

  const decidable = analysis.items.filter((i) => i.category !== "personal_details");
  const decided = decidable.filter((i) =>
    i.category === "title" ? decisions[i.id]?.title : decisions[i.id]?.confirmed,
  ).length;
  const counts = analysis.items.reduce<Partial<Record<Category, number>>>((acc, i) => {
    acc[i.category] = (acc[i.category] ?? 0) + 1;
    return acc;
  }, {});

  const focusCard = (id: string) => {
    setActive(id);
    document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const focusMark = (id: string) => {
    setActive(id);
    const mark = document.getElementById(`mark-${id}`);
    const panel = panelRef.current;
    if (mark && panel) panel.scrollTo({ top: mark.offsetTop - panel.clientHeight / 3, behavior: "smooth" });
  };

  return (
    <div>
      <header className="max-w-3xl">
        <Eyebrow>Step 2 · Recruiter&apos;s view</Eyebrow>
        <h1 className="mt-2 font-display text-4xl tracking-tight text-slate-900 sm:text-5xl">
          Here&apos;s what a recruiter in {country} sees.
        </h1>
        <div className="mt-5 flex gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 p-4 text-slate-700">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-indigo-600" aria-hidden />
          <p className="leading-relaxed">{analysis.opening_note}</p>
        </div>
        {analysis.resume_too_thin && analysis.thin_resume_message && (
          <div className="mt-3 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p>{analysis.thin_resume_message}</p>
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          {(Object.keys(counts) as Category[]).map((c) => (
            <span key={c} className={clsx("rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset", CATEGORY_STYLE[c].chip)}>
              {counts[c]} {COUNT_LABEL[c][counts[c] === 1 ? 0 : 1]}
            </span>
          ))}
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Annotated resume */}
        <div className="lg:sticky lg:top-36 lg:self-start">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <p className="text-sm font-medium text-slate-900">Your resume, through a recruiter&apos;s eyes</p>
              <p className="text-xs text-slate-400">Click a highlight</p>
            </div>
            <div ref={panelRef} className="grain relative max-h-[38vh] overflow-y-auto px-5 py-4 lg:max-h-[calc(100vh-15rem)]">
              <pre className="whitespace-pre-wrap font-mono text-[12.5px] leading-[1.9] text-slate-700">
                {renderAnnotated(resume, spans, active, focusCard, setActive)}
              </pre>
            </div>
          </Card>
        </div>

        {/* Translation cards */}
        <div className="space-y-4">
          {analysis.items.map((item, i) => (
            <ItemCard
              key={item.id}
              n={i + 1}
              item={item}
              country={country}
              decision={decisions[item.id]}
              setDecision={(d) => setDecision(item.id, d)}
              active={active === item.id}
              onFocus={() => focusMark(item.id)}
            />
          ))}
        </div>
      </div>

      <div className="sticky bottom-4 z-20 mt-10">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 pl-5 shadow-xl shadow-slate-900/5 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm">
            <p className="font-medium text-slate-900">
              {decided} of {decidable.length} reviewed
            </p>
            <p className="text-xs text-slate-500">Anything you don&apos;t confirm is simply left out. Nothing is guessed.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onBack}>
              <ArrowLeft className="size-4" aria-hidden /> Back
            </Button>
            <Button onClick={onNext}>
              Next: fill the gaps <ArrowRight className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function renderAnnotated(
  resume: string,
  spans: Span[],
  active: string | null,
  onClick: (id: string) => void,
  onHover: (id: string | null) => void,
) {
  const out: React.ReactNode[] = [];
  let cursor = 0;
  for (const s of spans) {
    if (s.start > cursor) out.push(resume.slice(cursor, s.start));
    const style = CATEGORY_STYLE[s.item.category];
    out.push(
      <mark
        key={s.item.id}
        id={`mark-${s.item.id}`}
        onClick={() => onClick(s.item.id)}
        onMouseEnter={() => onHover(s.item.id)}
        onMouseLeave={() => onHover(null)}
        className={clsx(
          "cursor-pointer rounded px-0.5 text-slate-900 underline decoration-2 underline-offset-4 transition",
          style.mark,
          active === s.item.id && "ring-2 ring-indigo-400 ring-offset-1",
        )}
      >
        {resume.slice(s.start, s.end)}
        <sup className={clsx("ml-0.5 rounded-full px-1 font-sans text-[9px] font-bold text-white", style.dot)}>{s.n}</sup>
      </mark>,
    );
    cursor = s.end;
  }
  out.push(resume.slice(cursor));
  return out;
}

function ItemCard(props: {
  n: number;
  item: RecruiterItem;
  country: Country;
  decision: Decision | undefined;
  setDecision: (d: Partial<Decision>) => void;
  active: boolean;
  onFocus: () => void;
}) {
  const { n, item, country, decision, setDecision, active, onFocus } = props;
  const style = CATEGORY_STYLE[item.category];
  const d = decision ?? { context: "", confirmed: false, title: null };
  const isTitle = item.category === "title";
  const isPersonal = item.category === "personal_details";
  const settled = isTitle ? !!d.title : d.confirmed;

  return (
    <Card
      id={`card-${item.id}`}
      className={clsx(
        "scroll-mt-40 p-5 transition",
        active && "ring-2 ring-indigo-300",
        settled && !isPersonal && "border-emerald-200 bg-emerald-50/30",
      )}
    >
      <div onMouseEnter={onFocus} onFocusCapture={onFocus}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className={clsx("grid size-6 place-items-center rounded-full text-[11px] font-bold text-white", style.dot)}>{n}</span>
            <CategoryChip category={item.category} />
            {item.confidence === "low" && !isPersonal && (
              <span className="text-xs text-amber-700">Uncertain draft: please check</span>
            )}
          </div>
          {settled && !isPersonal && (
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="size-3.5" aria-hidden /> Reviewed
            </span>
          )}
        </div>

        <p className="mt-3 font-display text-xl leading-snug text-slate-900">&ldquo;{item.original_text}&rdquo;</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.why_it_matters}</p>

        {isTitle ? (
          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Closest local equivalent</p>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={`Equivalent for ${item.original_text}`}>
              {[...item.na_equivalents, NONE_FIT].map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={d.title === t}
                  onClick={() => setDecision({ title: d.title === t ? null : t })}
                  className={clsx(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition",
                    d.title === t
                      ? t === NONE_FIT
                        ? "bg-slate-800 text-white ring-slate-800"
                        : "bg-violet-600 text-white ring-violet-600"
                      : "bg-white text-slate-700 ring-slate-200 hover:ring-violet-300",
                  )}
                >
                  {t === NONE_FIT ? "None of these fit" : t}
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-xs text-slate-500">
              Your official title stays on your resume. The equivalent goes beside it, in your summary or LinkedIn headline.
            </p>
          </div>
        ) : isPersonal ? (
          <div className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-900">
            <span className="font-medium">Suggestion: </span>
            {item.suggested_context}
          </div>
        ) : (
          <div className="mt-4">
            <label className="text-xs font-medium uppercase tracking-wide text-slate-500" htmlFor={`ctx-${item.id}`}>
              Context to add beside it
            </label>
            <textarea
              id={`ctx-${item.id}`}
              rows={2}
              value={d.context}
              onChange={(e) => setDecision({ context: e.target.value })}
              placeholder="Add a short, factual description in your own words"
              className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
            />
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">Edit freely. Only used once you confirm it.</p>
              <Button
                size="sm"
                variant={d.confirmed ? "success" : "secondary"}
                disabled={!d.context.trim()}
                onClick={() => setDecision({ confirmed: !d.confirmed })}
                aria-pressed={d.confirmed}
              >
                {d.confirmed ? (
                  <>
                    <Check className="size-3.5" aria-hidden /> Confirmed
                  </>
                ) : (
                  "Confirm it's accurate"
                )}
              </Button>
            </div>
            {(item.category === "degree" || item.category === "certification") && (
              <details className="group mt-3 rounded-xl bg-sky-50/70 px-4 py-3 text-sm text-sky-900">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-medium">
                  <GraduationCap className="size-4" aria-hidden /> Getting it evaluated: options to research
                </summary>
                <p className="mt-2 leading-relaxed text-sky-900/80">{CREDENTIAL_POINTERS[country]}</p>
              </details>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
