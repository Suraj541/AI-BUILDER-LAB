'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Coins, Gauge, RotateCcw, Sparkles } from 'lucide-react';

import type { LessonMeta } from '@/lessons/registry';
import { StudioLayout } from '@/components/StudioLayout';
import { StageFrame } from '@/components/ui/StageFrame';
import { Segmented, type SegmentedOption } from '@/components/ui/Segmented';
import { Meter } from '@/components/ui/Meter';
import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type TaskId = 'architecture' | 'coding' | 'boilerplate' | 'debugging' | 'offline';
type PriorityId = 'quality' | 'balanced' | 'speed';
type TierId = 'frontier' | 'balanced' | 'flash' | 'local';

const TASKS: readonly SegmentedOption<TaskId>[] = [
  { value: 'architecture', label: 'Architecture & Planning', hint: 'System design, trade-offs, plans' },
  { value: 'coding', label: 'Daily Feature Coding', hint: 'Implementing real product logic' },
  { value: 'boilerplate', label: 'Boilerplate & Scripts', hint: 'Scaffolds, renames, one-off scripts' },
  { value: 'debugging', label: 'Hard Debugging', hint: 'Nasty regressions and edge cases' },
  { value: 'offline', label: 'Offline / $0 Local', hint: 'Nothing may leave the machine' },
];

const PRIORITIES: readonly SegmentedOption<PriorityId>[] = [
  { value: 'quality', label: 'Quality First', hint: 'Correctness over everything' },
  { value: 'balanced', label: 'Balanced', hint: 'Sensible default' },
  { value: 'speed', label: 'Speed / Low Cost', hint: 'Fastest acceptable answer' },
];

interface Tier {
  id: TierId;
  name: string;
  slot: string;
  models: string[];
  /** 0–100 instrument readings. */
  reasoning: number;
  speed: number;
  /** 0–100 where higher means more expensive. */
  cost: number;
  latency: string;
  price: string;
  why: string;
}

const TIERS: Record<TierId, Tier> = {
  frontier: {
    id: 'frontier',
    name: 'Frontier Reasoning',
    slot: 'Tier A',
    models: ['GPT-5 class', 'Claude Opus class', 'o-series'],
    reasoning: 96,
    speed: 28,
    cost: 92,
    latency: '18–40s',
    price: '$15 / M in',
    why: 'A deep reasoning budget pays for itself when a wrong plan costs hours.',
  },
  balanced: {
    id: 'balanced',
    name: 'Balanced Workhorse',
    slot: 'Tier B',
    models: ['Claude Sonnet class', 'GPT-4.1 class', 'Gemini Pro class'],
    reasoning: 78,
    speed: 66,
    cost: 48,
    latency: '4–8s',
    price: '$3 / M in',
    why: 'The best reasoning-per-dollar for everyday feature work.',
  },
  flash: {
    id: 'flash',
    name: 'Fast / Flash',
    slot: 'Tier C',
    models: ['Gemini Flash class', 'GPT-mini class', 'Haiku class'],
    reasoning: 54,
    speed: 96,
    cost: 16,
    latency: '<1.5s',
    price: '$0.10 / M in',
    why: 'Near-instant output is the whole win when the task is mechanical.',
  },
  local: {
    id: 'local',
    name: 'Local Open-Weight',
    slot: 'Tier D',
    models: ['Llama 70B', 'Qwen 32B', 'DeepSeek local'],
    reasoning: 62,
    speed: 52,
    cost: 4,
    latency: '8–20s',
    price: '$0 / M in',
    why: 'Runs on your own hardware, so token spend is zero and nothing leaves the device.',
  },
};

const TIER_ORDER: readonly TierId[] = ['frontier', 'balanced', 'flash', 'local'];


/**
 * Task → tier fit (0–1) across the three instrument axes.
 * `depth` dominates planning/debugging, `throughput` dominates boilerplate,
 * `privacy` is only satisfiable locally.
 */
