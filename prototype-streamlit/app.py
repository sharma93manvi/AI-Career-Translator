"""Career Translator: make international experience legible to North American recruiters.

Run with:  streamlit run app.py

Privacy: resumes live only in this browser session (st.session_state). Nothing is
written to disk, logged, or cached across users. Text is sent to the Claude API to
generate results.
"""

from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, field

import anthropic
import streamlit as st

from prompts import (
    ANALYZE_INSTRUCTIONS,
    COUNTRY_SPELLING,
    CREDENTIAL_POINTERS,
    GENERATE_INSTRUCTIONS,
    SAMPLE_PERSONAS,
    SYSTEM_PROMPT,
    VERIFY_INSTRUCTIONS,
    VERIFY_SYSTEM_PROMPT,
    Analysis,
    Translation,
    Verification,
)

COUNTRIES = ["Canada", "United States"]
MAX_RESUME_CHARS = 15_000
MAX_JD_CHARS = 8_000
MIN_RESUME_WORDS = 25


def setting(name: str, default: str | None = None) -> str | None:
    """Read from Streamlit secrets (Streamlit Cloud) or environment (local)."""
    try:
        if name in st.secrets:
            return str(st.secrets[name])
    except Exception:  # no secrets file locally is normal
        pass
    return os.environ.get(name, default)


MODEL = setting("CLAUDE_MODEL", "claude-opus-5-5")
EFFORT = setting("CLAUDE_EFFORT", "medium")


class TranslatorError(Exception):
    """A failure we can explain to the user in plain words."""


# ---------------------------------------------------------------------------
# Claude calls
# ---------------------------------------------------------------------------


def call_claude(client, schema, system: str, prompt: str, model: str = MODEL, effort: str = EFFORT):
    """One structured-output call. Returns a validated `schema` instance or raises TranslatorError."""
    try:
        response = client.beta.messages.parse(
            model=model,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",  # if the model declines for policy reasons, retry on the default fallback model
            system=system,
            output_config={"effort": effort},
            output_format=schema,
            messages=[{"role": "user", "content": prompt}],
        )
    except anthropic.AuthenticationError as e:
        raise TranslatorError("The app's Claude API key is missing or invalid. (If you run this app, check ANTHROPIC_API_KEY.)") from e
    except anthropic.RateLimitError as e:
        raise TranslatorError("The app is busy right now. Please wait a minute and try again.") from e
    except anthropic.BadRequestError as e:
        raise TranslatorError(f"The request was rejected: {e.message}") from e
    except anthropic.APIStatusError as e:
        raise TranslatorError(f"The Claude API returned an error ({e.status_code}). Please try again.") from e
    except anthropic.APIConnectionError as e:
        raise TranslatorError("Couldn't reach the Claude API. Check the connection and try again.") from e
    except TypeError as e:  # raised by the SDK when no credentials can be resolved
        raise TranslatorError("No Claude API credentials found. Set ANTHROPIC_API_KEY (see README).") from e

    if response.stop_reason == "refusal":
        raise TranslatorError("Claude declined this request. Try removing any content that isn't part of a resume or job posting.")
    if response.stop_reason == "max_tokens":
        raise TranslatorError("The response ran too long. Try a shorter resume or job description.")
    if response.parsed_output is None:
        raise TranslatorError("Claude's answer didn't match the expected format. Please try again.")
    return response.parsed_output


def system_for(country: str) -> str:
    return SYSTEM_PROMPT.format(country=country, spelling=COUNTRY_SPELLING[country])


def analyze(client, resume: str, country: str, job_description: str, **kw) -> Analysis:
    prompt = ANALYZE_INSTRUCTIONS.format(
        country=country, resume=resume, job_description=job_description or "(none provided)"
    )
    analysis: Analysis = call_claude(client, Analysis, system_for(country), prompt, **kw)
    # Re-number ids ourselves: they become widget keys and must be unique.
    old_to_new = {}
    for i, item in enumerate(analysis.items, 1):
        old_to_new[item.id] = f"item-{i}"
        item.id = f"item-{i}"
    for i, q in enumerate(analysis.questions, 1):
        q.id = f"q-{i}"
        q.related_item_id = old_to_new.get(q.related_item_id, "")
    return analysis


