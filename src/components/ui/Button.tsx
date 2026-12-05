'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import { motion } from 'framer-motion';
import type { HTMLMotionProps } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'success';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary:
    'bg-accent-cyan text-ink-950 hover:bg-accent-cyan/90 border border-transparent font-semibold',
  secondary:
    'bg-ink-850 text-fg border border-line hover:border-line-strong hover:bg-ink-800',
  ghost: 'bg-transparent text-fg-muted border border-transparent hover:bg-ink-850 hover:text-fg',
  outline:
    'bg-transparent text-fg border border-line hover:border-line-strong hover:bg-ink-850',
  success:
    'bg-accent-lime text-ink-950 hover:bg-accent-lime/90 border border-transparent font-semibold',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-[10px]',
  lg: 'h-12 px-5 text-[15px] gap-2.5 rounded-xl',
};

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onAnimationStart'> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', fullWidth = false, className = '', children, disabled, ...rest },
  ref,
) {
  const reduced = useReducedMotion();

  const motionProps: HTMLMotionProps<'button'> = reduced
    ? {}
    : { whileTap: { scale: 0.975 }, whileHover: { y: -1 } };

  return (
    <motion.button
      ref={ref}
      {...motionProps}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      disabled={disabled}
      className={[
        'inline-flex select-none items-center justify-center whitespace-nowrap transition-colors duration-150',
        'disabled:pointer-events-none disabled:opacity-40',
        variants[variant],
        sizes[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...(rest as HTMLMotionProps<'button'>)}
    >
      {children}
    </motion.button>
  );
});
