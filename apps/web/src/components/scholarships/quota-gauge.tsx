'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface QuotaGaugeProps {
  name: string;
  code?: string;
  placesLeft: number;
  totalPlaces: number;
  category?: string;
}

/**
 * Reusable SVG Quota Gauge (Blueprint Page 48 & Page 78)
 * Displays remaining scholarship places from server atomic quota counter.
 * Turns Amber when scarce (<= 3 places left). Recharts-free SVG implementation.
 */
export function QuotaGauge({
  name,
  code,
  placesLeft,
  totalPlaces,
  category,
}: QuotaGaugeProps) {
  const safeTotal = Math.max(1, totalPlaces);
  const safeLeft = Math.max(0, placesLeft);
  const percentLeft = Math.min(100, Math.round((safeLeft / safeTotal) * 100));
  const isScarce = safeLeft <= 3 && safeTotal > 3;

  // Gauge SVG Math (180-degree semi-circle arc)
  const radius = 38;
  const circumference = Math.PI * radius; // Half-circle perimeter
  const strokeDashoffset = circumference - (circumference * percentLeft) / 100;

  const colorClass = isScarce ? 'stroke-amber-500' : 'stroke-lens-600';
  const textColorClass = isScarce ? 'text-amber-800' : 'text-ink-900';
  const badgeColorClass = isScarce
    ? 'bg-amber-100 text-amber-800 border-amber-300'
    : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between space-y-3 font-sans transition-all hover:border-slate-300">
      {/* Top Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-xs text-ink-900 truncate" title={name}>
            {name}
          </h3>
          {code && (
            <p className="text-[10px] font-mono text-slate-400 truncate uppercase mt-0.5">
              {code} {category ? `· ${category}` : ''}
            </p>
          )}
        </div>
        {isScarce && (
          <span className="shrink-0 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
            Scarce
          </span>
        )}
      </div>

      {/* Center Metrics & Semi-Circle Gauge */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <div className="text-[11px] text-slate-500 font-medium">places left</div>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className={`text-3xl font-mono font-bold tracking-tight ${textColorClass}`}>
              {safeLeft}
            </span>
            <span className="text-xs font-mono text-slate-400">
              of {safeTotal}
            </span>
          </div>
        </div>

        {/* Recharts-Free Precision SVG Semi-Circle Gauge */}
        <div className="relative w-20 h-12 flex items-end justify-center overflow-hidden">
          <svg
            className="w-20 h-20 -rotate-180 transform"
            viewBox="0 0 100 100"
            aria-hidden="true"
          >
            {/* Background Track */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="8"
              strokeDasharray={circumference}
              strokeDashoffset="0"
            />
            {/* Active Gauge Fill */}
            <motion.circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              className={colorClass}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset }}
              transition={{ duration: 0.64, ease: [0.05, 0.7, 0.1, 1] }}
            />
          </svg>
          <div className="absolute bottom-0 text-[10px] font-mono font-semibold text-slate-500">
            {percentLeft}%
          </div>
        </div>
      </div>

      {/* Subtext info */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
        <span>Allocated: {safeTotal - safeLeft}</span>
        <span className={`px-1.5 py-0.2 rounded border text-[10px] ${badgeColorClass}`}>
          {safeLeft > 0 ? 'Accepting awards' : 'Quota full'}
        </span>
      </div>
    </div>
  );
}