@dataclass
class Evidence:
    """Everything the user has actually provided. The only allowed source of facts."""

    resume: str
    confirmed: list[dict] = field(default_factory=list)  # {id, category, original_text, context}
    answers: dict[str, dict] = field(default_factory=dict)  # q-id -> {question, answer}

    def confirmed_block(self) -> str:
        if not self.confirmed:
            return "(nothing confirmed)"
        return "\n".join(
            f'- {c["id"]} ({c["category"]}) "{c["original_text"]}": {c["context"]}' for c in self.confirmed
        )

    def answers_block(self) -> str:
        if not self.answers:
            return "(no answers given)"
        return "\n".join(f'- {qid}\n  Question: {a["question"]}\n  Answer: {a["answer"]}' for qid, a in self.answers.items())

    # Corpora for the code checks. Model-written questions are deliberately excluded,
    # so a quote copied from a question can never count as evidence.
    def resume_corpus(self) -> str:
        return normalize(self.resume)

    def answers_corpus(self) -> str:
        return normalize(" \n ".join(a["answer"] for a in self.answers.values()))

    def confirmed_corpus(self) -> str:
        return normalize(" \n ".join(c["context"] for c in self.confirmed))

    def full_corpus(self) -> str:
        return " \n ".join([self.resume_corpus(), self.answers_corpus(), self.confirmed_corpus()])


def translate(client, evidence: Evidence, country: str, job_description: str, user_request: str, **kw) -> Translation:
    prompt = GENERATE_INSTRUCTIONS.format(
        country=country,
        resume=evidence.resume,
        confirmed_context=evidence.confirmed_block(),
        answers=evidence.answers_block(),
        job_description=job_description or "(none provided)",
        user_request=user_request or "(none)",
    )
    return call_claude(client, Translation, system_for(country), prompt, **kw)


def claims_for(translation: Translation) -> list[dict]:
    claims = []
    for r, role in enumerate(translation.roles, 1):
        for b, bullet in enumerate(role.bullets, 1):
            claims.append({"claim_id": f"R{r}-B{b}", "role": f"{role.title_original}, {role.employer_original}", "text": bullet.text})
        if role.employer_context:
            claims.append({"claim_id": f"R{r}-CTX", "role": role.employer_original, "text": role.employer_context})
    for s, sentence in enumerate(translation.summary, 1):
        claims.append({"claim_id": f"S{s}", "role": "summary", "text": sentence.text})
    return claims


def verify(client, evidence: Evidence, translation: Translation, **kw) -> Verification:
    prompt = VERIFY_INSTRUCTIONS.format(
        resume=evidence.resume,
        confirmed_context=evidence.confirmed_block(),
        answers=evidence.answers_block(),
        claims=json.dumps(claims_for(translation), indent=1, ensure_ascii=False),
    )
    return call_claude(client, Verification, VERIFY_SYSTEM_PROMPT, prompt, **kw)


# ---------------------------------------------------------------------------
# Code-level guardrails (these don't depend on the model behaving)
# ---------------------------------------------------------------------------

_QUOTE_CHARS = str.maketrans({"‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-"})


def normalize(text: str) -> str:
    text = text.translate(_QUOTE_CHARS).lower()
    text = re.sub(r"[^\w%$+#./']+", " ", text)  # keep characters that carry meaning in numbers and tech names
    text = re.sub(r"(?<!\d)[./](?!\d)", " ", text)  # drop sentence punctuation, keep 7.8 and 1/2
    return re.sub(r"\s+", " ", text).strip()


def quote_found(quote: str, corpus_norm: str) -> bool:
    """True if every non-trivial piece of the quote appears in the corpus (an ellipsis splits pieces)."""
    pieces = [normalize(p) for p in re.split(r"\.\.\.|…", quote)]
    pieces = [p for p in pieces if len(p) >= 3]
    return bool(pieces) and all(p in corpus_norm for p in pieces)


