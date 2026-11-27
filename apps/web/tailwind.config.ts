import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';

const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      fontFamily: {
        sans: ['var(--font-plex-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-plex-mono)', 'SFMono-Regular', 'Menlo', 'monospace'],
        serif: ['var(--font-newsreader)', 'Georgia', 'serif'],
      },
      colors: {
        /* Ink: Structure, brand, sidebar, headings */
        ink: {
          950: c('ink-950'),
          900: c('ink-900'),
          800: c('ink-800'),
          700: c('ink-700'),
          600: c('ink-600'),
        },
        /* Slate: Neutrals, borders, canvas, text */
        slate: {
          950: c('slate-950'),
          900: c('slate-900'),
          800: c('slate-800'),
          700: c('slate-700'),
          600: c('slate-600'),
          500: c('slate-500'),
          400: c('slate-400'),
          300: c('slate-300'),
          200: c('slate-200'),
          100: c('slate-100'),
          50: c('slate-50'),
        },
        /* Lens: Action, machine reading, evidence boxes, primary buttons */
        lens: {
          700: c('lens-700'),
          600: c('lens-600'),
          500: c('lens-500'),
          300: c('lens-300'),
          100: c('lens-100'),
          50: c('lens-50'),
        },
        /* Indigo: Human corrections, checked states */
        indigo: {
          700: c('indigo-700'),
          600: c('indigo-600'),
          500: c('indigo-500'),
          100: c('indigo-100'),
        },
        /* Seal: Authority confirmed, awards (strictly reserved) */
        seal: {
          700: c('seal-700'),
          600: c('seal-600'),
          500: c('seal-500'),
          100: c('seal-100'),
        },
        /* Amber: Low confidence (<0.80), arithmetic mismatch, warnings */
        amber: {
          700: c('amber-700'),
          600: c('amber-600'),
          500: c('amber-500'),
          100: c('amber-100'),
        },
        /* Crimson: Errors, malware, rejected, destructive */
        crimson: {
          700: c('crimson-700'),
          600: c('crimson-600'),
          500: c('crimson-500'),
          100: c('crimson-100'),
        },

        /* Semantic Aliases */
        canvas: c('bg-canvas'),
        surface: 'rgb(var(--bg-surface) / <alpha-value>)',
        sunken: c('bg-sunken'),
        evidence: c('evidence'),
        human: c('human'),
        authority: c('authority'),
        attention: c('attention'),
        danger: c('danger'),

        /* shadcn compatible mappings */
        background: c('bg-canvas'),
        foreground: c('text-body'),
        card: {
          DEFAULT: 'rgb(var(--bg-surface) / <alpha-value>)',
          foreground: c('text'),
        },
        popover: {
          DEFAULT: 'rgb(var(--bg-surface) / <alpha-value>)',
          foreground: c('text'),
        },
        primary: {
          DEFAULT: c('action'),
          foreground: '#FFFFFF',
        },
        secondary: {
          DEFAULT: c('slate-100'),
          foreground: c('slate-700'),
        },
        muted: {
          DEFAULT: c('slate-100'),
          foreground: c('slate-500'),
        },
        accent: {
          DEFAULT: c('lens-50'),
          foreground: c('lens-700'),
        },
        destructive: {
          DEFAULT: c('danger'),
          foreground: '#FFFFFF',
        },
        border: c('border'),
        input: c('border'),
        ring: c('focus'),
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        full: 'var(--radius-full)',
      },
      boxShadow: {
        'subtle': 'var(--shadow-1)',
        'card': 'var(--shadow-2)',
        'elevated': 'var(--shadow-3)',
        'modal': 'var(--shadow-4)',
      },
      transitionDuration: {
        instant: 'var(--dur-instant)',
        fast: 'var(--dur-fast)',
        base: 'var(--dur-base)',
        slow: 'var(--dur-slow)',
        deliberate: 'var(--dur-deliberate)',
        signature: 'var(--dur-signature)',
      },
      transitionTimingFunction: {
        standard: 'var(--ease-standard)',
        enter: 'var(--ease-enter)',
        exit: 'var(--ease-exit)',
        settle: 'var(--ease-settle)',
      },
      keyframes: {
        'scan-beam': {
          '0%, 100%': { transform: 'translateY(0%)', opacity: '0.4' },
          '50%': { transform: 'translateY(100%)', opacity: '0.9' },
        },
        'pulse-subtle': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        'seal-press': {
          '0%': { transform: 'scale(1.25)', opacity: '0' },
          '60%': { transform: 'scale(0.96)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'scan-beam': 'scan-beam 1.8s ease-in-out infinite',
        'pulse-subtle': 'pulse-subtle 1.8s ease-in-out infinite',
        'seal-press': 'seal-press 0.4s var(--ease-settle) forwards',
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
