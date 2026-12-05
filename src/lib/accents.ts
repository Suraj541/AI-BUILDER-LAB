import type { LessonAccent } from '@/lessons/registry';

/**
 * Accent tokens kept as literal Tailwind classes so they are never purged.
 * Four semantic accents only — no gradient or neon treatment.
 */
export const accentClasses: Record<
  LessonAccent,
  {
    text: string;
    bg: string;
    bgSoft: string;
    border: string;
    ring: string;
    dot: string;
    hex: string;
  }
> = {
  cyan: {
    text: 'text-accent-cyan',
    bg: 'bg-accent-cyan',
    bgSoft: 'bg-accent-cyan/10',
    border: 'border-accent-cyan/40',
    ring: 'ring-accent-cyan',
    dot: 'fill-accent-cyan',
    hex: '#38BDF8',
  },
  lime: {
    text: 'text-accent-lime',
    bg: 'bg-accent-lime',
    bgSoft: 'bg-accent-lime/10',
    border: 'border-accent-lime/40',
    ring: 'ring-accent-lime',
    dot: 'fill-accent-lime',
    hex: '#A3E635',
  },
  amber: {
    text: 'text-accent-amber',
    bg: 'bg-accent-amber',
    bgSoft: 'bg-accent-amber/10',
    border: 'border-accent-amber/40',
    ring: 'ring-accent-amber',
    dot: 'fill-accent-amber',
    hex: '#F59E0B',
  },
  rose: {
    text: 'text-accent-rose',
    bg: 'bg-accent-rose',
    bgSoft: 'bg-accent-rose/10',
    border: 'border-accent-rose/40',
    ring: 'ring-accent-rose',
    dot: 'fill-accent-rose',
    hex: '#F43F5E',
  },
};