def numbers_in(text: str) -> set[str]:
    nums = set()
    for m in re.findall(r"\d[\d,]*(?:\.\d+)?", text):
        n = m.replace(",", "")
        if "." in n:
            n = n.rstrip("0").rstrip(".")
        nums.add(n)
    return nums


# Word families whose appearance can raise someone's apparent level. Each must be in the evidence.
SENIORITY_FAMILIES = {
    "senior": ["senior", "sr"],
    "lead": ["lead", "led", "leading", "leads", "leader", "leadership"],
    "manage": ["manage", "managed", "manager", "managing", "management", "manages"],
    "head": ["head", "headed", "heading"],
    "director": ["director", "directed", "directing"],
    "principal": ["principal"],
    "supervise": ["supervise", "supervised", "supervising", "supervisor"],
    "spearhead": ["spearhead", "spearheaded", "spearheading"],
    "oversee": ["oversee", "oversaw", "overseeing", "oversight"],
    "own": ["owned", "owner", "ownership", "owning"],
    "architect": ["architect", "architected"],
}


def unsupported_seniority(text: str, corpus_norm: str) -> list[str]:
    words = set(normalize(text).split())
    corpus_words = set(corpus_norm.split())
    flagged = []
    for family, forms in SENIORITY_FAMILIES.items():
        used = words.intersection(forms)
        if used and not corpus_words.intersection(forms):
            flagged.append(sorted(used)[0])
    return flagged


SOURCE_CORPUS = {"resume": "resume_corpus", "answer": "answers_corpus", "confirmed_context": "confirmed_corpus"}


def check_claim(text: str, sources, evidence: Evidence) -> list[str]:
    """Return 'hold' reasons for one bullet or summary sentence. Empty list means it passed."""
    reasons = []
    if not sources:
        reasons.append("No source was given for this line.")
    for s in sources:
        corpus = getattr(evidence, SOURCE_CORPUS[s.type])()
        if not quote_found(s.quote, corpus):
            reasons.append(f'Cited {s.type} text not found: "{s.quote}"')
    full = evidence.full_corpus()
    missing_nums = sorted(n for n in numbers_in(text) if n not in numbers_in(full))
    if missing_nums:
        reasons.append(f"Number(s) not in anything you provided: {', '.join(missing_nums)}")
    inflated = unsupported_seniority(text, full)
    if inflated:
        reasons.append(f"Seniority word(s) not in anything you provided: {', '.join(inflated)}")
    return reasons


@dataclass
class ClaimResult:
    claim_id: str
    status: str  # "ready" | "check" | "held"
    reasons: list[str]


