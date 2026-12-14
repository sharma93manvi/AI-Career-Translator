import Link from "next/link";
import { Compass, Lock } from "lucide-react";

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-teal-500 text-white shadow-md shadow-indigo-500/30 transition duration-500 group-hover:rotate-45">
        <Compass className="size-5" aria-hidden />
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-slate-900">Career Translator</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-[#fafaf7]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav className="flex items-center gap-1 text-sm sm:gap-3">
          <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 sm:inline-flex">
            <Lock className="size-3" aria-hidden /> Nothing is stored
          </span>
          <Link href="/how-it-works" className="rounded-full px-3 py-1.5 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
            How it works
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <p>Not immigration, visa, or legal advice.</p>
        <p>Your resume stays in this browser tab. Close it and it&apos;s gone.</p>
      </div>
    </footer>
  );
}
