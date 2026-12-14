"use client";

import clsx from "clsx";
import { Check, KeyRound } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { ApiError, postAnalyze, postTranslate, type Stage } from "@/lib/api-client";
import type { Analysis, AnswerItem, Checks, ConfirmedItem, Country, Translation } from "@/lib/schemas";
import { AnalyzeProgress, TranslateProgress } from "./progress";
import { QuestionsStep } from "./questions-step";
import { RecruiterViewStep } from "./recruiter-view-step";
import { ResultsStep } from "./results-step";
import { StartStep } from "./start-step";
import { Button, Card } from "./ui";

export type Step = "start" | "view" | "questions" | "results";
export type Decision = { context: string; confirmed: boolean; title: string | null };
export const NONE_FIT = "__none__";

const STEPS: { id: Step; label: string }[] = [
  { id: "start", label: "Your resume" },
  { id: "view", label: "Recruiter's view" },
  { id: "questions", label: "Fill the gaps" },
  { id: "results", label: "Translation" },
];

export function CareerTranslator() {
  // Everything lives in memory only: no localStorage, no cookies. Close the tab and it's gone.
  const [step, setStep] = useState<Step>("start");
  const [country, setCountry] = useState<Country>("Canada");
  const [resume, setResume] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [request, setRequest] = useState("");
  const [result, setResult] = useState<{ translation: Translation; checks: Checks } | null>(null);
  const [busy, setBusy] = useState<null | "analyze" | Stage>(null);
  const [error, setError] = useState<string | null>(null);
  const [accessCode, setAccessCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);

  const go = (s: Step) => {
    setError(null);
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleError = (e: unknown) => {
    if (e instanceof ApiError && e.code === "access_code_required") setNeedsCode(true);
    setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
  };

  async function runAnalyze() {
    setBusy("analyze");
    setError(null);
    try {
      const a = await postAnalyze({ resume, country, jobDescription }, accessCode);
      setAnalysis(a);
      setDecisions(
        Object.fromEntries(a.items.map((it) => [it.id, { context: it.suggested_context, confirmed: false, title: null }])),
      );
      setAnswers({});
      setResult(null);
      go("view");
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(null);
    }
  }

  async function runTranslate() {
    if (!analysis) return;
    const confirmed: ConfirmedItem[] = [];
    for (const item of analysis.items) {
      const d = decisions[item.id];
      if (!d) continue;
      if (item.category === "title") {
        if (d.title && d.title !== NONE_FIT)
          confirmed.push({ id: item.id, category: "title", original_text: item.original_text, context: `Closest equivalent chosen by the user: ${d.title}` });
      } else if (item.category !== "personal_details" && d.confirmed && d.context.trim()) {
        confirmed.push({ id: item.id, category: item.category, original_text: item.original_text, context: d.context.trim() });
      }
    }
    const answered: Record<string, AnswerItem> = {};
    for (const q of analysis.questions) {
      const a = answers[q.id]?.trim();
      if (a) answered[q.id] = { question: q.question, answer: a };
    }
    setBusy("writing");
    setError(null);
    try {
      const r = await postTranslate({ resume, country, jobDescription, confirmed, answers: answered, request }, accessCode, setBusy);
      setResult(r);
      go("results");
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(null);
    }
  }

  function startOver() {
    setAnalysis(null);
    setDecisions({});
    setAnswers({});
    setRequest("");
    setResult(null);
    go("start");
  }

  const reachable = (s: Step) =>
    s === "start" || (s === "view" && !!analysis) || (s === "questions" && !!analysis) || (s === "results" && !!result);

  return (
    <div className="pb-24">
      {step !== "start" && (
        <nav aria-label="Progress" className="sticky top-16 z-20 mb-8 border-b border-slate-200/60 bg-[#fafaf7]/85 py-3 backdrop-blur-md">
          <ol className="mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto px-5 text-sm">
            {STEPS.map((s, i) => {
              const idx = STEPS.findIndex((x) => x.id === step);
              const done = i < idx;
              const current = s.id === step;
              return (
                <li key={s.id} className="flex items-center gap-2">
                  {i > 0 && <span className={clsx("h-px w-6 sm:w-10", done || current ? "bg-indigo-300" : "bg-slate-200")} />}
                  <button
                    type="button"
                    disabled={!reachable(s.id) || !!busy}
                    onClick={() => go(s.id)}
                    aria-current={current ? "step" : undefined}
                    className={clsx(
                      "flex shrink-0 items-center gap-2 rounded-full px-2.5 py-1 transition disabled:cursor-default",
                      current ? "bg-indigo-50 font-semibold text-indigo-700" : done ? "text-slate-700 hover:bg-slate-100" : "text-slate-400",
                    )}
                  >
                    <span
                      className={clsx(
                        "grid size-5 place-items-center rounded-full text-[11px] font-semibold",
                        current ? "bg-indigo-600 text-white" : done ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-500",
                      )}
                    >
                      {done ? <Check className="size-3" /> : i + 1}
                    </span>
                    {s.label}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      <div className="mx-auto max-w-6xl px-5">
      {needsCode && (
        <Card className="mx-auto mb-6 flex max-w-xl flex-col gap-3 p-5 sm:flex-row sm:items-center">
          <KeyRound className="size-5 shrink-0 text-indigo-600" aria-hidden />
          <label className="flex-1 text-sm text-slate-700">
            <span className="mb-1 block font-medium">This demo needs an access code</span>
            <input
              type="password"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          <Button size="sm" onClick={() => { setNeedsCode(false); setError(null); }}>Save</Button>
        </Card>
      )}

      {error && !busy && (
        <div role="alert" className="mx-auto mb-6 max-w-3xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={busy ? `busy-${busy === "analyze" ? "a" : "t"}` : step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          {busy === "analyze" ? (
            <AnalyzeProgress country={country} />
          ) : busy ? (
            <TranslateProgress stage={busy} />
          ) : step === "start" ? (
            <StartStep
              country={country}
              setCountry={setCountry}
              resume={resume}
              setResume={setResume}
              jobDescription={jobDescription}
              setJobDescription={setJobDescription}
              onSubmit={runAnalyze}
            />
          ) : step === "view" && analysis ? (
            <RecruiterViewStep
              analysis={analysis}
              resume={resume}
              country={country}
              decisions={decisions}
              setDecision={(id, d) => setDecisions((prev) => ({ ...prev, [id]: { ...prev[id], ...d } }))}
              onBack={() => go("start")}
              onNext={() => go("questions")}
            />
          ) : step === "questions" && analysis ? (
            <QuestionsStep
              analysis={analysis}
              answers={answers}
              setAnswer={(id, v) => setAnswers((prev) => ({ ...prev, [id]: v }))}
              request={request}
              setRequest={setRequest}
              onBack={() => go("view")}
              onSubmit={runTranslate}
            />
          ) : step === "results" && result ? (
            <ResultsStep
              translation={result.translation}
              checks={result.checks}
              onEdit={() => go("questions")}
              onStartOver={startOver}
            />
          ) : null}
        </motion.div>
      </AnimatePresence>
      </div>
    </div>
  );
}
