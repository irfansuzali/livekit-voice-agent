import { useEffect, useState } from 'react';

import { AgentAudioVisualizerAura } from '@/components/agents-ui/agent-audio-visualizer-aura';
import { Button } from '@/components/ui/button';

import { VISUALS } from './catalog';
import { VisualCard } from './VisualCard';

// A scripted example exchange per visual, to preview how a visual appears
// alongside the conversation. Nothing here talks to LiveKit.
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
    agent:
      'At Attention he was product lead for revenue forecasting. Here is a look at what was built.',
  },
  'workflow-demo-video': {
    user: 'Do you have a demo of one of his workflows?',
    agent: "Yes, here's a short walkthrough you can play.",
  },
};

export function DemoView() {
  // ?demo=3 opens on the third visual and doesn't auto-advance.
  const start = Number(new URLSearchParams(window.location.search).get('demo'));
  const [index, setIndex] = useState(start > 0 ? (start - 1) % VISUALS.length : 0);
  const [auto, setAuto] = useState(!(start > 0));
  const visual = VISUALS[index];
  const line = SCRIPT[visual.id];

  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % VISUALS.length), 8000);
    return () => clearTimeout(t);
  }, [index, auto]);

  const go = (i: number) => {
    setAuto(false);
    setIndex((i + VISUALS.length) % VISUALS.length);
  };

  return (
    <div className="flex w-full max-w-5xl flex-col items-center gap-8">
      <p className="rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-1 text-xs text-amber-300">
        Preview mode: scripted example, no agent connected
      </p>

      <div className="flex w-full flex-col items-center justify-center gap-8 lg:flex-row lg:items-start">
        <div className="flex w-full max-w-xl flex-col items-center gap-6">
          <AgentAudioVisualizerAura size="lg" color="#1FD5F9" colorShift={0.1} state="speaking" themeMode="dark" />
          <div className="w-full space-y-3 text-sm">
            {line && (
              <>
                <p className="bg-muted ml-auto w-fit max-w-[85%] rounded-2xl px-4 py-2">{line.user}</p>
                <p className="max-w-[85%] px-1">{line.agent}</p>
              </>
            )}
            <p className="text-muted-foreground px-1 font-mono text-xs">
              → tool call: show_visual(&quot;{visual.id}&quot;)
            </p>
          </div>
        </div>

        <div className="w-full max-w-xl">
          <VisualCard key={visual.id} visual={visual} />
          <p className="text-muted-foreground mt-3 text-xs">
            <span className="font-medium">Shown when:</span> {visual.when}
            {visual.draft && <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">draft: preview only</span>}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => go(index - 1)}>
          ← Previous
        </Button>
        <span className="text-muted-foreground text-xs">
          {index + 1} / {VISUALS.length} · {visual.kind}
        </span>
        <Button variant="outline" size="sm" onClick={() => go(index + 1)}>
          Next →
        </Button>
      </div>
    </div>
  );
}
