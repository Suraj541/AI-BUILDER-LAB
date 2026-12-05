'use client';

import { motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Vertical stack reads better in the narrow 35% control rail. */
  layout?: 'grid' | 'stack';
  columns?: 2 | 3;
}

/** Tactile segmented selector — the primary control primitive across lessons. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  layout = 'stack',
  columns = 2,
}: SegmentedProps<T>) {
  const reduced = useReducedMotion();

  return (
    <fieldset className="w-full">
      <legend className="label-mono mb-2">{label}</legend>
      <div
        role="radiogroup"
        aria-label={label}
        className={
          layout === 'grid'
            ? `grid gap-1.5 ${columns === 3 ? 'grid-cols-3' : 'grid-cols-2'}`
            : 'flex flex-col gap-1.5'
        }
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={[
                'group relative flex items-center justify-between gap-3 rounded-[10px] border px-3 py-2.5 text-left transition-colors duration-150',
                active
                  ? 'border-accent-cyan/50 bg-accent-cyan/[0.07] text-fg'
                  : 'border-line bg-ink-900/60 text-fg-muted hover:border-line-strong hover:bg-ink-900 hover:text-fg',
              ].join(' ')}
            >
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium leading-tight">
                  {option.label}
                </span>
                {option.hint ? (
                  <span className="mt-0.5 block truncate text-[11px] leading-tight text-fg-faint">
                    {option.hint}
                  </span>
                ) : null}
              </span>
              <span
                aria-hidden
                className={[
                  'relative flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                  active ? 'border-accent-cyan' : 'border-line-strong',
                ].join(' ')}
              >
                {active ? (
                  <motion.span
                    layoutId={reduced ? undefined : `segmented-dot-${label}`}
                    transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    className="block h-2 w-2 rounded-full bg-accent-cyan"
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
