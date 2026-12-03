import { useEffect, useState } from 'react';
import { type Room, RpcError, type RpcInvocationData } from 'livekit-client';

import { findVisual, type Visual } from './catalog';

/**
 * Registers the "showVisual" RPC method the agent calls (see show_visual in
 * src/agent.py). Payload: {"id": "<catalog id>"}. Only catalog entries can be
 * shown, so the agent can't put arbitrary content on the page.
 */
export function useShowVisualRpc(room: Room) {
  const [visual, setVisual] = useState<Visual | null>(null);

  useEffect(() => {
    room.registerRpcMethod('showVisual', async (data: RpcInvocationData) => {
      let id: unknown;
      try {
        id = JSON.parse(data.payload).id;
      } catch {
        throw new RpcError(1, 'Payload must be JSON like {"id": "..."}');
      }
      const found = typeof id === 'string' ? findVisual(id) : undefined;
      if (!found || found.draft) throw new RpcError(2, `Unknown visual: ${String(id)}`);
      setVisual(found);
      return 'shown';
    });
    return () => room.unregisterRpcMethod('showVisual');
  }, [room]);

  return { visual, clear: () => setVisual(null) };
}
