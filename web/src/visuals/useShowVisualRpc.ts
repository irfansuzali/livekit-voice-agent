import { useEffect, useState } from 'react';
import { type Room, RpcError, type RpcInvocationData } from 'livekit-client';

import { findVisual, type Visual } from './catalog';

/**
 * Registers the "showVisual" RPC method the agent calls (see show_visual in
 * src/agent.py). Payload: {"id": "<catalog id>"}. Only catalog entries can be
 * shown, so the agent can't put arbitrary content on the page.
 */
export interface ShownVisual {
  visual: Visual;
  at: number; // ms timestamp, used to place it in the transcript
}

export function useShowVisualRpc(room: Room) {
  const [shown, setShown] = useState<ShownVisual[]>([]);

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
      setShown((prev) => [...prev, { visual: found, at: Date.now() }]);
      return 'shown';
    });
    return () => room.unregisterRpcMethod('showVisual');
  }, [room]);

  return { shown, clear: () => setShown([]) };
}
