# 0001: Use LiveKit Cloud (free Build plan) instead of self-hosting

- **Status:** Accepted
- **Date:** 2026-12-02

## Context
A voice agent needs two kinds of infrastructure: a real-time media server (rooms, WebRTC, NAT traversal) and somewhere to run the Python agent process. LiveKit is open source and can be self-hosted, but that means operating servers, TURN relays, TLS, and scaling. My goal is to learn agent development and ship a portfolio piece, not to run media infrastructure.

## Decision
Use **LiveKit Cloud** for both media and agent hosting, on the free **Build** plan.

## Consequences
- ✅ No servers to operate. Deploys use `lk agent deploy` or the GitHub deploy action.
- ✅ Built-in observability (transcripts, traces) and LiveKit Inference with no extra API keys.
- ⚠️ Free-plan limits: agents **cold-start in about 10 to 20 seconds**, there are **no staging deployments** (production only), and usage has **hard caps**.
- ⚠️ Without staging, safety comes from local testing, simulations in CI, and a manual approval gate before deploys ([ADR 0004](0004-ci-cd-pipeline.md)).
- ↩️ Reversible: the agent code is plain LiveKit Agents and runs against a self-hosted server by changing `LIVEKIT_URL`.
