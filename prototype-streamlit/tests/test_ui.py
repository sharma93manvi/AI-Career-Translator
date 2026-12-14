"""Click through the real Streamlit UI with a fake Claude client. No API key needed."""

from unittest.mock import patch

from streamlit.testing.v1 import AppTest

from tests.fakes import FakeClient

ARJUN = "Sample: Arjun (fictional) - IT services engineer from India"


def all_text(at: AppTest) -> str:
    parts = []
    for kind in ("markdown", "caption", "success", "warning", "info", "error"):
        parts += [e.value for e in getattr(at, kind)]
    return "\n".join(str(p) for p in parts)


def test_full_flow_sample_to_results():
    with patch("anthropic.Anthropic", FakeClient):
        at = AppTest.from_file("../app.py", default_timeout=30).run()
        assert not at.exception
        assert at.title[0].value == "Career Translator"

        at.selectbox(key="w_sample").select(ARJUN).run()
        assert "ARJUN MEHTA (SAMPLE - fictional person)" in at.text_area(key="w_resume").value
        assert at.radio(key="w_country").value == "Canada"

        at.button[0].click().run()  # "Show me the recruiter's view"
        assert not at.exception, at.exception
        text = all_text(at)
        assert "Recruiter's View" in [h.value for h in at.header]
        assert "Infosys Limited" in text

        # Confirm the employer context, pick a title, answer one question, ask to sound senior.
        at.checkbox(key="ok_1_item-1").check()
        at.radio(key="title_1_item-2").set_value("Software Engineer")
        at.text_input(key="ans_1_q-1").input("backend roles in Toronto")
        at.text_input(key="request_1").input("make me sound more senior")
        at.button(key="FormSubmitter:review-Translate my experience").click().run()
        assert not at.exception, at.exception

        text = all_text(at)
        assert "Your translated experience" in [h.value for h in at.header]
        assert "Held back by the self-check" in [s.value for s in at.subheader]
        assert "~~Led a team of 8 engineers through peak release.~~" in text
        assert "Automated reconciliation" in text
        assert "Global IT services and consulting company" in text  # confirmed, so kept
        assert "Your resume is quite short" not in text


def test_short_resume_warns_but_still_runs():
    with patch("anthropic.Anthropic", FakeClient):
        at = AppTest.from_file("../app.py", default_timeout=30).run()
        at.text_area(key="w_resume").input("Software engineer at TCS, 3 years. Java.").run()
        at.button[0].click().run()
        assert not at.exception
        assert "Your resume is quite short" in all_text(at)


def test_session_run_cap():
    with patch("anthropic.Anthropic", FakeClient), patch.dict("os.environ", {"MAX_RUNS_PER_SESSION": "0"}):
        at = AppTest.from_file("../app.py", default_timeout=30).run()
        at.selectbox(key="w_sample").select(ARJUN).run()
        at.button[0].click().run()
        assert "translations per session" in all_text(at)
