/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0A0B0E',
          900: '#13151C',
          850: '#1A1D27',
          800: '#21242F',
        },
        line: {
          DEFAULT: 'rgba(255, 255, 255, 0.08)',
          strong: 'rgba(255, 255, 255, 0.16)',
        },
        fg: {
          DEFAULT: '#F3F4F6',
          muted: '#9CA3AF',
          faint: '#71767F',
        },
        accent: {
          cyan: '#38BDF8',
          lime: '#A3E635',
          amber: '#F59E0B',
          rose: '#F43F5E',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        panel: 'inset 0 1px 0 rgba(255,255,255,0.04)',
        lift: '0 24px 48px -32px rgba(0,0,0,0.9)',
      },
      keyframes: {
        'dash-flow': {
          to: { strokeDashoffset: '-24' },
        },
      },
      animation: {
        'dash-flow': 'dash-flow 1.2s linear infinite',
      },
    },
  },
  plugins: [],
};
