import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export type NodeId = 'user' | 'spec' | 'agent' | 'skills' | 'mcp' | 'codebase';

export type HighlightColor = 'cyan' | 'lime' | 'amber' | 'rose';

export interface VisualStep {
  stepNumber: number;
  title: string;
  /** Max 2 short sentences. */
  narration: string;
  activeNodes: NodeId[];
  activeEdge: { from: NodeId; to: NodeId; label: string } | null;
  highlightColor: HighlightColor;
}

export type TeachSource = 'gemini' | 'ollama' | 'fallback';

export interface TeachResponse {
  source: TeachSource;
  steps: VisualStep[];
}

const NODE_IDS: readonly NodeId[] = ['user', 'spec', 'agent', 'skills', 'mcp', 'codebase'];
const COLORS: readonly HighlightColor[] = ['cyan', 'lime', 'amber', 'rose'];

/** Hard caps so a runaway model cannot produce an unusable storyboard. */
const MAX_STEPS = 8;
const MIN_STEPS = 3;
const MAX_TITLE = 64;
const MAX_NARRATION = 220;
const MAX_EDGE_LABEL = 32;
/** Abort a slow provider rather than hanging the request. */
const PROVIDER_TIMEOUT_MS = 12000;


const isNode = (v: unknown): v is NodeId =>
  typeof v === 'string' && (NODE_IDS as readonly string[]).includes(v);

const isColor = (v: unknown): v is HighlightColor =>
  typeof v === 'string' && (COLORS as readonly string[]).includes(v);

/** Collapse whitespace and hard-truncate on a word boundary. */
function clean(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const flat = value.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * Coerce one raw step into a valid VisualStep, or return null.
 * Deliberately lenient on shape and strict on semantics: a model that returns
 * `nodes` instead of `activeNodes`, or an unknown node id, still yields a
 * usable step rather than a 500.
 */
function coerceStep(raw: unknown, index: number): VisualStep | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const title = clean(r.title, MAX_TITLE);
  const narration = clean(r.narration, MAX_NARRATION);
  if (!title || !narration) return null;

  // Accept a few likely aliases for the node list.
  const rawNodes = r.activeNodes ?? r.nodes ?? r.active ?? [];
  const activeNodes: NodeId[] = Array.isArray(rawNodes)
    ? Array.from(new Set(rawNodes.filter(isNode)))
    : [];

  let activeEdge: VisualStep['activeEdge'] = null;
  const rawEdge = r.activeEdge ?? r.edge;
  if (rawEdge && typeof rawEdge === 'object') {
    const e = rawEdge as Record<string, unknown>;
    if (isNode(e.from) && isNode(e.to) && e.from !== e.to) {
      activeEdge = { from: e.from, to: e.to, label: clean(e.label, MAX_EDGE_LABEL) || 'data' };
    }
  }

  // An edge implies its endpoints are active; keep the two in sync.
  if (activeEdge) {
    if (!activeNodes.includes(activeEdge.from)) activeNodes.push(activeEdge.from);
    if (!activeNodes.includes(activeEdge.to)) activeNodes.push(activeEdge.to);
  }

  if (activeNodes.length === 0) return null;

  return {
    stepNumber: index + 1,
    title,
    narration,
    activeNodes,
    activeEdge,
    highlightColor: isColor(r.highlightColor) ? r.highlightColor : 'cyan',
  };
}

/** Validate a whole storyboard. Returns null when unusable. */
function coerceSteps(raw: unknown): VisualStep[] | null {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).steps)
      ? ((raw as Record<string, unknown>).steps as unknown[])
      : null;

  if (!list) return null;

  const steps = list
    .slice(0, MAX_STEPS)
    .map((item, i) => coerceStep(item, i))
    .filter((s): s is VisualStep => s !== null)
    .map((s, i) => ({ ...s, stepNumber: i + 1 }));

  return steps.length >= MIN_STEPS ? steps : null;
}

