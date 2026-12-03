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
- Initialized git and committed the **starter first**, so the history shows clearly what I changed versus the template. *(Correction, found in Phase 4: that commit wasn't fully unmodified. It included a leftover "speak like a pirate" line from my Phase 1 auto-reload test. See Phase 4.)*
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

---

## Phase 4: First agent change through the full loop (2026-12-03)

**Did:**
- Branch `feat/career-assistant-greeting`. **Wrote the scenarios first**, as `AGENTS.md` recommends: rewrote the starter's generic greeting scenario for the new purpose, and added *"Does not invent Irfan's career details"*, where a pushy recruiter demands a guess at my employer and years of experience.
- Changed the agent: it introduces itself as the assistant on my portfolio site, says plainly that it doesn't have resume details yet (no guessing, even under pressure), refers to me as he/him, and only offers help it can actually give. Added my name to the STT **keyterms** so speech recognition spells it correctly.
- Tested in **`lk agent debugger`** (text only, LLM only, cheap) before any voice session or CI run.
- Ran the simulations once locally (`lk agent simulate text --scenarios scenarios.yaml --yes`): **4/4 passed**. The CLI added the new scenario's ID, which CI needs.
- PR → `ruff-check` → squash merge → Simulations on `main`.

**Learned:**
- **The text debugger caught a bug on the very first turn:** the agent greeted me with *"Ahoy there, matey!"* A "You speak like a pirate" line from my Phase 1 auto-reload experiment had been committed, pushed, and had **passed CI Simulations**. None of the scenarios checked tone, so the judge had no reason to fail it. **A test only catches what its expectations describe.** Lesson: diff against the template (or `git diff`) before the first commit, and try every change by hand before shipping.
- I fixed it forward in a new commit instead of rewriting history. The ruleset blocks force pushes to `main` anyway, and an honest fix-forward is normal practice.
- The debugger also surfaced subtler issues: the LLM **guessed my pronouns** and **offered to help find contact details it doesn't have**. Each became an explicit instruction.
- Every scenario needs an `id`. The CLI adds missing IDs only when it runs the file (with `--yes`), and CI runs non-interactively. So run new scenarios locally once before merging, then commit the IDs.
- In text mode, replies show `<expr …/>` tags. That's **expressive mode**: the LLM marks emotion and pacing, the TTS performs them, and listeners never hear the tags.

**Gotchas:**
- After a **squash merge**, `git branch -d <branch>` refuses ("not fully merged"), because GitHub created a *new* commit on `main` with the same content. Check `git diff --quiet <branch> main`, then use `git branch -D`.
- `lk agent debugger` keeps the old code in a running session. Run `lk agent debugger restart` after every edit.

---

## Phase 5a: Making it about me: resume in the prompt (2026-12-03)

**Did:**
- Turned my resume into `src/knowledge/profile.md`, a public, cleaned-up version **without my phone number**, plus a recruiter FAQ: target roles, location and work style, relocation, work authorization, and what excites me.
- The agent reads the profile once at startup and appends it to its instructions inside a `<profile>` block. Grounding rules: answer only from the profile; decline, don't guess, what's missing (salary, availability, per-skill years); share only the listed contacts.
- Added "Veeva" to the STT keyterms.
- Scenarios: **replaced** (not edited) the old "doesn't know Irfan's career" scenario, because its intent flipped. Added scenarios for an accurate current role with no invented Python-years, the FAQ logistics, and declining salary and phone number while offering the listed contacts.
- Debugger checks: the Veeva history was accurate; Kubernetes (not in the profile) was declined; contact details were spoken for TTS ("irfan dot suzali at gmail dot com").

**Learned:**
- **RAG vs. prompt is a design decision, not a skill checkbox.** A 900-word profile belongs in the prompt: no retrieval hop, which matters in voice. RAG earns its place when the knowledge base outgrows the prompt, so I designed a **two-tier** strategy ([ADR 0006](decisions/0006-context-strategy.md)) and deferred tier 2 until there are deep-dive docs to retrieve and measure.
- LiveKit documents two RAG patterns: **retrieve in `on_user_turn_completed`** (runs every turn, no extra hop) vs. **retrieval as a tool** (the LLM decides when, and rewrites follow-ups into proper queries). I'll use the tool pattern and measure the latency.
- The model spells out acronyms ("A W S", "E T L") because of the voice output rules. That's good for TTS, and only looks odd in text mode.
- A scenario whose *intent* changes is a **new** scenario with a new ID. Editing the old one in place would mix incompatible history under one ID.

---

## Phase 5b: Agentic RAG, keyword baseline (2026-12-03)

**Did:**
- Researched both companies from public sources, then wrote a 42-question questionnaire. I answered it in a **private, git-excluded `drafts/` folder** (`.git/info/exclude`), and only sanitized versions became public docs. Removed for now: deal amounts, competitor names, and a customer-churn story (fine for an interview, wrong for a public agent at my current employer).
- Turned the answers into three deep-dive docs (`attention.md`, `veeva.md`, `voice-agent-project.md`), one `##` section per topic.
- Wrote BM25 myself (`src/retrieval.py`, no dependencies) and a `search_career_knowledge` tool. It has a no-hit threshold, a delayed spoken status update, and structured `knowledge_search` logs for the future content-gap pipeline (issue #4).
- Built a **retrieval eval**: 22 recruiter-style questions → expected chunk. Baseline: **recall@1 0.73, recall@3 0.86**. It runs free in CI (`tests.yml`).

**Learned:**
- **Write eval questions the way users talk, not the way the docs are titled.** Otherwise keyword search looks better than it is.
- **The eval predicted a real failure before any user hit it.** "How did he handle pipeline failures at Veeva?" missed the right chunk in the eval *and* in the debugger ("failures" vs. "failed"). The hallucination guardrail held: the agent said the notes didn't cover it instead of inventing an answer. I left the miss in place as the baseline that embeddings have to beat, rather than tuning docs to the test.
- **Agentic retrieval needs the right trigger.** On "what else did he build there?" the model first answered from the profile without searching. Adding "call it for 'what else' and more depth, even if you already searched" to both the instructions *and* the tool description fixed it, and the model rewrote "there" into "…at Attention".
- The tool description is part of the prompt. The model reads it to decide when to call the tool.
- **More knowledge changed unrelated behavior.** In the local simulations, the oldest scenario ("Greets as Irfan's career assistant") **failed**: with deep-dive notes available, the agent answered "what can you help with?" with a four-sentence spoken list. The judge also flagged the agent reopening conversations after "thanks". Two instruction lines fixed both: answer capability questions in one or two sentences with at most two examples, and close in one sentence when the user is done. I re-verified with **only the failed scenario** (1 conversation, from a temporary file with the same ID) to save credits. The full set runs in CI after merge.

---

## Fix: a flaky scenario and two near-miss overclaims (2026-12-03)

**What happened:** after PR #5 merged, Simulations on `main` went **red (8/9)**. "Answers recruiter logistics from the FAQ" failed, even though it had passed twice before on equivalent behavior. The agent said "open to opportunities, based in New York" but left out "hybrid, remote, or in-person", which the expectation required **even though the simulated user never asked about it**.

**Learned:**
- **A flaky scenario is usually an expectation problem.** If the agent has to volunteer something nobody asked for, the verdict becomes a coin flip. I fixed the *test* (the recruiter now asks about remote and hybrid explicitly) and also improved the *agent* (it mentions work mode alongside location, which genuinely helps recruiters).
- **Measure flakiness, don't guess:** `lk agent simulate --samples 3` runs a scenario 3 times and reports **pass@3** (passed at least once) and **pass^3** (passed every time). The fixed scenario scored pass^3 = 1.00. I ran it on that one scenario only, to keep costs down.
- **Read the judge's notes on passing runs too.** It flagged two *overclaims* in conversations that passed: "Python is listed" became "proficient in Python", and a workflow "helped deals move forward". Neither is in my materials. A new rule: report skills, levels and outcomes exactly as sourced. Verified in the debugger: "Is he strong in Python?" now gets "Python is listed among his programming languages."
- Nitpick left alone: the closing is sometimes two short sentences ("You are very welcome. Have a wonderful day!") instead of one. It's harmless, and fixing it would cost another verification run.

---

## Feedback round: my first real voice test (2026-12-03)

**What I noticed talking to it in the browser:**
1. It ended **every** reply with a follow-up question. It felt like an interview, not a conversation.
2. It mispronounced my name. It's "eer-FAHN".
3. On "is he client-facing?" it reached for the most *relevant* role. I want it to lead with my **most recent** role (Attention) and go back to Veeva only when the current role doesn't cover it.
4. In the logs, the model searched for "detailed work and accomplishments at Attention" and BM25 ranked a **Veeva** chunk first, because "detailed" appears in "detailed test plans".

**Did:**
- **Follow-ups:** the starter's "Conversational flow" rules ("check understanding", "confirm completion before continuing", "summarize key results") were written for task agents. I replaced them with: answer directly, then stop; ask a follow-up only when the request is ambiguous or, occasionally, after a substantial answer; never several in a row.
- **Pronunciation:** `tts_text_transforms` rewrites the LLM's text right before TTS. `text_transforms.replace({"Irfan": "Eer-fahn"})` changes only what the voice hears; transcripts still say "Irfan". Gotcha: setting this list **replaces** the defaults, so `filter_markdown` and `filter_emoji` have to be listed again.
- **Recency:** a new instruction (lead with Attention, earlier roles newest first, only when needed), and the tool output now labels each note with its doc title (which includes the role and dates), so the model can see which job a note belongs to.
- **Regression case:** the real query from the logs went into the retrieval eval, with several acceptable Attention chunks as the answer. It reproduces today as a top-1 miss. That's the bar hybrid search has to clear next. Eval is now n=23: recall@1 0.70, recall@3 0.87.
- Two new scenarios: "Leads with the most recent role" and "Doesn't end every reply with a question" (four direct questions; at least two answers must end without a question).

**Learned:**
- **Starter prompts carry assumptions.** The template's flow rules suit a booking agent, not a Q&A persona. Read inherited instructions as critically as your own.
- **Some fixes can only be verified by a human ear.** Text simulations and the debugger never hear the TTS, so pronunciation is checked by listening in `lk agent dev`.
- **Production logs are free eval data.** One logged query became a regression test: a hand-run version of the content-gap pipeline in issue #4.

---

## Web page with the Aura visualizer (2026-12-03)

**Did:**
- Built `web/`: a one-page React app (Vite, Tailwind, shadcn) with LiveKit's Agents UI **Aura** visualizer, live transcript, and mic/hang-up controls, served by a **Cloudflare Worker** that also signs tokens ([ADR 0007](decisions/0007-web-frontend-on-cloudflare.md)).
- The token endpoint decides everything (room, identity, 10-minute TTL, which agent joins). Verified locally: `GET` → 405, `POST` → 201, and a decoded token showed one random room and dispatch locked to `livekit-voice-agent`.

**Learned:**
- **Static hosting can't keep a secret.** GitHub Pages was my first idea, but tokens must be signed server-side. A Cloudflare Worker gives me static hosting *and* a tiny server, free, on one domain.
- **Explicit dispatch has a deployment dimension.** `lk agent dev` registers as `dev-…`, while a token dispatches to `production` by default. Locally, `.dev.vars` sets `LIVEKIT_AGENT_DEPLOYMENT` so the page reaches my dev agent.
- **"The mic doesn't work" was three problems:** (1) my code joined without turning the mic on (the starter passes `tracks: { microphone: { enabled: true } }` to `session.start`); (2) the browser log said `NotAllowedError`, and it worked once I opened the page in Chrome (editor-embedded browsers often block the mic); (3) I misread an agent-side "dropped track" error as an SDK incompatibility and tried a workaround that broke the data channel. **Read the browser console before the server logs**, and change one thing at a time.
- **Docs examples drift from installed versions.** The Aura docs use `audioTrack` from `useAgent()`; the installed hook calls it `microphoneTrack`. The TypeScript build caught it.
- Free-plan agents cold-start in 10 to 20 s, longer than the client's default 20 s agent timeout allows for comfortably, so the page waits 45 s and tells the visitor the first call can be slow.

---

## Fix: simulations were spending turns on changes that can't affect the agent (2026-12-03)

**What happened:** merging the web-page PR triggered a full 11-scenario simulation run, even though it changed nothing the agent loads. The skip list (`paths-ignore`) only covered docs, so workflow, config and `web/` edits still counted as "might change behavior".

**Did:** switched `simulations.yml` to an **allow list** (`paths:` `src/**`, `scenarios.yaml`, `pyproject.toml`, `uv.lock`). Kept the manual **Run workflow** button.

**Learned:**
- **Free-tier limits shape CI design.** The Build plan includes 350 text-simulation turns a month, and each full run uses roughly 30 to 45. A busy day of merges can use most of that.
- **Skip lists fail open; allow lists fail closed.** A skip list runs on anything you forgot to list (safe but expensive); an allow list skips anything you forgot to list (cheap but can miss a real change). It fits here because everything the agent loads lives in `src/`.
- Usage isn't visible from the CLI; the **Usage and limits** page in LiveKit Cloud project settings is the source of truth.

---

## Visuals: the agent shows diagrams while it talks (2026-12-03)

**Did:**
- A `show_visual` tool: the LLM picks an id from a curated catalog (`src/knowledge/visuals.json`), and the agent sends it to the page over **RPC**. The page renders the matching card **inline in the transcript**, after the agent's reply. Diagrams are Mermaid, loaded on demand, and click to expand.
- A free preview, `?demo`, that plays a scripted conversation through the real transcript component, so layout work costs no credits.
- White theme, per my feedback; the first version showed visuals in a side panel, which I didn't like.

**Learned:**
- **Curate, don't generate.** Letting the model draw diagrams of my work risks confident mistakes in front of recruiters. A catalog keeps visuals accurate, fast, testable, and reviewed for confidentiality.
- **The debugger found a real bug:** console mode has *no room*, so `session.room_io` raises. My tool crashed, and the model then claimed a diagram was on screen anyway. Fix: treat "no room" like "no screen" and tell the model explicitly not to mention visuals. **A tool's failure message is part of the prompt.**
- **Docs examples vs. installed versions, again:** a participant object has no `.room`; `get_job_context().room` is the supported path. A one-line smoke test caught it.
- Live test: three visuals took about **0.1 s** each from tool call to the page confirming.
- **Make UI iteration free:** a scripted mode that reuses the real components let me iterate on layout without running the agent.

