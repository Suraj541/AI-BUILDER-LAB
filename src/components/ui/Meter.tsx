'use client';

import { motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export type MeterTone = 'cyan' | 'lime' | 'amber' | 'rose';

const toneBar: Record<MeterTone, string> = {
  cyan: 'bg-accent-cyan',
  lime: 'bg-accent-lime',
  amber: 'bg-accent-amber',
  rose: 'bg-accent-rose',
};

const toneText: Record<MeterTone, string> = {
  cyan: 'text-accent-cyan',
  lime: 'text-accent-lime',
  amber: 'text-accent-amber',
  rose: 'text-accent-rose',
};

interface MeterProps {
  label: string;
  /** 0–100 */
  value: number;
  tone?: MeterTone;
  /** Right-aligned readout; pass a preformatted string like "1.2s" or "92%". */
  readout?: string;
  size?: 'sm' | 'md';
  /** Renders tickmarks so the scale reads as a real instrument. */
  ticks?: boolean;
}

export function Meter({ label, value, tone = 'cyan', readout, size = 'md', ticks = false }: MeterProps) {
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="label-mono">{label}</span>
        {readout ? (
          <span className={`num-mono text-[12px] font-medium ${toneText[tone]}`}>{readout}</span>
        ) : null}
      </div>
      <div
        className={[
          'relative w-full overflow-hidden rounded-full bg-ink-950 ring-1 ring-inset ring-line',
          size === 'sm' ? 'h-1.5' : 'h-2',
        ].join(' ')}
        role="meter"
        aria-label={label}
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <motion.div
          className={`h-full rounded-full ${toneBar[tone]}`}
          initial={false}
          animate={{ width: `${clamped}%` }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
        />
        {ticks ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 flex justify-between px-1"
          >
            {Array.from({ length: 9 }).map((_, index) => (
              <span key={index} className="h-full w-px bg-ink-950/40" />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
