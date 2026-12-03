# 0005: Minimize inference spend during development

- **Status:** Accepted
- **Date:** 2026-12-03

## Context
The free plan's LiveKit Inference credits cover about 50 minutes of voice conversation. My first instinct was "stay local to save credits", but that's wrong: **inference costs the same wherever the agent runs.** A local `lk agent dev` session and a deployed agent call the same STT, LLM, and TTS models. Meanwhile, a deployed agent that nobody talks to costs nothing, and the public can't reach it, because explicit dispatch requires a token signed with the project's secret.

Where credits actually go during development:

| Activity | Models used | Relative cost |
|---|---|---|
| Voice testing (`lk agent console` / `lk agent dev`) | STT + LLM + TTS for every minute | Highest |
| CI Simulations | LLM (simulated user, agent, and judge) | Medium, and **automatic on every push to `main`** |
| Text debugging (`lk agent debugger`) | LLM only | Low |
| Lint, mocked unit tests | None | Free |

## Decision
1. **Simulations run only when agent behavior can change.** ~~Originally a skip list (`paths-ignore` for docs)~~; since 2026-12-03 an allow list (`paths:` `src/**`, `scenarios.yaml`, `pyproject.toml`, `uv.lock` in `simulations.yml`). They can also be started by hand (`workflow_dispatch`).
2. **Test in text first** with `lk agent debugger`. Use voice sessions only for things only voice can show: how it sounds, turn-taking, interruptions.
3. **Defer the first production deploy** until the agent is resume-grounded and polished. This isn't a cost decision. The first public version should be one worth showing.

## Consequences
- ✅ Documentation work, which happens often, costs no credits.
- ✅ The credit budget goes to the conversations that actually test behavior.
- ⚠️ A push that mixes docs with code still triggers Simulations, which is intended.
- **Update (2026-12-03): skip list → allow list.** The skip list let workflow, config and web-page changes trigger full runs. With 11 scenarios (roughly 30 to 45 simulated turns per run) and many merges, that put the free plan's **350 text-simulation turns a month** at risk. An allow list fails the other way: a new file that *does* affect behavior outside `src/` wouldn't trigger a run. Everything the agent loads lives in `src/` today, so that risk is small. When in doubt, use **Run workflow**.
- 🔜 Phase 6 (deploy) needs a fresh `lk agent create --region us-east` (Ashburn, Virginia, the region nearest most recruiters). A region can't be changed after creation.
