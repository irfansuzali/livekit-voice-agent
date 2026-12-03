# Learning log

A phase-by-phase record of building this project: what I did, what I learned, and what tripped me up. I came in comfortable with Python and LLM agents, but new to LiveKit, WebRTC, and real-time voice infrastructure.

---

## Phase 0: Tooling (2026-12-02)

**Did:** Installed the LiveKit CLI (`brew install livekit-cli`, v2.20.1). `uv` and the GitHub CLI were already installed and signed in.

**Learned:**
- `lk` is the hub for everything: account linking, scaffolding, local runs, docs search (`lk docs search`), simulations, deploys, and logs.
- `lk docs` queries LiveKit's live documentation from the terminal. LiveKit changes fast, so I check it instead of relying on memory or older tutorials.

---

## Phase 1: First conversation (2026-12-02)

**Did:**
- `lk cloud auth` linked the CLI to my LiveKit Cloud project through a browser sign-in.
- `lk agent init livekit-voice-agent --template agent-starter-python --install` scaffolded the project, installed dependencies, and wrote credentials to `.env.local`.
- Talked to the agent with `lk agent console` (terminal) and `lk agent dev` (browser Agent Console). Both worked on the first try.

**Learned:**
- The **architecture clicked**: the agent is just another participant in a WebRTC "room". My Python worker connects *out* to LiveKit Cloud and waits for jobs, so no ports need to be opened. See [architecture.md](architecture.md).
- The voice pipeline is **STT → turn detection → LLM → TTS**, and latency comes from stacking those stages. The Agent Console shows per-turn timing for each stage.
- `agent_name` in `@server.rtc_session(...)` enables **explicit dispatch**: the agent only joins rooms that ask for it by name.
- `lk agent dev` uses an isolated `dev-…` deployment, so local testing never takes production traffic.

**Gotchas:**
- Interactive commands (`lk cloud auth`, `lk agent console`) must run in a real terminal. Using an AI coding assistant inside VS Code, I had to run them in the integrated terminal myself.
- `python src/agent.py download-files` printed a **deprecation warning** (as of livekit-agents 1.5.10). The new form is `uv run -m livekit.agents download-files`, which auto-discovers plugins. The starter's CI workflow still used the old form, so I updated it.

---

## Phase 2: GitHub repo & docs (2026-12-02)

**Did:**
- Initialized git and committed the **unmodified starter first**, so the history shows clearly what I changed versus the template.
- Cleanup commit: removed `template-check.yml` (it fails as soon as `uv.lock` is committed, which LiveKit recommends for real projects) and `tag-version.yml` (only needed to maintain the template). Renamed the package and refreshed `uv.lock`.
- Before pushing: ran a secret scan, confirmed `.env.local` with `git check-ignore -v`, and ran `ruff` locally so CI would pass on the first push.
- Created the public repo, loaded CI secrets with `gh secret set -f .env.local` (values never shown on screen), and pushed.
- Wrote this documentation set: README, architecture, ADRs, and this log.

**Learned:**
- **GitHub Free plan limits:** deploy approval gates (environments with required reviewers) and enforced branch protection need a **public** repo on the Free plan. That changed my plan from private to public. See [ADR 0003](decisions/0003-public-repository.md).
- The starter's `simulations.yml` runs on every push to `main` and uses real inference, so even the first push costs a little of the free credits.

**Gotchas:**
- Starter templates ship CI meant for the *template repo itself*. Read every workflow before adopting it.

---

## Pause before deploying: where credits really go (2026-12-03)

**Did:**
- Added an MIT [LICENSE](../LICENSE). It keeps LiveKit's original copyright notice, which MIT requires for code derived from their starter.
- Made Simulations **skip docs-only pushes** (`paths-ignore` in `simulations.yml`).
- Decided **not** to deploy yet, and reordered the roadmap so production deploy comes last ([ADR 0005](decisions/0005-minimize-inference-spend.md)).
- Pushed this commit with `[skip ci]`. It only changes CI triggers and docs, and I'd already run ruff locally, so there was no reason to spend a Simulations run on it.

**Learned:**
- **"Running locally saves credits" is a myth.** Inference is billed per conversation, the same whether the agent runs on my laptop or in LiveKit Cloud. An idle deployed agent costs nothing.
- The real hidden cost was **CI**: every push to `main`, even a README typo fix, would have run three LLM-judged conversations.
- **Text-first testing** (`lk agent debugger`) uses only the LLM, with no STT or TTS, so it's much cheaper than voice sessions for testing prompts.
- Agent deployment regions are `us-east`, `eu-central`, and `ap-south`, and **a region can't be changed after creation**. I'll use `us-east` when I deploy.
- GitHub Actions `paths-ignore` skips a workflow only if **every** changed file matches the patterns. Mixed pushes still run.

---

## Phase 3: CI guardrails (2026-12-03)

**Did:**
- Protected `main` with a GitHub **ruleset**: PR required, `ruff-check` must pass, no force pushes, no deletion, no bypass.
- Switched the repo to **squash merge only**, with branches deleted automatically after merge.
- Proved it works: a direct `git push origin HEAD:main` was **rejected**, and this very change went in through a PR instead.

**Learned:**
- **Rulesets vs. branch protection:** rulesets are GitHub's newer system. They can be layered, can be viewed by anyone with read access, and can be switched between "evaluate" and "active".
- A required status check is matched by its **check-run name**, which is the job ID (`ruff-check`), not the workflow name (`Ruff`). I looked it up with `gh api repos/<repo>/commits/main/check-runs`.
- On a solo repo, set **required approvals to 0**, because you can't approve your own PR.

**Gotchas:**
- Don't put `paths` filters on a workflow whose check is *required*. If it's skipped, the PR hangs on "Expected — waiting for status".
