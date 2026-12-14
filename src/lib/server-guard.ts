/** Server-only request guards: input limits, optional access code, best-effort rate limit. */
import "server-only";
import { z } from "zod";
import { COUNTRIES, CategorySchema } from "./schemas";

export const MAX_RESUME_CHARS = 15_000;
export const MAX_JD_CHARS = 8_000;

export const AnalyzeRequest = z.object({
  resume: z.string().trim().min(1, "Paste your resume first.").max(MAX_RESUME_CHARS, "That resume is too long. Trim it to 15,000 characters."),
  country: z.enum(COUNTRIES),
  jobDescription: z.string().max(MAX_JD_CHARS, "That job description is too long. Trim it to 8,000 characters.").default(""),
});

export const TranslateRequest = AnalyzeRequest.extend({
  confirmed: z
    .array(z.object({ id: z.string().max(40), category: CategorySchema, original_text: z.string().max(1000), context: z.string().max(1000) }))
    .max(30),
  answers: z.record(z.string().max(40), z.object({ question: z.string().max(1000), answer: z.string().max(1500) })),
  request: z.string().max(500).default(""),
});

export function errorResponse(message: string, status: number, code = "error") {
  return Response.json({ error: message, code }, { status });
}

/** Returns an error Response if the request should be refused, otherwise null. */
export function guard(req: Request): Response | null {
  const code = process.env.ACCESS_CODE;
  if (code && req.headers.get("x-access-code") !== code) {
    return errorResponse("This demo needs an access code.", 401, "access_code_required");
  }
  const limit = Number(process.env.RATE_LIMIT_PER_HOUR || 30);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(ip, limit)) {
    return errorResponse("You've reached this demo's hourly limit. Please try again a little later.", 429, "rate_limited");
  }
  return null;
}

// In-memory and per server instance: a speed bump for a public demo, not a hard quota.
// The hard cost cap is the monthly spend limit set in the Anthropic Console.
const hits = new Map<string, number[]>();
function allow(key: string, perHour: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= perHour) return false;
  recent.push(now);
  hits.set(key, recent);
  return true;
}
