# 0006: Two-tier context strategy: core profile in the prompt, retrieval for deep dives

- **Status:** Accepted. Tier 1 implemented in Phase 5; tier 2 planned.
- **Date:** 2026-12-03

## Context
The agent answers recruiters' questions about my career, so it needs my career content. Today that content is a one-page resume plus a short recruiter FAQ (about 900 words, roughly 1,300 tokens). I plan to add much deeper material: per-company write-ups, project deep dives, and technical decisions.

Options:
1. **Everything in the prompt** ("context stuffing"). The simplest option, with no added latency, and the model sees everything at once. But cost and latency grow with every token on *every* turn, and long prompts dilute attention.
2. **RAG on every turn**, run in `on_user_turn_completed`. No extra LLM round trip, but retrieval runs even for "hello", and it searches on the raw utterance ("what about there?") instead of a resolved query.
3. **Agentic RAG via a tool** (`search_career_knowledge(query)`). The LLM decides *when* to search and writes a self-contained query. Costs one extra hop, but only when needed.

Voice raises the stakes: every extra hop is an audible pause.

## Decision
Use **two tiers**:

| Tier | Content | How it reaches the model | Status |
|---|---|---|---|
| 1. Core profile | Summary, roles and dates, skills, education, contact, job search, recruiter FAQ (`src/knowledge/profile.md`) | **Always in the system prompt**, read once per worker process | ✅ Phase 5 |
| 2. Deep dives | Per-company and per-project documents | **Retrieved on demand** through a tool: chunked by section, hybrid keyword (BM25) + embedding search, in-memory index built at startup | 🔜 when the deep-dive docs exist |

Grounding rules in the instructions: answer only from provided content; decline, don't guess, anything it leaves out (salary, availability, per-skill years); share only the listed contact details.

## Consequences
- ✅ The questions recruiters ask most (current role, logistics) are answered with **zero retrieval latency**.
- ✅ Prompt size stays bounded as the knowledge base grows, because depth lives in tier 2.
- ✅ Tier 2 will be **measured, not assumed**: a retrieval eval (questions → expected chunk, recall@k) in CI, plus simulation scenarios for deep-dive answers. Latency gets compared before and after.
- ⚠️ Facts are duplicated: scenario expectations quote the profile, so changing the profile means updating scenarios. That's intended, because it keeps tests honest.
- ⚠️ `profile.md` is public. It must never contain a phone number, address, or anything confidential from employers.
- 🔁 Revisit when tier 1 grows past roughly 3k tokens, or when tier 2 needs more than an in-memory index (then consider a hosted vector store).
