import { TranslatorError, getClient, translate, verify } from "@/lib/claude";
import { runChecks } from "@/lib/guardrails";
import { MOCK, mockTranslate, mockVerify } from "@/lib/mock";
import type { Evidence, Verification } from "@/lib/schemas";
import { TranslateRequest, errorResponse, guard } from "@/lib/server-guard";

export const maxDuration = 300;

/** Streams newline-delimited JSON events so the UI can show live progress:
 *  {type:"stage", stage} ... then {type:"result", translation, checks} or {type:"error", message}. */
export async function POST(req: Request) {
  const refused = guard(req);
  if (refused) return refused;

  const parsed = TranslateRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return errorResponse(parsed.error.issues[0]?.message ?? "Invalid request.", 400);
  const { resume, country, jobDescription, confirmed, answers, request } = parsed.data;
  const evidence: Evidence = { resume, confirmed, answers };

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        send({ type: "stage", stage: "writing" });
        const client = MOCK ? null : getClient();
        const draft = MOCK
          ? await mockTranslate(evidence, request)
          : await translate(client!, evidence, country, jobDescription.trim(), request.trim());

        send({ type: "stage", stage: "verifying" });
        let verification: Verification | null = null;
        try {
          verification = MOCK ? await mockVerify(draft) : await verify(client!, evidence, draft);
        } catch (e) {
          if (!(e instanceof TranslatorError)) throw e; // without the AI check, nothing is marked ready
        }

        send({ type: "stage", stage: "checking" });
        const { translation, checks } = runChecks(draft, evidence, verification);
        send({ type: "result", translation, checks });
      } catch (e) {
        if (!(e instanceof TranslatorError)) console.error("translate failed", e instanceof Error ? e.name : "unknown");
        send({ type: "error", message: e instanceof TranslatorError ? e.message : "Something went wrong on our side. Please try again." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
