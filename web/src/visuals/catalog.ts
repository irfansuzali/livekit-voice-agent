// The catalog lives with the agent's knowledge (src/knowledge/visuals.json) so
// the agent and this page read the same list. The agent only ever sends an id.
import data from '@knowledge/visuals.json';

export type VisualKind = 'diagram' | 'image' | 'video' | 'link';

export interface Visual {
  id: string;
  kind: VisualKind;
  title: string;
  caption?: string;
  when: string;
  draft?: boolean;
  mermaid?: string; // diagram
  src?: string; // image or video (file under /visuals/, or a YouTube/Loom URL)
  url?: string; // link
}

export const VISUALS = data.visuals as Visual[];

const BY_ID = new Map(VISUALS.map((v) => [v.id, v]));

export function findVisual(id: string): Visual | undefined {
  return BY_ID.get(id);
}
