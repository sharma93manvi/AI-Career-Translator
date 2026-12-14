# Streamlit prototype

The first version of Career Translator, built to prove the no-fabrication guardrail before the Next.js rebuild in the repository root. It's kept for reference. The production app is the Next.js one.

```bash
cd prototype-streamlit
../.venv/bin/pip install -r requirements-dev.txt
../.venv/bin/python -m pytest tests -q        # offline tests
ANTHROPIC_API_KEY=... ../.venv/bin/streamlit run app.py
```
