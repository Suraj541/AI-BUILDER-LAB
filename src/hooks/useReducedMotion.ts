'use client';

import { useEffect, useState } from 'react';

/**
 * Reads `prefers-reduced-motion` after mount so the first paint matches the server.
 * All animated diagrams read this before running springs or SVG loops.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}
