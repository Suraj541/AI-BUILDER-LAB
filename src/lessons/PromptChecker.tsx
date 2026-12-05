'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Eye, ListChecks, RotateCcw, X } from 'lucide-react';

import type { LessonMeta } from '@/lessons/registry';
import { StudioLayout } from '@/components/StudioLayout';
import { StageFrame } from '@/components/ui/StageFrame';
import { Toggle } from '@/components/ui/Toggle';
import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type CheckId = 'refs' | 'spec' | 'trace' | 'plan' | 'scope';

interface CheckItem {
  id: CheckId;
  label: string;
  hint: string;
  /** Mono fragment appended to the scoped prompt when enabled. */
  snippet: string;
  /** Deliberate context tokens this item adds. */
  signal: number;
  /** Context the agent burns guessing when this item is missing. */
  noise: number;
  /** Percentage points removed from hallucination risk. */
  riskDrop: number;
  /** Percentage points added to first-try success. */
  successGain: number;
}

const CHECKS: readonly CheckItem[] = [
  {
    id: 'refs',
    label: 'Attach @file references',
    hint: 'Point at the real files instead of describing them.',
    snippet: '@src/components/Nav.tsx',
    signal: 1900,
    noise: 5200,
    riskDrop: 18,
    successGain: 16,
  },
  {
    id: 'spec',
    label: 'Include SPEC.md',
    hint: 'Give the agent the acceptance criteria up front.',
    snippet: 'SPEC.md Â§3 "nav states"',
    signal: 2400,
    noise: 4400,
    riskDrop: 15,
    successGain: 14,
  },
  {
    id: 'trace',
    label: 'Paste exact error stack trace',
    hint: 'The real failure text beats a paraphrase.',
    snippet: 'TypeError: cn is not a function',
    signal: 700,
    noise: 3800,
    riskDrop: 20,
    successGain: 12,
  },
  {
    id: 'plan',
    label: 'Enable Plan Mode (read-only first)',
    hint: 'Review the approach before any file is written.',
    snippet: 'plan-first: no writes until approved',
    signal: 0,
    noise: 6100,
    riskDrop: 16,
    successGain: 11,
  },
  {
    id: 'scope',
    label: 'Scope to 1 single feature',
    hint: 'One feature per turn keeps the diff reviewable.',
    snippet: 'scope: nav-active-state only',
    signal: 300,
    noise: 5600,
    riskDrop: 19,
    successGain: 13,
  },
];

/** Baseline figures for an unscoped prompt. */
const BASE_RISK = 88;
const BASE_SUCCESS = 14;
/** Context already consumed by system framing and the conversation. */
const BASE_CONTEXT = 6200;
const CONTEXT_LIMIT = 32000;
/** The point where instruction-following measurably degrades. */
const BLOAT_THRESHOLD = 24000;

const VAGUE_PROMPT = [
  'hey can you fix the nav, it looks broken on mobile',
  'also make it look better and clean up the code',
  'and maybe add dark mode while youre in there',
];

interface PreflightReport {
  /** Deliberate context the developer attaches. */
  signal: number;
  /** Context the agent burns guessing what was left out. */
  noise: number;
  total: number;
  pct: number;
  bloat: boolean;
  risk: number;
  success: number;
  checkedCount: number;
}

function evaluate(checked: readonly CheckId[]): PreflightReport {
  let signal = 0;
  let noise = 0;
  let riskFactor = 1;
  // Fraction of the "won't work first try" gap that still remains.
  let successGap = 1;

  for (const item of CHECKS) {
    if (checked.includes(item.id)) {
      signal += item.signal;
      // Multiplicative, so risk falls fast but never claims certainty.
      riskFactor *= 1 - (item.riskDrop / 100) * 1.28;
      successGap *= 1 - (item.successGain / 100) * 2;
    } else {
      // Every omission forces the agent to scan for what you did not provide.
      noise += item.noise;
    }
  }

  const total = BASE_CONTEXT + signal + noise;
  const pct = Math.min(100, Math.round((total / CONTEXT_LIMIT) * 100));

  return {
    signal,
    noise,
    total,
    pct,
    bloat: total > BLOAT_THRESHOLD,
    risk: Math.max(6, Math.round(BASE_RISK * riskFactor)),
    success: Math.round(100 - (100 - BASE_SUCCESS) * successGap),
    checkedCount: checked.length,
  };
}

