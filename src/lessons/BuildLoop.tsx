'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bug, RotateCcw, SkipBack, SkipForward, Terminal, Undo2 } from 'lucide-react';

import type { LessonMeta } from '@/lessons/registry';
import { StudioLayout } from '@/components/StudioLayout';
import { StageFrame } from '@/components/ui/StageFrame';
import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type Phase = 'idle' | 'detect' | 'revert' | 'retrace';

interface LoopStep {
  /** 1-based stage number. */
  n: number;
  name: string;
  /** Short imperative subtitle drawn under the node title. */
  sub: string;
  /** One or two short sentences, never more. */
  why: string;
  command: string;
  output: readonly string[];
  /** Terminal line tone. */
  tone: 'cyan' | 'lime' | 'amber' | 'rose';
}

const STEPS: readonly LoopStep[] = [
  {
    n: 1,
    name: 'Plan Mode',
    sub: 'read-only',
    why: 'Read the repo before writing. Planning first stops the agent from guessing at architecture.',
    command: 'plan mode: on',
    output: ['> reading 14 files, no writes', '> mapped: app/, components/, lib/'],
    tone: 'cyan',
  },
  {
    n: 2,
    name: 'Review SPEC',
    sub: 'lock scope',
    why: 'Agree on exactly one feature and its acceptance criteria. Ambiguity here becomes rework later.',
    command: 'cat SPEC.md',
    output: ['## Feature 3 - nav active state', 'accept: matches route, keyboard visible'],
    tone: 'cyan',
  },
  {
    n: 3,
    name: 'Build 1 Feature',
    sub: 'scoped edit',
    why: 'One feature per turn keeps the diff small enough to review line by line.',
    command: 'git diff --stat',
    output: [' components/Nav.tsx | 24 ++++++++++--------', ' 1 file changed, 14 insertions(+)'],
    tone: 'cyan',
  },
  {
    n: 4,
    name: 'Test / Lint',
    sub: 'verify',
    why: 'Never trust an AI edit you have not compiled. This is the gate that catches silent breakage.',
    command: 'npm run build',
    output: ['✓ Compiled successfully', '✓ Linting and checking validity of types', '✓ 10/10 static pages'],
    tone: 'lime',
  },
  {
    n: 5,
    name: 'Git Commit',
    sub: 'checkpoint',
    why: 'A green build deserves a commit. That commit is your undo button for the next attempt.',
    command: 'git commit -m "feat(nav): active state"',
    output: ['[main 4f21ab9] feat(nav): active state', ' 1 file changed, 14 insertions(+)'],
    tone: 'lime',
  },
  {
    n: 6,
    name: 'Fresh Chat',
    sub: 'clear context',
    why: 'Stale context carries stale assumptions. Start the next feature with a clean window.',
    command: '/clear',
    output: ['> context window reset: 34,120 -> 0 tokens', '> ready for feature 4'],
    tone: 'cyan',
  },
];

/** The four beats of the recovery branch, shown in the terminal strip. */
const RECOVERY: Record<Exclude<Phase, 'idle'>, { label: string; command: string; lines: readonly string[] }> = {
  detect: {
    label: 'Detect',
    command: 'npm run build',
    lines: [
      'src/components/Nav.tsx:18:24 - error TS2345:',
      "  Argument of type 'string' is not assignable to parameter of type 'NavState'.",
      'npm ERR! Lifecycle script `build` failed with error:',
    ],
  },
  revert: {
    label: 'Discard',
    command: 'git checkout -- .',
    lines: ['> reverted 1 file to last green commit', '> working tree clean at 4f21ab9'],
  },
  retrace: {
    label: 'Re-prompt',
    command: 'claude "see trace above; fix only line 18"',
    lines: ['> pasting exact stack trace', '> scope locked to 1 file, 1 line region'],
  },
};

const PHASE_SEQUENCE: readonly Exclude<Phase, 'idle'>[] = ['detect', 'revert', 'retrace'];


