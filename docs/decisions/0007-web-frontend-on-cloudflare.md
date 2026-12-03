# 0007: Web frontend on Cloudflare Workers, in this repo

**Status:** Accepted (local ✅, deploy 🔜)
**Date:** 2026-12-03

## Context
Recruiters should be able to talk to the agent from a web page with LiveKit's Agents UI **Aura** visualizer. My first idea was GitHub Pages. But to join a call, the browser needs a **token signed with the LiveKit API secret**, and the secret can't ship to a browser. GitHub Pages only serves static files, so it can't sign tokens.

LiveKit's development token server needs no backend, but the docs mark it development-only: any site can use it to request any token for the project.

## Options
| Option | Token endpoint | Cost | Trade-offs |
|---|---|---|---|
| GitHub Pages + Cloudflare Worker | Separate Worker | Free | Two hosts; cross-origin requests (CORS) to set up |
| **Cloudflare Workers for both** | Same Worker as the page | Free (100k requests/day) | One host and one domain; deploys can still run from GitHub Actions |
| Next.js starter on Vercel | API route | Free (hobby) | Heavier app (about 50 dependencies); a third platform |
| LiveKit development token server | LiveKit's | Free | Not safe on a public page |

## Decision
- One **Cloudflare Worker** serves the built page (static assets) and `POST /api/token`.
- The frontend is **Vite + React + Tailwind + shadcn**, with only the Agents UI components it needs (Aura, session provider, control bar, chat transcript). It's not the full Next.js starter.
- The code lives in **`web/`** in this repo, so the agent, its UI, and the CI/CD around both tell one story.
- The token endpoint ignores what the client asks for and sets room, identity, permissions, TTL and agent dispatch itself.

## Consequences
- ✅ Free hosting; the API secret lives only in Cloudflare Worker secrets (and `web/.dev.vars` locally, gitignored).
- ✅ The Worker is small enough to read end to end.
- ⚠️ A public endpoint that starts paid-for work (LiveKit Inference) needs **abuse controls before launch**: a Turnstile bot check, rate limiting, and a maximum call length. The Build plan's hard caps mean abuse can't cost money, but it can use up the month's free allowance and take the agent offline.
- ⚠️ Going live needs the agent deployed to LiveKit Cloud (Phase 6). Free-plan cold starts (10 to 20 s) are handled with a longer connect timeout and a "first call can take ~20 seconds" message.
- Simulations skip `web/**` changes; a separate **Web** workflow lints and builds the page.
