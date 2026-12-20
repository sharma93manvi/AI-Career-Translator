# Career Translator

**Your experience is real. Let's make it legible.**

International students and newcomers often have strong experience that recruiters in Canada and the US don't recognize: unfamiliar employers, titles that don't map, degrees from different systems, scale that's never stated, and company-internal jargon. Career Translator shows the student their resume through a recruiter's eyes. It helps them add context *they confirm*, then rewrites their experience in North American hiring language **without inventing anything**.

**[Try the live demo →](https://ai-career-translator.vercel.app)** · [How it works](https://ai-career-translator.vercel.app/how-it-works)

![Translation results: 11 of 12 lines verified, one held back, with a note explaining why a "make me sound more senior" request was declined](assets/results.png)

---

## What it does

| Step | What the student sees |
|---|---|
| **1. Your resume** | Paste a resume, choose Canada or the US, and optionally add a job posting. Three fictional sample personas load in one click. |
| **2. Recruiter's view** | Every phrase a recruiter may not recognize is highlighted and numbered, linked to a card that explains why it matters. The student confirms or edits each suggested context and picks the closest local title, or "none fit". The official title always stays. |
| **3. Fill the gaps** | Short questions draw out team size, users, budgets and results. Skipped questions are never guessed. |
| **4. Translation** | A verification score, a summary, each role shown "as written" beside its translation, a LinkedIn headline, a keyword match against the posting, and a guardrail log. Every line carries source chips showing what it was built from. |

<table>
<tr>
<td width="50%"><img src="assets/recruiter-view.png" alt="Recruiter's view: the resume with numbered highlights linked to explanation cards"></td>
<td width="50%"><img src="assets/before-after.png" alt="Before and after: original bullets next to translated bullets, each with source chips"></td>
</tr>
<tr>
<td align="center"><sub>Recruiter's view: jargon like "BAU support and CRs" explained, context only used once confirmed</sub></td>
<td align="center"><sub>As written vs. translated, each line traced to the resume or the student's answers</sub></td>
</tr>
</table>

## The no-fabrication guardrail

A resume tool that invents a team you never led can cost someone a job offer at the reference check. The rules are in the system prompt, but the app **doesn't rely on the model following them**:

1. **Only three sources of facts:** the resume, the student's answers, and context they explicitly confirmed. Suggested employer descriptions and title mappings are never used until confirmed.
2. **Every line cites its sources.** Structured outputs force each bullet, summary sentence and headline to carry `{type: resume | answer | confirmed_context, quote}`.
3. **Code checks the model can't argue past** (`runChecks` in [`src/lib/guardrails.ts`](src/lib/guardrails.ts)):
   - **Quotes:** each cited quote must actually appear in its source. Punctuation, curly quotes and accents are ignored. The model's own questions never count as evidence.
   - **Numbers:** every number in a line must appear in the student's evidence.
   - **Seniority:** words that raise level (*senior, led, managed, head, director, principal, supervised, spearheaded, oversaw, owned, architected*) must appear in the evidence.
   - **Names:** official titles and employers must match the resume exactly.
   - **Employer context:** removed unless the student confirmed it. The AI check can't override this.
   - **Keywords:** "you have this" is shown only when the evidence quote is real.
4. **A separate AI fact-check:** a second Claude call with a fact-checker prompt rates each line *supported*, *partially supported* or *unsupported*.

Any failed code check or "unsupported" verdict **holds the line back**. It never reaches the resume; instead it shows up struck through in the guardrail log with the reasons. If the AI check can't run, nothing is marked verified.

![Guardrail log: "Led a team of 8 engineers" struck through, with the reasons: number not provided, seniority word not provided, AI check flagged it](assets/guardrail.png)

Other boundaries:
- No immigration, visa or legal advice.
- Credential pointers are fixed text, not model output.
- Requests to "sound more senior" are declined kindly, with an explanation.
- Resume text is treated as data, so instructions hidden inside a resume are ignored.

## Architecture

```
Browser (React, in-memory state only)
   │  POST /api/analyze ─────────► ① ANALYZE   Claude + Zod schema ──► recruiter's view + questions
   │
   │  student confirms context, picks titles, answers questions   ◄── the only new facts allowed in
   │
   │  POST /api/translate (streams progress events)
   │      ├─ ② GENERATE  Claude + Zod schema ──► roles, bullets, summary, headline, keywords (each line cites sources)
   │      ├─ ③ VERIFY    separate Claude call, fact-checker prompt ──► verdict per line
   │      └─ ④ CODE CHECKS  plain TypeScript, no model ──► quotes, numbers, seniority words, names
   ▼
 ready · double-check · held back (with reasons)
```

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Zod, Motion, and the Anthropic TypeScript SDK. It uses Claude through structured outputs, with server-side refusal fallbacks. The default model is Claude Sonnet 5.5; any Claude model can be set with `CLAUDE_MODEL`.

| Path | What's in it |
|---|---|
| [`src/lib/prompts.ts`](src/lib/prompts.ts) | The system prompt (the rules) and step instructions |
| [`src/lib/schemas.ts`](src/lib/schemas.ts) | Zod output schemas shared by the server and the UI |
| [`src/lib/guardrails.ts`](src/lib/guardrails.ts) | Code-level no-fabrication checks |
| [`src/lib/claude.ts`](src/lib/claude.ts) | The three Claude calls, plus error handling |
| [`src/lib/samples.ts`](src/lib/samples.ts) | Sample personas and fixed credential-evaluation pointers |
| [`src/app/api/`](src/app/api) | Route handlers with input limits, a rate limit and an optional access code |
| [`src/components/`](src/components) | The four steps and the UI kit |
| [`tests/`](tests) | Offline tests, plus live tricky cases in `tests/live/` |
| [`prototype-streamlit/`](prototype-streamlit) | The first prototype, in Python and Streamlit |

## Privacy

- No database and no storage.
- The resume lives only in React state in the open browser tab: no localStorage, no cookies.
- The server processes each request and keeps nothing.
- Logs record error types, never user text.
- Text is sent to the Claude API to generate results.

## Run it locally

Requires Node.js 20 or later.

```bash
git clone https://github.com/sharma93manvi/AI-Career-Translator.git
cd AI-Career-Translator
npm install
```

**Try it without an API key** (canned responses for the Arjun sample, including one invented bullet so you can watch the guardrail catch it):

```bash
MOCK_CLAUDE=1 npm run dev        # http://localhost:3000
```

**With Claude.** The simplest option is to sign in with the Anthropic CLI, so no key is needed:

```bash
brew install anthropics/tap/ant  # once
ant auth login                   # once: browser sign-in to your Anthropic Console account
npm run dev
```

Or put `ANTHROPIC_API_KEY=...` in `.env.local` (copy [`.env.example`](.env.example); the file is git-ignored). Usage is billed to your Anthropic Console organization either way.

### Settings

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | unset | Required when deployed. Locally, `ant auth login` works instead. |
| `CLAUDE_MODEL` | `claude-sonnet-5-5` | Model for all three calls. `claude-haiku-5-5` is much cheaper; `claude-opus-5-5` is the most capable. |
| `CLAUDE_EFFORT` | `medium` | `low` is faster and cheaper; `high` is more thorough. |
| `RATE_LIMIT_PER_HOUR` | `30` | Per IP, per server instance: a speed bump, not a quota |
| `ACCESS_CODE` | unset | If set, visitors must enter it before translating |
| `MOCK_CLAUDE` | unset | `1` returns canned responses and makes no API calls |

## Tests

```bash
npm test            # offline: guardrail checks, SDK request shape against mocked HTTP, refusal and auth handling
npm run test:live   # real API, five tricky cases: a very short resume, a title with no equivalent,
                    # "make me sound more senior", internal jargon, prompt injection
```

`npm run lint` and `npx tsc --noEmit` should both come back clean.

## Deploy your own copy on Vercel (free tier)

1. Fork this repo and import it at [vercel.com/new](https://vercel.com/new). Next.js is detected automatically.
2. Under **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` for the **Production** environment. Optionally add `CLAUDE_MODEL`, `ACCESS_CODE` and `RATE_LIMIT_PER_HOUR`.
3. Deploy. Environment variables apply only to new deployments, so redeploy after changing one.
4. In the [Anthropic Console](https://console.anthropic.com), set a **monthly spend limit** on the key's workspace. That's the real cost cap for a public link.

The API routes allow up to 300 seconds, because a translation makes two Claude calls back to back. If translations time out on your plan, set `CLAUDE_EFFORT=low`.

## Limitations

- Plain-text resumes only; there's no PDF upload yet.
- The code checks are deliberately conservative. A true number written differently ("six" vs. "6", or a total you worked out) is held back for you to confirm.
- Suggested employer descriptions come from general knowledge and can be wrong, which is why none is used until the student confirms it.
- Credential pointers are options to research, not recommendations. This is not immigration, visa or legal advice.

All sample personas are fictional.
