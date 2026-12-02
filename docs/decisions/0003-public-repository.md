# 0003: Make the GitHub repository public

- **Status:** Accepted
- **Date:** 2026-12-02

## Context
The original plan was a private repo. Two CI/CD controls I want are restricted on **GitHub Free** for private repositories:

- **Deployment environments with required reviewers** (the manual approval before a production deploy). GitHub's docs: *"If you are on a GitHub Free, GitHub Pro, or GitHub Team plan, required reviewers are only available for public repositories."*
- **Branch protection on `main`** is not enforced for private repos on the Free plan.

The project is also meant to be a portfolio piece that employers can browse.

## Decision
Make the repository **public**.

## Consequences
- ✅ Branch protection and the deploy approval gate work fully, at no cost.
- ✅ Unlimited GitHub Actions minutes for public repos.
- ✅ Visible to employers as a portfolio project.
- ⚠️ Every commit is public, so secrets must never be committed. Mitigations: `.env.*` is gitignored, CI reads credentials from GitHub encrypted secrets, and a secret scan is run before pushing.
- ⚠️ Personal data: the resume content the agent uses should leave out private contact details (phone, home address).