const TASK_WEIGHTS: Record<TaskId, { depth: number; throughput: number; privacy: number }> = {
  architecture: { depth: 1, throughput: 0.25, privacy: 0.2 },
  coding: { depth: 0.7, throughput: 0.5, privacy: 0.25 },
  boilerplate: { depth: 0.15, throughput: 1, privacy: 0.3 },
  debugging: { depth: 1, throughput: 0.2, privacy: 0.35 },
  offline: { depth: 0.5, throughput: 0.4, privacy: 1 },
};

/** Priority re-weights the same axes. */
const PRIORITY_WEIGHTS: Record<PriorityId, { depth: number; throughput: number; privacy: number }> = {
  quality: { depth: 1.9, throughput: 0.35, privacy: 0.3 },
  balanced: { depth: 1, throughput: 1, privacy: 0.5 },
  speed: { depth: 0.35, throughput: 1.9, privacy: 0.45 },
};

const TIER_AXES: Record<TierId, { depth: number; throughput: number; privacy: number }> = {
  frontier: { depth: 1, throughput: 0.3, privacy: 0.15 },
  balanced: { depth: 0.82, throughput: 0.68, privacy: 0.2 },
  flash: { depth: 0.55, throughput: 1, privacy: 0.2 },
  local: { depth: 0.64, throughput: 0.55, privacy: 1 },
};

interface Route {
  tier: Tier;
  score: number;
  rationale: string;
  /** Second place, for the "runner-up" note. */
  runnerUp: Tier;
  /** True when a hard constraint left only one legal tier. */
  constrained: boolean;
}

/**
 * Hard constraints come before scoring.
 * Offline work can never leave the machine, and planning/debugging are never
 * worth handing to the cheapest tier — those are rules, not preferences.
 */
const ALLOWED_TIERS: Record<TaskId, readonly TierId[]> = {
  architecture: ['frontier', 'balanced'],
  coding: ['frontier', 'balanced', 'flash', 'local'],
  boilerplate: ['frontier', 'balanced', 'flash', 'local'],
  debugging: ['frontier', 'balanced'],
  offline: ['local'],
};

function scoreTier(tierId: TierId, task: TaskId, priority: PriorityId): number {
  const taskW = TASK_WEIGHTS[task];
  const priW = PRIORITY_WEIGHTS[priority];
  const axes = TIER_AXES[tierId];

  const weights = {
    depth: taskW.depth * priW.depth,
    throughput: taskW.throughput * priW.throughput,
    privacy: taskW.privacy * priW.privacy,
  };
  const total = weights.depth + weights.throughput + weights.privacy;

  return (
    (axes.depth * weights.depth + axes.throughput * weights.throughput + axes.privacy * weights.privacy) /
    total
  );
}

/** Short, task-specific reason — always one sentence. */
const RATIONALE: Record<TaskId, Record<PriorityId, string>> = {
  architecture: {
    quality: 'Planning errors are the most expensive kind, so this buys maximum reasoning depth.',
    balanced: 'Enough reasoning to catch design flaws without paying frontier latency on every turn.',
    speed: 'You asked for speed, so it drafts the plan fast and you review the gaps yourself.',
  },
  coding: {
    quality: 'Real feature logic touches many files, so deeper reasoning reduces broken diffs.',
    balanced: 'The everyday sweet spot: strong code quality at a fraction of frontier cost.',
    speed: 'Fast enough to keep momentum on small, well-specified edits.',
  },
  boilerplate: {
    quality: 'Mechanical output rarely benefits from extra reasoning, but you asked for maximum care.',
    balanced: 'Correct scaffolds at a low price per call — the classic bulk-work choice.',
    speed: 'Scaffolding is pattern-matching, so the fastest tier wins outright.',
  },
  debugging: {
    quality: 'Nasty regressions need the longest chain of thought you can buy.',
    balanced: 'Handles most stack traces well; escalate to frontier if it stalls twice.',
    speed: 'Quick triage only — accept that the root cause may be missed.',
  },
  offline: {
    quality: 'Nothing leaves the machine, so quality is capped by what your hardware can run.',
    balanced: 'A solid local model keeps you private and free with acceptable depth.',
    speed: 'A small local model is the only way to stay both offline and quick.',
  },
};

