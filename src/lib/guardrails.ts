/**
 * The no-fabrication guardrail: plain code that doesn't depend on the model behaving.
 * Pure functions, so they run the same on the server and in tests.
 */
import type {
  Checks,
  ClaimResult,
  ClaimStatus,
  Evidence,
  SourcedText,
  Source,
  Translation,
  Verification,
} from "./schemas";

// ---------------------------------------------------------------------------
// Evidence formatting (what the model sees) and corpora (what the code checks)
// ---------------------------------------------------------------------------

export function confirmedBlock(ev: Evidence): string {
  if (!ev.confirmed.length) return "(nothing confirmed)";
  return ev.confirmed.map((c) => `- ${c.id} (${c.category}) "${c.original_text}": ${c.context}`).join("\n");
}

export function answersBlock(ev: Evidence): string {
  const entries = Object.entries(ev.answers);
  if (!entries.length) return "(no answers given)";
  return entries.map(([id, a]) => `- ${id}\n  Question: ${a.question}\n  Answer: ${a.answer}`).join("\n");
}

// Model-written questions are deliberately excluded from the corpora, so quoting a
// question ("Did you manage a team of 10?") can never count as evidence.
export const corpora = (ev: Evidence) => {
  const resume = normalize(ev.resume);
  const answer = normalize(Object.values(ev.answers).map((a) => a.answer).join(" \n "));
  const confirmed_context = normalize(ev.confirmed.map((c) => c.context).join(" \n "));
  return { resume, answer, confirmed_context, full: [resume, answer, confirmed_context].join(" \n ") };
};

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

const FANCY: Record<string, string> = { "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-" };

export function normalize(text: string): string {
  return text
    .replace(/[‘’“”–—]/g, (c) => FANCY[c])
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // "São" and "Sao" match
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_%$+#./']+/gu, " ") // keep characters that carry meaning in numbers and tech names
    .replace(/(?<!\d)[./](?!\d)/g, " ") // drop sentence punctuation, keep 7.8 and P1/P2
    .replace(/\s+/g, " ")
    .trim();
}

/** True if every non-trivial piece of the quote appears in the corpus (an ellipsis splits pieces). */
export function quoteFound(quote: string, corpusNorm: string): boolean {
  const pieces = quote
    .split(/\.\.\.|…/)
    .map(normalize)
    .filter((p) => p.length >= 3);
  return pieces.length > 0 && pieces.every((p) => corpusNorm.includes(p));
}

export function numbersIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []) {
    let n = m.replace(/,/g, "");
    if (n.includes(".")) n = n.replace(/0+$/, "").replace(/\.$/, "");
    out.add(n);
  }
  return out;
}

/** Word families that can raise someone's apparent level. Each must be in the user's evidence. */
export const SENIORITY_FAMILIES: Record<string, string[]> = {
  senior: ["senior", "sr"],
  lead: ["lead", "led", "leading", "leads", "leader", "leadership"],
  manage: ["manage", "managed", "manager", "managing", "management", "manages"],
  head: ["head", "headed", "heading"],
  director: ["director", "directed", "directing"],
  principal: ["principal"],
  supervise: ["supervise", "supervised", "supervising", "supervisor"],
  spearhead: ["spearhead", "spearheaded", "spearheading"],
  oversee: ["oversee", "oversaw", "overseeing", "oversight"],
  own: ["owned", "owner", "ownership", "owning"],
  architect: ["architect", "architected"],
};

/**
 * Names of software modules and systems where "management" says nothing about level, e.g. SAP
 * Materials Management. Deliberately short: "project management" or "team management" still count.
 * Removed from the evidence too, so listing the module can't justify "managed a team".
 */
const SYSTEM_NAMES =
  /\b(?:(?:materials|customer relationship|content|database|learning) management|(?:warehouse|inventory|order) management (?:system|software|module)s?)\b/g;

export function unsupportedSeniority(text: string, corpusNorm: string): string[] {
  const words = new Set(normalize(text).replace(SYSTEM_NAMES, " ").split(" "));
  const corpusWords = new Set(corpusNorm.replace(SYSTEM_NAMES, " ").split(" "));
  const flagged: string[] = [];
  for (const forms of Object.values(SENIORITY_FAMILIES)) {
    const used = forms.filter((f) => words.has(f));
    if (used.length && !forms.some((f) => corpusWords.has(f))) flagged.push(used[0]);
  }
  return flagged;
}

const SOURCE_LABEL: Record<Source["type"], string> = {
  resume: "resume",
  answer: "answer",
  confirmed_context: "confirmed context",
};

