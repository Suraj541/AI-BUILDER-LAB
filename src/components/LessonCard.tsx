'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, CircleCheck, Play } from 'lucide-react';

import type { LessonMeta } from '@/lessons/registry';
import { accentClasses } from '@/lib/accents';
import { useProgress } from '@/hooks/useProgress';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { MicroPreview } from '@/components/MicroPreview';
import { ProgressBadge } from '@/components/ProgressBadge';

export function LessonCard({ lesson, index }: { lesson: LessonMeta; index: number }) {
  const reduced = useReducedMotion();
  const { isComplete, hydrated } = useProgress();
  const complete = hydrated && isComplete(lesson.id);
  const accent = accentClasses[lesson.accent];
  const Icon = lesson.icon;

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        reduced
          ? { duration: 0 }
          : { type: 'spring', stiffness: 300, damping: 30, delay: 0.04 * index }
      }
      className="h-full"
    >
      <Link
        href={`/lesson/${lesson.id}`}
        aria-label={`Open module ${lesson.order}: ${lesson.title}`}
        className={[
          'group relative flex h-full flex-col overflow-hidden rounded-[14px] border bg-ink-900 p-5',
          'transition-colors duration-200',
          complete
            ? 'border-accent-lime/25 hover:border-accent-lime/45'
            : 'border-line hover:border-line-strong',
        ].join(' ')}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`num-mono flex h-7 min-w-7 items-center justify-center rounded-md border px-1.5 text-[11px] ${accent.border} ${accent.bgSoft} ${accent.text}`}
            >
              {String(lesson.order).padStart(2, '0')}
            </span>
            <span className="label-mono">{lesson.eyebrow}</span>
          </div>
          <ProgressBadge lessonId={lesson.id} label={false} />
        </div>

        {/* Title + goal */}
        <h3 className="heading-tight mt-3.5 text-[16px] font-semibold leading-snug text-fg">
          {lesson.title}
        </h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-fg-muted">{lesson.goal}</p>

        {/* Live schematic */}
        <div className="relative mt-4 overflow-hidden rounded-[10px] border border-line bg-ink-950/70">
          <div className="px-2.5 pt-2">
            <MicroPreview id={lesson.id} accent={lesson.accent} />
          </div>
          <div className="flex items-center justify-between border-t border-line px-2.5 py-1.5">
            <span className="num-mono text-[10px] text-fg-faint">{lesson.id}</span>
            <span className="num-mono text-[10px] text-fg-faint">{lesson.minutes} min</span>
          </div>
        </div>

        {/* Concept chips */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {lesson.concepts.map((concept) => (
            <span
              key={concept}
              className="rounded border border-line bg-ink-950/60 px-1.5 py-0.5 text-[10.5px] leading-4 text-fg-muted"
            >
              {concept}
            </span>
          ))}
        </div>

        {/* Footer action */}
        <div className="mt-auto flex items-center justify-between border-t border-line pt-3.5">
          <span className="flex items-center gap-1.5 text-[12px] text-fg-muted">
            <Icon className={`h-3.5 w-3.5 ${accent.text}`} />
            {complete ? 'Revisit lab' : 'Enter studio'}
          </span>
          <span
            className={[
              'flex h-7 w-7 items-center justify-center rounded-md border transition-colors',
              complete
                ? 'border-accent-lime/30 bg-accent-lime/10 text-accent-lime'
                : 'border-line bg-ink-850 text-fg-muted group-hover:border-line-strong group-hover:text-fg',
            ].join(' ')}
          >
            {complete ? (
              <CircleCheck className="h-3.5 w-3.5" />
            ) : (
              <>
                <Play className="h-3 w-3 group-hover:hidden" />
                <ArrowUpRight className="hidden h-3.5 w-3.5 group-hover:block" />
              </>
            )}
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
