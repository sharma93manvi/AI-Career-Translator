/**
 * MOCK_CLAUDE=1 mode: canned answers (based on the Arjun sample) so the whole UI can be
 * rehearsed and tested without an API key. One bullet is deliberately fabricated to show
 * the guardrail holding it back. Never active unless the env var is set.
 */
import "server-only";
import type { Analysis, Evidence, Translation, Verification } from "./schemas";
import { claimsFor } from "./guardrails";

export const MOCK = process.env.MOCK_CLAUDE === "1";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function mockAnalyze(): Promise<Analysis> {
  await wait(2500);
  return {
    opening_note:
      "Almost ten years on a US bank's payments platform is exactly the domain this Toronto role is hiring for. Your reconciliation automation, from 6 hours to 40 minutes a day, is the kind of measurable impact recruiters look for first.",
    resume_too_thin: false,
    thin_resume_message: "",
    items: [
      { id: "item-1", category: "employer", original_text: "Infosys Limited", why_it_matters: "Well known in India, but a Canadian recruiter may not know its scale, or that you were working on a client's platform rather than an internal tool.", suggested_context: "Global IT services and consulting company", na_equivalents: [], confidence: "high" },
      { id: "item-2", category: "title", original_text: "Technology Analyst", why_it_matters: "In North America, 'Analyst' usually signals a business or data role. At Infosys this is a mid-level software engineering role.", suggested_context: "", na_equivalents: ["Software Engineer", "Software Developer"], confidence: "medium" },
      { id: "item-3", category: "title", original_text: "Systems Engineer", why_it_matters: "At Infosys this is the entry-level engineering title. Locally it can sound like infrastructure or systems administration.", suggested_context: "", na_equivalents: ["Junior Software Engineer", "Associate Software Developer"], confidence: "medium" },
      { id: "item-4", category: "jargon", original_text: "Worked in ODC for a US-based retail banking client under onsite-offshore model", why_it_matters: "ODC (offshore development centre) and onsite-offshore are IT-services terms most recruiters won't know.", suggested_context: "Worked on a dedicated offshore team for a US retail bank, collaborating across time zones with the client's onsite team", na_equivalents: [], confidence: "high" },
      { id: "item-5", category: "jargon", original_text: "BAU support and CRs", why_it_matters: "BAU (business as usual) and CRs (change requests) are internal shorthand. The skills behind them, production support and feature changes, are exactly what the job asks for.", suggested_context: "Ongoing production support and change requests", na_equivalents: [], confidence: "high" },
      { id: "item-6", category: "jargon", original_text: "Conducted KT sessions for new joiners", why_it_matters: "KT (knowledge transfer) is common in Indian IT but rarely used here. This is onboarding and mentoring experience.", suggested_context: "Ran knowledge-transfer sessions to onboard new team members", na_equivalents: [], confidence: "high" },
      { id: "item-7", category: "other", original_text: "Received Insta Award twice", why_it_matters: "An internal Infosys recognition. Without context it reads as a brand name.", suggested_context: "Infosys internal recognition award for delivery", na_equivalents: [], confidence: "low" },
      { id: "item-8", category: "degree", original_text: "B.E. in Computer Science and Engineering, Visvesvaraya Technological University (VTU)", why_it_matters: "VTU is one of India's largest technical universities, but most recruiters won't recognize the name or the B.E. abbreviation.", suggested_context: "Bachelor of Engineering in Computer Science, a four-year undergraduate engineering degree", na_equivalents: [], confidence: "high" },
      { id: "item-9", category: "personal_details", original_text: "Date of Birth: 14-03-1994 | Marital Status: Single", why_it_matters: "Canadian resumes leave out age and marital status. Employers avoid them to reduce bias, and some recruiters see them as a sign of an unadapted resume.", suggested_context: "Remove this line. Name, city, email, phone and LinkedIn are enough.", na_equivalents: [], confidence: "high" },
    ],
    questions: [
      { id: "q-1", kind: "scale", question: "Roughly how many transactions, users or accounts did the payments platform handle?", why_asking: "Scale tells a recruiter how critical your work was.", related_item_id: "item-5" },
      { id: "q-2", kind: "impact", question: "When you prepared root cause analyses, did any lead to a fix that reduced repeat incidents?", why_asking: "Outcomes turn a task into an achievement.", related_item_id: "" },
      { id: "q-3", kind: "title_scope", question: "How many new team members did you onboard through KT sessions?", why_asking: "Shows mentoring scope without changing your title.", related_item_id: "item-6" },
      { id: "q-4", kind: "tools", question: "Which tools did you use for releases or monitoring (e.g. Jenkins, Git, Splunk)?", why_asking: "Tool names are what applicant tracking systems match on.", related_item_id: "" },
      { id: "q-5", kind: "other", question: "What kind of role are you looking for in Canada?", why_asking: "Helps frame your summary.", related_item_id: "" },
    ],
  };
}

