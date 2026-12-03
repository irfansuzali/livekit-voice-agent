import { useEffect, useMemo, useState } from 'react';
import { type ReceivedMessage } from '@livekit/components-react';

import { AgentAudioVisualizerAura } from '@/components/agents-ui/agent-audio-visualizer-aura';
import { AgentChatTranscript, type TranscriptVisual } from '@/components/agents-ui/agent-chat-transcript';
import { Button } from '@/components/ui/button';

import { VISUALS } from './catalog';
import { VisualCard } from './VisualCard';

// Scripted exchanges, one per visual, played through the SAME transcript
// component a live call uses. Free to iterate on: nothing talks to LiveKit.
const SCRIPT: Record<string, { user: string; agent: string }> = {
  'career-timeline': {
    user: "What's Irfan's background?",
    agent:
      "He studied electrical engineering at UIUC, spent nearly five years consulting at Veeva, and since March 2026 he's been a Forward Deployed Engineer at Attention. I've put a quick timeline on screen.",
  },
  'voice-agent-architecture': {
    user: 'How does this assistant actually work?',
    agent:
      "Irfan built me with LiveKit. Your voice goes to speech-to-text, a language model decides what to say, and text-to-speech speaks it. When you ask for details, I search his career notes. There's a diagram on screen.",
  },
  'voice-agent-repo': {
    user: 'Can I see the code?',
    agent: "Sure, the whole project is on GitHub. I've put the link on screen.",
  },
  'forecasting-screenshot': {
    user: 'Tell me about the forecasting product work.',
    agent: 'At Attention he was product lead for revenue forecasting. Here is a look at what was built.',
  },
  'workflow-demo-video': {
    user: 'Do you have a demo of one of his workflows?',
    agent: "Yes, here's a short walkthrough you can play.",
  },
};

type Step =
  | { kind: 'message'; message: ReceivedMessage }
  | { kind: 'visual'; visual: TranscriptVisual };

function fakeMessage(id: string, timestamp: number, text: string, isLocal: boolean) {
  // Same shape as a real transcript message; only the fields the transcript reads.
  return { id, timestamp, type: 'chatMessage', message: text, from: { isLocal } } as unknown as ReceivedMessage;
}

function buildSteps(): Step[] {
  const steps: Step[] = [];
  VISUALS.forEach((visual, i) => {
    const line = SCRIPT[visual.id];
    if (!line) return;
    const t = 1_000_000 + i * 10_000;
    // Real order of events: user asks -> agent calls show_visual -> agent speaks.
    steps.push({ kind: 'message', message: fakeMessage(`u${i}`, t, line.user, true) });
    steps.push({ kind: 'visual', visual: { key: visual.id, at: t + 1, node: <VisualCard visual={visual} /> } });
    steps.push({ kind: 'message', message: fakeMessage(`a${i}`, t + 2, line.agent, false) });
  });
  return steps;
}

const STEP_MS = 1400;

export function DemoView() {
  const steps = useMemo(() => buildSteps(), []);
  // ?demo=all shows the whole conversation; ?demo=6 freezes after 6 steps
  // (handy for screenshots and layout tweaks). Plain ?demo plays it.
  const param = new URLSearchParams(window.location.search).get('demo');
  const frozen = param === 'all' ? steps.length : Number(param) || 0;
  const [count, setCount] = useState(frozen || 1);
  const [autoplay, setAutoplay] = useState(!frozen);
  const playing = autoplay && count < steps.length;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setCount((c) => c + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [count, playing]);

  const visible = steps.slice(0, count);
  const messages = visible.flatMap((s) => (s.kind === 'message' ? [s.message] : []));
  const visuals = visible.flatMap((s) => (s.kind === 'visual' ? [s.visual] : []));
  const last = visible.at(-1);
  const agentState = !playing
    ? 'listening'
    : last?.kind === 'message' && last.message.from?.isLocal
      ? 'thinking'
      : 'speaking';

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-6">
      <p className="rounded-full border border-amber-500/40 bg-amber-50 px-4 py-1 text-xs text-amber-800">
        Preview mode: scripted conversation, no agent connected · drafts included
      </p>

      <AgentAudioVisualizerAura size="lg" color="#0EA5E9" colorShift={0.1} state={agentState} themeMode="light" />

      <AgentChatTranscript agentState={agentState} messages={messages} visuals={visuals} className="h-[28rem] w-full" />

      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setCount(1);
            setAutoplay(true);
          }}
        >
          ↺ Replay
        </Button>
        <Button variant="outline" size="sm" onClick={() => setCount(steps.length)} disabled={count >= steps.length}>
          Show all
        </Button>
      </div>
    </div>
  );
}
