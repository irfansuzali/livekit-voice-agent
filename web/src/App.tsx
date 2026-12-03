import { useMemo, useState } from 'react';
import { useAgent, useSession, useSessionContext, useSessionMessages } from '@livekit/components-react';
import { TokenSource } from 'livekit-client';

import { AgentAudioVisualizerAura } from '@/components/agents-ui/agent-audio-visualizer-aura';
import { AgentChatTranscript } from '@/components/agents-ui/agent-chat-transcript';
import { AgentControlBar } from '@/components/agents-ui/agent-control-bar';
import { AgentSessionProvider } from '@/components/agents-ui/agent-session-provider';
import { Button } from '@/components/ui/button';
import { DemoView } from '@/visuals/DemoView';
import { useShowVisualRpc } from '@/visuals/useShowVisualRpc';
import { VisualCard } from '@/visuals/VisualCard';

// Same-origin token endpoint, served by the Cloudflare Worker in worker/index.ts.
// The Worker decides which agent joins, so the page doesn't pass an agent name.
const TOKEN_SOURCE = TokenSource.endpoint('/api/token');

// LiveKit's free plan can cold-start a deployed agent (10-20 s after a quiet
// period), so wait longer than the 20 s default before giving up.
const AGENT_CONNECT_TIMEOUT_MS = 45_000;

const AURA_COLOR = '#1FD5F9';

// http://localhost:5173/?demo previews the visuals with a scripted
// conversation: no agent, no LiveKit connection, no credits.
const IS_DEMO = new URLSearchParams(window.location.search).has('demo');

const STATUS: Record<string, string> = {
  disconnected: 'Ready when you are',
  connecting: 'Connecting… (the first call can take ~20 seconds)',
  'pre-connect-buffering': 'Listening…',
  initializing: 'Waking up the assistant…',
  idle: 'Waking up the assistant…',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
  failed: 'The assistant could not join. Please try again in a moment.',
};

function Conversation() {
  const session = useSessionContext();
  const { state, microphoneTrack } = useAgent();
  const { messages } = useSessionMessages(session);
  const [chatOpen, setChatOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  // Diagrams, images, videos and links the agent puts on screen via RPC.
  const { visual, clear: clearVisual } = useShowVisualRpc(session.room);

  const onMicError = (error: unknown) => {
    const name = error instanceof Error ? error.name : '';
    setMicError(
      name === 'NotAllowedError'
        ? 'Microphone access is blocked. Allow it in your browser (the icon left of the address) and reload the page.'
        : name === 'NotFoundError'
          ? 'No microphone was found. Connect one and try again.'
          : 'Could not start the microphone. Check your browser and system settings.'
    );
  };

  const start = async () => {
    setStarting(true);
    setMicError(null);
    try {
      // Turn the mic on as part of joining. preConnectBuffer records the first
      // words while the agent is still joining, so nothing the visitor says is lost.
      await session.start({
        tracks: { microphone: { enabled: true, publishOptions: { preConnectBuffer: true } } },
      });
    } catch (error) {
      onMicError(error);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="flex w-full max-w-5xl flex-col items-center justify-center gap-8 lg:flex-row lg:items-start">
    <div className="flex w-full max-w-xl flex-col items-center gap-6">
      <AgentAudioVisualizerAura
        size="xl"
        color={AURA_COLOR}
        colorShift={0.1}
        state={state}
        themeMode="dark"
        audioTrack={microphoneTrack}
      />

      <p className="text-muted-foreground h-5 text-sm" aria-live="polite">
        {STATUS[state] ?? state}
      </p>

      {micError && (
        <p role="alert" className="max-w-md text-center text-sm text-red-400">
          {micError}
        </p>
      )}

      {session.isConnected ? (
        <>
          <AgentChatTranscript
            agentState={state}
            messages={messages}
            className="h-56 w-full"
          />
          <AgentControlBar
            variant="livekit"
            isConnected={session.isConnected}
            isChatOpen={chatOpen}
            onIsChatOpenChange={setChatOpen}
            controls={{ camera: false, screenShare: false }}
            onDisconnect={() => {
              clearVisual();
              session.end();
            }}
            onDeviceError={({ error }) => onMicError(error)}
            className="w-full"
          />
        </>
      ) : (
        <Button size="lg" className="rounded-full px-8" onClick={start} disabled={starting}>
          {starting ? 'Connecting…' : 'Start a voice conversation'}
        </Button>
      )}
    </div>

    {visual && session.isConnected && (
      <div className="w-full max-w-xl lg:sticky lg:top-12">
        <VisualCard key={visual.id} visual={visual} onClose={clearVisual} />
      </div>
    )}
    </div>
  );
}

export default function App() {
  const session = useSession(
    TOKEN_SOURCE,
    useMemo(() => ({ agentConnectTimeoutMilliseconds: AGENT_CONNECT_TIMEOUT_MS }), [])
  );

  return (
    <AgentSessionProvider session={session}>
      <main className="dark bg-background text-foreground flex min-h-svh flex-col items-center justify-center gap-8 px-6 py-12">
        <header className="max-w-xl text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Talk to Irfan&apos;s AI assistant</h1>
          <p className="text-muted-foreground mt-3">
            A voice agent that answers questions about Irfan Suzali&apos;s career: his current
            role, past experience, skills, and what he&apos;s looking for. Built with LiveKit.
          </p>
        </header>

        {IS_DEMO ? <DemoView /> : <Conversation />}

        <footer className="text-muted-foreground max-w-xl text-center text-xs">
          Uses your microphone. It&apos;s an AI, so it can make mistakes; confirm anything
          important with Irfan directly. Source:{' '}
          <a
            className="underline underline-offset-2"
            href="https://github.com/irfansuzali/livekit-voice-agent"
            target="_blank"
            rel="noreferrer"
          >
            github.com/irfansuzali/livekit-voice-agent
          </a>
        </footer>
      </main>
    </AgentSessionProvider>
  );
}
