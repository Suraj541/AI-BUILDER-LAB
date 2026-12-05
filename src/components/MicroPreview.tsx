'use client';

import { motion } from 'framer-motion';
import type { LessonAccent } from '@/lessons/registry';
import { accentClasses } from '@/lib/accents';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const muted = 'rgba(255,255,255,0.14)';

/**
 * Tiny schematic of each module's visual stage, drawn at 240x88.
 * A single pulsing packet keeps the cards alive without adding noise.
 */
export function MicroPreview({ id, accent }: { id: string; accent: LessonAccent }) {
  const reduced = useReducedMotion();
  const hex = accentClasses[accent].hex;
  const pulse = reduced
    ? {}
    : {
        animate: { opacity: [0.3, 1, 0.3] },
        transition: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' as const },
      };

  return (
    <svg viewBox="0 0 240 88" role="img" aria-label={`${id} schematic`} className="h-[88px] w-full">
      {id === 'model-router' ? <RouterPreview hex={hex} pulse={pulse} /> : null}
      {id === 'stack-picker' ? <StackPreview hex={hex} pulse={pulse} /> : null}
      {id === 'agent-brain' ? <BrainPreview hex={hex} /> : null}
      {id === 'prompt-checker' ? <PromptPreview /> : null}
      {id === 'build-loop' ? <LoopPreview hex={hex} pulse={pulse} /> : null}
    </svg>
  );
}

type Pulse = Record<string, unknown>;

function RouterPreview({ hex, pulse }: { hex: string; pulse: Pulse }) {
  return (
    <>
      <rect x="8" y="34" width="34" height="20" rx="4" fill="none" stroke={muted} />
      <text x="25" y="47" textAnchor="middle" fontSize="7" fill="#9CA3AF" fontFamily="monospace">
        task
      </text>
      {[
        { y: 8, width: 62 },
        { y: 32, width: 46 },
        { y: 56, width: 30 },
        { y: 78, width: 20 },
      ].map((tier, index) => (
        <g key={tier.y}>
          <path
            d={`M42 44 C 62 44, 62 ${tier.y + 8}, 82 ${tier.y + 8}`}
            fill="none"
            stroke={index === 0 ? hex : muted}
            strokeWidth="1"
          />
          <rect
            x="82"
            y={tier.y}
            width="66"
            height="16"
            rx="3"
            fill={index === 0 ? 'rgba(56,189,248,0.12)' : 'none'}
            stroke={index === 0 ? hex : muted}
          />
          <rect
            x="152"
            y={tier.y + 6.5}
            width={tier.width}
            height="3"
            rx="1.5"
            fill={index === 0 ? hex : muted}
            opacity={index === 0 ? 0.9 : 0.55}
          />
        </g>
      ))}
      <motion.circle cx="62" cy="44" r="2.5" fill={hex} {...pulse} />
    </>
  );
}

function StackPreview({ hex, pulse }: { hex: string; pulse: Pulse }) {
  return (
    <>
      <rect x="10" y="30" width="52" height="28" rx="4" fill="none" stroke={muted} />
      <path d="M62 38 h12 M62 44 h12 M62 50 h12" stroke={muted} strokeWidth="1" />
      {[
        { y: 12, w: 54 },
        { y: 36, w: 74 },
        { y: 60, w: 42 },
      ].map((box, index) => (
        <g key={box.y}>
          <rect
            x="96"
            y={box.y}
            width={box.w}
            height="16"
            rx="3"
            fill={index === 1 ? 'rgba(163,230,53,0.10)' : 'none'}
            stroke={index === 1 ? '#A3E635' : muted}
          />
          <circle cx="104" cy={box.y + 8} r="2" fill={index === 1 ? '#A3E635' : muted} />
        </g>
      ))}
      <motion.path d="M80 44 h14" stroke={hex} strokeWidth="1.5" {...pulse} />
      <rect x="186" y="30" width="44" height="28" rx="4" fill="none" stroke={muted} strokeDasharray="2 3" />
    </>
  );
}

