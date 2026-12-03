# Architecture Decision Records (ADRs)

An ADR is a short note that captures one significant decision: the context, what was decided, and the trade-offs accepted. Writing them down keeps the reasoning visible after the details are forgotten.

| # | Decision | Status |
|---|---|---|
| [0001](0001-livekit-cloud.md) | Use LiveKit Cloud (free Build plan) instead of self-hosting | Accepted |
| [0002](0002-model-providers.md) | Start on LiveKit Inference defaults, move to my own provider keys later | Accepted |
| [0003](0003-public-repository.md) | Make the GitHub repository public | Accepted |
| [0004](0004-ci-cd-pipeline.md) | Lint on PRs, simulations on merge, approval-gated production deploy | Accepted (CI in Phase 3, deploy in Phase 6) |
| [0005](0005-minimize-inference-spend.md) | Minimize inference spend: skip simulations on docs-only pushes, test in text first, defer deploy | Accepted |
| [0006](0006-context-strategy.md) | Two-tier context: core profile in the prompt, retrieval tool for deep dives | Accepted (tier 1 done, tier 2 planned) |
| [0007](0007-web-frontend-on-cloudflare.md) | Web page on Cloudflare Workers (static page + token endpoint), code in `web/` | Accepted (local done, deploy planned) |

Template for new records: **Context → Decision → Consequences**, kept to a page.
