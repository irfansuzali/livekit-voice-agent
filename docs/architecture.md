# Architecture & system design

This document explains how the voice agent works, from the recruiter's microphone to the agent's reply, and how code gets from my laptop to production.

Legend: ✅ built · 🔜 planned (see the [roadmap](../README.md#roadmap))

---

## 1. System context

Who and what is involved, and how they connect.

```mermaid
flowchart TB
    subgraph Client["Client side"]
        R["👤 Recruiter's browser<br/>portfolio site 🔜"]
        AC["🧪 Agent Console<br/>LiveKit's browser test client ✅"]
    end

    TS["🔑 Token endpoint 🔜<br/>(signs short-lived access tokens)"]

    subgraph Cloud["LiveKit Cloud (managed)"]
        SFU["Media server<br/>rooms + WebRTC routing"]
        D["Agent dispatch<br/>assigns agents to rooms"]
        INF["LiveKit Inference<br/>STT · LLM · TTS · turn detector"]
        HOST["Agent hosting 🔜<br/>runs my container in production"]
    end

    subgraph Worker["Agent worker (Python) ✅"]
        A["AgentSession<br/>voice pipeline + Assistant agent"]
    end

    R -- "1. ask for a token" --> TS
    R -- "2. join room (WebRTC audio)" --> SFU
    AC -- "join room (WebRTC audio)" --> SFU
    SFU --> D
    D -- "3. send job" --> Worker
    A -- "4. join same room" --> SFU
    A <-- "5. model calls" --> INF
    HOST -. "hosts the worker in production" .- Worker
```

**How a conversation starts:**

1. The client gets a **token**, a short-lived signed pass for joining a room. A token is signed with the API secret, so it must be created server-side and never in the browser. The Agent Console handles this for us during development. The portfolio site will need a small token endpoint (🔜).
2. The client joins a **room** over **WebRTC**, the browser standard for low-delay audio and video.
3. LiveKit **dispatches** the agent: it sends a "job" to an available worker. This agent uses **explicit dispatch**. It registers under the name `livekit-voice-agent` and only joins rooms that request it by that name, for example through the token. This avoids starting an agent, and paying for it, in every room.
4. The worker joins the same room as another participant.
5. During the conversation, the worker calls LiveKit Inference for speech recognition, the LLM, and speech synthesis.

> **Why the worker connects *out* to LiveKit:** the worker opens an outgoing WebSocket and waits for jobs. Nothing has to reach *in* to my machine, so `lk agent dev` works from a laptop with no open ports, and production runs exactly the same code.

---

## 2. The voice pipeline (one conversational turn) ✅

Defined in [`src/agent.py`](../src/agent.py).

```mermaid
flowchart LR
    MIC["🎤 Recruiter speaks"] --> NC["Noise cancellation<br/>ai-coustics<br/><i>runs in the worker</i>"]
    NC --> STT["Speech-to-text<br/>AssemblyAI"]
    STT --> TD{"Turn detector<br/>done speaking?"}
    TD -- "not yet" --> STT
    TD -- "yes" --> LLM["LLM<br/>Gemma 4 31B<br/>+ instructions"]
    LLM --> TTS["Text-to-speech<br/>Fish Audio S2.1 Pro"]
    TTS --> SPK["🔊 Agent speaks"]
```

| Stage | What it does | Notes |
|---|---|---|
| Noise cancellation | Removes background voices and noise before transcription | Model files downloaded locally (`download-files`) |
| STT (the "ears") | Streams audio → text | Keyterms bias recognition toward "LiveKit", "Irfan", "Suzali" and "Veeva" |
| Turn detector | Decides when the user has *finished* their thought | Uses the words and how they're said (pitch, pace), not just silence |
| LLM (the "brain") | Decides what to say | Voice-specific output rules: short, plain spoken text, no markdown |
| Text transforms | Rewrite the LLM's text just before TTS | Strip markdown and emoji, then respell names phonetically ("Irfan" → "Eer-fahn") so the voice says them right. Transcripts keep the real spelling. |
| TTS (the "voice") | Text → audio | **Expressive mode** lets the LLM add delivery tags (emotion, pacing) that the TTS performs |

**Latency tricks already enabled:**
- **Preemptive generation:** the LLM starts drafting a reply *before* the turn detector is certain the user has finished. If the user keeps talking, the draft is discarded.
- **Adaptive interruptions:** tells a real interruption apart from a backchannel ("mhm", "right"), so the agent doesn't stop mid-sentence for no reason.
- **Streaming everywhere:** each stage passes partial output to the next instead of waiting for the full result.

---

## 3. Session lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant W as Agent worker
    participant LK as LiveKit Cloud
    participant U as Recruiter (browser)
    participant I as LiveKit Inference

    W->>LK: Register as "livekit-voice-agent" (outbound WebSocket)
    U->>LK: Join room with token (requests agent "livekit-voice-agent")
    LK->>W: Dispatch job for this room
    W->>LK: Join room, start AgentSession
    W->>I: Generate greeting
    W-->>U: 🔊 "Hi! ..."
    loop Every turn
        U-->>W: 🎤 audio
        W->>I: STT → turn detection → LLM → TTS (streamed)
        W-->>U: 🔊 reply audio
    end
    U->>LK: Leave room
    LK->>W: Session ends, job process exits
```

Each conversation runs in its **own job process** inside the worker. A crash in one call doesn't affect the others.

---

## 4. Environments

| | Where the agent runs | Who can reach it | Used for |
|---|---|---|---|
| `lk agent console` ✅ | My laptop | Only me, through mic and speakers in the terminal | Fastest smoke test, no room involved |
| `lk agent dev` ✅ | My laptop, connected to LiveKit Cloud | Me, through the Agent Console | Real WebRTC path, auto-reload on save |
| Web page, local ✅ | My laptop: `npm run dev` in `web/` (Vite + the Worker running locally) | Me, at http://localhost:5173 | The Aura page against `lk agent dev`; `.dev.vars` sets `LIVEKIT_AGENT_DEPLOYMENT` to the dev deployment |
| Production 🔜 | LiveKit Cloud (container built from [`Dockerfile`](../Dockerfile)) + the page on Cloudflare Workers | Recruiters, through the portfolio site | The real thing |

`lk agent dev` registers under an isolated `dev-…` deployment by default, so local experiments never receive production traffic.

**Free-plan constraints that shape the design:** production is the only cloud deployment (there's no staging), agents cold-start in about 10 to 20 seconds, and usage has hard caps. That is why the CI/CD pipeline below uses **simulations + manual approval** as its safety net instead of a staging environment.

---

## 5. CI/CD pipeline (lint ✅, simulations ✅, branch protection ✅, deploy 🔜 Phase 6)

```mermaid
flowchart LR
    B["Feature branch"] --> PR["Pull request"]
    PR --> LINT{"Ruff<br/>lint + format"}
    LINT -- "fail" --> B
    LINT -- "pass" --> M["Merge to main<br/>(protected branch)"]
    M -- "no agent change (docs, web, CI, config)" --> SKIP["Simulations skipped"]
    M -- "code / scenarios change" --> SIM{"Simulations<br/>real conversations,<br/>LLM-judged"}
    SIM -- "fail" --> FIX["Fix on a new branch"]
    SIM -- "pass" --> GATE["⏸ production environment<br/>waits for my approval"]
    GATE --> DEP["livekit/deploy-action<br/>→ LiveKit Cloud"]
    DEP --> LOGS["lk agent logs"]
```

| Workflow | Trigger | Cost | Status |
|---|---|---|---|
| [`ruff.yml`](../.github/workflows/ruff.yml) | Every PR + push to `main` | Free | ✅ exists |
| [`tests.yml`](../.github/workflows/tests.yml) | Every PR + push to `main` | Free (no LLM calls) | ✅ pytest + retrieval eval |
| [`simulations.yml`](../.github/workflows/simulations.yml) | Push to `main` that changes `src/`, `scenarios.yaml`, or dependencies; or manual | Uses inference credits | ✅ exists |
| `deploy.yml` | Push to `main`, gated by approval | Uses agent hosting minutes | 🔜 Phase 6 |

Simulations run only after merge, not on every PR push, because each run has real model costs. They also run only when the push changes something that can alter the agent's behavior: `src/` (code, prompts, knowledge), `scenarios.yaml`, or dependencies (`pyproject.toml`, `uv.lock`). Docs, the web page, workflows and config skip them; the **Run workflow** button covers the rare case where a CI change needs a check.

---

## 6. Secrets & configuration

| Secret / file | Lives in | Committed? |
|---|---|---|
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (local) | `.env.local` | ❌ never (gitignored via `.env.*`) |
| Same three values (CI) | GitHub **repository secrets** | ❌ stored encrypted by GitHub |
| CLI project link | `lk` CLI config in my home directory | ❌ |
| Same three values (web, local) | `web/.dev.vars` | ❌ never (gitignored via `.dev.vars*`) |
| Same three values (web, production) | Cloudflare **Worker secrets** 🔜 | ❌ stored encrypted by Cloudflare, read only by the token Worker |
| `.env.example`, `web/.dev.vars.example` | Repo | ✅ names only, no values |
| `livekit.toml` | Repo 🔜 | ✅ project and agent IDs only, no secrets |
| `src/knowledge/profile.md` | Repo | ✅ public by design: career facts, LinkedIn, email, GitHub. **No phone or address.** |

---

## 7. Knowledge & context strategy (tier 1 ✅, tier 2 ✅ BM25 baseline, embeddings 🔜)

How the agent knows about my career, and how that scales as the knowledge base grows. Full reasoning: [ADR 0006](decisions/0006-context-strategy.md).

```mermaid
flowchart LR
    Q["🎤 Recruiter question"] --> LLM
    subgraph T1["Tier 1: always in the prompt ✅"]
        P["src/knowledge/profile.md<br/>roles · dates · skills · FAQ · contact"]
    end
    subgraph T2["Tier 2: retrieved on demand ✅"]
        TOOL["tool: search_career_knowledge(query)"]
        IDX["In-memory index<br/>BM25 ✅ · embeddings 🔜<br/>built at startup"]
        DOCS["Deep-dive docs<br/>per company / project"]
        TOOL --> IDX --> DOCS
    end
    P -- "loaded once per worker<br/>into instructions" --> LLM["LLM"]
    LLM -- "only when a question<br/>needs depth" --> TOOL
    LLM --> A["🔊 Grounded answer"]
```

| | Tier 1 | Tier 2 |
|---|---|---|
| Content | Resume summary, roles, skills, education, contact, recruiter FAQ | Per-company and per-project deep dives |
| Delivery | Appended to the system prompt (`<profile>` block) | LLM calls a retrieval tool with a self-contained query |
| Latency cost | None per turn (just prompt tokens) | One tool round trip, covered by a short spoken filler |
| Tested by | Simulation scenarios that quote profile facts | Retrieval eval in CI (`tests.yml`: recall@1 0.73, recall@3 0.86 baseline) + deep-dive scenarios |

**Grounding rules** (in `src/agent.py`): answer only from the provided content; decline, don't guess, what's missing (salary, availability, per-skill years); share only the listed contact details; never speculate about employers or their customers.

---

## 8. Web frontend (local ✅, deploy 🔜)

A one-page site in [`web/`](../web/) where visitors talk to the agent, built with LiveKit **Agents UI** (shadcn components) and hosted on **Cloudflare Workers** ([ADR 0007](decisions/0007-web-frontend-on-cloudflare.md)).

```mermaid
flowchart LR
    subgraph CF["Cloudflare Worker (free)"]
        ASSETS["Static page<br/>React + Aura visualizer"]
        TOKEN["POST /api/token<br/>signs a 10-min token<br/>holds LIVEKIT_API_SECRET"]
    end
    B["🌐 Visitor's browser"] -->|loads| ASSETS
    B -->|"POST /api/token"| TOKEN
    TOKEN -->|"{server_url, participant_token}"| B
    B <-->|"WebRTC audio + transcript"| LK["LiveKit Cloud room"]
    LK <--> AG["Agent<br/>(dispatched by name from the token)"]
```

- **Why a token endpoint:** a token is signed with the API secret, so it can't be made in the browser. GitHub Pages can't run server code; a Cloudflare Worker can, on the same domain as the page.
- **The client chooses nothing:** room name, identity, permissions, a 10-minute lifetime, and *which agent joins* (`livekit-voice-agent`) are all set in [`web/worker/index.ts`](../web/worker/index.ts). A stranger calling the endpoint can only start a call with this agent.
- **Cold starts:** the page waits up to 45 s for the agent (default 20 s), since free-plan agents can take 10 to 20 s to wake.
- **Mic errors are shown, not swallowed:** a blocked microphone gets a plain-language message.
- 🔜 Before going public: a bot check (Cloudflare Turnstile) and rate limiting on `/api/token`, and a cap on call length, so strangers can't drain the monthly free allowance.

---

## 9. Visuals: the agent shows diagrams, images and links ✅

While it talks, the agent can put a **visual** inline in the transcript: a Mermaid diagram, an image, a video, or a link card. It uses LiveKit's pattern for [forwarding tool calls to the frontend](https://docs.livekit.io/agents/logic/tools/forwarding/) over **RPC** (remote procedure call: the agent calls a function that lives in the browser).

```mermaid
sequenceDiagram
    participant U as Visitor
    participant LLM as Agent (LLM)
    participant T as show_visual tool
    participant P as Web page
    U->>LLM: "What's his background?"
    LLM->>T: show_visual("career-timeline")
    T->>T: id in visuals.json and not a draft?
    T->>P: RPC showVisual {"id": "career-timeline"}
    P->>P: look up id in the same visuals.json
    P-->>T: "shown" (~0.1 s)
    T-->>LLM: "on screen, mention it briefly"
    LLM->>U: "...I've put a quick timeline on screen."
    Note over P: card appears inline after the agent's reply
```

- **One catalog, [`src/knowledge/visuals.json`](../src/knowledge/visuals.json).** Both the agent (its prompt lists ids and *when* to show each) and the page (it renders the entry) read it. The agent only ever sends an **id**, so it can't put arbitrary content on screen.
- **Drafts** (placeholders) appear only in the page's free preview, `?demo`, never to visitors. `tests/test_visuals.py` checks ids, required fields, that local files exist, and that placeholders stay drafts.
- **No screen, no claim.** In `lk agent console`/debugger (no room) or when the visitor isn't on the web page (RPC error), the tool says so, and the agent answers without mentioning a visual.
- **Why RPC, not byte streams?** [Byte streams](https://docs.livekit.io/transport/data/byte-streams/) send the file itself, which suits images the agent *generates*. Curated visuals already live on the page, so a 30-byte id is faster and safer.
- **Preview without credits:** `http://localhost:5173/?demo` plays a scripted conversation through the same transcript component as a live call (`?demo=all`, `?demo=6` freeze it for layout work).

---

## Glossary

- **Room:** a virtual "call" that participants (humans and agents) join.
- **Participant:** anyone in a room, whether a person or the agent.
- **WebRTC:** the browser standard for real-time audio and video with low delay.
- **SFU (media server):** forwards each participant's audio to the others without mixing it.
- **Token:** a short-lived signed pass that grants access to a specific room.
- **Worker:** the Python process that registers with LiveKit and runs agent jobs.
- **Dispatch:** LiveKit assigning a worker to a room.
- **VAD / turn detection:** voice activity detection (is someone talking?) versus end-of-turn detection (have they finished their thought?).
- **Simulation:** an automated conversation between a simulated user and the agent, scored by an LLM judge.
- **Context stuffing:** putting reference content directly in the prompt. Simple and fast while the content is small.
- **RAG (retrieval-augmented generation):** searching a knowledge base for relevant passages and giving only those to the LLM.
- **Agentic RAG:** the LLM decides when to search, by calling a retrieval tool with its own query.
- **recall@k:** the share of test questions whose correct passage shows up in the top *k* search results.
- **Keyterms:** words the speech-to-text model is told to expect, such as names like "Suzali" or "Veeva".