def run_checks(translation: Translation, evidence: Evidence, verification: Verification | None) -> dict:
    """Combine code checks with the AI self-check. Unsupported means held back, never shown as ready."""
    verdicts = {v.claim_id: v for v in (verification.verdicts if verification else [])}
    results: dict[str, ClaimResult] = {}

    def judge(claim_id: str, text: str, sources) -> None:
        reasons = check_claim(text, sources, evidence)
        status = "held" if reasons else "ready"
        v = verdicts.get(claim_id)
        if verification is None:
            reasons.append("The AI self-check didn't run, so only the code checks were applied.")
            status = "held" if status == "held" else "check"
        elif v is None:
            reasons.append("The AI self-check returned no verdict for this line.")
            status = "held" if status == "held" else "check"
        elif v.status == "unsupported":
            reasons.append(f"AI self-check: {v.problem or 'not supported by the evidence.'}")
            status = "held"
        elif v.status == "partially_supported":
            reasons.append(f"AI self-check: {v.problem or 'partly beyond the evidence.'}")
            status = "held" if status == "held" else "check"
        results[claim_id] = ClaimResult(claim_id, status, reasons)

    role_flags: dict[int, list[str]] = {}
    resume_norm = evidence.resume_corpus()
    for r, role in enumerate(translation.roles, 1):
        flags = []
        if normalize(role.title_original) not in resume_norm:
            flags.append(f'Title "{role.title_original}" doesn\'t match your resume exactly. Your official title must stay as written.')
        if normalize(role.employer_original) not in resume_norm:
            flags.append(f'Employer "{role.employer_original}" doesn\'t match your resume exactly.')
        # Employer facts must come from what the user confirmed. The AI self-check can't
        # override this: the model "knowing" a company isn't the user confirming it.
        if role.employer_context and not quote_found(role.employer_context, evidence.confirmed_corpus()):
            flags.append("Employer description wasn't one you confirmed, so it was removed.")
            role.employer_context = ""
        role_flags[r] = flags
        for b, bullet in enumerate(role.bullets, 1):
            judge(f"R{r}-B{b}", bullet.text, bullet.sources)
    for s, sentence in enumerate(translation.summary, 1):
        judge(f"S{s}", sentence.text, sentence.sources)

    # Keyword check: only claim "you have this" when the evidence quote is real.
    resume_words = evidence.resume_corpus()
    for k in translation.keywords:
        if k.status == "evidenced_not_used":
            if normalize(k.keyword) in resume_words:
                k.status = "already_used"
            elif not quote_found(k.evidence_quote, evidence.full_corpus()):
                k.status = "no_evidence"
                k.suggestion = "We couldn't confirm evidence for this in what you provided. Add it only if it's genuinely true."
                k.evidence_quote = ""

    counts = {"ready": 0, "check": 0, "held": 0}
    for res in results.values():
        counts[res.status] += 1
    return {"claims": results, "roles": role_flags, "counts": counts, "summary_count_ok": len(translation.summary) == 3}


# ---------------------------------------------------------------------------
# UI
# ---------------------------------------------------------------------------


def md(text: str) -> str:
    """Escape characters Streamlit markdown would misread (e.g. '$' starts LaTeX)."""
    return text.replace("\\", "\\\\").replace("$", "\\$")


@st.cache_resource
def get_client():
    key = setting("ANTHROPIC_API_KEY")
    return anthropic.Anthropic(api_key=key) if key else anthropic.Anthropic()


def reset_downstream():
    for k in ("analysis", "result", "checks", "evidence", "review_values", "short_resume"):
        st.session_state.pop(k, None)
    st.session_state.stage = "input"


def load_sample():
    persona = SAMPLE_PERSONAS.get(st.session_state.w_sample)
    st.session_state.resume = st.session_state.w_resume = persona["resume"] if persona else ""
    st.session_state.jd = st.session_state.w_jd = persona["job_description"] if persona else ""
    st.session_state.country = st.session_state.w_country = persona["country"] if persona else COUNTRIES[0]
    reset_downstream()


def budget_ok() -> bool:
    limit = int(setting("MAX_RUNS_PER_SESSION", "12"))
    if st.session_state.runs >= limit:
        st.error(f"This demo allows {limit} translations per session to keep costs down. Refresh the page to start a new session.")
        return False
    code = setting("ACCESS_CODE")
    if code and st.session_state.get("access_code_input") != code:
        st.error("Enter the access code in the sidebar to run a translation.")
        return False
    return True


CATEGORY_LABEL = {
    "employer": "Employer",
    "title": "Job title",
    "degree": "Degree",
    "certification": "Certification",
    "jargon": "Jargon",
    "personal_details": "Personal details",
    "other": "Other",
}


def render_sidebar():
    with st.sidebar:
        st.markdown("### How it works")
        st.markdown(
            "1. Paste your resume and pick a country.\n"
            "2. See what a recruiter might not recognize.\n"
            "3. Confirm the context and answer a few questions.\n"
            "4. Get rewritten bullets, each with its source.\n"
            "5. A self-check holds back anything you didn't provide."
        )
        st.markdown("### Your privacy")
        st.caption(
            "Nothing is saved. Your text exists only in this browser session and is sent to the "
            "Claude API to produce your results. Closing the tab, or the button below, erases it."
        )
        if st.button("Clear my session"):
            st.session_state.clear()
            st.rerun()
        if setting("ACCESS_CODE"):
            st.text_input("Access code", type="password", key="access_code_input")
        st.caption("Not immigration, visa, or legal advice.")


