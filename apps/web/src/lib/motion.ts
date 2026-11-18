/**
 * CertiScholar Motion Tokens & Animation Variants
 * Derived strictly from UI/UX & Frontend Blueprint (Chapter 5, Page 41)
 *
 * Rules:
 * 1. Cause is visible: every motion starts from user action or server event.
 * 2. State, not spectacle.
 * 3. Cheap properties only: transform, opacity, clip-path, strokeDashoffset.
 * 4. Max 1 ambient loop on screen (1.8s loop).
 * 5. Reduced motion is a design: under prefers-reduced-motion every animation has a defined static fallback.
 */

import type { Transition, Variants } from 'framer-motion';

// Duration Tokens (in seconds for Framer Motion)
export const duration = {
  instant: 0.09,    // 90ms - hover, press, checkbox
  fast: 0.15,       // 150ms - focus ring, tooltip, dropdown
  base: 0.24,       // 240ms - toast, tab underline, row expand
  slow: 0.4,        // 400ms - modal, drawer, panel resize
  deliberate: 0.64,  // 640ms - pipeline reveal, ledger tally, score ring
  signature: 1.2,   // 1200ms - seal press, tether draw (skippable)
  ambient: 1.8,     // 1800ms - scan beam, active-stage pulse (max 1 loop)
} as const;

// Easing Tokens (Cubic Bezier curves)
export const easing = {
  standard: [0.2, 0, 0, 1] as [number, number, number, number],
  enter: [0.05, 0.7, 0.1, 1] as [number, number, number, number],
  exit: [0.3, 0, 0.8, 0.15] as [number, number, number, number],
  settle: [0.34, 1.56, 0.64, 1] as [number, number, number, number],
} as const;

// Spring Configs
export const springs = {
  settle: {
    type: 'spring',
    stiffness: 420,
    damping: 34,
    mass: 1,
  } satisfies Transition,
  soft: {
    type: 'spring',
    stiffness: 220,
    damping: 26,
    mass: 1,
  } satisfies Transition,
} as const;

// Transition presets
export const transitions = {
  instant: { duration: duration.instant, ease: easing.standard } satisfies Transition,
  fast: { duration: duration.fast, ease: easing.standard } satisfies Transition,
  enter: { duration: duration.base, ease: easing.enter } satisfies Transition,
  exit: { duration: duration.fast, ease: easing.exit } satisfies Transition,
  modal: { duration: duration.slow, ease: easing.enter } satisfies Transition,
  settle: springs.settle,
  soft: springs.soft,
} as const;

// Standard Motion Variants (with instant static fallback for reduced-motion)
export const fadeIn: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: transitions.enter },
  exit: { opacity: 0, transition: transitions.exit },
};

export const slideUp: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: transitions.enter },
  exit: { opacity: 0, y: -8, transition: transitions.exit },
};

export const slideInFromRight: Variants = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0, transition: transitions.enter },
  exit: { opacity: 0, x: 24, transition: transitions.exit },
};

export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1, transition: transitions.modal },
  exit: { opacity: 0, scale: 0.96, transition: transitions.exit },
};

export const sealPress: Variants = {
  initial: { opacity: 0, scale: 1.25 },
  animate: {
    opacity: 1,
    scale: 1,
    transition: springs.settle,
  },
};

export const staggerContainer = (staggerChildren = 0.05): Variants => ({
  initial: {},
  animate: {
    transition: {
      staggerChildren,
    },
  },
});