/** 760 x 354 canvas. Top row runs 1 -> 2 -> 3, bottom row returns 4 -> 5 -> 6. */
const VB = { w: 760, h: 354 };
const NODE_W = 196;
const NODE_H = 74;
const TOP_Y = 30;
const BOT_Y = 206;
const X = [26, 282, 538];

interface Slot {
  n: number;
  x: number;
  y: number;
}

const SLOTS: readonly Slot[] = [
  { n: 1, x: X[0], y: TOP_Y },
  { n: 2, x: X[1], y: TOP_Y },
  { n: 3, x: X[2], y: TOP_Y },
  { n: 4, x: X[2], y: BOT_Y },
  { n: 5, x: X[1], y: BOT_Y },
  { n: 6, x: X[0], y: BOT_Y },
];

function slotFor(n: number): Slot {
  const found = SLOTS.find((s) => s.n === n);
  if (!found) throw new Error(`no slot for step ${n}`);
  return found;
}

const cx = (s: Slot) => s.x + NODE_W / 2;

/** Top-row nodes connect along their bottom edge; bottom-row along their top edge. */
function link(from: Slot, to: Slot): string {
  const ax = cx(from);
  const bx = cx(to);

  if (from.y === to.y) {
    const y = from.y === TOP_Y ? from.y + NODE_H : from.y;
    return `M ${ax} ${y} L ${bx} ${y}`;
  }

  // Vertical turn from step 3 down to step 4.
  const sx = from.x + NODE_W;
  return `M ${sx} ${from.y + NODE_H / 2} L ${sx} ${to.y + NODE_H / 2}`;
}

const STEP_LINKS: readonly string[] = SLOTS.slice(0, 5).map((slot, i) => link(slot, SLOTS[i + 1]));

/**
 * Wrap edge: step 6 loops back to step 1 for the next feature.
 * Routed up the left margin — steps 1 and 6 share column 0 — so the space
 * beneath the bottom row stays free for the bug-recovery branch.
 */
const WRAP_LINK = (() => {
  const six = slotFor(6);
  const one = slotFor(1);
  const y6 = six.y + NODE_H / 2;
  const y1 = one.y + NODE_H / 2;
  const gutter = 11;
  return `M ${six.x} ${y6} L ${gutter} ${y6} L ${gutter} ${y1} L ${one.x} ${y1}`;
})();

