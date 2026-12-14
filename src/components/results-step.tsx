"use client";

import clsx from "clsx";
import {
  ArrowRight,
  Check,
  Copy,
  CircleAlert,
  CircleCheck,
  Download,
  FileText,
  KeyRound,
  IdCard,
  PencilLine,
  RotateCcw,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { Checks, ClaimResult, Role, SourcedText, Translation } from "@/lib/schemas";
import { Button, Card, CopyButton, Eyebrow, ProgressRing, SourceChips } from "./ui";

type Tab = "resume" | "linkedin" | "keywords" | "guardrail";

export function ResultsStep(props: { translation: Translation; checks: Checks; onEdit: () => void; onStartOver: () => void }) {
  const { translation: t, checks, onEdit, onStartOver } = props;
  const [tab, setTab] = useState<Tab>("resume");
  const [copiedAll, setCopiedAll] = useState(false);
  const claim = (id: string): ClaimResult => checks.claims[id] ?? { claimId: id, status: "held", reasons: ["Not checked."] };

  const held: { where: string; text: string; reasons: string[] }[] = [];
  t.roles.forEach((role, r) =>
    role.bullets.forEach((b, i) => {
      const c = claim(`R${r + 1}-B${i + 1}`);
      if (c.status === "held") held.push({ where: `${role.title_original} · ${role.employer_original}`, text: b.text, reasons: c.reasons });
    }),
  );
  t.summary.forEach((s, i) => {
    const c = claim(`S${i + 1}`);
    if (c.status === "held") held.push({ where: "Summary", text: s.text, reasons: c.reasons });
  });
  if (t.linkedin_headline.text && claim("H").status === "held")
    held.push({ where: "LinkedIn headline", text: t.linkedin_headline.text, reasons: claim("H").reasons });

  const visibleSummary = t.summary.filter((_, i) => claim(`S${i + 1}`).status !== "held");
  const headlineOk = t.linkedin_headline.text && claim("H").status !== "held";
  const evidenced = t.keywords.filter((k) => k.status === "evidenced_not_used");
  const total = checks.counts.ready + checks.counts.check + checks.counts.held;

  const exportText = buildExport(t, claim);

  const tabs: { id: Tab; label: string; icon: typeof FileText; badge?: number }[] = [
    { id: "resume", label: "Resume", icon: FileText },
    { id: "linkedin", label: "LinkedIn", icon: IdCard },
    ...(t.keywords.length ? [{ id: "keywords" as Tab, label: "Keyword match", icon: KeyRound, badge: evidenced.length }] : []),
    { id: "guardrail", label: "Guardrail log", icon: ShieldCheck, badge: held.length },
  ];

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Eyebrow>Step 4 · Your translation</Eyebrow>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-slate-900 sm:text-5xl">Same experience. Now legible.</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await navigator.clipboard.writeText(exportText);
              setCopiedAll(true);
              setTimeout(() => setCopiedAll(false), 1500);
            }}
          >
            {copiedAll ? <Check className="size-3.5 text-emerald-600" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copiedAll ? "Copied" : "Copy all"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const url = URL.createObjectURL(new Blob([exportText], { type: "text/plain" }));
              const a = Object.assign(document.createElement("a"), { href: url, download: "career-translator.txt" });
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            <Download className="size-3.5" aria-hidden /> Download
          </Button>
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <PencilLine className="size-3.5" aria-hidden /> Edit answers
          </Button>
          <Button variant="ghost" size="sm" onClick={onStartOver}>
            <RotateCcw className="size-3.5" aria-hidden /> Start over
          </Button>
        </div>
      </div>

      {/* Trust panel */}
      <Card className="mt-8 grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="relative mx-auto">
          <ProgressRing value={checks.counts.ready} total={total} size={104} />
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-2xl font-semibold tabular-nums text-slate-900">
                {checks.counts.ready}/{total}
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">verified</p>
            </div>
          </div>
        </div>
        <div>
          <p className="text-lg font-semibold text-slate-900">
            {checks.counts.held === 0 && checks.counts.check === 0
              ? "Every line traces back to something you provided."
              : `${checks.counts.ready} lines verified${checks.counts.check ? `, ${checks.counts.check} worth a second look` : ""}${checks.counts.held ? `, ${checks.counts.held} held back` : ""}.`}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Each line was fact-checked by a second AI pass <em>and</em> by code that confirms every quote, number and
            seniority word exists in your resume, your answers, or context you confirmed.{" "}
            <Link href="/how-it-works" className="font-medium text-indigo-600 hover:underline">
              How the guardrail works
            </Link>
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Legend cls="bg-emerald-50 text-emerald-700 ring-emerald-200" label={`${checks.counts.ready} ready to use`} />
            {checks.counts.check > 0 && <Legend cls="bg-amber-50 text-amber-800 ring-amber-200" label={`${checks.counts.check} double-check`} />}
            {checks.counts.held > 0 && (
              <button type="button" onClick={() => setTab("guardrail")} className="rounded-full transition hover:brightness-95">
                <Legend cls="bg-rose-50 text-rose-700 ring-rose-200" label={`${checks.counts.held} held back: see why →`} />
              </button>
            )}
          </div>
        </div>
      </Card>

      {t.declined_requests.map((d, i) => (
        <div key={i} className="mt-4 flex gap-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-white p-5">
          <ShieldCheck className="mt-0.5 size-6 shrink-0 text-indigo-600" aria-hidden />
          <div>
            <p className="font-semibold text-slate-900">We kept this honest</p>
            <p className="mt-1 leading-relaxed text-slate-700">{d}</p>
          </div>
        </div>
      ))}

      {/* Tabs */}
      <div role="tablist" aria-label="Results" className="mt-8 flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map(({ id, label, icon: Icon, badge }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={clsx(
              "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition",
              tab === id ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800",
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
            {badge ? (
              <span className={clsx("rounded-full px-1.5 text-[11px]", id === "guardrail" ? "bg-rose-100 text-rose-700" : "bg-indigo-100 text-indigo-700")}>
                {badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="mt-6" role="tabpanel">
        {tab === "resume" && (
          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Professional summary</h2>
                <CopyButton text={visibleSummary.map((s) => s.text).join(" ")} label="Copy" />
              </div>
              <div className="mt-3 space-y-3">
                {t.summary.map((s, i) => {
                  const c = claim(`S${i + 1}`);
                  if (c.status === "held") return null;
                  return <Line key={i} line={s} result={c} large />;
                })}
                {!visibleSummary.length && <p className="text-sm text-slate-500">No summary sentence passed the checks. See the guardrail log.</p>}
              </div>
            </Card>

            {t.roles.map((role, r) => (
              <RoleCard key={r} role={role} index={r + 1} checks={checks} claim={claim} />
            ))}

            {t.notes_for_user.length > 0 && (
              <Card className="p-6">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Notes for you</h2>
                <ul className="mt-3 space-y-2">
                  {t.notes_for_user.map((n, i) => (
                    <li key={i} className="flex gap-2.5 text-sm text-slate-700">
                      <ArrowRight className="mt-0.5 size-4 shrink-0 text-indigo-500" aria-hidden /> {n}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}

        {tab === "linkedin" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Headline</h2>
                {headlineOk && <CopyButton text={t.linkedin_headline.text} label="Copy" />}
              </div>
              {headlineOk ? (
                <>
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center gap-3">
                      <span className="grid size-12 place-items-center rounded-full bg-gradient-to-br from-slate-700 to-slate-500 text-white">
                        <IdCard className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">You</p>
                        <p className="text-sm leading-snug text-slate-700">{t.linkedin_headline.text}</p>
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-right text-xs tabular-nums text-slate-400">{t.linkedin_headline.text.length}/220</p>
                  <SourceChips sources={t.linkedin_headline.sources} />
                </>
              ) : (
                <p className="mt-3 text-sm text-slate-500">The headline didn&apos;t pass the checks. See the guardrail log.</p>
              )}
            </Card>
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">About section opener</h2>
                <CopyButton text={visibleSummary.map((s) => s.text).join(" ")} label="Copy" />
              </div>
              <p className="mt-4 leading-relaxed text-slate-700">{visibleSummary.map((s) => s.text).join(" ")}</p>
              {t.roles.some((r) => r.title_note) && (
                <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                  {t.roles.filter((r) => r.title_note).map((r, i) => (
                    <p key={i} className="text-sm text-violet-800">
                      <span className="font-medium">{r.title_original}:</span> {r.title_note}
                    </p>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === "keywords" && <KeywordsPanel translation={t} />}

        {tab === "guardrail" && (
          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex gap-3">
                <ShieldCheck className="size-6 shrink-0 text-indigo-600" aria-hidden />
                <div>
                  <p className="font-semibold text-slate-900">
                    {held.length ? `The guardrail held back ${held.length} line${held.length > 1 ? "s" : ""}.` : "Nothing was held back."}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {held.length
                      ? "These include something that isn't in your resume, your answers, or context you confirmed. If a line is true, add the fact in your answers and translate again."
                      : "Every line traced back to your evidence."}
                    {!checks.aiCheckRan && " The AI fact-check didn't run this time, so nothing was marked fully verified."}
                  </p>
                </div>
              </div>
            </Card>
            {held.map((h, i) => (
              <Card key={i} className="border-rose-200 p-5">
                <div className="flex items-start gap-3">
                  <ShieldX className="mt-0.5 size-5 shrink-0 text-rose-500" aria-hidden />
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{h.where}</p>
                    <p className="mt-1 text-slate-500 line-through decoration-rose-400/70">{h.text}</p>
                    <ul className="mt-2 space-y-1">
                      {h.reasons.map((r, j) => (
                        <li key={j} className="text-sm text-rose-800">
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>
            ))}
            {Object.values(checks.roleFlags).flat().map((f, i) => (
              <p key={i} className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {f}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return <span className={clsx("rounded-full px-2.5 py-1 font-medium ring-1 ring-inset", cls)}>{label}</span>;
}

function Line({ line, result, large }: { line: SourcedText; result: ClaimResult; large?: boolean }) {
  return (
    <div className="group">
      <div className="flex items-start gap-2.5">
        {result.status === "check" ? (
          <CircleAlert className="mt-1 size-4 shrink-0 text-amber-500" aria-label="Worth a second look" />
        ) : (
          <CircleCheck className="mt-1 size-4 shrink-0 text-emerald-500" aria-label="Verified" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className={clsx("leading-relaxed text-slate-800", large && "text-[17px]")}>{line.text}</p>
            <CopyButton text={line.text} className="mt-1 opacity-0 transition group-hover:opacity-100 focus:opacity-100" />
          </div>
          <SourceChips sources={line.sources} />
          {result.status === "check" &&
            result.reasons.map((r, i) => (
              <p key={i} className="mt-1 text-xs text-amber-800">
                {r}
              </p>
            ))}
        </div>
      </div>
    </div>
  );
}

function RoleCard({
  role,
  index,
  checks,
  claim,
}: {
  role: Role;
  index: number;
  checks: Checks;
  claim: (id: string) => ClaimResult;
}) {
  const [view, setView] = useState<"after" | "before">("after");
  const visible = role.bullets.map((b, i) => ({ b, c: claim(`R${index}-B${i + 1}`) })).filter(({ c }) => c.status !== "held");
  const hasBefore = role.original_lines.length > 0;

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-6 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">{role.title_original}</h3>
            <p className="text-slate-600">
              {role.employer_original}
              {role.employer_context && <span className="text-slate-400"> · {role.employer_context}</span>}
            </p>
          </div>
          {hasBefore && (
            <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-xs lg:hidden">
              {(["before", "after"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={clsx("rounded-full px-3 py-1 font-medium", view === v ? "bg-white shadow-sm" : "text-slate-500")}
                >
                  {v === "before" ? "As written" : "Translated"}
                </button>
              ))}
            </div>
          )}
        </div>
        {role.title_note && (
          <p className="mt-2 inline-flex rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700 ring-1 ring-inset ring-violet-200">
            {role.title_note}
          </p>
        )}
        {(checks.roleFlags[index] ?? []).map((f, i) => (
          <p key={i} className="mt-2 text-xs text-amber-800">
            {f}
          </p>
        ))}
      </div>

      <div className={clsx("grid", hasBefore && "lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]")}>
        {hasBefore && (
          <div className={clsx("border-slate-100 bg-slate-50/60 px-6 py-5 lg:block lg:border-r", view === "before" ? "block" : "hidden")}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">As written</p>
            <ul className="space-y-2.5">
              {role.original_lines.map((l, i) => (
                <li key={i} className="font-mono text-[12.5px] leading-relaxed text-slate-500">
                  {l}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className={clsx("px-6 py-5 lg:block", hasBefore && view === "before" ? "hidden" : "block")}>
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Translated <ArrowRight className="size-3" aria-hidden />
          </p>
          <div className="space-y-4">
            {visible.map(({ b, c }, i) => (
              <Line key={i} line={b} result={c} />
            ))}
            {!visible.length && <p className="text-sm text-slate-500">No bullets for this role passed the checks. See the guardrail log.</p>}
          </div>
        </div>
      </div>
    </Card>
  );
}

function KeywordsPanel({ translation: t }: { translation: Translation }) {
  const groups = [
    {
      status: "evidenced_not_used",
      title: "You have this. Use their words.",
      sub: "Your evidence shows it, but your resume doesn't use the posting's term.",
      cls: "border-emerald-200 bg-emerald-50/50",
      chip: "bg-emerald-600 text-white",
    },
    { status: "already_used", title: "Already on your resume", sub: "Good match. Nothing to change.", cls: "border-slate-200", chip: "bg-slate-200 text-slate-700" },
    {
      status: "no_evidence",
      title: "Not shown in what you provided",
      sub: "Add these only if they're genuinely true. We never add them for you.",
      cls: "border-dashed border-slate-300",
      chip: "bg-white text-slate-600 ring-1 ring-inset ring-slate-300",
    },
  ] as const;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {groups.map((g) => {
        const items = t.keywords.filter((k) => k.status === g.status);
        return (
          <Card key={g.status} className={clsx("p-5", g.cls)}>
            <p className="font-semibold text-slate-900">{g.title}</p>
            <p className="mt-1 text-xs text-slate-500">{g.sub}</p>
            <div className="mt-4 space-y-3">
              {items.map((k) => (
                <div key={k.keyword}>
                  <span className={clsx("inline-block rounded-full px-2.5 py-0.5 text-sm font-medium", g.chip)}>{k.keyword}</span>
                  {g.status !== "already_used" && <p className="mt-1.5 text-sm text-slate-600">{k.suggestion}</p>}
                  {k.evidence_quote && g.status === "evidenced_not_used" && (
                    <p className="mt-1 border-l-2 border-emerald-300 pl-2 font-display text-[15px] italic text-slate-600">
                      &ldquo;{k.evidence_quote}&rdquo;
                    </p>
                  )}
                </div>
              ))}
              {!items.length && <p className="text-sm text-slate-400">None</p>}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function buildExport(t: Translation, claim: (id: string) => ClaimResult): string {
  const ok = (id: string) => claim(id).status !== "held";
  const lines: string[] = [];
  if (t.linkedin_headline.text && ok("H")) lines.push("LINKEDIN HEADLINE", t.linkedin_headline.text, "");
  lines.push("SUMMARY", t.summary.filter((_, i) => ok(`S${i + 1}`)).map((s) => s.text).join(" "));
  t.roles.forEach((role, r) => {
    lines.push("", `${role.title_original} | ${role.employer_original}`);
    if (role.employer_context) lines.push(`(${role.employer_context})`);
    if (role.title_note) lines.push(`[${role.title_note}]`);
    role.bullets.forEach((b, i) => {
      if (ok(`R${r + 1}-B${i + 1}`)) lines.push(`- ${b.text}`);
    });
  });
  return lines.join("\n");
}
