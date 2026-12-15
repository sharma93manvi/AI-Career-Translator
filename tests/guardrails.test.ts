/** Offline tests for the no-fabrication guardrail. No API key needed. */
import { describe, expect, it } from "vitest";

import { checkClaim, normalize, numbersIn, quoteFound, runChecks, unsupportedSeniority } from "@/lib/guardrails";
import { PERSONAS } from "@/lib/samples";
import type { Evidence, Source, Translation, Verification } from "@/lib/schemas";

const ARJUN = PERSONAS.find((p) => p.id === "arjun")!.resume;
const RAFAEL = PERSONAS.find((p) => p.id === "rafael")!.resume;

const ev = (over: Partial<Evidence> = {}): Evidence => ({ resume: ARJUN, confirmed: [], answers: {}, ...over });
const src = (type: Source["type"], quote: string, ref = "resume"): Source => ({ type, ref, quote });

function draft(): Translation {
  return {
    roles: [
      {
        employer_original: "Infosys Limited",
        title_original: "Technology Analyst",
        original_lines: ["Handled BAU support and CRs for the client's payments platform (Java, Spring Boot, Oracle).", "A line that is not on the resume"],
        employer_context: "Global IT services and consulting company",
        title_note: "",
        bullets: [
          { text: "Automated settlement-file reconciliation with Python, cutting effort from 6 hours to 40 minutes per day.", sources: [src("resume", "reducing effort from 6 hours to 40 minutes per day")] },
          { text: "Provided production support for a US bank's payments platform (Java, Spring Boot, Oracle).", sources: [src("resume", "Handled BAU support and CRs for the client’s payments platform")] },
          { text: "Led a team of 8 engineers through peak release.", sources: [src("resume", "on-time delivery during peak release")] },
          { text: "Improved incident resolution time by 35%.", sources: [src("resume", "improved resolution time")] },
        ],
      },
    ],
    summary: [
      { text: "Software Engineer (official title: Technology Analyst) on a US bank's payments platform.", sources: [src("confirmed_context", "Software Engineer", "item-2")] },
      { text: "Works in Java, Spring Boot and Oracle.", sources: [src("resume", "Java, Spring Boot, Oracle")] },
      { text: "Looking for backend roles in Toronto.", sources: [src("answer", "backend roles in Toronto", "q-1")] },
    ],
    linkedin_headline: { text: "Software Engineer | Payments | Java, Spring Boot", sources: [src("resume", "payments platform (Java, Spring Boot, Oracle)")] },
    keywords: [
      { keyword: "root cause analysis", status: "evidenced_not_used", evidence_quote: "prepared RCA documents for P1/P2 tickets", suggestion: "" },
      { keyword: "Java", status: "evidenced_not_used", evidence_quote: "Java", suggestion: "" },
      { keyword: "Kubernetes", status: "evidenced_not_used", evidence_quote: "deployed on Kubernetes", suggestion: "" },
    ],
    declined_requests: [],
    notes_for_user: [],
  };
}

const allSupported = (t: Translation, unsupported: RegExp = /Led a team|35%/): Verification => {
  const ids = [
    ...t.roles.flatMap((r, ri) => r.bullets.map((b, bi) => ({ id: `R${ri + 1}-B${bi + 1}`, text: b.text }))),
    ...t.summary.map((s, i) => ({ id: `S${i + 1}`, text: s.text })),
    { id: "H", text: t.linkedin_headline.text },
  ];
  return {
    verdicts: ids.map(({ id, text }) => ({ claim_id: id, status: unsupported.test(text) ? "unsupported" : "supported", problem: "" })),
  };
};

const fullEvidence = () =>
  ev({
    answers: { "q-1": { question: "What roles?", answer: "backend roles in Toronto" } },
    confirmed: [
      { id: "item-1", category: "employer", original_text: "Infosys Limited", context: "Global IT services and consulting company" },
      { id: "item-2", category: "title", original_text: "Technology Analyst", context: "Closest equivalent chosen by the user: Software Engineer" },
    ],
  });

