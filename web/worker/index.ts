/**
 * Cloudflare Worker: serves the built page (static assets) and one API route.
 *
 *   POST /api/token  ->  201 { server_url, participant_token }
 *
 * The token is a short-lived signed pass to join one LiveKit room. It's signed
 * with LIVEKIT_API_SECRET, which is why this has to run on a server (here, a
 * Worker) and never in the browser.
 *
 * Abuse resistance: the client can't choose anything. Room name, identity,
 * permissions and which agent joins are all decided here, so a stranger
 * calling this endpoint can only ever start a call with Irfan's career agent.
 */
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk';

// Must match @server.rtc_session(agent_name=...) in src/agent.py.
const AGENT_NAME = 'livekit-voice-agent';
const TOKEN_TTL = '10m';

interface TokenEnv {
  LIVEKIT_URL?: string;
  LIVEKIT_API_KEY?: string;
  LIVEKIT_API_SECRET?: string;
  // Empty in production. For local testing against `lk agent dev`, set it in
  // .dev.vars to the dev deployment name that command prints.
  LIVEKIT_AGENT_DEPLOYMENT?: string;
}

async function createToken(env: TokenEnv): Promise<Response> {
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = env;
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    // Details go to the server log only, never to the client.
    console.error('token: LIVEKIT_URL / LIVEKIT_API_KEY / LIVEKIT_API_SECRET not set');
    return Response.json({ error: 'Server is not configured' }, { status: 500 });
  }

  const id = crypto.randomUUID().slice(0, 8);
  const roomName = `portfolio-${id}`;

  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: `visitor-${id}`,
    name: 'Visitor',
    ttl: TOKEN_TTL,
  });
  at.addGrant({
    room: roomName, // only this one room
    roomJoin: true,
    canPublish: true, // microphone
    canPublishData: true, // typed chat messages
    canSubscribe: true, // hear the agent
  });
  // Explicit dispatch: this exact agent joins as soon as the visitor does.
  at.roomConfig = new RoomConfiguration({
    agents: [
      new RoomAgentDispatch({
        agentName: AGENT_NAME,
        deployment: env.LIVEKIT_AGENT_DEPLOYMENT || undefined,
      }),
    ],
  });

  return Response.json(
    { server_url: LIVEKIT_URL, participant_token: await at.toJwt() },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/token') {
      if (request.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
      }
      return createToken(env as TokenEnv);
    }

    // Everything else is a static file from the Vite build (the "assets" setting).
    return new Response(null, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
