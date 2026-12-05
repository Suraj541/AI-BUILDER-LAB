'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const PROGRESS_STORAGE_KEY = 'ai-builder-lab:completed';

interface ProgressContextValue {
  /** Slugs the learner has marked complete. Empty until hydration finishes. */
  completed: readonly string[];
  /** False until localStorage has been read — prevents hydration mismatches. */
  hydrated: boolean;
  isComplete: (id: string) => boolean;
  toggle: (id: string) => void;
  reset: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

function readStoredProgress(): string[] {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === 'string');
  } catch {
    return [];
  }
}

/**
 * Single source of truth for module completion.
 * Never touches localStorage during render — only inside effects/handlers.
 */
export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [completed, setCompleted] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setCompleted(readStoredProgress());
    setHydrated(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key === PROGRESS_STORAGE_KEY) setCompleted(readStoredProgress());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const persist = useCallback((next: string[]) => {
    setCompleted(next);
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage can be unavailable (private mode). State still works for the session.
    }
  }, []);

  const toggle = useCallback(
    (id: string) => {
      setCompleted((current) => {
        const next = current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id];
        try {
          window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore write failures
        }
        return next;
      });
    },
    [],
  );

  const reset = useCallback(() => persist([]), [persist]);

  const value = useMemo<ProgressContextValue>(
    () => ({
      completed,
      hydrated,
      isComplete: (id: string) => completed.includes(id),
      toggle,
      reset,
    }),
    [completed, hydrated, toggle, reset],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) {
    throw new Error('useProgress must be used inside <ProgressProvider>.');
  }
  return context;
}
