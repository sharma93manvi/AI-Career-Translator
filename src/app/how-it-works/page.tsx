import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Code2, FileSearch, Lock, MessageCircleQuestion, PenLine, ScanSearch, ShieldCheck, UserCheck } from "lucide-react";

export const metadata: Metadata = { title: "How it works · Career Translator" };

const FLOW = [
  { icon: FileSearch, title: "Recruiter's view", body: "Claude reads the resume as a local recruiter would and flags unfamiliar employers, titles, degrees, jargon, and personal details that local resumes leave out." },
  { icon: UserCheck, title: "You confirm", body: "Every draft translation is editable and unused until the student confirms it. Titles map to a local equivalent beside the original, never in place of it." },
  { icon: MessageCircleQuestion, title: "Fill the gaps", body: "Short questions draw out scale and results: team size, users, budgets, outcomes. Skipped questions are never guessed." },
  { icon: PenLine, title: "Translate", body: "Claude rewrites in North American hiring language, and every line must cite the exact words it came from." },
];

const LAYERS = [
  { icon: Lock, title: "1 · Only three sources of facts", body: "Generation sees the resume, the student's own answers, and context they explicitly confirmed. Nothing else counts as evidence. Not even Claude's own questions." },
  { icon: PenLine, title: "2 · Every line cites its source", body: "Structured outputs force each bullet, summary sentence and headline to carry its sources: the type (resume, answer, confirmed) and an exact quote." },
  { icon: ScanSearch, title: "3 · An independent AI fact-check", body: "A separate Claude call with a skeptical fact-checker prompt audits every line and labels it supported, partially supported or unsupported." },
  { icon: Code2, title: "4 · Code checks the model can't argue with", body: "Plain TypeScript confirms that every quote exists in its source and every number appears in the evidence. Seniority words (led, managed, senior…) must appear in the evidence, titles must match the resume exactly, and only confirmed employer descriptions are kept." },
];

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-14">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">How it works</p>
      <h1 className="mt-3 max-w-3xl text-balance font-display text-5xl leading-[1.05] tracking-tight text-slate-900 sm:text-6xl">
        International students don&apos;t lack experience. <em className="text-gradient">Their experience isn&apos;t translated.</em>
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
        I moved from India to Canada after years at Wipro, Infosys, IBM and British Telecom, and later worked at AWS and Workday. I watched
        real experience get passed over because recruiters didn&apos;t recognize the companies, titles, degrees or scale behind it. This is the
        tool I wish I&apos;d had. Its one hard rule: <strong className="font-semibold text-slate-800">it never invents anything.</strong>
      </p>

      <section className="mt-16">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">The flow</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-4">
          {FLOW.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="relative rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm">
              <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <Icon className="size-5" aria-hidden />
              </span>
              <p className="mt-4 text-xs font-semibold text-slate-400">Step {i + 1}</p>
              <p className="font-semibold text-slate-900">{title}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <div className="flex items-center gap-3">
          <ShieldCheck className="size-7 text-indigo-600" aria-hidden />
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">The no-fabrication guardrail</h2>
        </div>
        <p className="mt-3 max-w-3xl text-slate-600">
          A prompt that says &ldquo;don&apos;t make things up&rdquo; isn&apos;t a guarantee. So the rules are enforced in four layers, and
          the last one doesn&apos;t depend on the model at all. If any layer objects, the line is <strong>held back</strong>. It&apos;s shown
          struck through with the reason, never as ready to use.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {LAYERS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm">
              <Icon className="size-5 text-violet-600" aria-hidden />
              <p className="mt-3 font-semibold text-slate-900">{title}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 font-mono text-[13px] leading-relaxed text-slate-300">
          <p className="text-slate-500">{"// what happens to an inflated line"}</p>
          <p>
            <span className="text-rose-300">&ldquo;Led a team of 8 engineers through peak release.&rdquo;</span>
          </p>
          <p className="mt-2">
            <span className="text-amber-300">✗</span> Number not in anything you provided: 8
          </p>
          <p>
            <span className="text-amber-300">✗</span> Seniority word not in anything you provided: &ldquo;led&rdquo;
          </p>
          <p>
            <span className="text-amber-300">✗</span> AI self-check: &lsquo;Led a team of 8&rsquo; is not in the evidence
          </p>
          <p className="mt-2 text-emerald-300">→ held back · shown in the guardrail log, never on the resume</p>
        </div>
      </section>

      <section className="mt-16 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Respect and boundaries</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
            <li>Official titles, employers and degree names are never changed. Context goes beside them.</li>
            <li>A request to &ldquo;sound more senior&rdquo; is declined kindly, with honest alternatives.</li>
            <li>No immigration, visa or legal advice. Credential pointers are fixed text, not AI-generated.</li>
            <li>The tone treats every background as strong experience that needs context, never as lesser.</li>
            <li>Instructions hidden inside a resume are treated as data and ignored.</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Privacy and engineering</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
            <li>No database and no storage: the resume lives in browser memory, and the server never logs it.</li>
            <li>Next.js and TypeScript on Vercel. Claude Sonnet 5.5 with structured outputs validated by Zod schemas.</li>
            <li>Server-side refusal fallbacks, input limits, rate limiting, and an optional access code.</li>
            <li>Unit tests run the guardrail against a fake model that deliberately fabricates.</li>
          </ul>
        </div>
      </section>

      <div className="mt-16 text-center">
        <Link
          href="/"
          className="inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-7 font-medium text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110"
        >
          Try it with a sample persona <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