/** Reasons to hold back one line. Empty means the code checks passed. */
export function checkClaim(text: string, sources: Source[], ev: Evidence): string[] {
  const c = corpora(ev);
  const reasons: string[] = [];
  if (!sources.length) reasons.push("No source was given for this line.");
  for (const s of sources) {
    if (!quoteFound(s.quote, c[s.type])) reasons.push(`Cited ${SOURCE_LABEL[s.type]} text not found: "${s.quote}"`);
  }
  const known = numbersIn(c.full);
  const missing = [...numbersIn(text)].filter((n) => !known.has(n)).sort();
  if (missing.length) reasons.push(`Number not in anything you provided: ${missing.join(", ")}`);
  const inflated = unsupportedSeniority(text, c.full);
  if (inflated.length) reasons.push(`Seniority word not in anything you provided: "${inflated.join('", "')}"`);
  return reasons;
}

// ---------------------------------------------------------------------------
// Claims and the combined check
// ---------------------------------------------------------------------------

export type Claim = { claim_id: string; where: string; text: string };

export function claimsFor(t: Translation): Claim[] {
  const claims: Claim[] = [];
  t.roles.forEach((role, r) => {
    role.bullets.forEach((b, i) =>
      claims.push({ claim_id: `R${r + 1}-B${i + 1}`, where: `${role.title_original}, ${role.employer_original}`, text: b.text }),
    );
    if (role.employer_context) claims.push({ claim_id: `R${r + 1}-CTX`, where: role.employer_original, text: role.employer_context });
  });
  t.summary.forEach((s, i) => claims.push({ claim_id: `S${i + 1}`, where: "summary", text: s.text }));
  if (t.linkedin_headline.text) claims.push({ claim_id: "H", where: "LinkedIn headline", text: t.linkedin_headline.text });
  return claims;
}

/**
 * Combine the code checks with the AI self-check. Returns a cleaned copy of the translation.
 * A line is "held" (never shown as ready) if any code check fails or the AI calls it unsupported.
 */
export function runChecks(
  input: Translation,
  ev: Evidence,
  verification: Verification | null,
): { translation: Translation; checks: Checks } {
  const t: Translation = structuredClone(input);
  const c = corpora(ev);
  const verdicts = new Map((verification?.verdicts ?? []).map((v) => [v.claim_id, v]));
  const claims: Record<string, ClaimResult> = {};

  const judge = (claimId: string, line: SourcedText) => {
    const reasons = checkClaim(line.text, line.sources, ev);
    let status: ClaimStatus = reasons.length ? "held" : "ready";
    const v = verdicts.get(claimId);
    const soften = () => {
      if (status !== "held") status = "check";
    };
    if (!verification) {
      reasons.push("The AI self-check didn't run, so only the code checks were applied.");
      soften();
    } else if (!v) {
      reasons.push("The AI self-check returned no verdict for this line.");
      soften();
    } else if (v.status === "unsupported") {
      reasons.push(`AI self-check: ${v.problem || "not supported by the evidence."}`);
      status = "held";
    } else if (v.status === "partially_supported") {
      reasons.push(`AI self-check: ${v.problem || "partly beyond the evidence."}`);
      soften();
    }
    claims[claimId] = { claimId, status, reasons };
  };

  const roleFlags: Record<number, string[]> = {};
  t.roles.forEach((role, idx) => {
    const r = idx + 1;
    const flags: string[] = [];
    if (!c.resume.includes(normalize(role.title_original)))
      flags.push(`The title "${role.title_original}" doesn't match your resume exactly. Your official title must stay as written.`);
    if (!c.resume.includes(normalize(role.employer_original)))
      flags.push(`The employer "${role.employer_original}" doesn't match your resume exactly.`);
    // Employer facts come only from what the user confirmed. The AI self-check can't override
    // this: the model "knowing" a company is not the user confirming it.
    if (role.employer_context && !quoteFound(role.employer_context, c.confirmed_context)) {
      flags.push("An employer description you hadn't confirmed was removed.");
      role.employer_context = "";
    }
    // Before/after view shows only lines that really are on the resume.
    role.original_lines = role.original_lines.filter((l) => quoteFound(l, c.resume));
    roleFlags[r] = flags;
    role.bullets.forEach((b, i) => judge(`R${r}-B${i + 1}`, b));
  });
  t.summary.forEach((s, i) => judge(`S${i + 1}`, s));
  if (t.linkedin_headline.text) judge("H", t.linkedin_headline);

  // Keyword check: only say "you have this" when the evidence quote is real.
  for (const k of t.keywords) {
    if (k.status !== "evidenced_not_used") continue;
    if (c.resume.includes(normalize(k.keyword))) {
      k.status = "already_used";
    } else if (!quoteFound(k.evidence_quote, c.full)) {
      k.status = "no_evidence";
      k.evidence_quote = "";
      k.suggestion = "We couldn't find evidence for this in what you provided. Add it only if it's genuinely true.";
    }
  }

  const counts: Record<ClaimStatus, number> = { ready: 0, check: 0, held: 0 };
  for (const res of Object.values(claims)) counts[res.status] += 1;
  return { translation: t, checks: { claims, roleFlags, counts, aiCheckRan: Boolean(verification) } };
}
