/** Server-only: the three Claude calls. */
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

import { answersBlock, claimsFor, confirmedBlock, normalize, unsupportedSeniority } from "./guardrails";
import { VERIFY_SYSTEM_PROMPT, analyzePrompt, generatePrompt, systemPrompt, verifyPrompt } from "./prompts";
import {
  AnalysisSchema,
  TranslationSchema,
  VerificationSchema,
  type Analysis,
  type Country,
  type Evidence,
  type Translation,
  type Verification,
} from "./schemas";

export const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
type Effort = "low" | "medium" | "high" | "xhigh" | "max";
export const EFFORT = (process.env.CLAUDE_EFFORT || "medium") as Effort;

/** A failure we can explain to the user in plain words. */
export class TranslatorError extends Error {}

/** The subset of the SDK client we use, so tests can pass a fake. */
export type ClaudeClient = Pick<Anthropic, "beta">;

let cached: Anthropic | null = null;
export function getClient(): ClaudeClient {
  if (!cached) {
    // Trim stray spaces or newlines pasted into a hosting dashboard. An empty value would
    // also shadow an `ant auth login` sign-in, so treat it as unset.
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    if (!key) delete process.env.ANTHROPIC_API_KEY;
    if (!key && process.env.VERCEL)
      throw new TranslatorError("ANTHROPIC_API_KEY isn't set for this deployment. Add it in Vercel (Settings > Environment Variables, Production) and redeploy.");
    try {
      // With a key, use it. Without one (your own machine), the SDK uses the `ant auth login` sign-in.
      cached = key ? new Anthropic({ apiKey: key }) : new Anthropic();
    } catch (e) {
      console.error("Claude client setup failed:", e instanceof Error ? e.message : "unknown");
      throw new TranslatorError("No Claude credentials found. On your own machine run `ant auth login`; when deployed, set ANTHROPIC_API_KEY (see README).");
    }
  }
  return cached;
}

export async function callClaude<S extends z.ZodType>(
  client: ClaudeClient,
  schema: S,
  system: string,
  prompt: string,
): Promise<z.infer<S>> {
  let response;
  try {
    response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // if the model declines for policy reasons, retry on the default fallback model
      system,
      output_config: { effort: EFFORT, format: betaZodOutputFormat(schema) },
      messages: [{ role: "user", content: prompt }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError)
      throw new TranslatorError("The server's Claude API key is missing or invalid.");
    if (error instanceof Anthropic.RateLimitError)
      throw new TranslatorError("Lots of people are translating right now. Please try again in a minute.");
    if (error instanceof Anthropic.BadRequestError) throw new TranslatorError(`The request was rejected: ${error.message}`);
    if (error instanceof Anthropic.APIConnectionError)
      throw new TranslatorError("Couldn't reach the Claude API. Please try again.");
    if (error instanceof Anthropic.APIError)
      throw new TranslatorError(`The Claude API returned an error (${error.status}). Please try again.`);
    if (error instanceof Anthropic.AnthropicError) {
      // SDK-side errors (before any request is sent). Their messages contain no user text or secrets.
      console.error("Claude SDK error:", error.name, error.message);
      throw new TranslatorError(`Couldn't call Claude: ${error.message}`);
    }
    throw error;
  }
  if (response.stop_reason === "refusal")
    throw new TranslatorError("Claude declined this request. Try removing anything that isn't part of a resume or job posting.");
  if (response.stop_reason === "max_tokens")
    throw new TranslatorError("The response ran too long. Try a shorter resume or job description.");
  if (response.parsed_output == null)
    throw new TranslatorError("Claude's answer didn't match the expected format. Please try again.");
  return response.parsed_output as z.infer<S>;
}

/** "management" alone is let through: "incident management" names an activity, not a level. */
export const raisesLevel = (draft: string, resume: string) =>
  unsupportedSeniority(draft, normalize(resume)).some((w) => w !== "management");

/** Confirmed context goes onto the resume verbatim, so drop asides like "(please confirm this)". */
export const stripConfirmNote = (text: string) =>
  text.replace(/\s*[([][^()[\]]*\b(?:please|confirm|verify|double-check)\b[^()[\]]*[)\]]/gi, "").trim();

export async function analyze(client: ClaudeClient, resume: string, country: Country, jobDescription: string): Promise<Analysis> {
  const analysis = await callClaude(client, AnalysisSchema, systemPrompt(country), analyzePrompt(country, resume, jobDescription));
  // Re-number ids ourselves: the UI keys on them and they must be unique.
  const map = new Map<string, string>();
  analysis.items.forEach((item, i) => {
    map.set(item.id, `item-${i + 1}`);
    item.id = `item-${i + 1}`;
    item.suggested_context = stripConfirmNote(item.suggested_context);
    // Confirmed context counts as evidence, so our own draft must not introduce "led" or "managed".
    if (item.category === "jargon" && raisesLevel(item.suggested_context, resume)) item.suggested_context = "";
  });
  analysis.questions.forEach((q, i) => {
    q.id = `q-${i + 1}`;
    q.related_item_id = map.get(q.related_item_id) ?? "";
  });
  return analysis;
}

export function translate(
  client: ClaudeClient,
  ev: Evidence,
  country: Country,
  jobDescription: string,
  userRequest: string,
): Promise<Translation> {
  const prompt = generatePrompt({
    country,
    resume: ev.resume,
    confirmedBlock: confirmedBlock(ev),
    answersBlock: answersBlock(ev),
    jobDescription,
    userRequest,
  });
  return callClaude(client, TranslationSchema, systemPrompt(country), prompt);
}

export function verify(client: ClaudeClient, ev: Evidence, t: Translation): Promise<Verification> {
  const prompt = verifyPrompt({
    resume: ev.resume,
    confirmedBlock: confirmedBlock(ev),
    answersBlock: answersBlock(ev),
    claimsJson: JSON.stringify(claimsFor(t), null, 1),
  });
  return callClaude(client, VerificationSchema, VERIFY_SYSTEM_PROMPT, prompt);
}
