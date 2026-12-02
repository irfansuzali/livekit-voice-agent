# Architecture Decision Records (ADRs)

An ADR is a short note that captures one significant decision: the context, what was decided, and the trade-offs accepted. Writing them down keeps the reasoning visible after the details are forgotten.

| # | Decision | Status |
|---|---|---|
| [0001](0001-livekit-cloud.md) | Use LiveKit Cloud (free Build plan) instead of self-hosting | Accepted |
| [0002](0002-model-providers.md) | Start on LiveKit Inference defaults, move to my own provider keys later | Accepted |
| [0003](0003-public-repository.md) | Make the GitHub repository public | Accepted |
| [0004](0004-ci-cd-pipeline.md) | Lint on PRs, simulations on merge, approval-gated production deploy | Accepted (implementation in Phase 4) |

Template for new records: **Context → Decision → Consequences**, kept to a page.