function BrainPreview({ hex }: { hex: string }) {
  return (
    <>
      <rect x="96" y="32" width="48" height="24" rx="5" fill="rgba(245,158,11,0.10)" stroke="#F59E0B" />
      <text x="120" y="47" textAnchor="middle" fontSize="7" fill="#F59E0B" fontFamily="monospace">
        agent
      </text>
      {[8, 26, 44, 62].map((y, index) => (
        <g key={y}>
          <rect x="12" y={y} width="56" height="14" rx="3" fill="none" stroke={index === 1 ? hex : muted} />
          <rect
            x="16"
            y={y + 6}
            width={[30, 40, 24, 34][index]}
            height="2"
            rx="1"
            fill={index === 1 ? hex : muted}
            opacity="0.7"
          />
          <path d={`M68 ${y + 7} C 84 ${y + 7}, 84 44, 96 44`} fill="none" stroke={index === 1 ? hex : muted} strokeWidth="1" />
        </g>
      ))}
      <rect x="160" y="20" width="68" height="14" rx="3" fill="none" stroke={muted} />
      <rect x="160" y="54" width="68" height="14" rx="3" fill="none" stroke={muted} />
      <path d="M144 38 L 160 27 M144 50 L 160 61" stroke={muted} strokeWidth="1" />
    </>
  );
}

function PromptPreview() {
  return (
    <>
      <rect x="10" y="12" width="106" height="64" rx="5" fill="none" stroke="#F43F5E" strokeOpacity="0.45" />
      <rect x="20" y="22" width="70" height="4" rx="2" fill="#F43F5E" opacity="0.55" />
      <rect x="20" y="33" width="48" height="4" rx="2" fill={muted} />
      <rect x="20" y="44" width="86" height="4" rx="2" fill={muted} />
      <rect x="20" y="55" width="60" height="4" rx="2" fill={muted} />
      <text x="20" y="70" fontSize="6" fill="#F43F5E" fontFamily="monospace">
        vague · 74% risk
      </text>

      <rect x="124" y="12" width="106" height="64" rx="5" fill="none" stroke="#A3E635" strokeOpacity="0.45" />
      <rect x="134" y="22" width="58" height="4" rx="2" fill="#A3E635" opacity="0.7" />
      <rect x="134" y="33" width="84" height="4" rx="2" fill={muted} />
      <rect x="134" y="44" width="70" height="4" rx="2" fill={muted} />
      {[0, 1, 2].map((index) => (
        <rect
          key={index}
          x={134 + index * 24}
          y="54"
          width="20"
          height="7"
          rx="2"
          fill="rgba(163,230,53,0.14)"
          stroke="#A3E635"
          strokeOpacity="0.35"
        />
      ))}
      <text x="134" y="70" fontSize="6" fill="#A3E635" fontFamily="monospace">
        scoped · 91% first try
      </text>
      <path d="M116 44 h8" stroke={muted} strokeDasharray="2 2" />
    </>
  );
}

function LoopPreview({ hex, pulse }: { hex: string; pulse: Pulse }) {
  return (
    <>
      {[0, 1, 2, 3, 4, 5].map((index) => {
        const x = 12 + index * 37;
        const active = index === 2;
        return (
          <g key={index}>
            <rect
              x={x}
              y="36"
              width="27"
              height="16"
              rx="4"
              fill={active ? 'rgba(56,189,248,0.14)' : 'none'}
              stroke={active ? hex : muted}
            />
            <text
              x={x + 13.5}
              y="47"
              textAnchor="middle"
              fontSize="7"
              fill={active ? hex : '#71767F'}
              fontFamily="monospace"
            >
              {index + 1}
            </text>
          </g>
        );
      })}
      <path d="M39 26 C 39 8, 201 8, 201 26" fill="none" stroke={muted} strokeDasharray="2 3" />
      <text x="120" y="14" textAnchor="middle" fontSize="6" fill="#71767F" fontFamily="monospace">
        fresh chat
      </text>
      <motion.circle cx="120" cy="44" r="2.5" fill={hex} {...pulse} />
    </>
  );
}
