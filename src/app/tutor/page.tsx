import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { AnimatedTutor } from '@/components/AnimatedTutor';

export const metadata = {
  title: 'AI Visual Tutor · AI Builder Lab',
  description: 'Ask any architecture question and watch a narrated, animated walkthrough.',
};

export default function TutorPage() {
  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-ink-950">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
        <Link
          href="/"
          className="group inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[12px] font-medium text-fg-muted transition-colors hover:border-line-strong hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          Dashboard
        </Link>
        <span className="label-mono">AI Visual Tutor</span>
        <span className="num-mono hidden text-[11px] text-fg-faint sm:inline">/tutor</span>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <AnimatedTutor />
      </main>
    </div>
  );
}
