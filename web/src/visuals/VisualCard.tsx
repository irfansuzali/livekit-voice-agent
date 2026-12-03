import { useEffect, useId, useState } from 'react';
import { ExternalLink, Maximize2, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { Visual } from './catalog';

function MermaidDiagram({ code, compact }: { code: string; compact: boolean }) {
  const id = `mmd-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Loaded on demand so the ~1 MB library isn't part of the first page load.
    import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'strict' });
        const { svg } = await mermaid.render(id, code);
        if (!cancelled) setSvg(svg);
      })
      .catch((error) => {
        console.error('mermaid render failed', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id, code]);

  if (failed) return <p className="text-muted-foreground text-sm">Diagram unavailable.</p>;
  if (!svg) return <div className="bg-muted h-40 animate-pulse rounded-lg" />;
  // Mermaid's own output, from our own catalog, rendered with securityLevel "strict".
  return (
    <div
      className={
        compact
          ? '[&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-h-64 [&_svg]:w-auto [&_svg]:max-w-full'
          : '[&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-h-[80vh] [&_svg]:w-auto [&_svg]:max-w-full'
      }
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function embedUrl(src: string): string | null {
  const yt = src.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const loom = src.match(/loom\.com\/share\/([\w]+)/);
  if (loom) return `https://www.loom.com/embed/${loom[1]}`;
  return null;
}

function VideoBody({ src, title }: { src?: string; title: string }) {
  if (!src) {
    return (
      <div className="bg-muted text-muted-foreground flex aspect-video items-center justify-center rounded-lg text-sm">
        ▶ Your demo video goes here (YouTube, Loom, or an .mp4 in /visuals/)
      </div>
    );
  }
  const embed = embedUrl(src);
  return embed ? (
    <iframe
      className="aspect-video w-full rounded-lg"
      src={embed}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen
    />
  ) : (
    <video className="w-full rounded-lg" src={src} controls playsInline />
  );
}

function VisualBody({ visual, compact }: { visual: Visual; compact: boolean }) {
  switch (visual.kind) {
    case 'diagram':
      return visual.mermaid ? <MermaidDiagram code={visual.mermaid} compact={compact} /> : null;
    case 'image':
      return visual.src ? (
        <img
          className={`mx-auto w-full rounded-lg object-contain ${compact ? 'max-h-64' : 'max-h-[80vh]'}`}
          src={visual.src}
          alt={visual.title}
        />
      ) : null;
    case 'video':
      return <VideoBody src={visual.src} title={visual.title} />;
    case 'link':
      return visual.url ? (
        <a
          className="bg-muted hover:bg-accent flex items-center justify-between rounded-lg px-4 py-3 text-sm transition-colors"
          href={visual.url}
          target="_blank"
          rel="noreferrer"
        >
          <span className="truncate">{visual.url.replace(/^https?:\/\//, '')}</span>
          <ExternalLink className="size-4 shrink-0" />
        </a>
      ) : null;
  }
}

/** Full-size view of a diagram or image, over the page. Esc or click outside closes it. */
function Lightbox({ visual, onClose }: { visual: Visual; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={visual.title}
    >
      <figure
        className="bg-card text-card-foreground max-h-full w-full max-w-5xl overflow-auto rounded-2xl border p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <figcaption>
            <p className="text-lg font-medium">{visual.title}</p>
            {visual.caption && <p className="text-muted-foreground mt-1 text-sm">{visual.caption}</p>}
          </figcaption>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
            <X />
          </Button>
        </div>
        <VisualBody visual={visual} compact={false} />
      </figure>
    </div>
  );
}

/** A compact card for the transcript; diagrams and images can be expanded. */
export function VisualCard({ visual }: { visual: Visual }) {
  const [expanded, setExpanded] = useState(false);
  const expandable = visual.kind === 'diagram' || visual.kind === 'image';

  return (
    <>
      <figure className="bg-card text-card-foreground w-full rounded-2xl border p-4 shadow-sm">
        <div className="mb-3 flex items-start justify-between gap-3">
          <figcaption>
            <p className="text-sm font-medium">{visual.title}</p>
            {visual.caption && <p className="text-muted-foreground mt-0.5 text-xs">{visual.caption}</p>}
          </figcaption>
          {expandable && (
            <Button variant="ghost" size="icon" aria-label="Expand" onClick={() => setExpanded(true)}>
              <Maximize2 />
            </Button>
          )}
        </div>
        <button
          type="button"
          className={`block w-full text-left ${expandable ? 'cursor-zoom-in' : 'cursor-default'}`}
          onClick={() => expandable && setExpanded(true)}
          tabIndex={-1}
        >
          <VisualBody visual={visual} compact />
        </button>
      </figure>
      {expanded && <Lightbox visual={visual} onClose={() => setExpanded(false)} />}
    </>
  );
}
