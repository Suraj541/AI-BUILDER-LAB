'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, FileText, Lock, Plug, RotateCcw, Sparkles } from 'lucide-react';

import type { LessonMeta } from '@/lessons/registry';
import { StudioLayout } from '@/components/StudioLayout';
import { StageFrame } from '@/components/ui/StageFrame';
import { Toggle } from '@/components/ui/Toggle';
import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type LayerId = 'rules' | 'skills' | 'hooks' | 'mcp';

interface Layer {
  id: LayerId;
  /** Node title on the diagram. */
  name: string;
  /** Mono filename or technical handle. */
  handle: string;
  icon: typeof FileText;
  /** How the layer enters the context window. */
  load: 'always-on' | 'on-demand' | 'zero' | 'schema';
  /** Tokens added to the window while the layer is active. */
  tokens: number;
  /** One short line. */
  role: string;
}

const LAYERS: Record<LayerId, Layer> = {
  rules: {
    id: 'rules',
    name: 'CLAUDE.md',
    handle: 'CLAUDE.md',
    icon: FileText,
    load: 'always-on',
    tokens: 820,
    role: 'Permanent project facts the agent must never re-learn.',
  },
  skills: {
    id: 'skills',
    name: 'Skills',
    handle: '.claude/skills/*.md',
    icon: Sparkles,
    load: 'on-demand',
    tokens: 1640,
    role: 'A saved procedure that loads only when the task matches it.',
  },
  hooks: {
    id: 'hooks',
    name: 'Hooks / Guardrails',
    handle: 'settings.json -> hooks',
    icon: Lock,
    load: 'zero',
    tokens: 0,
    role: 'Deterministic code that runs before or after a tool call.',
  },
  mcp: {
    id: 'mcp',
    name: 'MCP Servers',
    handle: 'mcp.json -> servers',
    icon: Plug,
    load: 'schema',
    tokens: 2780,
    role: 'Live tools the agent can call, plus their schema in context.',
  },
};

const LAYER_ORDER: readonly LayerId[] = ['rules', 'skills', 'hooks', 'mcp'];

/** Every conversation already carries this much system framing. */
const BASE_TOKENS = 1150;
/** Meter denominator. */
const BUDGET_TOKENS = 8000;

interface Scenario {
  id: string;
  label: string;
  layer: LayerId;
  why: string;
}

const SCENARIOS: readonly Scenario[] = [
  {
    id: 'css',
    label: 'Agent keeps using the wrong CSS framework',
    layer: 'rules',
    why: 'A repeated mistake is a missing rule, so write it once in CLAUDE.md and it applies to every turn.',
  },
  {
    id: 'deploy',
    label: 'Follow my multi-step deploy playbook',
    layer: 'skills',
    why: 'A repeatable multi-step procedure belongs in a Skill that loads only when you invoke it.',
  },
  {
    id: 'env',
    label: 'Block agent from reading .env files',
    layer: 'hooks',
    why: 'A hard prohibition must be enforced by code, not by asking the model politely.',
  },
  {
    id: 'console',
    label: 'Check live browser console errors',
    layer: 'mcp',
    why: 'The agent cannot see your browser without a tool, so an MCP server supplies the capability.',
  },
];


interface ContextReport {
  total: number;
  pct: number;
  /** Tokens contributed by each active layer. */
  breakdown: { layer: Layer; tokens: number }[];
  /** Plain-language verdict. */
  verdict: 'lean' | 'healthy' | 'heavy';
}

function measure(active: readonly LayerId[]): ContextReport {
  const breakdown = active.map((id) => ({ layer: LAYERS[id], tokens: LAYERS[id].tokens }));

  const total = breakdown.reduce((sum, entry) => sum + entry.tokens, BASE_TOKENS);
  const pct = Math.min(100, Math.round((total / BUDGET_TOKENS) * 100));
  const verdict: ContextReport['verdict'] = pct > 72 ? 'heavy' : pct > 45 ? 'healthy' : 'lean';

  return { total, pct, breakdown, verdict };
}

const LOAD_LABEL: Record<Layer['load'], string> = {
  'always-on': 'always on',
  'on-demand': 'on demand',
  zero: '0 tokens',
  schema: 'schema',
};


const DEFAULT_ACTIVE: readonly LayerId[] = ['rules'];

