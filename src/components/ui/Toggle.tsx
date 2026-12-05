'use client';

import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  /** Mono filename/badge shown on the right, e.g. "@src/app/page.tsx". */
  token?: string;
}

export function Toggle({ checked, onChange, label, hint, token }: ToggleProps) {
  const reduced = useReducedMotion();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={[
        'flex w-full items-start justify-between gap-3 rounded-[10px] border px-3 py-2.5 text-left transition-colors duration-150',
        checked
          ? 'border-accent-cyan/40 bg-accent-cyan/[0.06]'
          : 'border-line bg-ink-900/60 hover:border-line-strong hover:bg-ink-900',
      ].join(' ')}
    >
      <span className="min-w-0">
        <span className="block text-[13px] font-medium leading-tight text-fg">{label}</span>
        {hint ? (
          <span className="mt-1 block text-[11px] leading-snug text-fg-faint">{hint}</span>
        ) : null}
        {token ? (
          <span className="num-mono mt-1 block truncate text-[11px] text-fg-muted">{token}</span>
        ) : null}
      </span>

      <span
        className={[
          'relative mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full border px-0.5 transition-colors duration-200',
          checked ? 'border-accent-cyan/60 bg-accent-cyan/20' : 'border-line-strong bg-ink-850',
        ].join(' ')}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
          className={[
            'flex h-3.5 w-3.5 items-center justify-center rounded-full',
            checked ? 'ml-auto bg-accent-cyan' : 'bg-fg-faint',
          ].join(' ')}
        >
          {checked && !reduced ? (
            <Check className="h-2.5 w-2.5 text-ink-950" strokeWidth={3.5} />
          ) : null}
        </motion.span>
      </span>
    </button>
  );
}