def render_input():
    # Widget values are dropped by Streamlit when a widget isn't drawn, so the input
    # widgets (w_*) mirror into plain session keys that survive the other screens.
    ss = st.session_state
    for widget, saved in (("w_resume", "resume"), ("w_jd", "jd"), ("w_country", "country")):
        if widget not in ss:
            ss[widget] = ss[saved]
    st.selectbox(
        "Try a sample persona or paste your own",
        ["Paste my own resume", *SAMPLE_PERSONAS.keys()],
        key="w_sample",
        on_change=load_sample,
    )
    ss.country = st.radio("Where are you job hunting?", COUNTRIES, key="w_country", horizontal=True)
    ss.resume = st.text_area("Your resume (plain text)", key="w_resume", height=320, max_chars=MAX_RESUME_CHARS,
                             placeholder="Paste your resume text here.")
    ss.jd = st.text_area("Target job description (optional, enables the Local Keywords check)", key="w_jd",
                         height=160, max_chars=MAX_JD_CHARS)

    if st.button("Show me the recruiter's view", type="primary"):
        resume = ss.resume.strip()
        if not resume:
            st.warning("Paste your resume first, or pick a sample persona.")
            return
        ss.short_resume = len(resume.split()) < MIN_RESUME_WORDS  # shown on the next screen
        if not budget_ok():
            return
        st.session_state.runs += 1
        try:
            with st.spinner("Reading your resume the way a recruiter would..."):
                st.session_state.analysis = analyze(get_client(), resume, ss.country, ss.jd.strip())
            st.session_state.analysis_nonce += 1
            st.session_state.stage = "review"
            st.rerun()
        except TranslatorError as e:
            st.error(str(e))


