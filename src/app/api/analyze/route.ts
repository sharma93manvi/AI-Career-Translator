import { TranslatorError, analyze, getClient } from "@/lib/claude";
import { MOCK, mockAnalyze } from "@/lib/mock";
import { AnalyzeRequest, errorResponse, guard } from "@/lib/server-guard";

export const maxDuration = 300;

export async function POST(req: Request) {
  const refused = guard(req);
  if (refused) return refused;

  const parsed = AnalyzeRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid request.", 400);
  const { resume, country, jobDescription } = parsed.data;

  try {
    const analysis = MOCK ? await mockAnalyze() : await analyze(getClient(), resume, country, jobDescription.trim());
    return Response.json({ analysis });
  } catch (e) {
    if (e instanceof TranslatorError) return errorResponse(e.message, 502);
    console.error("analyze failed", e instanceof Error ? e.name : "unknown"); // never log user text
    return errorResponse("Something went wrong on our side. Please try again.", 500);
  }
}
