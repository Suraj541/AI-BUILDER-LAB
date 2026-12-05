'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Lock, MonitorPlay, RotateCcw, Terminal } from 'lucide-react';

import type { LessonMeta } from '@/lessons/registry';
import { StudioLayout } from '@/components/StudioLayout';
import { StageFrame } from '@/components/ui/StageFrame';
import { Segmented, type SegmentedOption } from '@/components/ui/Segmented';
import { Toggle } from '@/components/ui/Toggle';
import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type ProjectId = 'web-app' | 'cli' | 'ui' | 'workflow';
type ToolId = 'vscode-cline' | 'cursor' | 'claude-code' | 'v0' | 'n8n';

const PROJECTS: readonly SegmentedOption<ProjectId>[] = [
  { value: 'web-app', label: 'Full-Stack Web App', hint: 'Auth, database, real deploy' },
  { value: 'cli', label: 'CLI / Utility Tool', hint: 'Terminal-first, single purpose' },
  { value: 'ui', label: 'UI Prototype', hint: 'Fast visual exploration' },
  { value: 'workflow', label: 'Automated Workflow', hint: 'Triggers, APIs, no UI' },
];

interface Tool {
  id: ToolId;
  name: string;
  kind: string;
  /** Three system requirements this tool needs to shine. */
  needs: 'editor' | 'agent' | 'visual';
  paid: boolean;
  stack: string[];
  why: string;
  command: string;
  /** Command line shown in the copyable block. */
  commandLabel: string;
}

const TOOLS: Record<ToolId, Tool> = {
  'vscode-cline': {
    id: 'vscode-cline',
    name: 'VS Code + Cline',
    kind: 'Editor + agent extension',
    needs: 'editor',
    paid: false,
    stack: ['Next.js', 'Tailwind', 'SQLite', 'Vercel'],
    why: 'You keep a real editor and terminal, so the agent works inside your actual project.',
    command: 'npx create-next-app@latest my-app --ts --tailwind --app',
    commandLabel: 'scaffold',
  },
  cursor: {
    id: 'cursor',
    name: 'Cursor',
    kind: 'AI-native editor',
    needs: 'editor',
    paid: true,
    stack: ['Next.js', 'TypeScript', 'Postgres', 'Tailwind'],
    why: 'Multi-file edits land in one reviewable diff, which suits larger web surfaces.',
    command: 'cursor .',
    commandLabel: 'open',
  },
  'claude-code': {
    id: 'claude-code',
    name: 'Claude Code / OpenCode',
    kind: 'Terminal agent',
    needs: 'agent',
    paid: false,
    stack: ['Node.js', 'TypeScript', 'commander', 'vitest'],
    why: 'A terminal-native agent is the natural fit when the deliverable is a command.',
    command: 'npm init -y && npm i commander && npx tsc --init',
    commandLabel: 'scaffold',
  },
  v0: {
    id: 'v0',
    name: 'v0',
    kind: 'Generative UI',
    needs: 'visual',
    paid: true,
    stack: ['React', 'Tailwind', 'shadcn/ui'],
    why: 'Prompt-to-UI gets a clickable screen in front of you in minutes, not hours.',
    command: 'npx shadcn@latest init',
    commandLabel: 'after export',
  },
  n8n: {
    id: 'n8n',
    name: 'n8n',
    kind: 'Visual automation',
    needs: 'visual',
    paid: false,
    stack: ['n8n self-hosted', 'Webhooks', 'HTTP nodes', 'Postgres'],
    why: 'A canvas of triggers and HTTP nodes beats writing glue code for an automation.',
    command: 'npx n8n',
    commandLabel: 'run local',
  },
};


interface Constraints {
  freeLocal: boolean;
  visualPreview: boolean;
}

interface Recommendation {
  tool: Tool;
  /** Tools displaced by a constraint, with a short reason. */
  displaced: { tool: Tool; reason: string }[];
  reason: string;
}

/** Base preference per project type. */
const BASE_PICK: Record<ProjectId, ToolId> = {
  'web-app': 'vscode-cline',
  cli: 'claude-code',
  ui: 'v0',
  workflow: 'n8n',
};

