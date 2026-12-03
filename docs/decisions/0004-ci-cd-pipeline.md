# 0004: Lint on PRs, simulations on merge, approval-gated production deploy

- **Status:** Accepted (CI guardrails in Phase 3, deploy in Phase 6)
- **Date:** 2026-12-02

## Context
LiveKit Cloud's free plan has **no staging deployment**: whatever deploys goes straight to production. Voice-agent quality can't be fully checked by unit tests either, because behavior depends on the LLM and on multi-turn conversation. LiveKit **simulations** run full conversations with a simulated user and grade them with an LLM judge, but each run uses real inference credits.

## Decision

| Stage | Trigger | Check |
|---|---|---|
| PR checks | `pull_request` → `main` | `ruff check` + `ruff format --check` (free, fast). Required to merge. |
| Protected `main` | Always | Changes land only through a PR with passing checks |
| Simulations | Push to `main` (after merge), skipped for docs-only changes ([ADR 0005](0005-minimize-inference-spend.md)) | `lk agent simulate text --scenarios scenarios.yaml` |
| Deploy | Push to `main` | `livekit/deploy-action` with `OPERATION: deploy`, inside a GitHub **`production` environment that requires my approval**. I approve only after Simulations pass. |

The starter's existing `ruff.yml` serves as the PR check, rather than adding a duplicate `ci.yml`.

## Consequences
- ✅ Cheap checks run often. Expensive checks run once per merge.
- ✅ A human gate stands in for the missing staging environment.
- ⚠️ The approval step is manual: I compare the Simulations result before clicking approve. A later improvement could make the deploy job wait for Simulations automatically (e.g. `workflow_run` or a single workflow with `needs:`).
- ⚠️ Merged-but-not-deployed commits can pile up if I don't approve, so `main` might not match production.
