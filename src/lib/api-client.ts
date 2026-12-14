/** Browser-side calls to our API routes. */
import type { Analysis, AnswerItem, Checks, ConfirmedItem, Country, Translation } from "./schemas";

export class ApiError extends Error {
  constructor(message: string, public code = "error") {
    super(message);
  }
}

type Base = { resume: string; country: Country; jobDescription: string };
export type TranslateBody = Base & { confirmed: ConfirmedItem[]; answers: Record<string, AnswerItem>; request: string };
export type Stage = "writing" | "verifying" | "checking";

function headers(accessCode: string) {
  return { "Content-Type": "application/json", ...(accessCode ? { "x-access-code": accessCode } : {}) };
}

async function failure(res: Response): Promise<ApiError> {
  const body = await res.json().catch(() => ({}));
  return new ApiError(body.error ?? `Request failed (${res.status}).`, body.code);
}

export async function postAnalyze(body: Base, accessCode: string): Promise<Analysis> {
  const res = await fetch("/api/analyze", { method: "POST", headers: headers(accessCode), body: JSON.stringify(body) });
  if (!res.ok) throw await failure(res);
  return (await res.json()).analysis;
}

export async function postTranslate(
  body: TranslateBody,
  accessCode: string,
  onStage: (s: Stage) => void,
): Promise<{ translation: Translation; checks: Checks }> {
  const res = await fetch("/api/translate", { method: "POST", headers: headers(accessCode), body: JSON.stringify(body) });
  if (!res.ok || !res.body) throw await failure(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.type === "stage") onStage(event.stage);
      else if (event.type === "error") throw new ApiError(event.message);
      else if (event.type === "result") return { translation: event.translation, checks: event.checks };
    }
    if (done) break;
  }
  throw new ApiError("The connection closed before the translation finished. Please try again.");
}
