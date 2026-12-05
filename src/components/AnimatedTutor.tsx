'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  Database,
  FileCode,
  Loader2,
  Pause,
  Play,
  Plug,
  Send,
  Sparkles,
  User,
} from 'lucide-react';

import type { HighlightColor, NodeId, TeachSource, VisualStep } from '@/app/api/teach/route';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/** Auto-advance cadence while playing. */
const STEP_MS = 4000;

const PRESETS = [
  'How does MCP work?',
  'How does the context window work?',
  'How does Git save a broken build?',
] as const;

interface NodeDef {
  id: NodeId;
  label: string;
  /** Mono sublabel. */
  handle: string;
  icon: typeof Bot;
  x: number;
  y: number;
}

/** 760 x 400 canvas, agent at the centre, five satellites around it. */
const VB = { w: 760, h: 400 };
const NODE_W = 150;
const NODE_H = 58;

const NODES: readonly NodeDef[] = [
  { id: 'user', label: 'User', handle: 'prompt', icon: User, x: 305, y: 22 },
  { id: 'spec', label: 'SPEC / Rules', handle: 'CLAUDE.md', icon: FileCode, x: 62, y: 150 },
  { id: 'agent', label: 'AI Agent', handle: 'context', icon: Bot, x: 305, y: 171 },
  { id: 'skills', label: 'Skills', handle: 'procedures', icon: Sparkles, x: 548, y: 150 },
  { id: 'mcp', label: 'MCP / Tools', handle: 'servers', icon: Plug, x: 148, y: 318 },
  { id: 'codebase', label: 'Codebase / Git', handle: 'repo', icon: Database, x: 462, y: 318 },
];

const NODE_MAP: Record<NodeId, NodeDef> = NODES.reduce(
  (acc, node) => ({ ...acc, [node.id]: node }),
  {} as Record<NodeId, NodeDef>,
);

const HEX: Record<HighlightColor, string> = {
  cyan: '#38BDF8',
  lime: '#A3E635',
  amber: '#F59E0B',
  rose: '#F43F5E',
};

const centerOf = (id: NodeId) => ({
  x: NODE_MAP[id].x + NODE_W / 2,
  y: NODE_MAP[id].y + NODE_H / 2,
});