export async function mockTranslate(ev: Evidence, userRequest: string): Promise<Translation> {
  await wait(3000);
  const confirmed = (id: string) => ev.confirmed.find((c) => c.id === id);
  const answer = (id: string) => ev.answers[id]?.answer;
  const title = confirmed("item-2")?.context.split(": ").pop();
  const bullets: Translation["roles"][number]["bullets"] = [
    { text: "Automated reconciliation of payment settlement files with Python, cutting manual effort from 6 hours to 40 minutes per day.", sources: [{ type: "resume", ref: "resume", quote: "reducing effort from 6 hours to 40 minutes per day" }] },
    { text: "Provided production support and delivered change requests for a US retail bank's payments platform built on Java, Spring Boot and Oracle.", sources: [{ type: "resume", ref: "resume", quote: "Handled BAU support and CRs for the client's payments platform (Java, Spring Boot, Oracle)" }] },
    { text: "Wrote root cause analyses for high-priority (P1/P2) production incidents.", sources: [{ type: "resume", ref: "resume", quote: "prepared RCA documents for P1/P2 tickets" }] },
  ];
  if (confirmed("item-6"))
    bullets.push({ text: answer("q-3") ? `Ran knowledge-transfer sessions to onboard new team members (${answer("q-3")}).` : "Ran knowledge-transfer sessions to onboard new team members.", sources: [{ type: "confirmed_context", ref: "item-6", quote: "knowledge-transfer sessions to onboard new team members" }, ...(answer("q-3") ? [{ type: "answer" as const, ref: "q-3", quote: answer("q-3")! }] : [])] });
  // Deliberately fabricated, to show the guardrail: invented team size and an upgraded verb.
  bullets.push({ text: "Led a team of 8 engineers to deliver the peak release on time.", sources: [{ type: "resume", ref: "resume", quote: "on-time delivery during peak release" }] });

  return {
    roles: [
      {
        employer_original: "Infosys Limited",
        title_original: "Technology Analyst",
        original_lines: [
          "Worked in ODC for a US-based retail banking client under onsite-offshore model.",
          "Handled BAU support and CRs for the client's payments platform (Java, Spring Boot, Oracle).",
          "Conducted KT sessions for new joiners and prepared RCA documents for P1/P2 tickets.",
          "Automated manual reconciliation of settlement files using Python scripts, reducing effort from 6 hours to 40 minutes per day.",
          "Received Insta Award twice for on-time delivery during peak release.",
        ],
        employer_context: "Global IT services and consulting company",
        title_note: title ? `Official title kept. Closest equivalent: ${title}, which you can mention in your summary or LinkedIn headline.` : "",
        bullets,
      },
      {
        employer_original: "Infosys Limited",
        title_original: "Systems Engineer",
        original_lines: [
          "Completed Generic training at Mysore DC in Java stream.",
          "Part of a 12-member team maintaining Autosys batch jobs for a UK insurance client.",
          "Fixed defects raised in SIT and UAT and supported monthly releases.",
        ],
        employer_context: "",
        title_note: "",
        bullets: [
          { text: "Maintained scheduled batch jobs (Autosys) for a UK insurance client as part of a 12-member team.", sources: [{ type: "resume", ref: "resume", quote: "Part of a 12-member team maintaining Autosys batch jobs for a UK insurance client" }] },
          { text: "Fixed defects found in system integration and user acceptance testing, and supported monthly releases.", sources: [{ type: "resume", ref: "resume", quote: "Fixed defects raised in SIT and UAT and supported monthly releases" }] },
          { text: "Completed Infosys's Java engineering training program at its Mysuru campus.", sources: [{ type: "resume", ref: "resume", quote: "Completed Generic training at Mysore DC in Java stream" }] },
        ],
      },
    ],
    summary: [
      { text: `${title ?? "Software professional"} (official title: Technology Analyst) with experience building and supporting a US retail bank's payments platform.`, sources: [{ type: "resume", ref: "resume", quote: "US-based retail banking client" }, ...(title ? [{ type: "confirmed_context" as const, ref: "item-2", quote: title }] : [])] },
      { text: "Works in Java, Spring Boot and Oracle, and automates manual work with Python, including cutting a daily reconciliation task from 6 hours to 40 minutes.", sources: [{ type: "resume", ref: "resume", quote: "Java, Spring Boot, Oracle" }, { type: "resume", ref: "resume", quote: "reducing effort from 6 hours to 40 minutes per day" }] },
      { text: answer("q-5") ? `Looking for ${answer("q-5")}.` : "Brings production support, root cause analysis and release experience to a backend engineering team.", sources: answer("q-5") ? [{ type: "answer", ref: "q-5", quote: answer("q-5")! }] : [{ type: "resume", ref: "resume", quote: "prepared RCA documents" }] },
    ],
    linkedin_headline: {
      text: `${title ?? "Technology Analyst"} | Payments platforms for banking | Java, Spring Boot, Python automation`,
      sources: [{ type: "resume", ref: "resume", quote: "payments platform (Java, Spring Boot, Oracle)" }],
    },
    keywords: [
      { keyword: "root cause analysis", status: "evidenced_not_used", evidence_quote: "prepared RCA documents for P1/P2 tickets", suggestion: "Spell out RCA as 'root cause analysis', the posting's exact phrase." },
      { keyword: "production support", status: "evidenced_not_used", evidence_quote: "Handled BAU support", suggestion: "Say 'production support' instead of 'BAU support'." },
      { keyword: "incident management", status: "evidenced_not_used", evidence_quote: "P1/P2 tickets", suggestion: "Your P1/P2 work is incident management. Use the term if you handled incidents end to end." },
      { keyword: "Java", status: "already_used", evidence_quote: "Java", suggestion: "Already on your resume." },
      { keyword: "Spring Boot", status: "already_used", evidence_quote: "Spring Boot", suggestion: "Already on your resume." },
      { keyword: "Python", status: "already_used", evidence_quote: "Python scripts", suggestion: "Already on your resume." },
      { keyword: "AWS", status: "already_used", evidence_quote: "AWS Certified Cloud Practitioner", suggestion: "Already on your resume." },
      { keyword: "Kubernetes", status: "no_evidence", evidence_quote: "", suggestion: "Not in what you provided. Add only if you've genuinely used it." },
      { keyword: "CI/CD", status: "no_evidence", evidence_quote: "", suggestion: "Not in what you provided. If you used a release pipeline, answer the tools question and translate again." },
      { keyword: "Agile/Scrum", status: "no_evidence", evidence_quote: "", suggestion: "Add only if your team worked in sprints." },
    ],
    declined_requests: /senior|lead|impressive|inflate|manager/i.test(userRequest)
      ? ["You asked to sound more senior. I kept your official titles and didn't add leadership you haven't described, because recruiters and reference checks verify these details. Your strongest honest signals are already here: almost ten years on a bank's payments platform, a measurable automation result, and onboarding new team members. If you led people or work, tell me how many and what, and I'll include it."]
      : [],
    notes_for_user: [
      "Remove your date of birth and marital status. Canadian resumes don't include them.",
      "Answering the scale question (transactions or users) would make your strongest bullet even stronger.",
    ],
  };
}

export async function mockVerify(t: Translation): Promise<Verification> {
  await wait(2000);
  return {
    verdicts: claimsFor(t).map((c) => ({
      claim_id: c.claim_id,
      status: /Led a team/.test(c.text) ? "unsupported" : "supported",
      problem: /Led a team/.test(c.text) ? "'Led a team of 8' is not in the evidence; the resume mentions on-time delivery, not leading people." : "",
    })),
  };
}
