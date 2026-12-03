import { useEffect, useId, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { Visual } from './catalog';

function MermaidDiagram({ code }: { code: string }) {
  const id = `mmd-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Loaded on demand so the ~1 MB library isn't part of the first page load.
    import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'strict' });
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
  return <div className="[&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />;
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

export function VisualCard({ visual, onClose }: { visual: Visual; onClose?: () => void }) {
  return (
    <figure className="bg-card text-card-foreground w-full rounded-2xl border p-4 shadow-lg">
      <div className="mb-3 flex items-start justify-between gap-3">
        <figcaption>
          <p className="font-medium">{visual.title}</p>
          {visual.caption && <p className="text-muted-foreground mt-1 text-sm">{visual.caption}</p>}
        </figcaption>
        {onClose && (
          <Button variant="ghost" size="icon" aria-label="Close visual" onClick={onClose}>
            <X />
          </Button>
        )}
      </div>

      {visual.kind === 'diagram' && visual.mermaid && <MermaidDiagram code={visual.mermaid} />}
      {visual.kind === 'image' && visual.src && (
        <img className="w-full rounded-lg" src={visual.src} alt={visual.title} />
      )}
      {visual.kind === 'video' && <VideoBody src={visual.src} title={visual.title} />}
      {visual.kind === 'link' && visual.url && (
        <a
          className="bg-muted hover:bg-accent flex items-center justify-between rounded-lg px-4 py-3 text-sm transition-colors"
          href={visual.url}
          target="_blank"
          rel="noreferrer"
        >
          <span className="truncate">{visual.url.replace(/^https?:\/\//, '')}</span>
          <ExternalLink className="size-4 shrink-0" />
        </a>
      )}
    </figure>
  );
}