/** Pull the first JSON array/object out of a model response that may include prose. */
function extractJson(text: string): unknown {
  const trimmed = text.trim();

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenced?.[1], trimmed].filter((c): c is string => Boolean(c));

  for (const candidate of candidates) {
    const start = candidate.search(/[[{]/);
    if (start === -1) continue;
    const slice = candidate.slice(start);

    // Try progressively shorter tails so trailing prose cannot break parsing.
    for (let end = slice.length; end > 1; end--) {
      const char = slice[end - 1];
      if (char !== ']' && char !== '}') continue;
      try {
        return JSON.parse(slice.slice(0, end));
      } catch {
        /* keep shrinking */
      }
    }
  }

  return null;
}


const SYSTEM_PROMPT = `You are the director of a visual explainer. Given a developer question, produce a storyboard that animates the answer across six architecture nodes.

Nodes: user, spec, agent, skills, mcp, codebase.

Return ONLY minified JSON: an array of 3 to 6 steps. No prose, no markdown fences.
Each step must match exactly:
{"stepNumber":1,"title":"Short title","narration":"Max two short sentences.","activeNodes":["user","agent"],"activeEdge":{"from":"user","to":"agent","label":"prompt"},"highlightColor":"cyan"}

Rules:
- narration: at most two short sentences, under 180 characters total.
- activeNodes: 1 to 3 ids from the node list, no repeats.
- activeEdge: from/to must be different valid ids, and both must appear in activeNodes. label is 1-3 words.
- highlightColor: one of cyan, lime, amber, rose. Use rose only for failure or risk.
- Tell one continuous story; each step should advance it.`;

function buildUserPrompt(topic: string): string {
  return `Question: ${topic}\n\nReturn the JSON array now.`;
}

async function withTimeout<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    return await work(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** Google Gemini via the REST generateContent endpoint. */
async function fromGemini(topic: string, apiKey: string): Promise<VisualStep[] | null> {
  const model = process.env.GEMINI_MODEL ?? 'gemini-2.0-flash';
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent` +
    `?key=${encodeURIComponent(apiKey)}`;

  return withTimeout(async (signal) => {
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: buildUserPrompt(topic) }] }],
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 1400,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      console.warn('[teach] gemini http', res.status);
      return null;
    }

    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };

    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text) return null;

    return coerceSteps(extractJson(text));
  });
}

/** Local Ollama. Free, and skipped entirely when the daemon is not running. */
async function fromOllama(topic: string): Promise<VisualStep[] | null> {
  const host = process.env.OLLAMA_HOST ?? 'http://localhost:11434';
  const model = process.env.OLLAMA_MODEL ?? 'llama3.2';

  return withTimeout(async (signal) => {
    const res = await fetch(`${host}/api/generate`, {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: `${SYSTEM_PROMPT}\n\nQuestion: ${topic}`,
        stream: false,
        format: 'json',
        options: { temperature: 0.6 },
      }),
    });

    if (!res.ok) {
      console.warn('[teach] ollama http', res.status);
      return null;
    }

    const json = (await res.json()) as { response?: string };
    if (!json.response) return null;

    return coerceSteps(extractJson(json.response));
  });
}

type RawStep = Omit<VisualStep, 'stepNumber'>;

/** Hand-authored storyboards so the tutor always teaches something correct. */
const FALLBACKS: { match: RegExp; steps: RawStep[] }[] = [
  {
    match: /mcp|model context protocol|tool server|tools?/i,
    steps: [
      {
        title: 'The agent needs a capability',
        narration: 'Your agent can reason, but it cannot see your browser or your database.',
        activeNodes: ['user', 'agent'],
        activeEdge: { from: 'user', to: 'agent', label: 'request' },
        highlightColor: 'cyan',
      },
      {
        title: 'MCP advertises its tools',
        narration: 'An MCP server publishes a schema listing every tool it offers and its inputs.',
        activeNodes: ['agent', 'mcp'],
        activeEdge: { from: 'mcp', to: 'agent', label: 'tool schema' },
        highlightColor: 'cyan',
      },
      {
        title: 'The agent calls a tool',
        narration: 'The model picks a tool and sends structured arguments, not prose.',
        activeNodes: ['agent', 'mcp'],
        activeEdge: { from: 'agent', to: 'mcp', label: 'call' },
        highlightColor: 'amber',
      },
      {
        title: 'Real data comes back',
        narration: 'The server runs the tool and returns actual output the model could never invent.',
        activeNodes: ['mcp', 'agent'],
        activeEdge: { from: 'mcp', to: 'agent', label: 'result' },
        highlightColor: 'lime',
      },
      {
        title: 'The schema costs context',
        narration: 'Every advertised tool sits in the context window, so trim servers you do not use.',
        activeNodes: ['agent', 'mcp'],
        activeEdge: { from: 'mcp', to: 'agent', label: 'tokens' },
        highlightColor: 'rose',
      },
    ],
  },
  {
    match: /context window|context|token limit|memory/i,
    steps: [
      {
        title: 'Everything enters the window',
        narration: 'Rules, files, history and your prompt all compete for one fixed budget.',
        activeNodes: ['spec', 'agent'],
        activeEdge: { from: 'spec', to: 'agent', label: 'rules' },
        highlightColor: 'cyan',
      },
      {
        title: 'You attach real files',
        narration: 'Referenced files are loaded verbatim, which is signal rather than guesswork.',
        activeNodes: ['codebase', 'agent'],
        activeEdge: { from: 'codebase', to: 'agent', label: '@files' },
        highlightColor: 'cyan',
      },
      {
        title: 'The window fills up',
        narration: 'Once it is full, the oldest turns get dropped or silently summarised.',
        activeNodes: ['agent'],
        activeEdge: null,
        highlightColor: 'amber',
      },
      {
        title: 'Instructions start slipping',
        narration: 'Buried rules lose influence, so the agent quietly stops following them.',
        activeNodes: ['spec', 'agent'],
        activeEdge: { from: 'spec', to: 'agent', label: 'ignored' },
        highlightColor: 'rose',
      },
      {
        title: 'Clear the window',
        narration: 'A fresh chat restores full attention. Keep durable facts in your rules file.',
        activeNodes: ['agent', 'spec'],
        activeEdge: { from: 'agent', to: 'spec', label: 'persist' },
        highlightColor: 'lime',
      },
    ],
  },
];

FALLBACKS.push({
  match: /git|broken build|revert|rollback|undo|commit/i,
  steps: [
    {
      title: 'Commit the green build',
      narration: 'A passing build is a checkpoint you can always return to.',
      activeNodes: ['codebase'],
      activeEdge: null,
      highlightColor: 'lime',
    },
    {
      title: 'The next edit breaks it',
      narration: 'A plausible-looking AI edit introduces a type error the model did not catch.',
      activeNodes: ['agent', 'codebase'],
      activeEdge: { from: 'agent', to: 'codebase', label: 'bad edit' },
      highlightColor: 'rose',
    },
    {
      title: 'The build fails loudly',
      narration: 'The compiler reports the exact file, line and expected type.',
      activeNodes: ['codebase'],
      activeEdge: null,
      highlightColor: 'rose',
    },
    {
      title: 'Discard the working tree',
      narration: 'git checkout throws away the broken edit and restores the checkpoint.',
      activeNodes: ['codebase'],
      activeEdge: null,
      highlightColor: 'amber',
    },
    {
      title: 'Re-prompt with the trace',
      narration: 'Same feature, now with the real error text. The retry usually lands first try.',
      activeNodes: ['agent', 'codebase'],
      activeEdge: { from: 'agent', to: 'codebase', label: 'scoped fix' },
      highlightColor: 'lime',
    },
  ],
});

/** Generic but accurate walkthrough for any topic the fallbacks do not cover. */
function genericStoryboard(): RawStep[] {
  return [
    {
      title: 'You state the goal',
      narration: 'A request enters the system with no context attached yet.',
      activeNodes: ['user'],
      activeEdge: { from: 'user', to: 'agent', label: 'prompt' },
      highlightColor: 'cyan',
    },
    {
      title: 'Rules frame the work',
      narration: 'Project rules and the spec constrain what counts as correct.',
      activeNodes: ['spec', 'agent'],
      activeEdge: { from: 'spec', to: 'agent', label: 'constraints' },
      highlightColor: 'cyan',
    },
    {
      title: 'The agent plans',
      narration: 'It reads the relevant code before proposing any change.',
      activeNodes: ['agent', 'codebase'],
      activeEdge: { from: 'agent', to: 'codebase', label: 'read' },
      highlightColor: 'amber',
    },
    {
      title: 'Tools and skills extend it',
      narration: 'Skills supply procedure; MCP servers supply live access to the outside world.',
      activeNodes: ['agent', 'skills', 'mcp'],
      activeEdge: { from: 'skills', to: 'agent', label: 'procedure' },
      highlightColor: 'amber',
    },
    {
      title: 'The change is verified',
      narration: 'Nothing is trusted until it compiles and the tests pass.',
      activeNodes: ['codebase', 'agent'],
      activeEdge: { from: 'codebase', to: 'agent', label: 'build result' },
      highlightColor: 'lime',
    },
  ];
}

export async function POST(request: Request): Promise<NextResponse<TeachResponse>> {
  let topic = '';

  try {
    const body = (await request.json()) as { topic?: unknown };
    topic = typeof body.topic === 'string' ? body.topic.trim() : '';
  } catch {
    topic = '';
  }

  // A blank topic still gets a lesson rather than an error.
  const subject = topic.length > 0 ? topic.slice(0, 300) : 'How does an AI coding agent work?';

  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const steps = await fromGemini(subject, geminiKey);
      if (steps) return NextResponse.json({ source: 'gemini', steps });
      console.warn('[teach] gemini returned an unusable storyboard');
    } catch (error) {
      console.warn('[teach] gemini failed', error instanceof Error ? error.message : error);
    }
  }

  // Ollama is attempted whether or not a Gemini key exists — a local daemon
  // is free and may still succeed when the cloud call did not.
  try {
    const steps = await fromOllama(subject);
    if (steps) return NextResponse.json({ source: 'ollama', steps });
  } catch {
    // Connection refused is the normal case when Ollama is not installed.
  }

  return NextResponse.json({ source: 'fallback', steps: fallbackFor(subject) });
}

/** Health probe so the client can show which director is live. */
export async function GET(): Promise<NextResponse> {
  const gemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  return NextResponse.json({
    ok: true,
    gemini,
    ollama: process.env.OLLAMA_HOST ?? 'http://localhost:11434',
  });
}

function fallbackFor(topic: string): VisualStep[] {
  const match = FALLBACKS.find((entry) => entry.match.test(topic));
  const raw = match ? match.steps : genericStoryboard();
  return raw.map((s, i) => ({ ...s, stepNumber: i + 1 }));
}