/** Trim an edge so the arrow lands on the node border rather than under it. */
function edgeGeometry(from: NodeId, to: NodeId) {
  const a = centerOf(from);
  const b = centerOf(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  // Half-extent along the direction of travel, approximated as a rounded box.
  const padFrom = Math.min(Math.abs(ux) * (NODE_W / 2) + Math.abs(uy) * (NODE_H / 2), 92);
  const padTo = padFrom;

  return {
    x1: a.x + ux * padFrom,
    y1: a.y + uy * padFrom,
    x2: b.x - ux * padTo,
    y2: b.y - uy * padTo,
    mx: (a.x + b.x) / 2,
    my: (a.y + b.y) / 2,
  };
}


export function AnimatedTutor() {
  const [topic, setTopic] = useState('');
  const [steps, setSteps] = useState<VisualStep[]>([]);
  const [source, setSource] = useState<TeachSource | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const total = steps.length;
  const step = steps[index] ?? null;

  const teach = useCallback(
    async (rawTopic: string) => {
      const query = rawTopic.trim();
      if (!query || loading) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      setPlaying(false);

      try {
        const res = await fetch('/api/teach', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ topic: query }),
          signal: controller.signal,
        });

        if (!res.ok) throw new Error(`Request failed (${res.status})`);

        const data = (await res.json()) as { source: TeachSource; steps: VisualStep[] };
        if (!Array.isArray(data.steps) || data.steps.length === 0) {
          throw new Error('The director returned no steps.');
        }

        setSteps(data.steps);
        setSource(data.source);
        setIndex(0);
        setPlaying(true);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Something went wrong.');
      } finally {
        setLoading(false);
      }
    },
    [loading],
  );

  // 4s auto-advance, stopping on the final step.
  useEffect(() => {
    if (!playing || total === 0) return;
    if (index >= total - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setIndex((i) => Math.min(total - 1, i + 1)), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index, total]);

  // Abort any in-flight request on unmount.
  useEffect(() => () => abortRef.current?.abort(), []);

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(total - 1, next));
    setIndex(clamped);
    if (clamped >= total - 1) setPlaying(false);
  };

  const togglePlay = () => {
    if (total === 0) return;
    // Replaying from the end restarts from the top.
    if (!playing && index >= total - 1) {
      setIndex(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-4">
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <SearchBar
          topic={topic}
          onTopic={setTopic}
          loading={loading}
          onSubmit={() => teach(topic)}
          onPreset={(preset) => {
            setTopic(preset);
            void teach(preset);
          }}
        />

        <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-line bg-ink-900">
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-cyan/60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-cyan" />
                </span>
                <h2 className="truncate text-[13px] font-semibold tracking-tight text-fg">
                  {step ? step.title : 'Animated Stage'}
                </h2>
              </div>
              <p className="num-mono mt-1 text-[11px] text-fg-faint">
                {total === 0
                  ? 'waiting for a question'
                  : `step ${index + 1} of ${total}${source ? ` Â· ${source}` : ''}`}
              </p>
            </div>
            {step ? (
              <span
                className="num-mono shrink-0 rounded px-1.5 py-0.5 text-[9.5px]"
                style={{ background: `${HEX[step.highlightColor]}1f`, color: HEX[step.highlightColor] }}
              >
                {step.highlightColor}
              </span>
            ) : null}
          </div>

          <div className="relative min-h-0 flex-1">
            <div
              aria-hidden
              className="rail-dots pointer-events-none absolute inset-0 opacity-[0.3] [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]"
            />
            <div className="relative h-full w-full">
              <StageCanvas step={step} playing={playing} />
            </div>
          </div>

          <Narration step={step} error={error} loading={loading} />
        </section>

        {total > 0 ? (
          <PlaybackBar
            playing={playing}
            index={index}
            total={total}
            onToggle={togglePlay}
            onPrev={() => goTo(index - 1)}
            onNext={() => goTo(index + 1)}
          />
        ) : null}
      </div>

      <Timeline steps={steps} index={index} onSelect={goTo} source={source} />
    </div>
  );
}

function SearchBar({
  topic,
  onTopic,
  loading,
  onSubmit,
  onPreset,
}: {
  topic: string;
  onTopic: (value: string) => void;
  loading: boolean;
  onSubmit: () => void;
  onPreset: (preset: string) => void;
}) {
  return (
    <div className="shrink-0">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="flex items-center gap-2 rounded-[12px] border border-line bg-ink-900 p-1.5 transition-colors focus-within:border-accent-cyan/50"
      >
        <Sparkles className="ml-2 h-4 w-4 shrink-0 text-accent-cyan" />
        <input
          value={topic}
          onChange={(event) => onTopic(event.target.value)}
          placeholder="Ask anything about how AI builds software…"
          aria-label="Topic to explain"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-fg-faint"
        />
        <button
          type="submit"
          disabled={loading || topic.trim().length === 0}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-accent-cyan px-3 text-[12px] font-semibold text-ink-950 transition-colors hover:bg-accent-cyan/90 disabled:pointer-events-none disabled:opacity-40"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          {loading ? 'Directing' : 'Teach'}
        </button>
      </form>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onPreset(preset)}
            disabled={loading}
            className="rounded-md border border-line bg-ink-950/60 px-2 py-1 text-[11px] text-fg-muted transition-colors hover:border-accent-cyan/40 hover:text-fg disabled:opacity-40"
          >
            {preset}
          </button>
        ))}
      </div>
    </div>
  );
}

