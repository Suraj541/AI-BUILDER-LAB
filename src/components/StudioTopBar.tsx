'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, CircleCheck, Sparkles } from 'lucide-react';

import type { LessonMeta } from '@/lessons/registry';
import { accentClasses } from '@/lib/accents';
import { Button } from '@/components/ui/Button';

interface StudioTopBarProps {
  lesson: LessonMeta;
  complete: boolean;
  stamp: boolean;
  next: LessonMeta | null;
  onToggleComplete: () => void;
  onNext: () => void;
}

export function StudioTopBar({
  lesson,
  complete,
  stamp,
  next,
  onToggleComplete,
  onNext,
}: StudioTopBarProps) {
  const accent = accentClasses[lesson.accent];

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-ink-950/90 px-4 backdrop-blur">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/"
          className="group inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[12px] font-medium text-fg-muted transition-colors hover:border-line-strong hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span className="hidden sm:inline">Dashboard</span>
        </Link>

        <span className="hidden h-5 w-px bg-line sm:block" />

        <div className="flex min-w-0 items-center gap-2">
          <span className={`num-mono hidden text-[11px] sm:inline ${accent.text}`}>
            {String(lesson.order).padStart(2, '0')}
          </span>
          <h1 className="truncate text-[13px] font-semibold tracking-tight text-fg sm:text-sm">
            {lesson.title}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant={complete ? 'success' : 'secondary'}
          size="sm"
          onClick={onToggleComplete}
          aria-pressed={complete}
          className="hidden sm:inline-flex"
        >
          <motion.span
            key={String(complete)}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, rotate: stamp ? [0, -10, 0] : 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="flex items-center"
          >
            {complete ? <CircleCheck className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          </motion.span>
          {complete ? 'Completed' : 'Mark complete'}
        </Button>

        {next ? (
          <Button variant="primary" size="sm" onClick={onNext}>
            <span className="hidden md:inline">Next: {next.eyebrow}</span>
            <span className="md:hidden">Next</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Link
            href="/tutor"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent-cyan px-3 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-accent-cyan/90"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Ask the tutor</span>
            <span className="md:hidden">Tutor</span>
          </Link>
        )}
      </div>
    </header>
  );
}