/**
 * Constraints genuinely change the answer:
 * - "free / local only" removes paid editors and cloud generators
 * - "need live preview" favours tools that render as you type
 */
function recommend(project: ProjectId, constraints: Constraints): Recommendation {
  const displaced: { tool: Tool; reason: string }[] = [];
  let pickId = BASE_PICK[project];

  // A paid tool cannot satisfy a strict zero-cost, local-only requirement.
  if (constraints.freeLocal && TOOLS[pickId].paid) {
    const fallback: Record<ProjectId, ToolId> = {
      'web-app': 'vscode-cline',
      cli: 'claude-code',
      ui: 'vscode-cline',
      workflow: 'n8n',
    };
    displaced.push({ tool: TOOLS[pickId], reason: 'not free / not local' });
    pickId = fallback[project];
  }

  // A prototype that must be seen live is better served by a preview-first tool.
  if (constraints.visualPreview && project === 'ui' && pickId !== 'v0') {
    // Only note this if v0 was not already dismissed by the cost constraint.
    if (!displaced.some((entry) => entry.tool.id === 'v0')) {
      displaced.push({ tool: TOOLS.v0, reason: 'needs cloud credits' });
    }
  }

  const tool = TOOLS[pickId];

  const reason = (() => {
    if (constraints.freeLocal && constraints.visualPreview) {
      return `${tool.why} It runs offline and previews locally.`;
    }
    if (constraints.freeLocal) {
      return `${tool.why} Nothing here needs a paid account.`;
    }
    if (constraints.visualPreview) {
      return `${tool.why} Live preview is built into the loop.`;
    }
    return tool.why;
  })();

  return { tool, displaced, reason };
}

const PROJECT_LABEL: Record<ProjectId, string> = {
  'web-app': 'Full-Stack Web App',
  cli: 'CLI / Utility Tool',
  ui: 'UI Prototype',
  workflow: 'Automated Workflow',
};


export default function StackPicker({ lesson }: { lesson: LessonMeta }) {
  const [project, setProject] = useState<ProjectId>('web-app');
  const [freeLocal, setFreeLocal] = useState(false);
  const [visualPreview, setVisualPreview] = useState(true);

  const recommendation = useMemo(
    () => recommend(project, { freeLocal, visualPreview }),
    [project, freeLocal, visualPreview],
  );

  const controls = (
    <>
      <Segmented label="Project type" options={PROJECTS} value={project} onChange={setProject} />

      <div>
        <p className="label-mono mb-2">Constraints</p>
        <div className="space-y-1.5">
          <Toggle
            checked={freeLocal}
            onChange={setFreeLocal}
            label="100% Free / Local Only"
            hint="No paid accounts, no cloud calls"
          />
          <Toggle
            checked={visualPreview}
            onChange={setVisualPreview}
            label="Need Live Visual Preview"
            hint="See the result as you build"
          />
        </div>
      </div>

      <div className="rounded-[10px] border border-line bg-ink-950/60 p-3">
        <p className="label-mono mb-2">Selected</p>
        <p className="num-mono text-[12px] text-fg">{PROJECT_LABEL[project]}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge active={freeLocal} icon={<Lock className="h-2.5 w-2.5" />} label="local" />
          <Badge active={visualPreview} icon={<MonitorPlay className="h-2.5 w-2.5" />} label="preview" />
        </div>
      </div>
    </>
  );

  const footer = (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-fg-muted">
        Toggle a constraint and watch which tool survives.
      </p>
      <Button
        variant="outline"
        size="sm"
        fullWidth
        onClick={() => {
          setProject('web-app');
          setFreeLocal(false);
          setVisualPreview(true);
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
          title="Stack Selector"
          meta={`${PROJECT_LABEL[project]} · ${recommendation.tool.name}`}
          legend={
            <>
              <LegendDot className="bg-accent-lime" label="active" />
              <LegendDot className="bg-ink-800" label="dimmed" />
            </>
          }
        >
          <StackStage project={project} recommendation={recommendation} />
        </StageFrame>
      }
    />
  );
}

function Badge({ active, icon, label }: { active: boolean; icon: React.ReactNode; label: string }) {
  return (
    <span
      className={[
        'num-mono inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] leading-4',
        active
          ? 'border-accent-cyan/30 bg-accent-cyan/[0.08] text-accent-cyan'
          : 'border-line bg-ink-900 text-fg-faint',
      ].join(' ')}
    >
      {icon}
      {label}
    </span>
  );
}

function CopyCommand({ command, label }: { command: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-[10px] border border-line bg-ink-950 px-3 py-2">
      <Terminal className="h-3.5 w-3.5 shrink-0 text-fg-faint" />
      <span className="num-mono min-w-0 flex-1 truncate text-[11.5px] text-fg">{command}</span>
      <span className="num-mono hidden shrink-0 text-[9.5px] uppercase tracking-wider text-fg-faint sm:inline">
        {label}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label} command`}
        className={[
          'flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors',
          copied
            ? 'border-accent-lime/40 bg-accent-lime/10 text-accent-lime'
            : 'border-line text-fg-muted hover:border-line-strong hover:text-fg',
        ].join(' ')}
      >
        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      </button>
    </div>
  );
}


/** 760 x 340 canvas: three columns of nodes joined by a single active path. */
const COL_X = [16, 268, 520] as const;
const NODE_W = 224;

function edgeBetween(fromX: number, fromY: number, toX: number, toY: number) {
  const mid = fromX + (toX - fromX) * 0.5;
  return `M ${fromX} ${fromY} C ${mid} ${fromY}, ${mid} ${toY}, ${toX} ${toY}`;
}

function Edge({ d, reduced, delay }: { d: string; reduced: boolean; delay: number }) {
  return (
    <motion.path
      d={d}
      fill="none"
      stroke="#A3E635"
      strokeWidth="1.6"
      strokeLinecap="round"
      markerEnd="url(#sp-arrow)"
      initial={reduced ? false : { pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={reduced ? { duration: 0 } : { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
    />
  );
}

const TOOL_LIST = Object.values(TOOLS);


function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${className}`} />
      <span className="num-mono text-[10px] text-fg-faint">{label}</span>
    </span>
  );
}