def render_review():
    analysis: Analysis = st.session_state.analysis
    country = st.session_state.country
    nonce = st.session_state.analysis_nonce
    saved = st.session_state.get("review_values", {})

    st.header("Recruiter's View")
    st.info(md(analysis.opening_note))
    if st.session_state.get("short_resume"):
        st.info("Your resume is quite short, so there's less here to translate. Answering the questions below helps the most.")
    if analysis.resume_too_thin:
        st.warning(md(analysis.thin_resume_message))

    with st.form("review"):
        st.markdown(f"These parts of your background may not be recognized by a recruiter in {country}. "
                    "**Nothing is used unless you confirm it.** Edit anything that's not quite right.")
        show_credential_pointer = False
        for item in analysis.items:
            with st.container(border=True):
                st.markdown(f"**{CATEGORY_LABEL[item.category]}** · “{md(item.original_text)}”")
                st.caption(md(item.why_it_matters))
                if item.category == "title":
                    options = [*item.na_equivalents, "None of these fit: keep only my official title"]
                    prev = saved.get(f"title_{item.id}")
                    st.radio("Closest North American title. Your official title stays on your resume.",
                             options, index=options.index(prev) if prev in options else None,
                             key=f"title_{nonce}_{item.id}")
                elif item.category == "personal_details":
                    st.markdown(f"Suggestion: {md(item.suggested_context)}")
                else:
                    if item.category in ("degree", "certification"):
                        show_credential_pointer = True
                    st.text_input("Context to add beside it", value=saved.get(f"ctx_{item.id}", item.suggested_context),
                                  key=f"ctx_{nonce}_{item.id}",
                                  placeholder="Add a short, factual description, or leave blank")
                    if item.suggested_context and item.confidence != "high":
                        st.caption("This draft is uncertain. Please check it carefully.")
                    st.checkbox("This is accurate. Use it.", value=saved.get(f"ok_{item.id}", False), key=f"ok_{nonce}_{item.id}")
        if show_credential_pointer:
            st.caption(md(CREDENTIAL_POINTERS[country]))

        st.subheader("A few questions")
        st.caption("Answer what you can and skip the rest. Skipped questions are never guessed.")
        for q in analysis.questions:
            st.text_input(q.question, value=saved.get(f"ans_{q.id}", ""), help=q.why_asking, key=f"ans_{nonce}_{q.id}")
        st.text_input("Anything you'd like the rewrite to focus on? (optional)", value=saved.get("request", ""),
                      key=f"request_{nonce}", placeholder="e.g., emphasize my payments experience")
        submitted = st.form_submit_button("Translate my experience", type="primary")

    if st.button("← Change my resume"):
        reset_downstream()
        st.rerun()

    if submitted:
        ss = st.session_state
        evidence = Evidence(resume=ss.resume.strip())
        values = {}
        for item in analysis.items:
            if item.category == "title":
                choice = ss.get(f"title_{nonce}_{item.id}")
                values[f"title_{item.id}"] = choice
                if choice and not choice.startswith("None of these fit"):
                    evidence.confirmed.append({"id": item.id, "category": "title", "original_text": item.original_text,
                                               "context": f"Closest equivalent chosen by the user: {choice}"})
            elif item.category != "personal_details":
                ctx = (ss.get(f"ctx_{nonce}_{item.id}") or "").strip()
                ok = ss.get(f"ok_{nonce}_{item.id}", False)
                values[f"ctx_{item.id}"], values[f"ok_{item.id}"] = ctx, ok
                if ok and ctx:
                    evidence.confirmed.append({"id": item.id, "category": item.category,
                                               "original_text": item.original_text, "context": ctx})
        for q in analysis.questions:
            ans = (ss.get(f"ans_{nonce}_{q.id}") or "").strip()
            values[f"ans_{q.id}"] = ans
            if ans:
                evidence.answers[q.id] = {"question": q.question, "answer": ans}
        request = (ss.get(f"request_{nonce}") or "").strip()
        values["request"] = request
        ss.review_values = values

        if not budget_ok():
            return
        ss.runs += 1
        try:
            client = get_client()
            with st.status("Translating your experience...", expanded=True) as status:
                st.write("Writing bullets from your resume and answers")
                result = translate(client, evidence, country, ss.jd.strip(), request)
                st.write("Running the self-check: does every line trace to something you provided?")
                try:
                    verification = verify(client, evidence, result)
                except TranslatorError:
                    verification = None
                checks = run_checks(result, evidence, verification)
                status.update(label="Done", state="complete")
            ss.result, ss.checks, ss.evidence = result, checks, evidence
            ss.stage = "results"
            st.rerun()
        except TranslatorError as e:
            st.error(str(e))


def source_note(sources) -> str:
    labels = {"resume": "your resume", "answer": "your answer", "confirmed_context": "context you confirmed"}
    return " · ".join(f"{labels[s.type]}: “{s.quote}”" for s in sources)


def results_text(result: Translation, checks: dict) -> str:
    claims = checks["claims"]
    lines = ["SUMMARY"]
    lines += [s.text for i, s in enumerate(result.summary, 1) if claims[f"S{i}"].status != "held"]
    for r, role in enumerate(result.roles, 1):
        lines += ["", f"{role.title_original} | {role.employer_original}"]
        if role.employer_context:
            lines.append(f"({role.employer_context})")
        for b, bullet in enumerate(role.bullets, 1):
            if claims[f"R{r}-B{b}"].status != "held":
                lines.append(f"- {bullet.text}    [source: {source_note(bullet.sources)}]")
    return "\n".join(lines)