function toneFor(pct: number) {
  if (pct > 75) return { bar: 'bg-accent-rose', text: 'text-accent-rose' };
  if (pct > 55) return { bar: 'bg-accent-amber', text: 'text-accent-amber' };
  return { bar: 'bg-accent-lime', text: 'text-accent-lime' };
}

export default function PromptChecker({ lesson }: { lesson: LessonMeta }) {
  const [checked, setChecked] = useState<CheckId[]>(['scope']);
  const report = useMemo(() => evaluate(checked), [checked]);

  const toggle = (id: CheckId) => {
    setChecked((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    );
  };

  const verdict =
    report.checkedCount === CHECKS.length
      ? 'This is a pre-flight checklist pass, not a guess.'
      : report.checkedCount === 0
        ? 'Nothing attached. The agent will fill every gap with invention.'
        : `${CHECKS.length - report.checkedCount} item${CHECKS.length - report.checkedCount === 1 ? '' : 's'} still missing.`;

  const controls = (
    <>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="label-mono">Pre-flight checklist</p>
          <span className="num-mono text-[10px] text-fg-faint">
            {report.checkedCount}/{CHECKS.length}
          </span>
        </div>
        <div className="space-y-1.5">
          {CHECKS.map((item) => (
            <Toggle
              key={item.id}
              checked={checked.includes(item.id)}
              onChange={() => toggle(item.id)}
              label={item.label}
              hint={item.hint}
            />
          ))}
        </div>
      </div>

      <div className="rounded-[10px] border border-line bg-ink-950/50 px-3 py-2.5">
        <p className="label-mono mb-1.5">Verdict</p>
        <p className="text-[12px] leading-relaxed text-fg-muted">{verdict}</p>
      </div>
    </>
  );

  const footer = (
    <div className="space-y-2">
      <Button
        variant="outline"
        size="sm"
        fullWidth
        onClick={() => setChecked([])}
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Clear checklist
      </Button>
      <Button
        variant="primary"
        size="sm"
        fullWidth
        onClick={() => setChecked(CHECKS.map((item) => item.id))}
      >
        <ListChecks className="h-3.5 w-3.5" />
        Check all five
      </Button>
    </div>
  );

  return (
    <StudioLayout
      lesson={lesson}
      controls={controls}
      footer={footer}
      stage={
        <StageFrame
          title="Prompt Pre-Flight"
          meta={`${report.checkedCount}/${CHECKS.length} checks · ${report.total.toLocaleString('en-US')} tok`}
          legend={
            <>
              <LegendDot className="bg-accent-rose" label="risk" />
              <LegendDot className="bg-accent-lime" label="success" />
            </>
          }
        >
          <PreflightStage checked={checked} report={report} />
        </StageFrame>
      }
    />
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${className}`} />
      <span className="num-mono text-[10px] text-fg-faint">{label}</span>
    </span>
  );
}


function PreflightStage({
  checked,
  report,
}: {
  checked: readonly CheckId[];
  report: PreflightReport;
}) {
  const tone = toneFor(report.pct);

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-2">
        {/* Context window */}
        <div className="rounded-[10px] border border-line bg-ink-950/50 px-3.5 py-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Eye className="h-3 w-3 text-fg-faint" />
              <span className="label-mono">Context window</span>
            </div>
            <span className={`num-mono text-[11.5px] font-medium ${tone.text}`}>
              {report.total.toLocaleString('en-US')}
              <span className="text-fg-faint"> / {CONTEXT_LIMIT.toLocaleString('en-US')}</span>
            </span>
          </div>

          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-ink-900 ring-1 ring-inset ring-line">
            <motion.div
              className="h-full bg-accent-lime/80"
              initial={false}
              animate={{ width: `${(report.signal / CONTEXT_LIMIT) * 100}%` }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            />
            <motion.div
              className="absolute inset-y-0 bg-accent-rose/70"
              initial={false}
              animate={{
                left: `${(report.signal / CONTEXT_LIMIT) * 100}%`,
                width: `${(report.noise / CONTEXT_LIMIT) * 100}%`,
              }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            />
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <LegendSwatch className="bg-accent-lime/80" label="signal" value={report.signal} />
            <LegendSwatch className="bg-accent-rose/70" label="guesswork" value={report.noise} />
            <span className="num-mono text-[10px] text-fg-faint">
              base {BASE_CONTEXT.toLocaleString('en-US')}
            </span>
          </div>

          <AnimatePresence>
            {report.bloat ? (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2 overflow-hidden text-[11px] leading-snug text-accent-amber"
              >
                Past {BLOAT_THRESHOLD.toLocaleString('en-US')} tokens the model starts losing earlier
                instructions.
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Prompt comparison */}
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
          <PromptCard kind="vague" lines={VAGUE_PROMPT} footer="no files · no spec · no scope" />
          <PromptCard
            kind="scoped"
            lines={buildScoped(checked)}
            footer={`${checked.length} of ${CHECKS.length} signals attached`}
          />
        </div>

        {/* Outcome meters */}
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
          <OutcomeMeter
            label="Hallucination risk"
            value={report.risk}
            tone="rose"
            caption="falls as you attach evidence"
          />
          <OutcomeMeter
            label="First-try success"
            value={report.success}
            tone="lime"
            caption="rises as you attach evidence"
          />
        </div>
      </div>
    </div>
  );
}

function buildScoped(checked: readonly CheckId[]): string[] {
  const lines = ['Fix the nav active-state bug on mobile.'];
  for (const item of CHECKS) {
    if (checked.includes(item.id)) lines.push(item.snippet);
  }
  if (checked.length === 0) lines.push('(nothing attached yet)');
  return lines;
}

function LegendSwatch({
  className,
  label,
  value,
}: {
  className: string;
  label: string;
  value: number;
}) {
  return (
    <span className="flex items-center gap-1">
      <span className={`h-1.5 w-1.5 rounded-sm ${className}`} />
      <span className="num-mono text-[10px] text-fg-muted">
        {label} {value.toLocaleString('en-US')}
      </span>
    </span>
  );
}

function PromptCard({
  kind,
  lines,
  footer,
}: {
  kind: 'vague' | 'scoped';
  lines: readonly string[];
  footer: string;
}) {
  const vague = kind === 'vague';

  return (
    <div
      className={[
        'flex min-h-[124px] flex-col rounded-[10px] border px-3 py-2.5',
        vague
          ? 'border-accent-rose/25 bg-accent-rose/[0.04]'
          : 'border-accent-lime/25 bg-accent-lime/[0.04]',
      ].join(' ')}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span className="label-mono">{vague ? 'Vague prompt' : 'Your scoped prompt'}</span>
        <span
          className={[
            'flex h-4 w-4 items-center justify-center rounded',
            vague ? 'bg-accent-rose/15 text-accent-rose' : 'bg-accent-lime/15 text-accent-lime',
          ].join(' ')}
        >
          {vague ? (
            <X className="h-2.5 w-2.5" strokeWidth={3} />
          ) : (
            <Check className="h-2.5 w-2.5" strokeWidth={3} />
          )}
        </span>
      </div>

      <div className="flex-1 space-y-1">
        {lines.map((line, index) => (
          <motion.p
            key={`${kind}-${line}-${index}`}
            initial={{ opacity: 0, x: vague ? 0 : -4 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2, delay: index * 0.03 }}
            className={[
              'num-mono text-[10.5px] leading-relaxed',
              index === 0
                ? vague
                  ? 'text-fg-muted'
                  : 'text-fg'
                : vague
                  ? 'text-fg-faint'
                  : 'text-accent-lime/90',
            ].join(' ')}
          >
            {index === 0 ? '' : '→ '}
            {line}
          </motion.p>
        ))}
      </div>

      <p className="mt-2 border-t border-line pt-1.5 num-mono text-[9.5px] text-fg-faint">{footer}</p>
    </div>
  );
}

function OutcomeMeter({
  label,
  value,
  tone,
  caption,
}: {
  label: string;
  value: number;
  tone: 'rose' | 'lime';
  caption: string;
}) {
  const reduced = useReducedMotion();
  const bar = tone === 'rose' ? 'bg-accent-rose' : 'bg-accent-lime';
  const text = tone === 'rose' ? 'text-accent-rose' : 'text-accent-lime';

  return (
    <div className="rounded-[10px] border border-line bg-ink-950/50 px-3 py-2.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="label-mono">{label}</span>
        <span className={`num-mono text-[13px] font-semibold ${text}`}>{value}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-ink-900 ring-1 ring-inset ring-line">
        <motion.div
          className={`h-full rounded-full ${bar}`}
          initial={false}
          animate={{ width: `${value}%` }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 280, damping: 28 }}
        />
      </div>
      <p className="mt-1.5 num-mono text-[9.5px] text-fg-faint">{caption}</p>
    </div>
  );
}