export default function AgentBrain({ lesson }: { lesson: LessonMeta }) {
  const [active, setActive] = useState<LayerId[]>([...DEFAULT_ACTIVE]);
  const [scenario, setScenario] = useState<string | null>(null);

  const report = useMemo(() => measure(active), [active]);

  const toggleLayer = (id: LayerId) => {
    setScenario(null);
    setActive((current) =>
      current.includes(id) ? current.filter((layer) => layer !== id) : [...current, id],
    );
  };

  const runScenario = (next: Scenario) => {
    setScenario(next.id);
    // A scenario demonstrates one layer in isolation.
    setActive([next.layer]);
  };

  const activeScenario = SCENARIOS.find((entry) => entry.id === scenario) ?? null;

  const why = activeScenario
    ? activeScenario.why
    : report.breakdown.length === 0
      ? 'Nothing is loaded, so the agent is working from your prompt alone.'
      : 'Each layer you enable buys a specific guarantee at a specific token price.';

  const controls = (
    <>
      <div>
        <p className="label-mono mb-2">Real-world scenarios</p>
        <div className="space-y-1.5">
          {SCENARIOS.map((entry) => {
            const selected = scenario === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => runScenario(entry)}
                aria-pressed={selected}
                className={[
                  'flex w-full items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-left transition-colors duration-150',
                  selected
                    ? 'border-accent-amber/45 bg-accent-amber/[0.07]'
                    : 'border-line bg-ink-900/60 hover:border-line-strong hover:bg-ink-900',
                ].join(' ')}
              >
                <span
                  className={[
                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                    selected ? 'border-accent-amber/60 bg-accent-amber/20' : 'border-line-strong',
                  ].join(' ')}
                >
                  {selected ? <span className="h-1.5 w-1.5 rounded-sm bg-accent-amber" /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-medium leading-snug text-fg">
                    {entry.label}
                  </span>
                  <span className="num-mono mt-1 block text-[10px] text-fg-faint">
                    {LAYERS[entry.layer].name}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="label-mono mb-2">Manual layer control</p>
        <div className="space-y-1.5">
          {LAYER_ORDER.map((id) => {
            const layer = LAYERS[id];
            return (
              <Toggle
                key={id}
                checked={active.includes(id)}
                onChange={() => toggleLayer(id)}
                label={layer.name}
                hint={layer.role}
                token={`${layer.handle} Â· ${LOAD_LABEL[layer.load]}`}
              />
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-[10px] border border-line bg-ink-950/60 px-3 py-2">
        <Bot className="h-3.5 w-3.5 shrink-0 text-fg-faint" />
        <span className="num-mono text-[10.5px] text-fg-muted">
          {active.length === 0
            ? 'no layers active'
            : active.map((id) => LAYERS[id].name).join(' + ')}
        </span>
      </div>
    </>
  );

  const footer = (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-fg-muted">
        Rules correct behaviour, Skills teach procedures, Hooks enforce limits, MCP adds reach.
      </p>
      <Button
        variant="outline"
        size="sm"
        fullWidth
        onClick={() => {
          setActive([...DEFAULT_ACTIVE]);
          setScenario(null);
        }}
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset layers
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
          title="Agent Context Layers"
          meta={`${active.length} active Â· ${report.total.toLocaleString('en-US')} tokens`}
          legend={
            <>
              <LegendDot className="bg-accent-amber" label="active" />
              <LegendDot className="bg-ink-800" label="off" />
            </>
          }
        >
          <BrainStage
            active={active}
            report={report}
            scenario={activeScenario}
            why={why}
            onToggle={toggleLayer}
          />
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

/** 760 x 400 canvas: agent hub in the middle, four layers on four edges. */
const VB = { w: 760, h: 400 };
const HUB = { x: 300, y: 160, w: 160, h: 80 };
const NODE_W = 236;
const NODE_H = 66;

interface LayerSlot {
  id: LayerId;
  x: number;
  y: number;
}

/** Top-left, top-right, bottom-left, bottom-right. */
const SLOTS: readonly LayerSlot[] = [
  { id: 'rules', x: 20, y: 26 },
  { id: 'skills', x: 504, y: 26 },
  { id: 'hooks', x: 20, y: 308 },
  { id: 'mcp', x: 504, y: 308 },
];

function slotCenter(slot: LayerSlot) {
  return { x: slot.x + NODE_W / 2, y: slot.y + NODE_H / 2 };
}

function hubAnchor(slot: LayerSlot) {
  const centerX = HUB.x + HUB.w / 2;
  const centerY = HUB.y + HUB.h / 2;
  const point = slotCenter(slot);

  const x = point.x < centerX ? HUB.x : HUB.x + HUB.w;
  const y = point.y < centerY ? HUB.y + 20 : HUB.y + HUB.h - 20;
  return { x, y };
}

function edgePath(fromX: number, fromY: number, toX: number, toY: number) {
  const midX = fromX + (toX - fromX) * 0.5;
  return `M ${fromX} ${fromY} C ${midX} ${fromY}, ${midX} ${toY}, ${toX} ${toY}`;
}

function BrainStage({
  active,
  report,
  scenario,
  why,
  onToggle,
}: {
  active: readonly LayerId[];
  report: ContextReport;
  scenario: Scenario | null;
  why: string;
  onToggle: (id: LayerId) => void;
}) {
  const reduced = useReducedMotion();
  const focused = scenario?.layer ?? null;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 px-4 pt-3">
        <svg
          viewBox={`0 0 ${VB.w} ${VB.h}`}
          className="h-full w-full"
          role="img"
          aria-label="Agent surrounded by four context layers: CLAUDE.md, Skills, Hooks and MCP servers"
        >
          {/* Edges first, so nodes sit on top */}
          {SLOTS.map((slot) => {
            const on = active.includes(slot.id);
            const isFocused = focused === slot.id;
            const anchor = hubAnchor(slot);
            const center = slotCenter(slot);
            const d = edgePath(anchor.x, anchor.y, center.x, center.y);

            return (
              <g key={`edge-${slot.id}`}>
                <path d={d} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1.25" />
                {on ? (
                  <motion.path
                    key={`live-${slot.id}-${String(isFocused)}`}
                    d={d}
                    fill="none"
                    stroke={isFocused ? '#F59E0B' : 'rgba(56,189,248,0.55)'}
                    strokeWidth={isFocused ? 2 : 1.5}
                    strokeLinecap="round"
                    strokeDasharray={isFocused ? '5 5' : undefined}
                    initial={reduced ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={reduced ? { duration: 0 } : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  />
                ) : null}
                {on && isFocused && !reduced ? (
                  <motion.circle
                    r="3.2"
                    fill="#F59E0B"
                    initial={{ opacity: 0, offsetDistance: '0%' }}
                    animate={{ opacity: [0, 1, 1, 0], offsetDistance: '100%' }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                    style={{ offsetPath: `path("${d}")`, offsetRotate: '0deg' }}
                  />
                ) : null}
              </g>
            );
          })}

          {/* Agent hub */}
          <g>
            <motion.rect
              x={HUB.x}
              y={HUB.y}
              width={HUB.w}
              height={HUB.h}
              rx="12"
              initial={false}
              animate={{
                stroke: focused ? 'rgba(245,158,11,0.6)' : 'rgba(56,189,248,0.45)',
              }}
              fill="#1A1D27"
              strokeWidth="1.6"
              transition={reduced ? { duration: 0 } : { duration: 0.3 }}
            />
            <text x={HUB.x + HUB.w / 2} y={HUB.y + 26} textAnchor="middle" fontSize="9" fill="#71767F" fontFamily="monospace" letterSpacing="1.3">
              AI AGENT
            </text>
            <text x={HUB.x + HUB.w / 2} y={HUB.y + 48} textAnchor="middle" fontSize="16" fill="#F3F4F6" fontWeight="700">
              {active.length}
              <tspan fontSize="11" fill="#9CA3AF" fontWeight="500">
                {' '}layers
              </tspan>
            </text>
            <text x={HUB.x + HUB.w / 2} y={HUB.y + 65} textAnchor="middle" fontSize="9.5" fill="#38BDF8" fontFamily="monospace">
              {report.total.toLocaleString('en-US')} tok
            </text>
            {!reduced ? (
              <motion.rect
                x={HUB.x}
                y={HUB.y}
                width={HUB.w}
                height={HUB.h}
                rx="12"
                fill="none"
                stroke={focused ? '#F59E0B' : '#38BDF8'}
                strokeWidth="1"
                initial={{ opacity: 0.5 }}
                animate={{ opacity: [0.45, 0, 0.45], scale: [1, 1.06, 1] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                style={{ transformOrigin: `${HUB.x + HUB.w / 2}px ${HUB.y + HUB.h / 2}px` }}
              />
            ) : null}
          </g>

          {SLOTS.map((slot) => (
            <LayerNode
              key={slot.id}
              slot={slot}
              active={active.includes(slot.id)}
              focused={focused === slot.id}
              onSelect={() => onToggle(slot.id)}
            />
          ))}
        </svg>
      </div>

      <BrainReadout report={report} why={why} />
    </div>
  );
}

function LayerNode({
  slot,
  active,
  focused,
  onSelect,
}: {
  slot: LayerSlot;
  active: boolean;
  focused: boolean;
  onSelect: () => void;
}) {
  const reduced = useReducedMotion();
  const layer = LAYERS[slot.id];

  return (
    <g
      opacity={active ? 1 : 0.45}
      role="button"
      tabIndex={0}
      aria-pressed={active}
      aria-label={`${layer.name}, ${active ? 'active' : 'inactive'}, ${layer.tokens} tokens`}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect();
        }
      }}
      className="cursor-pointer outline-none focus-visible:opacity-100"
    >
      <motion.rect
        x={slot.x}
        y={slot.y}
        width={NODE_W}
        height={NODE_H}
        rx="9"
        initial={false}
        animate={{
          fill: active ? 'rgba(56,189,248,0.06)' : '#13151C',
          stroke: focused ? 'rgba(245,158,11,0.65)' : active ? 'rgba(56,189,248,0.45)' : 'rgba(255,255,255,0.08)',
        }}
        strokeWidth={focused ? 1.8 : 1.2}
        transition={reduced ? { duration: 0 } : { duration: 0.3 }}
      />

      <text x={slot.x + 14} y={slot.y + 21} fontSize="8.5" fill="#71767F" fontFamily="monospace" letterSpacing="1.1">
        {LOAD_LABEL[layer.load].toUpperCase()}
      </text>
      <text x={slot.x + 14} y={slot.y + 41} fontSize="12.5" fill={active ? '#F3F4F6' : '#9CA3AF'} fontWeight="600">
        {layer.name}
      </text>
      <text x={slot.x + 14} y={slot.y + 56} fontSize="9" fill="#71767F" fontFamily="monospace">
        {layer.handle}
      </text>

      <text
        x={slot.x + NODE_W - 14}
        y={slot.y + 21}
        textAnchor="end"
        fontSize="9.5"
        fill={layer.tokens === 0 ? '#A3E635' : active ? '#F59E0B' : '#71767F'}
        fontFamily="monospace"
      >
        {layer.tokens === 0 ? '0 tok' : `+${layer.tokens.toLocaleString('en-US')}`}
      </text>

      {active ? (
        <circle cx={slot.x + NODE_W - 16} cy={slot.y + NODE_H - 15} r="3" fill={focused ? '#F59E0B' : '#38BDF8'} />
      ) : null}
    </g>
  );
}

function BrainReadout({ report, why }: { report: ContextReport; why: string }) {
  const reduced = useReducedMotion();
  const tone =
    report.verdict === 'heavy'
      ? { bar: 'bg-accent-rose', text: 'text-accent-rose', label: 'heavy' }
      : report.verdict === 'healthy'
        ? { bar: 'bg-accent-amber', text: 'text-accent-amber', label: 'healthy' }
        : { bar: 'bg-accent-lime', text: 'text-accent-lime', label: 'lean' };

  return (
    <div className="shrink-0 border-t border-line bg-ink-950/40 px-5 py-3.5">
      <div className="grid gap-4 sm:grid-cols-[1fr_1.05fr]">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="label-mono">Context token cost</span>
            <span className={`num-mono text-[12px] font-medium ${tone.text}`}>
              {report.total.toLocaleString('en-US')} / {BUDGET_TOKENS.toLocaleString('en-US')}
            </span>
          </div>

          <div className="relative h-2 w-full overflow-hidden rounded-full bg-ink-950 ring-1 ring-inset ring-line">
            <motion.div
              className={`h-full rounded-full ${tone.bar}`}
              initial={false}
              animate={{ width: `${report.pct}%` }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between">
            <span className="num-mono text-[10px] text-fg-faint">{report.pct}% of budget</span>
            <span className={`num-mono text-[10px] ${tone.text}`}>{tone.label}</span>
          </div>

          <div className="mt-2 space-y-1">
            {report.breakdown.length === 0 ? (
              <p className="num-mono text-[10px] text-fg-faint">base prompt only Â· {BASE_TOKENS} tok</p>
            ) : (
              report.breakdown.map((entry) => (
                <div key={entry.layer.id} className="flex items-center justify-between gap-2">
                  <span className="num-mono truncate text-[10px] text-fg-muted">{entry.layer.name}</span>
                  <span className="num-mono shrink-0 text-[10px] text-fg-faint">
                    {entry.tokens === 0 ? '0 tok Â· harness' : `+${entry.tokens.toLocaleString('en-US')} tok`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col justify-center">
          <div className="mb-1 flex items-center gap-1.5">
            <Sparkles className="h-3 w-3 text-accent-amber" />
            <span className="label-mono">Why this layer?</span>
          </div>
          <motion.p
            key={why}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="text-[12.5px] leading-relaxed text-fg"
          >
            {why}
          </motion.p>
        </div>
      </div>
    </div>
  );
}