def render_results():
    result: Translation = st.session_state.result
    checks = st.session_state.checks
    claims = checks["claims"]
    c = checks["counts"]

    st.header("Your translated experience")
    if c["held"] == 0 and c["check"] == 0:
        st.success(f"Self-check passed: all {c['ready']} lines trace back to your resume, your answers, or context you confirmed.")
    else:
        st.warning(f"Self-check: {c['ready']} lines ready, {c['check']} to double-check, {c['held']} held back because they "
                   "weren't supported by what you provided. Held-back lines are listed at the bottom.")

    for d in result.declined_requests:
        st.info(f"**About your request:** {md(d)}")

    held = []
    st.subheader("Summary")
    shown = []
    for i, s in enumerate(result.summary, 1):
        res = claims[f"S{i}"]
        if res.status == "held":
            held.append((f"Summary sentence {i}", s.text, res.reasons))
        else:
            shown.append(md(s.text) + (" ⚠️" if res.status == "check" else ""))
    st.markdown(" ".join(shown) if shown else "_No summary sentences passed the self-check._")
    with st.expander("Where each summary sentence comes from"):
        for i, s in enumerate(result.summary, 1):
            st.caption(f"{i}. {md(source_note(s.sources))}")
    if not checks["summary_count_ok"]:
        st.caption(f"Note: the summary has {len(result.summary)} sentences instead of 3.")

    st.subheader("Experience")
    for r, role in enumerate(result.roles, 1):
        with st.container(border=True):
            st.markdown(f"**{md(role.title_original)}** · {md(role.employer_original)}")
            if role.employer_context:
                st.caption(md(role.employer_context))
            if role.title_note:
                st.caption(f"\U0001f9ed {md(role.title_note)}")
            for flag in checks["roles"].get(r, []):
                st.warning(md(flag))
            for b, bullet in enumerate(role.bullets, 1):
                res = claims[f"R{r}-B{b}"]
                if res.status == "held":
                    held.append((f"{role.title_original}, bullet {b}", bullet.text, res.reasons))
                    continue
                mark = "⚠️ " if res.status == "check" else "• "
                st.markdown(mark + md(bullet.text))
                st.caption("Source: " + md(source_note(bullet.sources)))
                if res.status == "check":
                    for reason in res.reasons:
                        st.caption("Check: " + md(reason))

    if result.keywords:
        st.subheader("Local Keywords check")
        groups = {
            "evidenced_not_used": ("You have evidence for these but don't use the job's wording", st.success),
            "already_used": ("Already on your resume", st.info),
            "no_evidence": ("Not shown in what you provided. Add only if genuinely true", st.caption),
        }
        for status, (title, box) in groups.items():
            items = [k for k in result.keywords if k.status == status]
            if not items:
                continue
            st.markdown(f"**{title}**")
            for k in items:
                text = f"**{md(k.keyword)}**: {md(k.suggestion)}"
                if k.evidence_quote:
                    text += f"  \nEvidence: “{md(k.evidence_quote)}”"
                box(text)

    if result.notes_for_user:
        st.subheader("Notes for you")
        for n in result.notes_for_user:
            st.markdown(f"- {md(n)}")

    if held:
        st.subheader("Held back by the self-check")
        st.caption("These lines aren't shown above because something in them wasn't in your resume or answers. "
                   "If they're true, add the fact in your answers and translate again.")
        for where, text, reasons in held:
            with st.container(border=True):
                st.markdown(f"~~{md(text)}~~")
                st.caption(where)
                for reason in reasons:
                    st.caption("• " + md(reason))

    st.download_button("Download results (text)", results_text(result, checks), file_name="career-translator.txt")
    col1, col2 = st.columns(2)
    if col1.button("← Edit my answers"):
        st.session_state.stage = "review"
        st.rerun()
    if col2.button("Start over"):
        reset_downstream()
        st.rerun()


def main():
    st.set_page_config(page_title="Career Translator", page_icon="\U0001f30e")
    ss = st.session_state
    ss.setdefault("stage", "input")
    ss.setdefault("runs", 0)
    ss.setdefault("analysis_nonce", 0)
    ss.setdefault("resume", "")
    ss.setdefault("jd", "")
    ss.setdefault("country", COUNTRIES[0])

    st.title("Career Translator")
    st.markdown("**Your experience is real. Let's make sure recruiters in Canada and the US can see it.**")
    st.caption("For international students and newcomers: find what a recruiter may not recognize, add context, "
               "and rewrite in North American hiring language without inventing anything.")
    render_sidebar()

    if ss.stage == "input":
        render_input()
    elif ss.stage == "review":
        render_review()
    else:
        render_results()


if __name__ == "__main__":  # Streamlit runs this file as __main__; tests import it without drawing the UI
    main()
