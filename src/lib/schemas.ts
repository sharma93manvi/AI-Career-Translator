/**
 * Output contracts for every Claude call. Enforced with structured outputs, so the app
 * never parses free text. Shared by the server (requests) and the browser (rendering).
 */
import { z } from "zod";

export const COUNTRIES = ["Canada", "United States"] as const;
export type Country = (typeof COUNTRIES)[number];

export const CategorySchema = z.enum([
  "employer",
  "title",
  "degree",
  "certification",
  "jargon",
  "personal_details",
  "other",
]);
export type Category = z.infer<typeof CategorySchema>;

export const RecruiterItemSchema = z.object({
  id: z.string().describe("Stable id like 'item-1'."),
  category: CategorySchema,
  original_text: z.string().describe("Copied exactly from the resume."),
  why_it_matters: z
    .string()
    .describe("One or two sentences: why a North American recruiter may not recognize or may misread this."),
  suggested_context: z
    .string()
    .describe("Draft context to sit BESIDE the original (never replacing it). Only words that could go on the resume as they are: no notes to the user, no 'please confirm'. Empty if you don't know enough; ask a question instead."),
  na_equivalents: z
    .array(z.string())
    .describe("Titles only: 1-3 closest common North American titles, never more senior than the evidence. Empty for other categories."),
  confidence: z.enum(["high", "medium", "low"]),
});
export type RecruiterItem = z.infer<typeof RecruiterItemSchema>;

export const FollowUpQuestionSchema = z.object({
  id: z.string().describe("Stable id like 'q-1'."),
  kind: z.enum(["scale", "impact", "employer_fact", "title_scope", "credential", "tools", "other"]),
  question: z.string(),
  why_asking: z.string().describe("Short, friendly reason, e.g. 'Recruiters look for team size to judge scope.'"),
  related_item_id: z.string().describe("id of the related RecruiterItem, or empty string."),
});
export type FollowUpQuestion = z.infer<typeof FollowUpQuestionSchema>;

export const AnalysisSchema = z.object({
  opening_note: z.string().describe("Two warm, specific sentences about what is already strong in this background."),
  resume_too_thin: z.boolean(),
  thin_resume_message: z.string().describe("If too thin: what to add and why. Otherwise empty."),
  items: z.array(RecruiterItemSchema),
  questions: z.array(FollowUpQuestionSchema),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

export const SourceSchema = z.object({
  type: z.enum(["resume", "answer", "confirmed_context"]),
  ref: z.string().describe("'resume', a question id like 'q-2', or an item id like 'item-1'."),
  quote: z.string().describe("Exact words copied from that source. Short. No paraphrasing."),
});
export type Source = z.infer<typeof SourceSchema>;

export const SourcedTextSchema = z.object({
  text: z.string(),
  sources: z.array(SourceSchema),
});
export type SourcedText = z.infer<typeof SourcedTextSchema>;

export const RoleSchema = z.object({
  employer_original: z.string().describe("Employer name exactly as in the resume."),
  title_original: z.string().describe("Job title exactly as in the resume."),
  original_lines: z
    .array(z.string())
    .describe("This role's original bullet lines, copied exactly from the resume without the leading dash. Used for a before/after view."),
  employer_context: z.string().describe("Only the user-confirmed employer context, else empty."),
  title_note: z
    .string()
    .describe("Only if the user chose an equivalent title: note that the official title stays and the mapping can go in the summary or LinkedIn. Else empty."),
  bullets: z.array(SourcedTextSchema),
});
export type Role = z.infer<typeof RoleSchema>;

export const KeywordCheckSchema = z.object({
  keyword: z.string(),
  status: z.enum(["evidenced_not_used", "already_used", "no_evidence"]),
  evidence_quote: z.string().describe("Exact words from resume/answers showing the user has this. Empty if no_evidence."),
  suggestion: z.string(),
});
export type KeywordCheck = z.infer<typeof KeywordCheckSchema>;

export const TranslationSchema = z.object({
  roles: z.array(RoleSchema),
  summary: z.array(SourcedTextSchema).describe("Exactly three sentences."),
  linkedin_headline: SourcedTextSchema.describe("One LinkedIn headline under 220 characters, built only from evidence."),
  keywords: z.array(KeywordCheckSchema),
  declined_requests: z
    .array(z.string())
    .describe("Requests you did not carry out (e.g. inflating seniority), each with a kind explanation and an honest alternative."),
  notes_for_user: z.array(z.string()),
});
export type Translation = z.infer<typeof TranslationSchema>;

export const ClaimVerdictSchema = z.object({
  claim_id: z.string(),
  status: z.enum(["supported", "partially_supported", "unsupported"]),
  problem: z.string().describe("Which exact words are not backed by evidence, and why. Empty if supported."),
});
export const VerificationSchema = z.object({ verdicts: z.array(ClaimVerdictSchema) });
export type Verification = z.infer<typeof VerificationSchema>;

/** What the user has actually provided. The only allowed source of facts. */
export type ConfirmedItem = { id: string; category: Category; original_text: string; context: string };
export type AnswerItem = { question: string; answer: string };
export type Evidence = {
  resume: string;
  confirmed: ConfirmedItem[];
  answers: Record<string, AnswerItem>;
};

export type ClaimStatus = "ready" | "check" | "held";
export type ClaimResult = { claimId: string; status: ClaimStatus; reasons: string[] };
export type Checks = {
  claims: Record<string, ClaimResult>;
  roleFlags: Record<number, string[]>;
  counts: Record<ClaimStatus, number>;
  aiCheckRan: boolean;
};