function resolveRoute(task: TaskId, priority: PriorityId): Route {
  const allowed = ALLOWED_TIERS[task];
  const blocked = TIER_ORDER.filter((id) => !allowed.includes(id));

  const ranked = allowed
    .map((id) => ({ id, score: scoreTier(id, task, priority) }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  const second = ranked[1];

  // Tie the score to the gate: a single-option task is a constraint, not a match.
  const score = ranked.length === 1 ? 1 : best.score;

  return {
    tier: TIERS[best.id],
    score,
    rationale: RATIONALE[task][priority],
    runnerUp: second ? TIERS[second.id] : TIERS[blocked[0]],
    constrained: ranked.length === 1,
  };
}


const TASK_LABEL: Record<TaskId, string> = {
  architecture: 'Architecture & Planning',
  coding: 'Daily Feature Coding',
  boilerplate: 'Boilerplate & Scripts',
  debugging: 'Hard Debugging',
  offline: 'Offline / $0 Local',
};

const PRIORITY_LABEL: Record<PriorityId, string> = {
  quality: 'Quality First',
  balanced: 'Balanced',
  speed: 'Speed / Low Cost',
};

export default function ModelRouter({ lesson }: { lesson: LessonMeta }) {
  const [task, setTask] = useState<TaskId>('coding');
  const [priority, setPriority] = useState<PriorityId>('balanced');

  const route = useMemo(() => resolveRoute(task, priority), [task, priority]);

  const controls = (
    <>
      <Segmented label="Task type" options={TASKS} value={task} onChange={setTask} />
      <Segmented label="Priority" options={PRIORITIES} value={priority} onChange={setPriority} />

      <div className="rounded-[10px] border border-line bg-ink-950/60 p-3">
        <p className="label-mono mb-2">Task signature</p>
        <div className="space-y-1.5">
          <SignatureRow label="Reasoning needed" value={TASK_WEIGHTS[task].depth} tone="cyan" />
          <SignatureRow label="Throughput needed" value={TASK_WEIGHTS[task].throughput} tone="lime" />
          <SignatureRow label="Privacy needed" value={TASK_WEIGHTS[task].privacy} tone="amber" />
        </div>
      </div>
    </>
  );

  const footer = (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-fg-muted">
        Change the task or priority and watch the packet re-route.
      </p>
      <Button
        variant="outline"
        size="sm"
        fullWidth
        onClick={() => {
          setTask('coding');
          setPriority('balanced');
        }}
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset to defaults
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
          title="Model Router"
          meta={`${TASK_LABEL[task]} · ${PRIORITY_LABEL[priority]}`}
          legend={
            <>
              <LegendItem tone="text-accent-cyan" label="route" />
              <LegendItem tone="text-accent-rose" label="blocked" />
              <LegendItem tone="text-fg-faint" label="idle" />
            </>
          }
        >
          <RouterStage task={task} priority={priority} route={route} />
        </StageFrame>
      }
    />
  );
}

function SignatureRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'cyan' | 'lime' | 'amber';
}) {
  const width = Math.round(value * 100);
  const bar = { cyan: 'bg-accent-cyan', lime: 'bg-accent-lime', amber: 'bg-accent-amber' }[tone];
  const text = { cyan: 'text-accent-cyan', lime: 'text-accent-lime', amber: 'text-accent-amber' }[tone];

  return (
    <div className="flex items-center gap-2">
      <span className="w-[112px] shrink-0 text-[11px] text-fg-muted">{label}</span>
      <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-ink-850">
        <motion.span
          className={`absolute inset-y-0 left-0 rounded-full ${bar}`}
          initial={false}
          animate={{ width: `${width}%` }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        />
      </span>
      <span className={`num-mono w-7 shrink-0 text-right text-[10px] ${text}`}>{width}</span>
    </div>
  );
}

function LegendItem({ tone, label }: { tone: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-1.5 w-1.5 rounded-full bg-current ${tone}`} />
      <span className="num-mono text-[10px] text-fg-faint">{label}</span>
    </span>
  );
}


/** SVG viewBox geometry — 760 x 420, two columns. */
const VB = { w: 760, h: 420 };
const TASK_NODE = { x: 24, y: 168, w: 150, h: 84 };
const ROUTER_NODE = { x: 214, y: 184, w: 74, h: 52 };
const TIER_X = 352;
const TIER_W = 384;
const TIER_H = 74;
const TIER_GAP = 14;
const TIER_Y0 = 34;

function tierY(index: number) {
  return TIER_Y0 + index * (TIER_H + TIER_GAP);
}

/** Column-anchored bezier so every edge leaves and enters horizontally. */
function edgePath(fromX: number, fromY: number, toX: number, toY: number) {
  const mid = fromX + (toX - fromX) * 0.48;
  return `M ${fromX} ${fromY} C ${mid} ${fromY}, ${mid} ${toY}, ${toX} ${toY}`;
}

function taskShort(task: TaskId): string {
  const map: Record<TaskId, string> = {
    architecture: 'Architecture',
    coding: 'Feature coding',
    boilerplate: 'Boilerplate',
    debugging: 'Hard debugging',
    offline: 'Offline local',
  };
  return map[task];
}

function RouterStage({
  task,
  priority,
  route,
}: {
  task: TaskId;
  priority: PriorityId;
  route: ReturnType<typeof resolveRoute>;
}) {
  const reduced = useReducedMotion();
  const activeIndex = TIER_ORDER.indexOf(route.tier.id);
  const activeY = tierY(activeIndex) + TIER_H / 2;

  const fromX = TASK_NODE.x + TASK_NODE.w;
  const fromY = TASK_NODE.y + TASK_NODE.h / 2;
  const routerIn = { x: ROUTER_NODE.x, y: ROUTER_NODE.y + ROUTER_NODE.h / 2 };
  const routerOut = { x: ROUTER_NODE.x + ROUTER_NODE.w, y: routerIn.y };

  const inEdge = edgePath(fromX, fromY, routerIn.x, routerIn.y);
  const activeEdge = edgePath(routerOut.x, routerOut.y, TIER_X, activeY);
  const routeKey = `${route.tier.id}-${task}-${priority}`;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 px-4 pt-4">
        <svg
          viewBox={`0 0 ${VB.w} ${VB.h}`}
          className="h-full w-full"
          role="img"
          aria-label={`Routing ${TASK_LABEL[task]} on ${PRIORITY_LABEL[priority]} priority to ${route.tier.name}`}
        >
          <defs>
            <marker id="arrow-active" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="#38BDF8" />
            </marker>
            <marker id="arrow-idle" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="rgba(255,255,255,0.2)" />
            </marker>
          </defs>

          {/* Idle tier edges */}
          {TIER_ORDER.map((id, index) => {
            const y = tierY(index) + TIER_H / 2;
            return (
              <path
                key={`idle-${id}`}
                d={edgePath(routerOut.x, routerOut.y, TIER_X - 8, y)}
                fill="none"
                stroke="rgba(255,255,255,0.10)"
                strokeWidth="1"
                markerEnd="url(#arrow-idle)"
              />
            );
          })}

          {/* Active tier edge, drawn on each change */}
          <motion.path
            key={`active-${routeKey}`}
            d={activeEdge}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.75"
            strokeLinecap="round"
            markerEnd="url(#arrow-active)"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={reduced ? { duration: 0 } : { duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Inbound edge: task → router */}
          <path d={inEdge} fill="none" stroke="rgba(56,189,248,0.45)" strokeWidth="1.5" />

          {/* Travelling packet along the active edge */}
          {!reduced ? (
            <motion.circle
              key={`packet-${routeKey}`}
              r="3.5"
              fill="#38BDF8"
              initial={{ offsetDistance: '0%', opacity: 0 }}
              animate={{ offsetDistance: '100%', opacity: [0, 1, 1, 0] }}
              transition={{ duration: 1.1, ease: 'easeInOut', times: [0, 0.12, 0.85, 1] }}
              style={{ offsetPath: `path("${activeEdge}")` }}
            />
          ) : null}

          <TaskNode task={task} priority={priority} score={route.score} />
          <RouterNode />
          <TierNodes route={route} reduced={reduced} />
        </svg>
      </div>

      <RoutingReadout route={route} />
    </div>
  );
}

function TaskNode({ task, priority, score }: { task: TaskId; priority: PriorityId; score: number }) {
  return (
    <g>
      <rect
        x={TASK_NODE.x}
        y={TASK_NODE.y}
        width={TASK_NODE.w}
        height={TASK_NODE.h}
        rx="9"
        fill="#13151C"
        stroke="rgba(56,189,248,0.40)"
      />
      <text x={TASK_NODE.x + 12} y={TASK_NODE.y + 21} fontSize="8.5" fill="#71767F" fontFamily="monospace" letterSpacing="1.2">
        TASK
      </text>
      <text x={TASK_NODE.x + 12} y={TASK_NODE.y + 41} fontSize="12" fill="#F3F4F6" fontWeight="600">
        {taskShort(task)}
      </text>
      <text x={TASK_NODE.x + 12} y={TASK_NODE.y + 58} fontSize="10" fill="#9CA3AF">
        {PRIORITY_LABEL[priority]}
      </text>
      <text x={TASK_NODE.x + 12} y={TASK_NODE.y + 73} fontSize="9" fill="#38BDF8" fontFamily="monospace">
        {score >= 0.999 ? 'hard constraint' : `${Math.round(score * 100)}% fit`}
      </text>
    </g>
  );
}

function RouterNode() {
  return (
    <g>
      <rect
        x={ROUTER_NODE.x}
        y={ROUTER_NODE.y}
        width={ROUTER_NODE.w}
        height={ROUTER_NODE.h}
        rx="8"
        fill="#1A1D27"
        stroke="rgba(255,255,255,0.16)"
      />
      <text
        x={ROUTER_NODE.x + ROUTER_NODE.w / 2}
        y={ROUTER_NODE.y + 21}
        textAnchor="middle"
        fontSize="8"
        fill="#9CA3AF"
        fontFamily="monospace"
        letterSpacing="1"
      >
        ROUTER
      </text>
      <circle cx={ROUTER_NODE.x + ROUTER_NODE.w / 2} cy={ROUTER_NODE.y + 35} r="4" fill="#38BDF8" />
    </g>
  );
}

function MiniBar({
  x,
  y,
  w,
  value,
  color,
  reduced,
}: {
  x: number;
  y: number;
  w: number;
  value: number;
  color: string;
  reduced: boolean;
}) {
  return (
    <>
      <rect x={x} y={y} width={w} height="3" rx="1.5" fill="rgba(255,255,255,0.10)" />
      <motion.rect
        x={x}
        y={y}
        height="3"
        rx="1.5"
        fill={color}
        initial={false}
        animate={{ width: (w * value) / 100 }}
        transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
      />
    </>
  );
}

function TierNodes({
  route,
  reduced,
}: {
  route: ReturnType<typeof resolveRoute>;
  reduced: boolean;
}) {
  return (
    <>
      {TIER_ORDER.map((id, index) => {
        const tier = TIERS[id];
        const y = tierY(index);
        const isActive = id === route.tier.id;
        const isBlocked = route.constrained && !isActive;

        return (
          <g key={id} opacity={isActive ? 1 : isBlocked ? 0.18 : 0.4}>
            <motion.rect
              x={TIER_X}
              y={y}
              width={TIER_W}
              height={TIER_H}
              rx="9"
              initial={false}
              animate={{
                fill: isActive ? 'rgba(56,189,248,0.075)' : '#13151C',
                stroke: isActive ? 'rgba(56,189,248,0.55)' : 'rgba(255,255,255,0.08)',
              }}
              strokeWidth={isActive ? 1.6 : 1}
              transition={reduced ? { duration: 0 } : { duration: 0.3 }}
            />

            <text x={TIER_X + 16} y={y + 21} fontSize="8.5" fill="#71767F" fontFamily="monospace" letterSpacing="1.1">
              {tier.slot}
            </text>
            <text
              x={TIER_X + 16}
              y={y + 41}
              fontSize="13"
              fontWeight="600"
              fill={isActive ? '#F3F4F6' : '#9CA3AF'}
            >
              {tier.name}
            </text>

            <MiniBar x={TIER_X + 16} y={y + 52} w={128} value={tier.reasoning} color="#38BDF8" reduced={reduced} />
            <MiniBar x={TIER_X + 16} y={y + 61} w={128} value={tier.speed} color="#A3E635" reduced={reduced} />
            <MiniBar x={TIER_X + 16} y={y + 70} w={128} value={tier.cost} color="#F59E0B" reduced={reduced} />

            <text x={TIER_X + 160} y={y + 26} fontSize="9" fill="#71767F" fontFamily="monospace">
              depth {tier.reasoning}
            </text>
            <text x={TIER_X + 160} y={y + 40} fontSize="9" fill="#71767F" fontFamily="monospace">
              speed {tier.speed}
            </text>
            <text x={TIER_X + 160} y={y + 54} fontSize="9" fill="#71767F" fontFamily="monospace">
              cost {tier.cost}
            </text>

            <text
              x={TIER_X + TIER_W - 16}
              y={y + 26}
              textAnchor="end"
              fontSize="10"
              fill={isActive ? '#38BDF8' : '#71767F'}
              fontFamily="monospace"
            >
              {tier.latency}
            </text>
            <text
              x={TIER_X + TIER_W - 16}
              y={y + 40}
              textAnchor="end"
              fontSize="10"
              fill={isActive ? '#F59E0B' : '#71767F'}
              fontFamily="monospace"
            >
              {tier.price}
            </text>

            {isActive ? (
              <g>
                <rect
                  x={TIER_X + TIER_W - 62}
                  y={y + TIER_H - 23}
                  width="46"
                  height="14"
                  rx="3"
                  fill="rgba(56,189,248,0.16)"
                  stroke="rgba(56,189,248,0.45)"
                />
                <text
                  x={TIER_X + TIER_W - 39}
                  y={y + TIER_H - 13}
                  textAnchor="middle"
                  fontSize="7.5"
                  fill="#38BDF8"
                  fontFamily="monospace"
                  letterSpacing="0.8"
                >
                  WINNER
                </text>
              </g>
            ) : isBlocked ? (
              <g>
                <rect
                  x={TIER_X + TIER_W - 66}
                  y={y + TIER_H - 23}
                  width="50"
                  height="14"
                  rx="3"
                  fill="rgba(244,63,94,0.10)"
                  stroke="rgba(244,63,94,0.35)"
                />
                <text
                  x={TIER_X + TIER_W - 41}
                  y={y + TIER_H - 13}
                  textAnchor="middle"
                  fontSize="7.5"
                  fill="#F43F5E"
                  fontFamily="monospace"
                  letterSpacing="0.8"
                >
                  BLOCKED
                </text>
              </g>
            ) : null}
          </g>
        );
      })}
    </>
  );
}


function RoutingReadout({ route }: { route: ReturnType<typeof resolveRoute> }) {
  const tier = route.tier;

  return (
    <div className="shrink-0 border-t border-line bg-ink-950/40 px-5 py-3.5">
      <div className="grid gap-4 sm:grid-cols-[1.05fr_1fr]">
        {/* Live instruments */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Gauge className="h-3 w-3 text-fg-faint" />
            <span className="label-mono">Live tier profile</span>
          </div>
          <Meter label="Reasoning depth" value={tier.reasoning} tone="cyan" readout={`${tier.reasoning}/100`} size="sm" />
          <Meter label="Speed" value={tier.speed} tone="lime" readout={`${tier.speed}/100`} size="sm" />
          <Meter label="Token cost" value={tier.cost} tone="amber" readout={`$${tier.price.replace('$', '')}`} size="sm" />
        </div>

        {/* Rationale + badges */}
        <div className="flex flex-col justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-accent-cyan" />
              <span className="label-mono">Why this wins</span>
            </div>
            <motion.p
              key={route.rationale}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="mt-1.5 text-[12.5px] leading-relaxed text-fg"
            >
              {route.rationale}
            </motion.p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center gap-1.5">
              <Coins className="h-3 w-3 text-fg-faint" />
              <span className="label-mono">Example models</span>
              <span className="num-mono ml-auto text-[10px] text-fg-faint">
                {route.constrained ? 'only legal tier' : `runner-up · ${route.runnerUp.name}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tier.models.map((model) => (
                <span
                  key={model}
                  className="num-mono rounded border border-accent-cyan/25 bg-accent-cyan/[0.07] px-1.5 py-0.5 text-[10.5px] leading-4 text-accent-cyan"
                >
                  {model}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

