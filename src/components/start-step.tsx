"use client";

import clsx from "clsx";
import { ArrowRight, BriefcaseBusiness, ChevronDown, Lock, Quote, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { PERSONAS } from "@/lib/samples";
import { COUNTRIES, type Country } from "@/lib/schemas";
import { Button, Card, Eyebrow, Segmented } from "./ui";

const FLAG: Record<Country, string> = { Canada: "\u{1F1E8}\u{1F1E6}", "United States": "\u{1F1FA}\u{1F1F8}" };
const MAX_RESUME = 15_000;

export function StartStep(props: {
  country: Country;
  setCountry: (c: Country) => void;
  resume: string;
  setResume: (s: string) => void;
  jobDescription: string;
  setJobDescription: (s: string) => void;
  onSubmit: () => void;
}) {
  const { country, setCountry, resume, setResume, jobDescription, setJobDescription, onSubmit } = props;
  const [jdOpen, setJdOpen] = useState(Boolean(jobDescription));
  const words = resume.trim() ? resume.trim().split(/\s+/).length : 0;
  const activePersona = PERSONAS.find((p) => p.resume === resume)?.id;

  return (
    <div className="pt-10 sm:pt-16">
      {/* Hero */}
      <section className="mx-auto max-w-3xl text-center">
        <Eyebrow className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 ring-1 ring-indigo-100">
          For international students &amp; newcomers
        </Eyebrow>
        <h1 className="mt-6 text-balance font-display text-5xl leading-[1.05] tracking-tight text-slate-900 sm:text-7xl">
          Your experience is real. <br className="hidden sm:block" />
          Let&apos;s make it <em className="text-gradient pr-1">legible.</em>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-slate-600">
          Recruiters in Canada and the US often don&apos;t recognize the companies, titles, degrees and scale behind
          international experience. See your resume through their eyes, add the context <em>you</em> confirm, and get
          it rewritten in North American hiring language, with nothing invented.
        </p>
        <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm text-slate-700">
          {[
            { icon: ShieldCheck, text: "Never invents facts" },
            { icon: Quote, text: "Every line cites its source" },
            { icon: Lock, text: "Nothing is stored" },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2">
              <Icon className="size-4 text-indigo-600" aria-hidden /> {text}
            </li>
          ))}
        </ul>
      </section>

      {/* Workspace */}
      <section className="mt-14 grid gap-6 lg:grid-cols-[320px_1fr]">
        <div>
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Try a sample</h2>
          <p className="mb-4 text-sm text-slate-500">Fictional people, realistic resumes. One click loads everything.</p>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setResume(p.resume);
                  setJobDescription(p.jobDescription);
                  setCountry(p.country);
                  setJdOpen(true);
                }}
                aria-pressed={activePersona === p.id}
                className={clsx(
                  "group flex items-center gap-3 rounded-2xl border bg-white/90 p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
                  activePersona === p.id ? "border-indigo-400 ring-4 ring-indigo-100" : "border-slate-200/80",
                )}
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-slate-800 to-slate-600 text-sm font-semibold text-white">
                  {p.initials}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900">{p.name}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {p.role} · {p.from} → {FLAG[p.country]}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <Card className="p-5 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Your resume</h2>
              <p className="text-sm text-slate-500">Paste it as plain text. It stays in this tab.</p>
            </div>
            <Segmented
              label="Where are you job hunting?"
              value={country}
              onChange={setCountry}
              options={COUNTRIES.map((c) => ({ value: c, label: `${FLAG[c]} ${c === "United States" ? "US" : c}` }))}
            />
          </div>

          <div className="relative mt-5">
            <textarea
              value={resume}
              onChange={(e) => setResume(e.target.value.slice(0, MAX_RESUME))}
              placeholder={"Paste your resume here.\n\nInclude your roles, employers, dates, what you did, your education and certifications."}
              aria-label="Your resume"
              className="h-80 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-4 font-mono text-[13px] leading-relaxed text-slate-800 outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
            />
            <span className="pointer-events-none absolute bottom-3 right-4 rounded-full bg-white/90 px-2 py-0.5 text-xs text-slate-400">
              {words} words
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setJdOpen(!jdOpen)}
              aria-expanded={jdOpen}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span className="flex items-center gap-2.5 text-sm">
                <BriefcaseBusiness className="size-4 text-indigo-600" aria-hidden />
                <span className="font-medium text-slate-800">Target job posting</span>
                <span className="text-slate-400">optional · unlocks the keyword match</span>
              </span>
              <ChevronDown className={clsx("size-4 text-slate-400 transition", jdOpen && "rotate-180")} aria-hidden />
            </button>
            {jdOpen && (
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value.slice(0, 8000))}
                placeholder="Paste the job description you're aiming for."
                aria-label="Target job description"
                className="h-36 w-full resize-y rounded-b-xl border-t border-slate-100 p-4 text-sm text-slate-700 outline-none focus:bg-indigo-50/30"
              />
            )}
          </div>

          <div className="mt-6 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              {words > 0 && words < 40
                ? "That's a short resume. It still works, and the questions in step 3 will help fill it out."
                : "Takes about a minute. You review everything before anything is rewritten."}
            </p>
            <Button size="lg" onClick={onSubmit} disabled={!resume.trim()}>
              Show me the recruiter&apos;s view <ArrowRight className="size-4" aria-hidden />
            </Button>
          </div>
        </Card>
      </section>
    </div>
  );
}
