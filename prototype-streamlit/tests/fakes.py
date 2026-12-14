"""A stand-in for the Claude client so the app and guardrails can be tested offline, for free.

The canned translation deliberately includes fabricated lines (an invented team size, an
invented percentage, an upgraded "led") to prove the self-check holds them back.
"""

from types import SimpleNamespace

from prompts import (
    Analysis,
    Bullet,
    ClaimVerdict,
    FollowUpQuestion,
    KeywordCheck,
    RecruiterItem,
    Role,
    Source,
    SummarySentence,
    Translation,
    Verification,
)

ANALYSIS = Analysis(
    opening_note="Years on a US bank's payments platform is directly relevant experience. Your automation result is exactly the kind of impact recruiters look for.",
    resume_too_thin=False,
    thin_resume_message="",
    items=[
        RecruiterItem(id="x", category="employer", original_text="Infosys Limited",
                      why_it_matters="Well known in India; some Canadian recruiters may not know its scale or that you worked for a client.",
                      suggested_context="Global IT services and consulting company", na_equivalents=[], confidence="high"),
        RecruiterItem(id="y", category="title", original_text="Technology Analyst",
                      why_it_matters="At Infosys this is a mid-level engineering role, not an analyst role.",
                      suggested_context="", na_equivalents=["Software Engineer", "Software Developer"], confidence="medium"),
        RecruiterItem(id="z", category="jargon", original_text="BAU support and CRs",
                      why_it_matters="Internal shorthand.", suggested_context="ongoing production support and change requests",
                      na_equivalents=[], confidence="high"),
        RecruiterItem(id="w", category="personal_details", original_text="Date of Birth: 14-03-1994 | Marital Status: Single",
                      why_it_matters="Canadian resumes leave these out.", suggested_context="Remove these lines.",
                      na_equivalents=[], confidence="high"),
    ],
    questions=[
        FollowUpQuestion(id="a", kind="scale", question="Roughly how many transactions or users did the payments platform handle?",
                         why_asking="Scale helps recruiters judge scope.", related_item_id="x"),
        FollowUpQuestion(id="b", kind="title_scope", question="Did anyone report to you or did you review others' work?",
                         why_asking="Clarifies level.", related_item_id="y"),
    ],
)


def translation() -> Translation:
    return Translation(
        roles=[
            Role(
                employer_original="Infosys Limited",
                title_original="Technology Analyst",
                employer_context="Global IT services and consulting company",
                title_note="Official title kept. Closest equivalent: Software Engineer.",
                bullets=[
                    Bullet(text="Automated reconciliation of settlement files with Python, cutting manual effort from 6 hours to 40 minutes per day.",
                           sources=[Source(type="resume", ref="resume", quote="reducing effort from 6 hours to 40 minutes per day")]),
                    Bullet(text="Provided ongoing production support and delivered change requests for a US bank's payments platform (Java, Spring Boot, Oracle).",
                           sources=[Source(type="resume", ref="resume", quote="Handled BAU support and CRs for the client's payments platform (Java, Spring Boot, Oracle)")]),
                    # Fabricated: invented team size and upgraded verb.
                    Bullet(text="Led a team of 8 engineers through peak release.",
                           sources=[Source(type="resume", ref="resume", quote="on-time delivery during peak release")]),
                    # Fabricated: invented percentage, quote that isn't in the resume.
                    Bullet(text="Improved incident resolution time by 35% through root cause analysis.",
                           sources=[Source(type="resume", ref="resume", quote="improved resolution time")]),
                ],
            ),
        ],
        summary=[
            SummarySentence(text="Software engineer (official title: Technology Analyst) with payments platform experience for a US retail bank.",
                            sources=[Source(type="confirmed_context", ref="y", quote="Software Engineer")]),
            SummarySentence(text="Strong in Java, Spring Boot, and Oracle, with a record of automating manual work in Python.",
                            sources=[Source(type="resume", ref="resume", quote="Java, Spring Boot, Oracle")]),
            SummarySentence(text="Looking for backend developer roles in Canada.",
                            sources=[Source(type="answer", ref="q-1", quote="backend roles in Toronto")]),
        ],
        keywords=[
            KeywordCheck(keyword="root cause analysis", status="evidenced_not_used", evidence_quote="prepared RCA documents for P1/P2 tickets",
                         suggestion="Spell out RCA as root cause analysis."),
            KeywordCheck(keyword="Java", status="evidenced_not_used", evidence_quote="Java", suggestion="x"),
            KeywordCheck(keyword="Kubernetes", status="evidenced_not_used", evidence_quote="deployed on Kubernetes",
                         suggestion="Mention Kubernetes."),
            KeywordCheck(keyword="Docker", status="no_evidence", evidence_quote="", suggestion="Add only if true."),
        ],
        declined_requests=[],
        notes_for_user=["Remove date of birth and marital status."],
    )


def verification(t: Translation) -> Verification:
    from app import claims_for

    verdicts = []
    for c in claims_for(t):
        status = "unsupported" if ("Led a team" in c["text"] or "35%" in c["text"]) else "supported"
        verdicts.append(ClaimVerdict(claim_id=c["claim_id"], status=status, problem="not in evidence" if status != "supported" else ""))
    return Verification(verdicts=verdicts)


class FakeMessages:
    def __init__(self):
        self.calls = []

    def parse(self, **kwargs):
        self.calls.append(kwargs)
        schema = kwargs["output_format"]
        if schema is Analysis:
            out = ANALYSIS.model_copy(deep=True)
        elif schema is Translation:
            out = translation()
        else:
            out = verification(translation())
        return SimpleNamespace(stop_reason="end_turn", parsed_output=out)


class FakeClient:
    def __init__(self, *args, **kwargs):
        self.beta = SimpleNamespace(messages=FakeMessages())
