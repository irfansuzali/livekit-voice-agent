# web/: talk to the agent in a browser

A one-page React app with LiveKit's [Agents UI](https://docs.livekit.io/frontends/agents-ui/) **Aura** visualizer, live transcript and mic controls, served by a **Cloudflare Worker** that also signs LiveKit tokens. Why it's built this way: [ADR 0007](../docs/decisions/0007-web-frontend-on-cloudflare.md).

```
src/App.tsx                 the page: session, Aura, transcript, controls
src/components/agents-ui/   Agents UI components (installed with shadcn; editable source)
worker/index.ts             POST /api/token: signs a 10-minute token, dispatches livekit-voice-agent
wrangler.jsonc              Cloudflare config: Worker + static assets
```

## Run locally
1. In the repo root, start the agent: `lk agent dev`. Note the `dev-…` deployment name it prints.
2. `cp .dev.vars.example .dev.vars` and fill in the LiveKit URL, key and secret, plus `LIVEKIT_AGENT_DEPLOYMENT=<that dev-… name>`. (`.dev.vars` is gitignored.)
3. `npm install && npm run dev`, then open http://localhost:5173 **in Chrome or Safari** (editor-embedded browsers can't use the mic).

## Check
`npm run lint && npm run build` (the same commands the **Web** GitHub workflow runs).

## Update Agents UI components
`npx shadcn@latest add @agents-ui/<component>`; the CLI asks before overwriting files you've edited.
