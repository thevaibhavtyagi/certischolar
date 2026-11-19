'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface TetherPoint {
  x: number;
  y: number;
}

interface EvidenceTetherProps {
  sourcePoint: TetherPoint | null; // Right-panel active field card anchor (left edge)
  targetPoint: TetherPoint | null; // Canvas bounding box anchor (right edge)
  variant?: 'lens' | 'amber' | 'indigo';
  visible: boolean;
}

/**
 * Signature Animation 5: Evidence Tether (Blueprint Page 45 & 75)
 * Draws a bezier curve connecting the active field in the right pane to
 * its source bounding box region on the document canvas.
 * Path draw 180ms enter curve, box pulses once.
 */
export function EvidenceTether({
  sourcePoint,
  targetPoint,
  variant = 'lens',
  visible,
}: EvidenceTetherProps) {
  const shouldReduceMotion = useReducedMotion();

  if (!visible || !sourcePoint || !targetPoint) {
    return null;
  }

  // Calculate cubic bezier control points
  const dx = Math.abs(sourcePoint.x - targetPoint.x);
  const cpOffset = Math.max(40, dx * 0.45);

  const p1x = targetPoint.x;
  const p1y = targetPoint.y;
  const p2x = sourcePoint.x;
  const p2y = sourcePoint.y;

  const cp1x = p1x + cpOffset;
  const cp1y = p1y;
  const cp2x = p2x - cpOffset;
  const cp2y = p2y;

  const pathData = `M ${p1x} ${p1y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2x} ${p2y}`;

  // Color tokens
  const strokeColor =
    variant === 'amber'
      ? 'rgb(199 122 0)' // amber-500
      : variant === 'indigo'
      ? 'rgb(61 84 196)' // indigo-600
      : 'rgb(14 124 134)'; // lens-600

  const glowColor =
    variant === 'amber'
      ? 'rgba(199, 122, 0, 0.25)'
      : variant === 'indigo'
      ? 'rgba(61, 84, 196, 0.25)'
      : 'rgba(14, 124, 134, 0.25)';

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <filter id="tether-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Subtle background glow trail */}
      <path
        d={pathData}
        fill="none"
        stroke={glowColor}
        strokeWidth={6}
        strokeLinecap="round"
      />

      {/* Core tether line with enter animation */}
      <motion.path
        d={pathData}
        fill="none"
        stroke={strokeColor}
        strokeWidth={2}
        strokeDasharray="4 3"
        strokeLinecap="round"
        initial={shouldReduceMotion ? { opacity: 1, pathLength: 1 } : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.05, 0.7, 0.1, 1] }}
      />

      {/* Target anchor point (on bounding box) */}
      <circle
        cx={p1x}
        cy={p1y}
        r={3.5}
        fill={strokeColor}
        className="ring-2 ring-white"
      />

      {/* Source anchor point (on field card) */}
      <circle
        cx={p2x}
        cy={p2y}
        r={3.5}
        fill={strokeColor}
        className="ring-2 ring-white"
      />
    </svg>
  );
}