function StackStage({
  project,
  recommendation,
}: {
  project: ProjectId;
  recommendation: Recommendation;
}) {
  const reduced = useReducedMotion();
  const tool = recommendation.tool;

  const projectIndex = PROJECTS.findIndex((option) => option.value === project);
  const toolIndex = TOOL_LIST.findIndex((candidate) => candidate.id === tool.id);

  const projectY = 30 + projectIndex * 74 + 29;
  const toolY = 30 + toolIndex * 60 + 24;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 px-4 pt-4">
        <svg
          viewBox="0 0 760 340"
          className="h-full w-full"
          role="img"
          aria-label={`${PROJECT_LABEL[project]} routes to ${tool.name} with a ${tool.stack.join(', ')} starter stack`}
        >
          <defs>
            <marker id="sp-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="#A3E635" />
            </marker>
          </defs>

          {['Project type', 'IDE / tool', 'Starter stack'].map((label, index) => (
            <text
              key={label}
              x={COL_X[index] + 2}
              y="14"
              fontSize="8.5"
              fill="#71767F"
              fontFamily="monospace"
              letterSpacing="1.2"
            >
              {label.toUpperCase()}
            </text>
          ))}

          {/* Column 1 — project types */}
          {PROJECTS.map((option, index) => {
            const active = option.value === project;
            const y = 30 + index * 74;
            return (
              <g key={option.value} opacity={active ? 1 : 0.38}>
                <rect
                  x={COL_X[0]}
                  y={y}
                  width={NODE_W}
                  height="58"
                  rx="8"
                  fill={active ? 'rgba(56,189,248,0.07)' : '#13151C'}
                  stroke={active ? 'rgba(56,189,248,0.5)' : 'rgba(255,255,255,0.08)'}
                  strokeWidth={active ? 1.5 : 1}
                />
                <text x={COL_X[0] + 14} y={y + 24} fontSize="11.5" fill={active ? '#F3F4F6' : '#9CA3AF'} fontWeight="600">
                  {option.label}
                </text>
                <text x={COL_X[0] + 14} y={y + 42} fontSize="9.5" fill="#71767F">
                  {option.hint}
                </text>
              </g>
            );
          })}

          {/* Column 2 — candidate tools */}
          {TOOL_LIST.map((candidate, index) => {
            const active = candidate.id === tool.id;
            const y = 30 + index * 60;
            return (
              <g key={candidate.id} opacity={active ? 1 : 0.3}>
                <rect
                  x={COL_X[1]}
                  y={y}
                  width={NODE_W}
                  height="48"
                  rx="8"
                  fill={active ? 'rgba(163,230,53,0.07)' : '#13151C'}
                  stroke={active ? 'rgba(163,230,53,0.5)' : 'rgba(255,255,255,0.08)'}
                  strokeWidth={active ? 1.5 : 1}
                />
                <text x={COL_X[1] + 14} y={y + 21} fontSize="11.5" fill={active ? '#F3F4F6' : '#9CA3AF'} fontWeight="600">
                  {candidate.name}
                </text>
                <text x={COL_X[1] + 14} y={y + 37} fontSize="9" fill="#71767F" fontFamily="monospace">
                  {candidate.paid ? 'paid' : 'free'}
                </text>
                {active ? <circle cx={COL_X[1] + NODE_W - 16} cy={y + 16} r="3" fill="#A3E635" /> : null}
              </g>
            );
          })}

          {/* Column 3 — starter stack for the winner */}
          <g>
            <rect x={COL_X[2]} y="30" width={NODE_W} height="58" rx="8" fill="#13151C" stroke="rgba(255,255,255,0.12)" />
            <text x={COL_X[2] + 14} y="52" fontSize="8.5" fill="#71767F" fontFamily="monospace" letterSpacing="1.1">
              {tool.kind.toUpperCase()}
            </text>
            <text x={COL_X[2] + 14} y="74" fontSize="12" fill="#F3F4F6" fontWeight="600">
              {tool.stack.length} packages
            </text>

            {tool.stack.map((item, index) => (
              <g key={item}>
                <rect
                  x={COL_X[2]}
                  y={104 + index * 46}
                  width={NODE_W}
                  height="36"
                  rx="7"
                  fill="rgba(255,255,255,0.03)"
                  stroke="rgba(255,255,255,0.08)"
                />
                <circle cx={COL_X[2] + 16} cy={104 + index * 46 + 18} r="2.5" fill="#A3E635" />
                <text x={COL_X[2] + 30} y={104 + index * 46 + 22} fontSize="10.5" fill="#F3F4F6" fontFamily="monospace">
                  {item}
                </text>
              </g>
            ))}
          </g>

          <Edge
            key={`e1-${project}-${tool.id}`}
            d={edgeBetween(COL_X[0] + NODE_W, projectY, COL_X[1], toolY)}
            reduced={reduced}
            delay={0}
          />
          <Edge
            key={`e2-${tool.id}`}
            d={edgeBetween(COL_X[1] + NODE_W, toolY, COL_X[2], 59)}
            reduced={reduced}
            delay={0.12}
          />
        </svg>
      </div>

      <StackReadout recommendation={recommendation} tool={tool} />
    </div>
  );
}


function StackReadout({ recommendation, tool }: { recommendation: Recommendation; tool: Tool }) {
  return (
    <div className="shrink-0 border-t border-line bg-ink-950/40 px-5 py-3.5">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent-lime/15">
          <Check className="h-2.5 w-2.5 text-accent-lime" />
        </span>
        <div className="min-w-0">
          <p className="label-mono mb-1">Why this fits</p>
          <motion.p
            key={recommendation.reason}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="text-[12.5px] leading-relaxed text-fg"
          >
            {recommendation.reason}
          </motion.p>
        </div>
      </div>

      <div className="mt-2.5">
        <CopyCommand command={tool.command} label={tool.commandLabel} />
      </div>

      {recommendation.displaced.length > 0 ? (
        <p className="num-mono mt-2 text-[10px] leading-relaxed text-fg-faint">
          rule applied ·{' '}
          {recommendation.displaced.map((entry) => `${entry.tool.name} dropped (${entry.reason})`).join(' · ')}
        </p>
      ) : null}
    </div>
  );
}
