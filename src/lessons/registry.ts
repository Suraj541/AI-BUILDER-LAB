import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import { BrainCircuit, ClipboardCheck, GitBranch, Layers, Route } from 'lucide-react';

export type LessonAccent = 'cyan' | 'lime' | 'amber' | 'rose';

/** Every lesson simulator receives its metadata and composes the Studio shell. */
export type LessonComponent = ComponentType<{ lesson: LessonMeta }>;

/**
 * Serializable module metadata only.
 * Components live in `./components` so this file can be imported from both
 * server and client code without creating a circular module graph.
 */
export interface LessonMeta {
  /** Route slug: /lesson/[slug] */
  id: string;
  /** 1-based position in the ordered learning path. */
  order: number;
  title: string;
  /** One sentence max — the promise of the module. */
  goal: string;
  /** Mono eyebrow, e.g. "Routing". */
  eyebrow: string;
  icon: LucideIcon;
  accent: LessonAccent;
  minutes: number;
  /** Concepts rendered as chips on the dashboard card. */
  concepts: string[];
}

export const LESSONS: readonly LessonMeta[] = [
  {
    id: 'model-router',
    order: 1,
    title: 'Choosing the Right AI Model',
    goal: 'Send each task to the model tier that actually fits it.',
    eyebrow: 'Routing',
    icon: Route,
    accent: 'cyan',
    minutes: 8,
    concepts: ['Task types', 'Priority trade-offs', 'Speed vs. depth'],
  },
  {
    id: 'stack-picker',
    order: 2,
    title: 'Environment, IDE & Tech Stack',
    goal: 'Pick the editor and starter stack that match what you are building.',
    eyebrow: 'Setup',
    icon: Layers,
    accent: 'lime',
    minutes: 10,
    concepts: ['IDE fit', 'Local vs. cloud', 'Starter stacks'],
  },
  {
    id: 'agent-brain',
    order: 3,
    title: 'Rules vs. Skills vs. Hooks vs. MCP',
    goal: 'Understand the four control layers wrapped around your agent.',
    eyebrow: 'Architecture',
    icon: BrainCircuit,
    accent: 'amber',
    minutes: 12,
    concepts: ['CLAUDE.md', 'Skills', 'Hooks', 'MCP'],
  },
  {
    id: 'prompt-checker',
    order: 4,
    title: 'Pre-Flight Prompt & Context Checker',
    goal: 'Front-load context so the first attempt is the correct attempt.',
    eyebrow: 'Prompting',
    icon: ClipboardCheck,
    accent: 'rose',
    minutes: 14,
    concepts: ['@file refs', 'SPEC.md', 'Plan Mode'],
  },
  {
    id: 'build-loop',
    order: 5,
    title: 'The Full Build-Verify-Commit Loop',
    goal: 'Ship in small verified steps that survive injected bugs.',
    eyebrow: 'Workflow',
    icon: GitBranch,
    accent: 'cyan',
    minutes: 16,
    concepts: ['Six stages', 'Verify', 'git checkout'],
  },
];

export const TOTAL_LESSONS = LESSONS.length;

export const LESSON_IDS: readonly string[] = LESSONS.map((lesson) => lesson.id);

export function getLesson(id: string): LessonMeta | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}

export function getAdjacentLessons(id: string): {
  previous: LessonMeta | null;
  next: LessonMeta | null;
} {
  const index = LESSONS.findIndex((lesson) => lesson.id === id);
  if (index === -1) return { previous: null, next: null };
  return {
    previous: index > 0 ? LESSONS[index - 1] : null,
    next: index < LESSONS.length - 1 ? LESSONS[index + 1] : null,
  };
}
