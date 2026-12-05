'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CircleCheck, SlidersHorizontal, X } from 'lucide-react';

import { getAdjacentLessons, type LessonMeta } from '@/lessons/registry';
import { useProgress } from '@/hooks/useProgress';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { accentClasses } from '@/lib/accents';
import { Button } from '@/components/ui/Button';
import { StudioTopBar } from '@/components/StudioTopBar';

interface StudioLayoutProps {
  lesson: LessonMeta;
  /** Left rail: guided copy + interactive controls. */
  controls: ReactNode;
  /** Right rail: the 60fps SVG / Framer Motion visual stage. */
  stage: ReactNode;
  /** Optional footer inside the left rail (reset, hint, legend). */
  footer?: ReactNode;
}

/**
 * Split-screen studio shell.
 * Desktop: 35% controls / 65% stage, each scrolling independently inside the viewport.
 * Mobile: stage first, controls behind a bottom sheet so the diagram is never buried.
 */
export function StudioLayout({ lesson, controls, stage, footer }: StudioLayoutProps) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const { isComplete, toggle } = useProgress();
  const { next } = getAdjacentLessons(lesson.id);
  const complete = isComplete(lesson.id);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [stamp, setStamp] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [lesson.id]);

  const spring = reduced ? { duration: 0 } : { type: 'spring' as const, stiffness: 300, damping: 30 };

  const handleComplete = () => {
    toggle(lesson.id);
    if (!complete) {
      setStamp(true);
      window.setTimeout(() => setStamp(false), 1500);
    }
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-ink-950">
      <StudioTopBar
        lesson={lesson}
        complete={complete}
        stamp={stamp}
        next={next}
        onToggleComplete={handleComplete}
        onNext={() => next && router.push(`/lesson/${next.id}`)}
      />

      <main className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(340px,35fr)_65fr]">
        <aside className="order-2 hidden min-h-0 flex-col border-r border-line bg-ink-900/40 lg:order-1 lg:flex">
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
            <ControlHeader lesson={lesson} />
            <div className="mt-6 space-y-6">{controls}</div>
            {footer ? <div className="mt-8 border-t border-line pt-5">{footer}</div> : null}
          </div>
        </aside>

        {/* Rendered exactly once: repositioned by order, never duplicated. */}
        <section className="relative order-1 min-h-0 flex-1 overflow-hidden bg-ink-900/20 lg:order-2">
          {stage}
        </section>

        <div className="order-3 shrink-0 border-t border-line bg-ink-900/80 px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="md" onClick={() => setDrawerOpen(true)} className="flex-1">
              <SlidersHorizontal className="h-4 w-4" />
              Controls
            </Button>
            <Button
              variant={complete ? 'success' : 'outline'}
              size="md"
              onClick={handleComplete}
              className="flex-1"
            >
              {complete ? <CircleCheck className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              {complete ? 'Completed' : 'Mark complete'}
            </Button>
          </div>
        </div>
      </main>

      <ControlsDrawer
        lesson={lesson}
        open={drawerOpen}
        spring={spring}
        reduced={reduced}
        onClose={() => setDrawerOpen(false)}
        controls={controls}
        footer={footer}
      />

      <CompletionStamp show={stamp} lesson={lesson} />
    </div>
  );
}

function ControlsDrawer({
  lesson,
  open,
  spring,
  reduced,
  onClose,
  controls,
  footer,
}: {
  lesson: LessonMeta;
  open: boolean;
  spring: { duration: number } | { type: 'spring'; stiffness: number; damping: number };
  reduced: boolean;
  onClose: () => void;
  controls: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Lesson controls"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={spring}
          drag={reduced ? false : 'y'}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0.04}
          onDragEnd={(_, info) => {
            if (info.offset.y > 90) onClose();
          }}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl border-t border-line bg-ink-900 shadow-lift lg:hidden"
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <span className="label-mono">Controls</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close controls"
              className="rounded-md p-1 text-fg-muted hover:bg-ink-850 hover:text-fg"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            <ControlHeader lesson={lesson} />
            <div className="mt-5 space-y-6">{controls}</div>
            {footer ? <div className="mt-8 border-t border-line pt-5">{footer}</div> : null}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function CompletionStamp({ show, lesson }: { show: boolean; lesson: LessonMeta }) {
  const accent = accentClasses[lesson.accent];

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          key="stamp"
          role="status"
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2"
        >
          <div className="flex items-center gap-2 rounded-full border border-accent-lime/30 bg-ink-900/95 px-4 py-2 shadow-lift">
            <CircleCheck className="h-4 w-4 text-accent-lime" />
            <span className="text-[13px] font-medium text-fg">Module {lesson.order} verified</span>
            <span className={`num-mono text-[11px] ${accent.text}`}>{lesson.id}</span>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function ControlHeader({ lesson }: { lesson: LessonMeta }) {
  const accent = accentClasses[lesson.accent];
  const Icon = lesson.icon;

  return (
    <div>
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${accent.border} ${accent.bgSoft}`}
        >
          <Icon className={`h-3.5 w-3.5 ${accent.text}`} />
        </span>
        <span className="label-mono">
          Module {String(lesson.order).padStart(2, '0')} · {lesson.eyebrow}
        </span>
        <span className="num-mono ml-auto text-[11px] text-fg-faint">{lesson.minutes} min</span>
      </div>

      <h2 className="heading-tight mt-3 text-[19px] font-semibold leading-snug text-fg">
        {lesson.title}
      </h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-fg-muted">{lesson.goal}</p>
    </div>
  );
}
