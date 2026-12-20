/** The real SDK, with HTTP mocked: checks the request we send and how responses are handled. */
import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";

import { TranslatorError, analyze, raisesLevel, stripConfirmNote } from "@/lib/claude";
import { PERSONAS } from "@/lib/samples";

const ARJUN = PERSONAS[0].resume;

const ANALYSIS = {
  opening_note: "Strong.",
  resume_too_thin: false,
  thin_resume_message: "",
  items: [
    { id: "x", category: "employer", original_text: "Infosys Limited", why_it_matters: "", suggested_context: "IT services", na_equivalents: [], confidence: "high" },
    { id: "y", category: "title", original_text: "Technology Analyst", why_it_matters: "", suggested_context: "", na_equivalents: ["Software Engineer"], confidence: "medium" },
  ],
  questions: [{ id: "a", kind: "scale", question: "How many users?", why_asking: "", related_item_id: "x" }],
};

function fakeClient(reply: object) {
  const sent: { headers: Headers; body: Record<string, unknown> }[] = [];
  const client = new Anthropic({
    apiKey: "test",
    fetch: async (_url: RequestInfo | URL, init?: RequestInit) => {
      sent.push({ headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
      return new Response(
        JSON.stringify({ id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-5", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, ...reply }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
  });
  return { client, sent };
}

describe("analyze", () => {
  it("sends a structured-output request with refusal fallbacks and parses the result", async () => {
    const { client, sent } = fakeClient({ content: [{ type: "text", text: JSON.stringify(ANALYSIS) }], stop_reason: "end_turn" });
    const a = await analyze(client, ARJUN, "Canada", "");
    const { headers, body } = sent[0];
    expect(headers.get("anthropic-beta")).toContain("server-side-fallback-2026-07-01");
    expect(body.fallbacks).toBe("default");
    expect(body.model).toBe("claude-sonnet-5-5");
    expect(body).not.toHaveProperty("thinking"); // thinking stays adaptive; disabling it is a 400 on current models
    const oc = body.output_config as { effort: string; format: { type: string } };
    expect(oc.effort).toBe("medium");
    expect(oc.format.type).toBe("json_schema");
    expect(String((body.messages as { content: string }[])[0].content)).toContain("<resume>");
    expect(String(body.system)).toContain("Canada");
    // ids are renumbered by us, and cross-references follow
    expect(a.items.map((i) => i.id)).toEqual(["item-1", "item-2"]);
    expect(a.questions[0]).toMatchObject({ id: "q-1", related_item_id: "item-1" });
  });

  it("turns a refusal into a friendly error", async () => {
    const { client } = fakeClient({ content: [], stop_reason: "refusal" });
    await expect(analyze(client, ARJUN, "Canada", "")).rejects.toThrow(TranslatorError);
  });

  it("turns a bad API key into a friendly error", async () => {
    const client = new Anthropic({
      apiKey: "bad",
      maxRetries: 0,
      fetch: async () =>
        new Response(JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
    });
    await expect(analyze(client, ARJUN, "Canada", "")).rejects.toThrow(/API key/);
  });
});

describe("stripConfirmNote", () => {
  it("drops notes to the user but keeps real parentheses", () => {
    expect(stripConfirmNote("Global IT services company (please confirm this description before using it)")).toBe("Global IT services company");
    expect(stripConfirmNote("Custom code in ABAP (SAP's programming language)")).toBe("Custom code in ABAP (SAP's programming language)");
  });
});

describe("raisesLevel", () => {
  it("catches drafts that upgrade the student's own verbs", () => {
    expect(raisesLevel("Led knowledge-transfer sessions for new team members", ARJUN)).toBe(true);
    expect(raisesLevel("Ran knowledge-transfer sessions; supported incident management", ARJUN)).toBe(false);
  });
});
