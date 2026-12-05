'use client';

import { motion } from 'framer-motion';
import { CircleCheck } from 'lucide-react';
import { useProgress } from '@/hooks/useProgress';

/**
 * Compact status pill. Hydration-safe: renders the neutral state until
 * the provider has read localStorage.
 */
export function ProgressBadge({ lessonId, label = true }: { lessonId: string; label?: boolean }) {
  const { isComplete, hydrated } = useProgress();
  const complete = hydrated && isComplete(lessonId);

  return (
    <motion.span
      layout
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className={[
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium leading-none',
        complete
          ? 'border-accent-lime/30 bg-accent-lime/[0.08] text-accent-lime'
          : 'border-line bg-ink-900/60 text-fg-muted',
      ].join(' ')}
    >
      <span
        aria-hidden
        className={[
          'flex h-3 w-3 items-center justify-center rounded-full border',
          complete ? 'border-accent-lime bg-accent-lime/20' : 'border-line-strong',
        ].join(' ')}
      >
        {complete ? <CircleCheck className="h-2.5 w-2.5" /> : null}
      </span>
      {label ? <span>{complete ? 'Verified' : 'Not started'}</span> : null}
      <span className="sr-only">
        {complete ? 'Module complete' : 'Module not complete'}
      </span>
    </motion.span>
  );
}
