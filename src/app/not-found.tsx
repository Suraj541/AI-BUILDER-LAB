import Link from 'next/link';
import { ArrowLeft, Route } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-ink-950 px-6">
      <div className="w-full max-w-sm rounded-[14px] border border-line bg-ink-900 p-6 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-ink-950">
          <Route className="h-5 w-5 text-fg-muted" />
        </span>
        <h1 className="heading-tight mt-4 text-[18px] font-semibold text-fg">Route not found</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-fg-muted">
          That module does not exist. Pick one from the learning path.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent-cyan px-3.5 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-accent-cyan/90"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