function StageCanvas({ step, playing }: { step: VisualStep | null; playing: boolean }) {
  const reduced = useReducedMotion();
  const active = step?.activeNodes ?? [];
  const edge = step?.activeEdge ?? null;
  const color = step ? HEX[step.highlightColor] : '#38BDF8';
  const hasEdge = Boolean(edge);

  const geo = hasEdge ? edgeGeometry(edge!.from, edge!.to) : null;

  return (
    <svg
      viewBox={`0 0 ${VB.w} ${VB.h}`}
      className="h-full w-full"
      role="img"
      aria-label={
        step
          ? `${step.title}. Active nodes: ${active.join(', ')}.`
          : 'Architecture canvas with six nodes awaiting a question'
      }
    >
      <defs>
        <marker
          id="tutor-arrow"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M 0 0 L 8 4 L 0 8 z" fill={color} />
        </marker>
      </defs>

      {/* Faint full mesh so the architecture reads even before a step arrives */}
      {NODES.filter((n) => n.id !== 'agent').map((node) => {
        const g = edgeGeometry(node.id, 'agent');
        return (
          <line
            key={`mesh-${node.id}`}
            x1={g.x1}
            y1={g.y1}
            x2={g.x2}
            y2={g.y2}
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1"
          />
        );
      })}

      {/* The active edge */}
      {geo ? (
        <g>
          <motion.line
            key={`edge-${edge!.from}-${edge!.to}-${step?.stepNumber}`}
            x1={geo.x1}
            y1={geo.y1}
            x2={geo.x2}
            y2={geo.y2}
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            markerEnd="url(#tutor-arrow)"
            initial={reduced ? false : { pathLength: 0, opacity: 0.2 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={reduced ? { duration: 0 } : { duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Moving data packet */}
          {!reduced && playing ? (
            <motion.circle
              r="4.5"
              fill={color}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0], cx: [geo.x1, geo.x2], cy: [geo.y1, geo.y2] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          ) : null}

          {/* Edge label */}
          <g>
            <rect
              x={geo.mx - Math.max(26, edge!.label.length * 3.4)}
              y={geo.my - 9}
              width={Math.max(52, edge!.label.length * 6.8)}
              height={18}
              rx="4"
              fill="#0A0B0E"
              stroke={color}
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <text
              x={geo.mx}
              y={geo.my + 3.5}
              textAnchor="middle"
              fontSize="9"
              fill={color}
              fontFamily="monospace"
            >
              {edge!.label}
            </text>
          </g>
        </g>
      ) : null}

      {NODES.map((node) => (
        <TutorNode key={node.id} node={node} active={active.includes(node.id)} color={color} />
      ))}
    </svg>
  );
}

function TutorNode({ node, active, color }: { node: NodeDef; active: boolean; color: string }) {
  const reduced = useReducedMotion();
  const Icon = node.icon;
  const isAgent = node.id === 'agent';

  return (
    <g opacity={active ? 1 : 0.42}>
      <motion.rect
        x={node.x}
        y={node.y}
        width={NODE_W}
        height={NODE_H}
        rx="10"
        initial={false}
        animate={{
          fill: active ? `${color}14` : '#13151C',
          stroke: active ? color : 'rgba(255,255,255,0.08)',
        }}
        strokeWidth={active ? 1.8 : 1.1}
        transition={reduced ? { duration: 0 } : { duration: 0.3 }}
      />

      {/* Halo on active nodes */}
      {active && !reduced ? (
        <motion.rect
          x={node.x}
          y={node.y}
          width={NODE_W}
          height={NODE_H}
          rx="10"
          fill="none"
          stroke={color}
          strokeWidth="1"
          initial={{ opacity: 0.4 }}
          animate={{ opacity: [0.4, 0, 0.4] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        />
      ) : null}

      <text
        x={node.x + NODE_W / 2}
        y={node.y + (isAgent ? 30 : 26)}
        textAnchor="middle"
        fontSize={isAgent ? 13 : 11.5}
        fontWeight="600"
        fill={active ? '#F3F4F6' : '#9CA3AF'}
      >
        {node.label}
      </text>
      <text
        x={node.x + NODE_W / 2}
        y={node.y + (isAgent ? 46 : 42)}
        textAnchor="middle"
        fontSize="8.5"
        fill={active ? color : '#5B6069'}
        fontFamily="monospace"
      >
        {node.handle}
      </text>

      <circle
        cx={node.x + 12}
        cy={node.y + 12}
        r="3"
        fill={active ? color : 'rgba(255,255,255,0.12)'}
      />
      <foreignObject x={node.x + NODE_W - 26} y={node.y + NODE_H - 24} width="18" height="18">
        <Icon style={{ width: 13, height: 13, color: active ? color : '#4B505A' }} aria-hidden />
      </foreignObject>
    </g>
  );
}

function Narration({
  step,
  error,
  loading,
}: {
  step: VisualStep | null;
  error: string | null;
  loading: boolean;
}) {
  return (
    <div className="shrink-0 border-t border-line bg-ink-950/50 px-5 py-3">
      <AnimatePresence mode="wait">
        {error ? (
          <motion.p
            key="error"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="text-[12.5px] leading-relaxed text-accent-rose"
          >
            {error}
          </motion.p>
        ) : loading ? (
          <motion.p
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="num-mono text-[11.5px] text-fg-faint"
          >
            directing the storyboard…
          </motion.p>
        ) : step ? (
          <motion.div
            key={step.stepNumber}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
          >
            <div className="mb-1 flex items-center gap-2">
              <span
                className="num-mono rounded px-1.5 py-0.5 text-[9.5px]"
                style={{
                  background: `${HEX[step.highlightColor]}1f`,
                  color: HEX[step.highlightColor],
                }}
              >
                step {String(step.stepNumber).padStart(2, '0')}
              </span>
              <span className="label-mono truncate">{step.title}</span>
            </div>
            <p className="text-[12.5px] leading-relaxed text-fg">{step.narration}</p>
          </motion.div>
        ) : (
          <motion.p
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-[12.5px] leading-relaxed text-fg-muted"
          >
            Ask a question above, or pick a preset to watch the architecture animate.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

function PlaybackBar({
  playing,
  index,
  total,
  onToggle,
  onPrev,
  onNext,
}: {
  playing: boolean;
  index: number;
  total: number;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2 rounded-[12px] border border-line bg-ink-900 px-2 py-2">
      <button
        type="button"
        onClick={onPrev}
        disabled={index === 0}
        aria-label="Previous step"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-ink-850 hover:text-fg disabled:pointer-events-none disabled:opacity-35"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? 'Pause' : 'Play'}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent-cyan px-3.5 text-[12.5px] font-semibold text-ink-950 transition-colors hover:bg-accent-cyan/90"
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        {playing ? 'Pause' : 'Play'}
      </button>

      <button
        type="button"
        onClick={onNext}
        disabled={index >= total - 1}
        aria-label="Next step"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-ink-850 hover:text-fg disabled:pointer-events-none disabled:opacity-35"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <div className="ml-1 flex min-w-0 flex-1 items-center gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={[
              'h-1 flex-1 rounded-full transition-colors duration-200',
              i < index ? 'bg-accent-cyan/40' : i === index ? 'bg-accent-cyan' : 'bg-ink-800',
            ].join(' ')}
          />
        ))}
      </div>

      <span className="num-mono shrink-0 pr-1 text-[10.5px] text-fg-faint">
        {index + 1}/{total}
      </span>
    </div>
  );
}

function Timeline({
  steps,
  index,
  onSelect,
  source,
}: {
  steps: VisualStep[];
  index: number;
  onSelect: (i: number) => void;
  source: TeachSource | null;
}) {
  const SOURCE_COPY: Record<TeachSource, string> = {
    gemini: 'gemini',
    ollama: 'local ollama',
    fallback: 'built-in lesson',
  };

  return (
    <aside className="flex min-h-0 flex-col overflow-hidden rounded-[14px] border border-line bg-ink-900">
      <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
        <span className="label-mono">Step timeline</span>
        {source ? (
          <span className="num-mono rounded bg-ink-850 px-1.5 py-0.5 text-[9.5px] text-fg-faint">
            {SOURCE_COPY[source]}
          </span>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {steps.length === 0 ? (
          <p className="px-2 py-6 text-center text-[12px] leading-relaxed text-fg-faint">
            The timeline fills once the director returns a storyboard.
          </p>
        ) : (
          <ol className="space-y-1">
            {steps.map((step, i) => {
              const selected = i === index;
              const done = i < index;
              const color = HEX[step.highlightColor];

              return (
                <li key={`${step.stepNumber}-${step.title}`}>
                  <button
                    type="button"
                    onClick={() => onSelect(i)}
                    aria-current={selected ? 'step' : undefined}
                    className={[
                      'flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors duration-150',
                      selected
                        ? 'border-accent-cyan/40 bg-accent-cyan/[0.07]'
                        : 'border-transparent hover:bg-ink-850',
                    ].join(' ')}
                  >
                    <span
                      className="num-mono mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-[9.5px] font-semibold"
                      style={{
                        background: selected || done ? `${color}22` : 'rgba(255,255,255,0.05)',
                        color: selected || done ? color : '#71767F',
                      }}
                    >
                      {step.stepNumber}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={[
                          'block truncate text-[12px] font-medium leading-tight',
                          selected ? 'text-fg' : done ? 'text-fg-muted' : 'text-fg-muted',
                        ].join(' ')}
                      >
                        {step.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1">
                        <span
                          className="h-1 w-1 shrink-0 rounded-full"
                          style={{ background: color }}
                        />
                        <span className="num-mono truncate text-[9.5px] text-fg-faint">
                          {step.activeNodes.join(' Â· ')}
                        </span>
                      </span>
                    </span>

                    {selected ? (
                      <ArrowRight className="mt-1 h-3 w-3 shrink-0 text-accent-cyan" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </aside>
  );
}
