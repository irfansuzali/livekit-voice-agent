# 0002: Start on LiveKit Inference defaults, move to my own provider keys later

- **Status:** Accepted
- **Date:** 2026-12-02

## Context
The agent needs three models: speech-to-text (STT), an LLM, and text-to-speech (TTS). LiveKit Inference serves many providers' models through the LiveKit project credentials, with free credits covering about 50 minutes of conversation. Using my own provider accounts gives more control over cost, but means managing more API keys.

## Decision
**Now:** keep the starter's defaults on LiveKit Inference.

| Stage | Model |
|---|---|
| STT | AssemblyAI (`assemblyai-stt-3-7-realtime-agent`) |
| LLM | Gemma 4 31B (`google/gemma-4-31b-it`) |
| TTS | Fish Audio S2.1 Pro |

**Later:** switch to my own keys: **Deepgram Nova-3** (English) for STT, **Deepgram Aura-2** for TTS, and **Gemini Flash-Lite** for the LLM.

## Consequences
- ✅ Zero extra setup while learning the platform. No provider keys to leak.
- ✅ Changing a model is a one-line change in `src/agent.py`, so swapping later is cheap.
- ⚠️ The free credits run out. Testing (including CI simulations) must be kept short and deliberate.
- 🔜 The switch will add new secrets (`DEEPGRAM_API_KEY`, `GOOGLE_API_KEY`) to `.env.local`, GitHub, and LiveKit Cloud agent secrets, plus simulations to compare quality and latency before and after.
