"""Retrieval eval for the tier-2 knowledge base (no LLM calls, free to run).

Each case is a question phrased the way a recruiter might ask it (deliberately
NOT copied from section headings) plus the chunk that should answer it.
We report recall@1 and recall@3 and fail if recall@3 drops below the
baseline, so a docs edit or tokenizer change can't silently break retrieval.

Run: uv run pytest tests/test_retrieval.py -s   (-s prints the report)
"""

from retrieval import KnowledgeBase

A = "attention#"
V = "veeva#"
P = "voice-agent-project#"

# Expected is one chunk ID, or a tuple of IDs when several chunks are a correct answer.
EVAL_SET: list[tuple[str, str | tuple[str, ...]]] = [
    # Attention
    (
        "What does a forward deployed engineer actually do day to day?",
        A + "what-a-forward-deployed-engineer-does-at-attention",
    ),
    (
        "How does onboarding a new customer work, from kickoff to go-live?",
        A + "how-a-customer-implementation-runs-from-handoff-to-live",
    ),
    (
        "What kinds of companies are his customers, and how big are the deals?",
        A + "customers-and-scale",
    ),
    (
        "Give me an example of an AI workflow he built for SDR to AE handoffs.",
        A + "example-workflow-automated-sales-handoff-reports",
    ),
    (
        "How does he keep Salesforce data clean without reps typing notes after calls?",
        A + "example-workflow-automatic-crm-updates-for-crm-hygiene",
    ),
    (
        "How does he test and evaluate prompts for coaching scorecards?",
        A + "eval-driven-development-for-sales-scorecards",
    ),
    ("Which LLM does he use at work?", A + "models-and-tooling"),
    (
        "What was hard about integrating with Salesforce pipelines?",
        A + "salesforce-and-hubspot-integrations-custom-deal-routing",
    ),
    (
        "Does it alert people in Slack about churn risk?",
        A + "revenue-signals-where-reps-already-work",
    ),
    (
        "Tell me about his product management work on forecasting.",
        A + "product-lead-for-revenue-forecasting",
    ),
    (
        "Has he ever said no to a customer's feature request?",
        A + "scoping-decisions-pushing-back-to-ship-a-usable-version",
    ),
    (
        "What code has he written in the product codebase?",
        A + "contributions-to-the-codebase",
    ),
    (
        "What's his biggest accomplishment at his current job?",
        A + "biggest-win-at-attention",
    ),
    (
        "Why did he leave Veeva for a startup?",
        A + "why-irfan-moved-from-veeva-to-attention",
    ),
    # Veeva
    (
        "What was the clinical ETL work at Veeva?",
        V + "the-clinical-etl-service-offering",
    ),
    (
        "Did he lead or train other consultants?",
        V + "technical-domain-lead-for-the-etl-offering",
    ),
    (
        "How did he speed up delivery by thirty percent?",
        V + "making-etl-delivery-thirty-percent-faster",
    ),
    (
        "How did he handle pipeline failures and retries?",
        V + "hardest-pipeline-problems-data-quality-and-reliability",
    ),
    (
        "How do you validate integrations under FDA-style regulation, like UAT?",
        V + "validating-integrations-in-a-regulated-industry",
    ),
    (
        "What did working in life sciences teach him about deploying AI?",
        V + "what-life-sciences-taught-irfan-about-deploying-ai",
    ),
    # This project
    ("How is this voice agent tested?", P + "how-the-agent-is-tested"),
    (
        "How does this agent know about his career? Is it RAG?",
        P + "how-the-agent-knows-about-irfan-s-career",
    ),
    # Regression cases from real conversations (the content-gap loop, done by hand).
    # 2026-12-03 local voice test: the model's own query ranked a Veeva chunk first
    # because "detailed" appears in it ("detailed test plans").
    (
        "detailed work and accomplishments at Attention",
        (
            A + "what-a-forward-deployed-engineer-does-at-attention",
            A + "biggest-win-at-attention",
            A + "product-lead-for-revenue-forecasting",
            A + "contributions-to-the-codebase",
        ),
    ),
]

# Baseline for keyword-only BM25 (Phase 5b). Raise it when retrieval improves;
# never lower it without a written reason in the PR.
MIN_RECALL_AT_3 = 0.85

kb = KnowledgeBase.from_directory()


def _as_set(expected: str | tuple[str, ...]) -> set[str]:
    return {expected} if isinstance(expected, str) else set(expected)


def test_eval_labels_point_at_real_chunks():
    ids = {c.id for c in kb.chunks}
    missing = [cid for _, exp in EVAL_SET for cid in _as_set(exp) if cid not in ids]
    assert not missing, f"Eval set references chunks that don't exist: {missing}"


def test_recall_at_k():
    hits1 = hits3 = 0
    misses = []
    for question, expected in EVAL_SET:
        ok = _as_set(expected)
        ranked = [r.chunk.id for r in kb.search(question, k=3)]
        hits1 += bool(ranked) and ranked[0] in ok
        hit3 = any(cid in ok for cid in ranked)
        hits3 += hit3
        if not hit3:
            misses.append((question, expected, ranked))
        elif ranked[0] not in ok:
            print(f"  (top-1 miss) {question!r} -> {ranked[0]}")
    n = len(EVAL_SET)
    r1, r3 = hits1 / n, hits3 / n
    print(
        f"\nRetrieval eval (BM25 baseline): n={n}  recall@1={r1:.2f}  recall@3={r3:.2f}"
    )
    for q, exp, got in misses:
        print(f"  MISS: {q!r}\n        expected {exp}\n        got      {got}")
    assert r3 >= MIN_RECALL_AT_3, f"recall@3 {r3:.2f} < baseline {MIN_RECALL_AT_3}"


def test_unrelated_query_finds_nothing():
    # Nothing in the knowledge base is about cooking; the tool should report no hit.
    assert kb.search("favorite pasta recipe with garlic", min_score=1.0) == []
