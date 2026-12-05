'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';

import { LESSONS, TOTAL_LESSONS } from '@/lessons/registry';
import { useProgress } from '@/hooks/useProgress';
import { LessonCard } from '@/components/LessonCard';
import { DashboardHeader } from '@/components/DashboardHeader';

export function Dashboard() {
  const { completed, hydrated, isComplete } = useProgress();
  const done = hydrated ? completed.length : 0;

  // Surface the first unfinished module as the "continue" target.
  const nextLesson = hydrated
    ? LESSONS.find((lesson) => !isComplete(lesson.id)) ?? LESSONS[0]
    : LESSONS[0];

  return (
    <div className="min-h-[100dvh] bg-ink-950">
      <DashboardHeader />

      <main className="mx-auto w-full max-w-6xl px-5 pb-16 pt-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="heading-tight text-[15px] font-semibold text-fg">Learning Path</h2>
            <p className="mt-1 text-[12.5px] text-fg-muted">
              Work top to bottom — each module unlocks the next concept.
            </p>
          </div>

          <Link
            href={`/lesson/${nextLesson.id}`}
            className="group inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent-cyan transition-colors hover:text-accent-cyan/80"
          >
            {done === 0 ? 'Start module 01' : done === TOTAL_LESSONS ? 'Review module 01' : `Continue module ${String(nextLesson.order).padStart(2, '0')}`}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LESSONS.map((lesson, index) => (
            <LessonCard key={lesson.id} lesson={lesson} index={index} />
          ))}

          {/* Tutor tile completes the 6-cell grid on desktop */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30, delay: 0.24 }}
            className="sm:col-span-2 lg:col-span-1"
          >
            <Link
              href="/tutor"
              className="group flex h-full min-h-[180px] flex-col justify-between overflow-hidden rounded-[14px] border border-line bg-ink-900/50 p-5 transition-colors hover:border-line-strong hover:bg-ink-900"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-ink-950">
                  <Sparkles className="h-3.5 w-3.5 text-accent-cyan" />
                </span>
                <span className="label-mono">Bonus · Any topic</span>
              </div>

              <div>
                <h3 className="heading-tight text-[16px] font-semibold text-fg">AI Visual Tutor</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-fg-muted">
                  Ask a question and get a narrated, animated walkthrough of the architecture.
                </p>
              </div>

              <span className="flex items-center gap-1.5 text-[12px] font-medium text-accent-cyan">
                Open tutor
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </motion.div>
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5">
          <p className="num-mono text-[11px] text-fg-faint">
            progress saved locally · no account required
          </p>
          <p className="num-mono text-[11px] text-fg-faint">
            {TOTAL_LESSONS} modules · {LESSONS.reduce((sum, lesson) => sum + lesson.minutes, 0)} min
          </p>
        </footer>
      </main>
    </div>
  );
}
