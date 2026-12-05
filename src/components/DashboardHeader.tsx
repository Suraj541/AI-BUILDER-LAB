'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';

import { TOTAL_LESSONS } from '@/lessons/registry';
import { useProgress } from '@/hooks/useProgress';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export function DashboardHeader() {
  const reduced = useReducedMotion();
  const { completed, hydrated, reset } = useProgress();

  // Render 0 until hydrated so the server markup matches the first client paint.
  const done = hydrated ? completed.length : 0;
  const pct = Math.round((done / TOTAL_LESSONS) * 100);
  const allDone = done === TOTAL_LESSONS;

  return (
    <header className="border-b border-line">
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-6 items-center rounded-md border border-line bg-ink-900 px-2">
                <span className="num-mono text-[10px] tracking-[0.14em] text-fg-muted">
                  AI BUILDER LAB
                </span>
              </span>
              <span className="h-3 w-px bg-line" />
              <span className="label-mono">Interactive curriculum</span>
            </div>

            <h1 className="heading-tight mt-4 max-w-xl text-[30px] font-semibold leading-[1.15] text-fg sm:text-[38px]">
              Learn to build with AI by
              <span className="text-fg-muted"> actually building.</span>
            </h1>
            <p className="mt-2.5 max-w-lg text-[14px] leading-relaxed text-fg-muted">
              Five hands-on simulators for model routing, stack choice, agent architecture, prompting
              and the build loop.
            </p>
          </div>

          <Link
            href="/tutor"
            className="group relative flex w-full shrink-0 items-center gap-3 overflow-hidden rounded-xl border border-accent-cyan/30 bg-accent-cyan/[0.06] px-4 py-3.5 transition-colors hover:border-accent-cyan/60 hover:bg-accent-cyan/[0.1] lg:w-[290px]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent-cyan/30 bg-ink-950/60">
              <Sparkles className="h-4 w-4 text-accent-cyan" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-fg">AI Visual Tutor</span>
              <span className="mt-0.5 block text-[11.5px] leading-snug text-fg-muted">
                Ask anything · watch it animate
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-accent-cyan transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Overall progress */}
        <div className="mt-8 rounded-xl border border-line bg-ink-900/70 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <div className="flex items-baseline gap-2">
              <span className="num-mono text-[22px] font-semibold leading-none text-fg">
                {done}
                <span className="text-fg-faint">/{TOTAL_LESSONS}</span>
              </span>
              <span className="text-[12.5px] text-fg-muted">Modules Completed</span>
              {allDone ? (
                <span className="num-mono rounded border border-accent-lime/30 bg-accent-lime/[0.08] px-1.5 py-0.5 text-[10px] text-accent-lime">
                  ALL VERIFIED
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-3">
              <span className="num-mono text-[12px] text-fg-muted">{pct}%</span>
              {done > 0 ? (
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center gap-1 rounded-md border border-line px-1.5 py-1 text-[11px] text-fg-faint transition-colors hover:border-line-strong hover:text-fg-muted"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex gap-1.5" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={TOTAL_LESSONS} aria-label="Overall course progress">
            {Array.from({ length: TOTAL_LESSONS }).map((_, index) => {
              const filled = index < done;
              return (
                <motion.span
                  key={index}
                  initial={false}
                  animate={{ opacity: filled ? 1 : 0.35 }}
                  transition={reduced ? { duration: 0 } : { duration: 0.25, delay: index * 0.03 }}
                  className={`h-1.5 flex-1 rounded-full ${filled ? 'bg-accent-lime' : 'bg-ink-800'}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
