"""Offline tests for the no-fabrication guardrail. No API key needed."""

import json

import httpx2 as httpx
import anthropic
import pytest

import app
from prompts import SAMPLE_PERSONAS, Analysis, Source
from tests import fakes

ARJUN = SAMPLE_PERSONAS["Sample: Arjun (fictional) - IT services engineer from India"]["resume"]


def evidence(answers=None, confirmed=None):
    ev = app.Evidence(resume=ARJUN)
    ev.answers = answers or {}
    ev.confirmed = confirmed or []
    return ev


# --- building blocks -------------------------------------------------------

def test_quote_matching_tolerates_punctuation_and_ellipsis():
    corpus = app.normalize(ARJUN)
    assert app.quote_found("Handled BAU support and CRs", corpus)
    assert app.quote_found("Worked in ODC ... onsite-offshore model", corpus)
    assert app.quote_found("“reducing effort from 6 hours to 40 minutes”", corpus)
    assert not app.quote_found("led a team of engineers", corpus)
    assert not app.quote_found("", corpus)


def test_numbers_are_canonicalized():
    assert app.numbers_in("R$ 80 mil, 1,200 users, CGPA 7.80") == {"80", "1200", "7.8"}


def test_seniority_words_must_exist_in_evidence():
    corpus = app.normalize(ARJUN)
    assert set(app.unsupported_seniority("Led the payments team as Senior Engineer", corpus)) == {"senior", "led"}
    # Rafael's resume really says "Led Black Friday campaign", so 'led' is allowed for him.
    rafael = app.normalize(SAMPLE_PERSONAS["Sample: Rafael (fictional) - marketing professional from Brazil"]["resume"])
    assert app.unsupported_seniority("Led the Black Friday campaign", rafael) == []


def test_an_answer_can_supply_a_number_and_a_verb():
    ev = evidence(answers={"q-1": {"question": "Team size?", "answer": "I led a team of 4 on the reconciliation work"}})
    assert app.check_claim("Led a team of 4 engineers automating reconciliation", [Source(type="answer", ref="q-1", quote="I led a team of 4")], ev) == []


def test_quotes_from_model_questions_do_not_count_as_evidence():
    ev = evidence(answers={"q-1": {"question": "Did you manage a team of 10?", "answer": "No"}})
    reasons = app.check_claim("Managed a team of 10", [Source(type="answer", ref="q-1", quote="manage a team of 10")], ev)
    assert any("not found" in r for r in reasons)
    assert any("10" in r for r in reasons)


# --- the full check over a translation --------------------------------------

def test_fabricated_lines_are_held_back_and_honest_ones_pass():
    t = fakes.translation()
    ev = evidence(
        answers={"q-1": {"question": "What roles?", "answer": "backend roles in Toronto"}},
        confirmed=[
            {"id": "item-1", "category": "employer", "original_text": "Infosys Limited", "context": "Global IT services and consulting company"},
            {"id": "item-2", "category": "title", "original_text": "Technology Analyst", "context": "Closest equivalent chosen by the user: Software Engineer"},
        ],
    )
    checks = app.run_checks(t, ev, fakes.verification(t))
    claims = checks["claims"]
    assert claims["R1-B1"].status == "ready"
    assert claims["R1-B2"].status == "ready"
    held_led = claims["R1-B3"]
    assert held_led.status == "held"
    assert any("8" in r for r in held_led.reasons)
    assert any("led" in r for r in held_led.reasons)
    assert claims["R1-B4"].status == "held"
    assert all(claims[f"S{i}"].status == "ready" for i in (1, 2, 3))
    assert checks["roles"][1] == []


def test_unconfirmed_employer_context_is_removed():
    t = fakes.translation()
    checks = app.run_checks(t, evidence(), fakes.verification(t))
    assert t.roles[0].employer_context == ""
    assert any("wasn't one you confirmed" in f for f in checks["roles"][1])


def test_changed_title_is_flagged():
    t = fakes.translation()
    t.roles[0].title_original = "Senior Software Engineer"
    checks = app.run_checks(t, evidence(), fakes.verification(t))
    assert any("official title must stay" in f for f in checks["roles"][1])


def test_keyword_check_needs_real_evidence():
    t = fakes.translation()
    app.run_checks(t, evidence(), fakes.verification(t))
    status = {k.keyword: k.status for k in t.keywords}
    assert status["root cause analysis"] == "evidenced_not_used"
    assert status["Java"] == "already_used"  # it's already on the resume
    assert status["Kubernetes"] == "no_evidence"  # the evidence quote was invented


def test_without_ai_self_check_nothing_is_marked_ready():
    t = fakes.translation()
    checks = app.run_checks(t, evidence(), None)
    assert checks["counts"]["ready"] == 0


# --- the real SDK request shape, with HTTP mocked ----------------------------

def test_request_shape_and_parsing_through_real_sdk():
    sent = []

    def handler(request: httpx.Request):
        body = json.loads(request.content)
        sent.append((request, body))
        payload = fakes.ANALYSIS.model_dump()
        return httpx.Response(200, json={
            "id": "msg_test", "type": "message", "role": "assistant", "model": body["model"],
            "content": [{"type": "text", "text": json.dumps(payload)}],
            "stop_reason": "end_turn", "stop_sequence": None,
            "usage": {"input_tokens": 10, "output_tokens": 10},
        })

    client = anthropic.Anthropic(api_key="test", http_client=httpx.Client(transport=httpx.MockTransport(handler)))
    analysis = app.analyze(client, ARJUN, "Canada", "")
    request, body = sent[0]
    assert "server-side-fallback-2026-07-01" in request.headers["anthropic-beta"]
    assert body["fallbacks"] == "default"
    assert body["model"] == "claude-opus-5-5"
    assert body["output_config"]["effort"] == "medium"
    assert body["output_config"]["format"]["type"] == "json_schema"
    assert "thinking" not in body  # Opus 5.5 always thinks; disabling it is a 400
    assert "<resume>" in body["messages"][0]["content"]
    assert "Canada" in body["system"]
    assert isinstance(analysis, Analysis)
    assert [i.id for i in analysis.items] == ["item-1", "item-2", "item-3", "item-4"]
    assert analysis.questions[0].related_item_id == "item-1"


def test_refusal_becomes_a_friendly_error():
    def handler(request):
        return httpx.Response(200, json={
            "id": "msg_test", "type": "message", "role": "assistant", "model": "claude-opus-5-5",
            "content": [], "stop_reason": "refusal", "stop_sequence": None,
            "usage": {"input_tokens": 1, "output_tokens": 0},
        })

    client = anthropic.Anthropic(api_key="test", http_client=httpx.Client(transport=httpx.MockTransport(handler)))
    with pytest.raises(app.TranslatorError, match="declined"):
        app.analyze(client, ARJUN, "Canada", "")
