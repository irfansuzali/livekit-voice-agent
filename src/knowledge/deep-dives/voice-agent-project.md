# This voice agent: Irfan's LiveKit portfolio project

## What this project is
This voice agent is a project Irfan built himself: a real-time voice AI agent that recruiters can talk to about his career, right on his portfolio site. It's also his hands-on lab for production voice AI. The code is public on GitHub at github.com/irfansuzali/livekit-voice-agent.

## How the voice agent works
The agent is written in Python with the LiveKit Agents framework and runs on LiveKit Cloud. When someone talks to it, their audio travels over WebRTC into a LiveKit room. The agent joins that room, turns speech into text, uses a large language model to decide what to say, and turns the reply back into speech. A turn detector decides when the person has finished speaking, and noise cancellation cleans up the audio first.

## How the agent knows about Irfan's career
The agent uses a two-tier approach to knowledge. Irfan's core profile (his roles, skills, and recruiter FAQ) is always in the agent's instructions, so common questions get answered instantly. Deeper details about his work at each company live in separate documents that the agent searches only when a question needs more depth. This is a form of retrieval-augmented generation, where the model decides when to search.

## How the agent is tested
Irfan tests the agent with simulations: automated conversations in which a simulated recruiter talks to the agent and an AI judge grades the transcript against written expectations. Scenarios check things like answering accurately from his resume, refusing to invent details, and protecting private information. Retrieval quality is measured separately with an evaluation set of questions and the passages that should answer them.

## How changes get shipped
Every change goes through a GitHub pull request. Automated checks lint the code and evaluate retrieval, and the main branch is protected so nothing merges without passing checks. After a merge, the simulations run automatically in GitHub Actions.

## Lessons from building it
One lesson: a test only catches what it checks for. A leftover "speak like a pirate" instruction from an early experiment passed the automated simulations, because no scenario checked the agent's tone. A quick manual test caught it. Another lesson: running an agent locally doesn't save AI usage costs, because the models cost the same wherever the agent runs, so the real savings came from making automated tests run only when code changes.
