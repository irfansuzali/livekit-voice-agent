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

## Implementation notes (Phase 3, 2026-12-03)
- `main` is protected by a repository **ruleset** ("Protect main"), GitHub's newer replacement for classic branch protection. Rules: require a pull request, require the `ruff-check` status check, block force pushes, and block deletion. The bypass list is empty.
- **Required approvals: 0.** GitHub doesn't let authors approve their own PRs, so on a solo repo, requiring 1 approval would block every merge. The PR and the required check are the gate.
- **"Require branch up to date": off.** That's less friction for a solo repo. Worth turning on once several PRs are open at the same time.
- **Squash merge only**, with the PR title and description as the commit message, and branches deleted after merge. Each PR becomes one readable commit on `main`.
- `ruff.yml` runs on *every* PR, with no path filters. That matters: if a required check never runs on a PR, for example because a path filter skipped it, the PR waits forever.