/** The edge that delivers work into step n. */
function inboundEdge(n: number): string {
  if (n === 1) return WRAP_LINK;
  return STEP_LINKS[n - 2];
}
export default function BuildLoop({ lesson }: { lesson: LessonMeta }) {
  const [step, setStep] = useState(1);
  const [phase, setPhase] = useState<Phase>('idle');

  const bugActive = phase !== 'idle';

  const advance = () => {
    setPhase('idle');
    setStep((s) => Math.min(STEPS.length, s + 1));
  };

  const back = () => {
    setPhase('idle');
    setStep((s) => Math.max(1, s - 1));
  };

  const reset = () => {
    setStep(1);
    setPhase('idle');
  };

  const injectBug = () => {
    if (bugActive) {
      // Step the recovery branch forward, then loop back to step 3.
      const index = PHASE_SEQUENCE.indexOf(phase as Exclude<Phase, 'idle'>);
      if (index >= PHASE_SEQUENCE.length - 1) {
        setPhase('idle');
        setStep(3);
      } else {
        setPhase(PHASE_SEQUENCE[index + 1]);
      }
      return;
    }
    setStep(4);
    setPhase('detect');
  };

  const current = STEPS[step - 1];
  const canInject = step === 4;

  /** Terminal contents: the live step, or the recovery beat. */
  const terminal = useMemo(() => {
    if (phase !== 'idle') {
      const beat = RECOVERY[phase];
      return { command: beat.command, lines: beat.lines, tone: 'rose' as const, label: beat.label };
    }
    return {
      command: current.command,
      lines: current.output,
      tone: current.tone,
      label: `step ${current.n}`,
    };
  }, [phase, current]);

  const explanation =
    phase === 'idle'
      ? current.why
      : phase === 'detect'
        ? 'The build failed. Copy the exact error text — never paraphrase it.'
        : phase === 'revert'
          ? 'Reset to the last green commit. A broken tree cannot be reasoned about.'
          : 'Now re-prompt with the real trace. Same feature, much tighter scope.';

  const controls = (
    <>
      <div>
        <p className="label-mono mb-2">Step through the loop</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" onClick={back} disabled={step === 1 && !bugActive}>
            <SkipBack className="h-3.5 w-3.5" />
            Previous
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={advance}
            disabled={step === STEPS.length && !bugActive}
          >
            Next
            <SkipForward className="h-3.5 w-3.5" />
          </Button>
        </div>
        <Button variant="ghost" size="sm" fullWidth className="mt-2" onClick={reset}>
          <RotateCcw className="h-3.5 w-3.5" />
          Reset loop
        </Button>
      </div>

      <FailurePanel
        canInject={canInject}
        bugActive={bugActive}
        phase={phase}
        onInject={injectBug}
      />

      <div
        className={[
          'rounded-[10px] border px-3 py-2.5 transition-colors duration-200',
          bugActive ? 'border-accent-rose/30 bg-accent-rose/[0.05]' : 'border-line bg-ink-950/50',
        ].join(' ')}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="label-mono">
            {bugActive ? 'Recovery' : `Step ${current.n} Â· ${current.name}`}
          </span>
          {bugActive ? (
            <span className="num-mono text-[10px] text-accent-rose">broken build</span>
          ) : null}
        </div>
        <motion.p
          key={explanation}
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="text-[12px] leading-relaxed text-fg-muted"
        >
          {explanation}
        </motion.p>
        <div className="mt-2 flex items-start gap-1.5 rounded-md bg-ink-950/80 px-2 py-1.5">
          <Terminal className="mt-0.5 h-3 w-3 shrink-0 text-fg-faint" />
          <code className="num-mono break-all text-[10.5px] leading-relaxed text-accent-cyan">
            {terminal.command}
          </code>
        </div>
      </div>
    </>
  );

  return (
    <StudioLayout
      lesson={lesson}
      controls={controls}
      stage={
        <StageFrame
          title="Build-Verify-Commit"
          meta={
            bugActive
              ? `recovery Â· ${RECOVERY[phase as Exclude<Phase, 'idle'>].label.toLowerCase()}`
              : `step ${step} of ${STEPS.length}`
          }
          legend={
            <>
              <LegendDot className="bg-accent-cyan" label="active" />
              <LegendDot className="bg-accent-lime" label="done" />
              <LegendDot className="bg-accent-rose" label="broken" />
            </>
          }
        >
          <LoopStage step={step} phase={phase} terminal={terminal} />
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

function FailurePanel({
  canInject,
  bugActive,
  phase,
  onInject,
}: {
  canInject: boolean;
  bugActive: boolean;
  phase: Phase;
  onInject: () => void;
}) {
  const index = bugActive ? PHASE_SEQUENCE.indexOf(phase as Exclude<Phase, 'idle'>) : -1;
  const isLast = index >= PHASE_SEQUENCE.length - 1;

  const label = bugActive ? (isLast ? 'Return to step 3' : 'Next recovery step') : 'Inject Bug';

  const hint = bugActive
    ? PHASE_SEQUENCE[index] === 'detect'
      ? 'copy the trace'
      : PHASE_SEQUENCE[index] === 'revert'
        ? 'git checkout'
        : 're-scope the prompt'
    : canInject
      ? 'break the build at step 4'
      : 'unlocks at step 4';

  return (
    <div>
      <p className="label-mono mb-2">Failure simulation</p>
      <button
        type="button"
        onClick={onInject}
        disabled={!canInject && !bugActive}
        aria-pressed={bugActive}
        className={[
          'flex w-full items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-left transition-colors duration-150',
          !canInject && !bugActive
            ? 'cursor-not-allowed border-line bg-ink-900/40 opacity-45'
            : bugActive
              ? 'border-accent-rose/60 bg-accent-rose/[0.12] hover:bg-accent-rose/[0.18]'
              : 'border-accent-rose/40 bg-accent-rose/[0.06] hover:border-accent-rose/60 hover:bg-accent-rose/[0.11]',
        ].join(' ')}
      >
        {bugActive ? (
          <Undo2 className="h-4 w-4 shrink-0 text-accent-rose" />
        ) : (
          <Bug className="h-4 w-4 shrink-0 text-accent-rose" />
        )}
        <span className="min-w-0">
          <span className="block text-[13px] font-medium leading-tight text-fg">{label}</span>
          <span className="num-mono mt-1 block text-[10.5px] text-fg-faint">{hint}</span>
        </span>
      </button>

      <AnimatePresence>
        {bugActive ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 flex items-center gap-2">
              {PHASE_SEQUENCE.map((p, i) => {
                const done = i < index;
                const active = i === index;
                return (
                  <div key={p} className="flex flex-1 items-center gap-1">
                    <span
                      className={[
                        'h-1 flex-1 rounded-full transition-colors duration-200',
                        active ? 'bg-accent-rose' : done ? 'bg-accent-rose/40' : 'bg-ink-800',
                      ].join(' ')}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-1 flex items-center justify-between">
              {PHASE_SEQUENCE.map((p, i) => (
                <span
                  key={p}
                  className={[
                    'num-mono text-[9.5px] transition-colors duration-200',
                    i === index ? 'text-accent-rose' : i < index ? 'text-fg-muted' : 'text-fg-faint',
                  ].join(' ')}
                >
                  {RECOVERY[p].label.toLowerCase()}
                </span>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

interface TerminalView {
  command: string;
  lines: readonly string[];
  tone: string;
  label: string;
}

function LoopStage({
  step,
  phase,
  terminal,
}: {
  step: number;
  phase: Phase;
  terminal: TerminalView;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 px-4 pt-3">
        <MachineCanvas step={step} phase={phase} />
      </div>
      <TerminalStrip terminal={terminal} phase={phase} />
    </div>
  );
}

function MachineCanvas({ step, phase }: { step: number; phase: Phase }) {
  const reduced = useReducedMotion();
  const broken = phase !== 'idle';
  const recoveryIndex = broken ? PHASE_SEQUENCE.indexOf(phase as Exclude<Phase, 'idle'>) : -1;

  /** Node visual state. Step 4 goes rose while a bug is live. */
  const stateOf = (n: number): 'done' | 'active' | 'broken' | 'idle' => {
    if (broken && n === 4) return recoveryIndex === 0 ? 'broken' : 'active';
    if (n === step) return 'active';
    if (n < step) return 'done';
    return 'idle';
  };

  const accentOf = (state: ReturnType<typeof stateOf>) =>
    state === 'broken'
      ? '#F43F5E'
      : state === 'active'
        ? '#38BDF8'
        : state === 'done'
          ? '#A3E635'
          : 'rgba(255,255,255,0.10)';

  return (
    <svg
      viewBox={`0 0 ${VB.w} ${VB.h}`}
      className="h-full w-full"
      role="img"
      aria-label="Six-step build loop: plan mode, review spec, build one feature, test and lint, git commit, fresh chat"
    >
      <defs>
        <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M 0 0 L 8 4 L 0 8 z" fill="rgba(255,255,255,0.22)" />
        </marker>
      </defs>

      {/* Base circuit */}
      {STEP_LINKS.map((d, i) => {
        const travelled = step > i + 1;
        return (
          <path
            key={`base-${i}`}
            d={d}
            fill="none"
            stroke={travelled ? 'rgba(163,230,53,0.30)' : 'rgba(255,255,255,0.08)'}
            strokeWidth="1.5"
            markerEnd="url(#arrow)"
          />
        );
      })}
      <path
        d={WRAP_LINK}
        fill="none"
        stroke={step === 6 ? 'rgba(163,230,53,0.30)' : 'rgba(255,255,255,0.06)'}
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />

      {/* Live pulse travelling into the active step */}
      {!broken && step > 1 && !reduced ? (
        <PulseOnPath key={`pulse-${step}`} d={inboundEdge(step)} />
      ) : null}

      {/* Recovery branch: step 4 -> 3, drawn to the right of the circuit */}
      {broken ? <RecoveryPath three={slotFor(3)} four={slotFor(4)} index={recoveryIndex} /> : null}

      {SLOTS.map((slot) => (
        <StepNode key={slot.n} slot={slot} state={stateOf(slot.n)} accent={accentOf(stateOf(slot.n))} step={STEPS[slot.n - 1]} />
      ))}
    </svg>
  );
}

function PulseOnPath({ d }: { d: string }) {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <motion.circle
      r="4"
      fill="#38BDF8"
      initial={{ opacity: 0, offsetDistance: '0%' }}
      animate={{ opacity: [0, 1, 1, 0], offsetDistance: '100%' }}
      transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
      style={{ offsetPath: `path("${d}")`, offsetRotate: '0deg' }}
    />
  );
}

function RecoveryPath({ three, four, index }: { three: Slot; four: Slot; index: number }) {
  const reduced = useReducedMotion();

  // Branch downward from step 4, sweep left beneath the bottom row,
  // then rise into step 3's lower edge. Stays inside the viewBox.
  const startX = four.x + NODE_W / 2;
  const startY = four.y + NODE_H;
  const endX = three.x + NODE_W / 2;
  const endY = three.y + NODE_H;

  const d = `M ${startX} ${startY} C ${startX - 40} ${VB.h - 22}, ${endX + 40} ${VB.h - 22}, ${endX} ${endY}`;

  return (
    <g>
      <path d={d} fill="none" stroke="rgba(244,63,94,0.20)" strokeWidth="6" strokeLinecap="round" />
      <motion.path
        d={d}
        fill="none"
        stroke="#F43F5E"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="5 5"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={reduced ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      />
      {!reduced ? (
        <motion.circle
          r="3.4"
          fill="#F43F5E"
          initial={{ opacity: 0, offsetDistance: '0%' }}
          animate={{ opacity: [0, 1, 1, 0], offsetDistance: '100%' }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
          style={{ offsetPath: `path("${d}")`, offsetRotate: '0deg' }}
        />
      ) : null}

      <text
        x={VB.w / 2}
        y={VB.h - 8}
        textAnchor="middle"
        fontSize="9"
        fill="#F43F5E"
        fontFamily="monospace"
        letterSpacing="0.8"
      >
        {index === 0 ? 'REVERT -> RE-PROMPT' : index === 1 ? 'RE-PROMPT -> BACK TO 3' : 'BACK TO STEP 3'}
      </text>
    </g>
  );
}
function StepNode({
  slot,
  state,
  accent,
  step,
}: {
  slot: Slot;
  state: 'done' | 'active' | 'broken' | 'idle';
  accent: string;
  step: LoopStep;
}) {
  const reduced = useReducedMotion();
  const lit = state !== 'idle';

  return (
    <g opacity={lit ? 1 : 0.55}>
      <motion.rect
        x={slot.x}
        y={slot.y}
        width={NODE_W}
        height={NODE_H}
        rx="10"
        initial={false}
        animate={{
          fill: lit ? `${accent}14` : '#13151C',
          stroke: accent,
        }}
        strokeWidth={state === 'active' || state === 'broken' ? 1.8 : 1.1}
        transition={reduced ? { duration: 0 } : { duration: 0.3 }}
      />

      {/* Step index badge */}
      <circle cx={slot.x + 18} cy={slot.y + 20} r="8" fill={lit ? `${accent}26` : 'rgba(255,255,255,0.05)'} />
      <text
        x={slot.x + 18}
        y={slot.y + 23.5}
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="700"
        fill={lit ? accent : '#71767F'}
        fontFamily="monospace"
      >
        {slot.n}
      </text>

      <text x={slot.x + 34} y={slot.y + 24} fontSize="12" fontWeight="600" fill={lit ? '#F3F4F6' : '#9CA3AF'}>
        {step.name}
      </text>
      <text x={slot.x + 14} y={slot.y + 44} fontSize="9" fill="#71767F" fontFamily="monospace">
        {step.sub}
      </text>

      {/* Mono command hint on the node itself */}
      <text
        x={slot.x + 14}
        y={slot.y + 61}
        fontSize="8.5"
        fill={lit ? accent : '#5B6069'}
        fontFamily="monospace"
      >
        {truncate(step.command, 30)}
      </text>

      {state === 'done' ? (
        <circle cx={slot.x + NODE_W - 15} cy={slot.y + NODE_H - 15} r="3.2" fill="#A3E635" />
      ) : null}

      {state === 'broken' && !reduced ? (
        <motion.circle
          cx={slot.x + NODE_W - 15}
          cy={slot.y + NODE_H - 15}
          r="3.2"
          fill="#F43F5E"
          animate={{ opacity: [1, 0.25, 1] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        />
      ) : null}

      {state === 'broken' && reduced ? (
        <circle cx={slot.x + NODE_W - 15} cy={slot.y + NODE_H - 15} r="3.2" fill="#F43F5E" />
      ) : null}
    </g>
  );
}

function truncate(value: string, max: number) {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

function TerminalStrip({ terminal, phase }: { terminal: TerminalView; phase: Phase }) {
  const broken = phase !== 'idle';

  return (
    <div className="shrink-0 border-t border-line bg-ink-950/60 px-4 py-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Terminal className={['h-3 w-3', broken ? 'text-accent-rose' : 'text-fg-faint'].join(' ')} />
          <span className="label-mono">{broken ? 'Failure output' : 'Terminal'}</span>
        </div>
        <span
          className={[
            'num-mono rounded px-1.5 py-0.5 text-[9px]',
            broken
              ? 'bg-accent-rose/15 text-accent-rose'
              : 'bg-ink-850 text-fg-faint',
          ].join(' ')}
        >
          {terminal.label}
        </span>
      </div>

      <div
        className={[
          'rounded-md border px-2.5 py-2 transition-colors duration-200',
          broken ? 'border-accent-rose/25 bg-accent-rose/[0.04]' : 'border-line bg-ink-950/80',
        ].join(' ')}
      >
        <div className="flex items-start gap-1.5">
          <span className="num-mono shrink-0 text-[10px] text-fg-faint">$</span>
          <code
            className={[
              'num-mono break-all text-[10.5px] leading-relaxed',
              broken ? 'text-accent-rose' : 'text-accent-cyan',
            ].join(' ')}
          >
            {terminal.command}
          </code>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={terminal.lines.join('|')}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.18 }}
            className="mt-1.5 space-y-0.5"
          >
            {terminal.lines.map((line, i) => (
              <p
                key={`${i}-${line}`}
                className={[
                  'num-mono text-[10px] leading-relaxed',
                  broken
                    ? i === 0
                      ? 'text-accent-rose'
                      : 'text-accent-rose/70'
                    : i === 0 && terminal.tone === 'lime'
                      ? 'text-accent-lime'
                      : 'text-fg-muted',
                ].join(' ')}
              >
                {line}
              </p>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
