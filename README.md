# livekit-voice-agent

[![Ruff](https://github.com/irfansuzali/livekit-voice-agent/actions/workflows/ruff.yml/badge.svg)](https://github.com/irfansuzali/livekit-voice-agent/actions/workflows/ruff.yml)
[![Tests](https://github.com/irfansuzali/livekit-voice-agent/actions/workflows/tests.yml/badge.svg)](https://github.com/irfansuzali/livekit-voice-agent/actions/workflows/tests.yml)
[![Simulations](https://github.com/irfansuzali/livekit-voice-agent/actions/workflows/simulations.yml/badge.svg)](https://github.com/irfansuzali/livekit-voice-agent/actions/workflows/simulations.yml)

A real-time **voice AI agent** for my portfolio website. Recruiters can talk to it, out loud, about my career, and it answers from my resume and other content I provide.

**Concepts:** real-time voice agents (STT → LLM → TTS over WebRTC) · grounding & hallucination guardrails · simulation-based evals with LLM judges · context engineering & agentic RAG · CI/CD with GitHub Actions

This project also serves as my hands-on lab for production voice AI: real-time media (WebRTC), speech pipelines (STT → LLM → TTS), conversation testing with simulations, and a CI/CD pipeline that deploys to LiveKit Cloud.

> **Status:** 🟡 In progress. The agent runs locally and is connected to LiveKit Cloud, with CI running on GitHub Actions. Production deploy waits until the agent is polished. See the [Roadmap](#roadmap).

## Architecture at a glance

```mermaid
flowchart LR
    R["👤 Recruiter<br/>(browser on my portfolio site)"]
    subgraph LK["LiveKit Cloud"]
        Room["Room<br/>(real-time audio over WebRTC)"]
        Inf["LiveKit Inference<br/>STT · LLM · TTS · turn detection"]
    end
    W["🐍 Agent worker<br/>(Python, LiveKit Agents SDK)"]

    R <-- "voice (WebRTC)" --> Room
    W <-- "joins the room as a participant" --> Room
    W <-- "model calls" --> Inf
```

The recruiter's browser and the Python agent both join the same **room** on LiveKit Cloud. The agent listens, turns speech into text, decides what to say with an LLM, and speaks the reply back, all in well under two seconds per turn.

➡️ **Full system design, with diagrams:** [docs/architecture.md](docs/architecture.md)

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Real-time media & hosting | [LiveKit Cloud](https://livekit.io/) (free Build plan) | Managed WebRTC and managed agent hosting, so no servers to run ([ADR 0001](docs/decisions/0001-livekit-cloud.md)) |
| Agent framework | [LiveKit Agents](https://github.com/livekit/agents) for Python | Handles turn-taking, interruptions, and the voice pipeline |
| Speech-to-text | AssemblyAI via LiveKit Inference | Starter default ([ADR 0002](docs/decisions/0002-model-providers.md)) |
| LLM | Gemma 4 31B via LiveKit Inference | Starter default, tuned for voice |
| Text-to-speech | Fish Audio S2.1 Pro via LiveKit Inference | Starter default, expressive voice |
| Noise cancellation | ai-coustics (runs inside the agent) | Cleaner audio means better transcription |
| Tooling | `uv`, `ruff`, LiveKit CLI (`lk`) | Fast installs, lint and format, local dev |
| CI/CD | GitHub Actions + LiveKit deploy action | Lint on PRs, simulations on merge, approval-gated deploy ([ADR 0004](docs/decisions/0004-ci-cd-pipeline.md)) |

## Roadmap

- [x] **Phase 0:** Tooling (`lk`, `uv`, `gh`)
- [x] **Phase 1:** Scaffold the agent from LiveKit's Python starter, then talk to it locally (terminal + browser Agent Console)
- [x] **Phase 2:** Public GitHub repo, CI secrets, documentation, MIT license
- [x] **Phase 3:** CI guardrails: protected `main` (PR + passing `ruff-check` required, squash-merge only), simulations on merge, only when the agent can change (`src/`, scenarios, dependencies)
- [x] **Phase 4:** Feature-branch practice loop: first agent change (career-assistant persona + no-hallucination guardrail), scenario-first, tested in the text debugger, then simulations, PR, and merge
- [ ] **Phase 5:** Make it *about me*
  - [x] **5a.** Resume + recruiter FAQ in the prompt (tier-1 context), grounding rules, recruiter-focused scenarios ([ADR 0006](docs/decisions/0006-context-strategy.md))
  - [x] **5b.** Agentic RAG for deep dives: `search_career_knowledge` tool, BM25 baseline, retrieval eval in CI (recall@3 0.86)
  - [x] **5b.1.** Feedback from my first browser test: fewer follow-up questions, most recent role first, phonetic name fix, real-conversation regression case in the eval
  - [ ] **5b+.** Hybrid search (BM25 + embeddings), measured against the baseline
  - [ ] **5c.** Swap to Deepgram Nova-3 / Aura-2 + Gemini Flash-Lite, compared with simulations
- [x] **Web page (local):** Agents UI **Aura** visualizer + live transcript in `web/`, token endpoint on a Cloudflare Worker ([ADR 0007](docs/decisions/0007-web-frontend-on-cloudflare.md))
- [x] **Visuals:** the agent shows diagrams, images and links inline in the transcript while it talks (tool calls forwarded to the frontend over RPC; [architecture §9](docs/architecture.md#9-visuals-the-agent-shows-diagrams-images-and-links-))
- [ ] **Real visual content:** forecasting and workflow diagrams, demos
- [ ] **Phase 6:** First production deploy (`lk agent create`, `livekit.toml`) + approval-gated `deploy.yml`, then embed it on my portfolio site. *Deliberately deferred until the agent is polished ([ADR 0005](docs/decisions/0005-minimize-inference-spend.md)).*

## Run it locally

Prerequisites: [uv](https://docs.astral.sh/uv/), the [LiveKit CLI](https://docs.livekit.io/intro/basics/cli/), and a free [LiveKit Cloud](https://cloud.livekit.io/) account.

```bash
lk cloud auth                       # link the CLI to your LiveKit Cloud project
cp .env.example .env.local          # then fill in LIVEKIT_URL / API key / secret (never commit this file)
uv sync                             # install dependencies
uv run -m livekit.agents download-files   # fetch local model files (noise cancellation)

lk agent console                    # talk to it in your terminal (mic + speakers)
lk agent dev                        # or: run it against LiveKit Cloud and open the Agent Console link
```

Run the same checks as CI:

```bash
uv run ruff check . && uv run ruff format --check .        # lint + format (runs on every PR)
lk agent simulate text --scenarios scenarios.yaml          # conversation simulations (uses inference credits)
```

## Repository layout

```
src/agent.py                 the agent: instructions, voice pipeline, session entrypoint
src/knowledge/profile.md     career profile the agent answers from (public, no phone or address)
src/knowledge/deep-dives/    per-company / per-project notes, searched on demand (tier 2)
src/retrieval.py             chunking + BM25 search over the deep dives
scenarios.yaml               simulation scenarios (simulated user + expected behavior)
tests/                       turn-level pytest examples
.github/workflows/           CI: ruff.yml (lint), tests.yml (pytest + retrieval eval), simulations.yml (conversation tests)
docs/                        architecture, decision records, learning log
AGENTS.md                    guidance for AI coding agents working on this repo
Dockerfile                   container image LiveKit Cloud builds on deploy
```

## Documentation

- [Architecture & system design](docs/architecture.md)
- [Architecture Decision Records](docs/decisions/README.md)
- [Learning log](docs/learning-log.md): what I built in each phase, and the gotchas

## Credits

Scaffolded from LiveKit's [agent-starter-python](https://github.com/livekit-examples/agent-starter-python) template (MIT).

## License

[MIT](LICENSE) © 2026 Irfan Suzali. Includes code from LiveKit's starter, used under its MIT license.
