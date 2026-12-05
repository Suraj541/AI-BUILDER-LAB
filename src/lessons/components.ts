'use client';

import type { LessonComponent } from './registry';
import ModelRouter from './ModelRouter';
import StackPicker from './StackPicker';
import AgentBrain from './AgentBrain';
import PromptChecker from './PromptChecker';
import BuildLoop from './BuildLoop';

/**
 * Client-only component map.
 *
 * Kept separate from `registry.ts` on purpose: lessons import `StudioLayout`,
 * which imports registry metadata. Inlining components into the registry would
 * close that loop and produce a module-initialization (TDZ) crash on SSR.
 */
export const LESSON_COMPONENTS: Record<string, LessonComponent> = {
  'model-router': ModelRouter,
  'stack-picker': StackPicker,
  'agent-brain': AgentBrain,
  'prompt-checker': PromptChecker,
  'build-loop': BuildLoop,
};

export function getLessonComponent(id: string): LessonComponent | undefined {
  return LESSON_COMPONENTS[id];
}
