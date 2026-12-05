import type { ReactNode } from 'react';

interface StageProps {
  title: string;
  /** Mono sublabel, e.g. "live" or "router · 4 tiers". */
  meta?: string;
  /** Legend chips aligned to the header on wide screens. */
  legend?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Right-hand 65% visual surface. Content is expected to be a single
 * responsive SVG/canvas composition that fills the panel.
 */
export function StageFrame({ title, meta, legend, children, className = '' }: StageProps) {
  return (
    <div className={`relative flex h-full flex-col ${className}`}>
      <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-cyan/60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-cyan" />
            </span>
            <h2 className="truncate text-[13px] font-semibold tracking-tight text-fg">{title}</h2>
          </div>
          {meta ? <p className="num-mono mt-1 text-[11px] text-fg-faint">{meta}</p> : null}
        </div>
        {legend ? <div className="flex shrink-0 items-center gap-3">{legend}</div> : null}
      </header>

      <div className="relative flex-1 overflow-hidden">
        <div
          aria-hidden
          className="rail-dots pointer-events-none absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]"
        />
        <div className="relative h-full w-full">{children}</div>
      </div>
    </div>
  );
}
