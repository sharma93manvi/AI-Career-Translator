"use client";

import clsx from "clsx";
import { ArrowLeft, Info, Wand2 } from "lucide-react";

import type { Analysis } from "@/lib/schemas";
import { Button, Card, Eyebrow } from "./ui";

const KIND_LABEL: Record<string, string> = {
  scale: "Scale",
  impact: "Impact",
  employer_fact: "Employer",
  title_scope: "Scope",
  credential: "Credential",
  tools: "Tools",
  other: "Context",
};

export function QuestionsStep(props: {
  analysis: Analysis;
  answers: Record<string, string>;
  setAnswer: (id: string, v: string) => void;
  request: string;
  setRequest: (s: string) => void;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const { analysis, answers, setAnswer, request, setRequest, onBack, onSubmit } = props;
  const answered = analysis.questions.filter((q) => answers[q.id]?.trim()).length;
  const total = analysis.questions.length;

  return (
    <div className="mx-auto max-w-3xl">
      <Eyebrow>Step 3 · Fill the gaps</Eyebrow>
      <h1 className="mt-2 font-display text-4xl tracking-tight text-slate-900 sm:text-5xl">
        A few questions a recruiter would ask.
      </h1>
      <p className="mt-3 text-lg text-slate-600">
        Recruiters look for scale and results. Answer what you can in a sentence. <strong className="font-semibold text-slate-800">Skipped questions are never guessed.</strong>
      </p>

      <div className="mt-6 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
            style={{ width: `${total ? (answered / total) * 100 : 0}%` }}
          />
        </div>
        <span className="text-sm tabular-nums text-slate-500">
          {answered} of {total} answered
        </span>
      </div>

      <div className="mt-8 space-y-4">
        {analysis.questions.map((q, i) => {
          const filled = Boolean(answers[q.id]?.trim());
          return (
            <Card key={q.id} className={clsx("p-5 transition", filled && "border-indigo-200")}>
              <div className="flex items-start gap-4">
                <span
                  className={clsx(
                    "grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold transition",
                    filled ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500",
                  )}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">{KIND_LABEL[q.kind] ?? "Context"}</span>
                  <label htmlFor={`ans-${q.id}`} className="mt-0.5 block font-medium leading-snug text-slate-900">
                    {q.question}
                  </label>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <Info className="size-3.5 shrink-0" aria-hidden /> {q.why_asking}
                  </p>
                  <textarea
                    id={`ans-${q.id}`}
                    rows={2}
                    value={answers[q.id] ?? ""}
                    onChange={(e) => setAnswer(q.id, e.target.value.slice(0, 1500))}
                    placeholder="Your answer, or leave blank to skip"
                    className="mt-3 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
                  />
                </div>
              </div>
            </Card>
          );
        })}

        <Card className="border-dashed p-5">
          <label htmlFor="request" className="flex items-center gap-2 font-medium text-slate-900">
            <Wand2 className="size-4 text-violet-600" aria-hidden /> Anything you&apos;d like the rewrite to emphasize?
            <span className="font-normal text-slate-400">optional</span>
          </label>
          <input
            id="request"
            value={request}
            onChange={(e) => setRequest(e.target.value.slice(0, 500))}
            placeholder="e.g. emphasize my automation work"
            className="mt-3 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
          />
        </Card>
      </div>

      <div className="mt-8 flex items-center justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden /> Back
        </Button>
        <Button size="lg" onClick={onSubmit}>
          Translate my experience
        </Button>
      </div>
    </div>
  );
}