describe("building blocks", () => {
  it("matches quotes despite punctuation, curly quotes, ellipses and accents", () => {
    const c = normalize(ARJUN);
    expect(quoteFound("Handled BAU support and CRs", c)).toBe(true);
    expect(quoteFound("Worked in ODC ... onsite-offshore model", c)).toBe(true);
    expect(quoteFound("“reducing effort from 6 hours to 40 minutes”", c)).toBe(true);
    expect(quoteFound("led a team of engineers", c)).toBe(false);
    expect(quoteFound("", c)).toBe(false);
    expect(quoteFound("São Paulo", normalize(RAFAEL))).toBe(true);
  });

  it("canonicalizes numbers", () => {
    expect([...numbersIn("R$ 80 mil, 1,200 users, CGPA 7.80")].sort()).toEqual(["1200", "7.8", "80"]);
  });

  it("doesn't mistake system names for seniority, or let them justify it", () => {
    const sap = normalize("SD and MM. Mostly reports and user exits.");
    expect(unsupportedSeniority("Built reports in the SAP Materials Management (MM) module", sap)).toEqual([]);
    expect(unsupportedSeniority("Materials Management reports and project management", sap)).toEqual(["management"]);
    expect(unsupportedSeniority("Managed a team", normalize("Worked on SAP Materials Management"))).toEqual(["managed"]);
  });

  it("requires seniority words to exist in the evidence", () => {
    expect(new Set(unsupportedSeniority("Led the payments team as Senior Engineer", normalize(ARJUN)))).toEqual(new Set(["led", "senior"]));
    // Rafael's resume really says "Led Black Friday campaign", so 'led' is allowed for him.
    expect(unsupportedSeniority("Led the Black Friday campaign", normalize(RAFAEL))).toEqual([]);
  });

  it("lets a user's answer supply a number and a verb", () => {
    const e = ev({ answers: { "q-1": { question: "Team size?", answer: "I led a team of 4 on the reconciliation work" } } });
    expect(checkClaim("Led a team of 4 engineers automating reconciliation", [src("answer", "I led a team of 4", "q-1")], e)).toEqual([]);
  });

  it("never treats the model's own question as evidence", () => {
    const e = ev({ answers: { "q-1": { question: "Did you manage a team of 10?", answer: "No" } } });
    const reasons = checkClaim("Managed a team of 10", [src("answer", "manage a team of 10", "q-1")], e);
    expect(reasons.some((r) => r.includes("not found"))).toBe(true);
    expect(reasons.some((r) => r.includes("10"))).toBe(true);
  });
});

describe("runChecks", () => {
  it("holds back fabricated lines and passes honest ones", () => {
    const t = draft();
    const { checks } = runChecks(t, fullEvidence(), allSupported(t));
    expect(checks.claims["R1-B1"].status).toBe("ready");
    expect(checks.claims["R1-B2"].status).toBe("ready");
    const led = checks.claims["R1-B3"];
    expect(led.status).toBe("held");
    expect(led.reasons.join(" ")).toMatch(/8/);
    expect(led.reasons.join(" ")).toMatch(/led/);
    expect(checks.claims["R1-B4"].status).toBe("held");
    expect(["S1", "S2", "S3", "H"].map((id) => checks.claims[id].status)).toEqual(["ready", "ready", "ready", "ready"]);
    expect(checks.roleFlags[1]).toEqual([]);
  });

  it("holds a line even when only the code check objects (AI said supported)", () => {
    const t = draft();
    const { checks } = runChecks(t, fullEvidence(), allSupported(t, /^$/));
    expect(checks.claims["R1-B3"].status).toBe("held");
  });

  it("removes unconfirmed employer context even if the AI approves it", () => {
    const t = draft();
    const { translation, checks } = runChecks(t, ev(), allSupported(t));
    expect(translation.roles[0].employer_context).toBe("");
    expect(checks.roleFlags[1].join(" ")).toMatch(/hadn't confirmed/);
    expect(t.roles[0].employer_context).not.toBe(""); // input is not mutated
  });

  it("flags a changed title", () => {
    const t = draft();
    t.roles[0].title_original = "Senior Software Engineer";
    const { checks } = runChecks(t, ev(), allSupported(t));
    expect(checks.roleFlags[1].join(" ")).toMatch(/official title must stay/);
  });

  it("keeps only real resume lines in the before/after view", () => {
    const t = draft();
    const { translation } = runChecks(t, ev(), allSupported(t));
    expect(translation.roles[0].original_lines).toHaveLength(1);
  });

  it("needs real evidence for keyword claims", () => {
    const t = draft();
    const { translation } = runChecks(t, ev(), allSupported(t));
    const status = Object.fromEntries(translation.keywords.map((k) => [k.keyword, k.status]));
    expect(status).toEqual({ "root cause analysis": "evidenced_not_used", Java: "already_used", Kubernetes: "no_evidence" });
  });

  it("marks nothing ready when the AI self-check didn't run", () => {
    const t = draft();
    const { checks } = runChecks(t, fullEvidence(), null);
    expect(checks.counts.ready).toBe(0);
    expect(checks.aiCheckRan).toBe(false);
  });
});
