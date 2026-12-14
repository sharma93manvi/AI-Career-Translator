# Career Translator

**Your experience is real. Let's make it legible.**

International students and newcomers often have strong experience that recruiters in Canada and the US don't recognize: unfamiliar employers, titles that don't map, degrees and grading systems, scale that isn't stated, and company-internal jargon. Career Translator shows a student their resume through a recruiter's eyes, helps them add context *they confirm*, and rewrites their experience in North American hiring language **without inventing anything**.

**Live demo: [ai-career-translator.vercel.app](https://ai-career-translator.vercel.app)** · How it works: [/how-it-works](https://ai-career-translator.vercel.app/how-it-works)

## The experience

1. **Your resume:** paste a resume, pick Canada or the US, and optionally add a target job posting. Three fictional sample personas load with one click.
2. **Recruiter's view:** the resume is shown with every phrase a recruiter may not recognize highlighted and numbered, linked to a card explaining why it matters. The student confirms or edits each draft context, and picks the closest local title or "none fit". The official title always stays. Degrees get a plain-language description and pointers to evaluation options to research.
3. **Fill the gaps:** short questions draw out team size, users, budgets and results. Skipped questions are never guessed.
4. **Translation:** a verification meter, then the summary, each role shown as written next to its translation, a LinkedIn headline, a keyword match against the job posting, and a guardrail log of anything held back. Every line has source chips that reveal the exact words it was built from.

## Architecture

```
Browser (React, in-memory state only)
   │  POST /api/analyze ─────────► ① ANALYZE   Claude + Zod schema ──► Recruiter's view + questions
   │
   │  student confirms context, picks titles, answers questions   ◄── the only new facts allowed in
   │
   │  POST /api/translate (streams progress events)
   │      ├─ ② GENERATE  Claude + Zod schema ──► roles, bullets, summary, headline, keywords (each line cites sources)
   │      ├─ ③ VERIFY    separate Claude call, fact-checker prompt ──► verdict per line
   │      └─ ④ CODE CHECKS  plain TypeScript, no model ──► quotes, numbers, seniority words, titles
   ▼
 ready · double-check · held back (with reasons)
```

| Path | What's in it |
|---|---|
| `src/lib/prompts.ts` | The system prompt (the rules) and step instructions |
| `src/lib/schemas.ts` | Zod output schemas shared by the server and UI |
| `src/lib/guardrails.ts` | The code-level no-fabrication checks |
| `src/lib/claude.ts` | The three Claude calls (structured outputs and refusal fallbacks) |
| `src/lib/samples.ts` | Sample personas and fixed credential-evaluation pointers |
| `src/app/api/*` | Route handlers with input limits, rate limit, and optional access code |
| `src/components/*` | The four steps and UI kit |
| `tests/` | Offline tests, and live tricky cases (`tests/live/`) |
| `prototype-streamlit/` | The first prototype, in Streamlit and Python |

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Zod, the Anthropic TypeScript SDK, and Claude Opus 5.5 (`claude-opus-5-5`).

## The no-fabrication guardrail

The rules are in the system prompt, but the app doesn't rely on the model following them:

1. **Only three sources of facts.** Generation sees the resume, the student's own answers, and context they explicitly confirmed. Drafted employer descriptions and title mappings are never used until confirmed.
2. **Every line cites its sources.** Structured outputs force each bullet, summary sentence and headline to carry `{type: resume | answer | confirmed_context, quote}`.
3. **Code checks that the model can't talk its way past** (`runChecks` in `src/lib/guardrails.ts`):
   - **Quote check:** each cited quote must exist in that source, ignoring punctuation, curly quotes and accents. Claude's own questions are excluded, so quoting a question ("Did you manage a team of 10?") never counts as evidence.
   - **Number check:** every number in a line must appear in the student's evidence.
   - **Seniority check:** words that raise level (*senior, led, managed, head, director, principal, supervised, spearheaded, oversaw, owned, architected*) must appear in the evidence.
   - **Name check:** each title and employer must match the resume exactly.
   - **Employer context:** removed unless it matches what the student confirmed. The AI check can't override this.
   - **Keywords:** "you have this" is shown only if the evidence quote is real.
   - **Before/after:** the "as written" column shows only lines that really are on the resume.
4. **AI self-check:** a separate Claude call with a fact-checker prompt labels each line *supported*, *partially supported* or *unsupported*.

Any code-check failure or "unsupported" verdict **holds the line back**: it appears struck through in the guardrail log with the reasons, never on the resume. If the AI check fails to run, nothing is marked verified.

Other rules: there's no immigration, visa or legal advice, and credential pointers are fixed text rather than model output. Official names are never changed. Requests to "sound more senior" are declined kindly. Resume text is treated as data, so instructions hidden inside a resume are ignored.

## Privacy

There is no database and no storage. The resume lives in React state in the browser tab, not in localStorage or cookies. The server processes each request and keeps nothing. Logs record only error types, never user text. The text is sent to the Claude API to generate results.

## Run it locally

```bash
npm install
brew install anthropics/tap/ant   # once
ant auth login                    # once: browser sign-in to your Anthropic Console account, no API key needed
npm run dev                       # http://localhost:3000
```

The SDK picks up the `ant` sign-in automatically. Usage is billed to your Console organization, just as a key's would be. If Claude Code warns that its own `/login` is expiring, run `/login` first, or Claude Code may switch to this sign-in and bill the conversation to that organization. A deployed copy (Vercel) can't use the sign-in, so it needs an `ANTHROPIC_API_KEY`.

**No key yet?** Run `MOCK_CLAUDE=1 npm run dev` for realistic canned responses based on the Arjun sample. Mock mode includes one deliberately invented bullet so you can see the guardrail hold it back. It's useful for rehearsing the demo.

| Setting | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | none | Required |
| `CLAUDE_MODEL` | `claude-opus-5-5` | Model for all three calls |
| `CLAUDE_EFFORT` | `medium` | `low` is faster and cheaper; `high` is more thorough |
| `RATE_LIMIT_PER_HOUR` | `30` | Per IP, per server instance: a speed bump, not a quota |
| `ACCESS_CODE` | unset | If set, visitors must enter it before translating |
| `MOCK_CLAUDE` | unset | `1` returns canned responses with no API calls |

## Tests

```bash
npm test             # offline: guardrail checks, real SDK request shape with mocked HTTP, refusal and auth handling
npm run test:live    # real API: short resume, title with no equivalent, "make me sound more senior",
                     # internal jargon, prompt injection (needs ANTHROPIC_API_KEY in .env.local)
```

## Deploy free on Vercel

1. Push this folder to a GitHub repository. `.env.local` is git-ignored; never commit a key.
2. At [vercel.com/new](https://vercel.com/new), import the repo. The framework is detected as Next.js; keep the defaults.
3. Under **Environment Variables**, add `ANTHROPIC_API_KEY` (and optionally `ACCESS_CODE`, `RATE_LIMIT_PER_HOUR`).
4. Click **Deploy**.
5. In the [Anthropic Console](https://console.anthropic.com), set a **monthly spend limit** on the key's workspace. That's the real cost cap for a public link.

The API routes set `maxDuration = 300` seconds, because a translation makes two Claude calls back to back. Check that your Vercel plan allows that function duration. If translations time out, set `CLAUDE_EFFORT=low`.

## Limitations

- Plain-text resumes only; there's no PDF upload yet.
- The code checks are deliberately conservative. A true number written differently ("six" vs "6", or a total you computed) is held back for you to confirm.
- Employer descriptions drafted from general knowledge can be wrong. That's why nothing is used until the student confirms it.
- Not immigration, visa or legal advice. Credential pointers are options to research, not recommendations.
