'use client';

import React, { useState, useEffect } from 'react';
import { cn } from '../../lib/utils';
import { AlertTriangle, CheckCircle2, RotateCcw, Play, Pause, ShieldCheck } from 'lucide-react';

interface SubjectMark {
  code: string;
  name: string;
  max: number;
  obtained: number;
  confidence: number;
  box: { top: number; left: number; width: number; height: number };
}

const SUBJECT_ROWS: SubjectMark[] = [
  { code: '301', name: 'English Core', max: 100, obtained: 78, confidence: 0.99, box: { top: 41, left: 14, width: 72, height: 5.5 } },
  { code: '041', name: 'Mathematics', max: 100, obtained: 92, confidence: 0.98, box: { top: 48, left: 14, width: 72, height: 5.5 } },
  { code: '042', name: 'Physics', max: 100, obtained: 85, confidence: 0.97, box: { top: 55, left: 14, width: 72, height: 5.5 } },
  { code: '043', name: 'Chemistry', max: 100, obtained: 81, confidence: 0.99, box: { top: 62, left: 14, width: 72, height: 5.5 } },
  { code: '083', name: 'Computer Science', max: 100, obtained: 94, confidence: 0.98, box: { top: 69, left: 14, width: 72, height: 5.5 } },
  { code: '048', name: 'Physical Education', max: 100, obtained: 88, confidence: 0.96, box: { top: 76, left: 14, width: 72, height: 5.5 } },
];

export function MarksheetReadingScene({ className }: { className?: string }) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [beamPosition, setBeamPosition] = useState(100); // 0 to 100%
  const [highlightedRow, setHighlightedRow] = useState<number | null>(null);

  // Scan beam animation loop
  useEffect(() => {
    if (!isPlaying) return;

    let startTime = performance.now();
    const duration = 3200; // 3.2s per Blueprint Page 57

    let animationFrameId: number;

    const tick = (now: number) => {
      const elapsed = (now - startTime) % duration;
      const progress = elapsed / duration;
      // Beam sweeps down from 5% to 92% in first 65% of cycle, then rests
      let pos = 100;
      if (progress < 0.65) {
        pos = (progress / 0.65) * 100;
      }
      setBeamPosition(pos);
      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPlaying]);

  return (
    <div className={cn('relative w-full max-w-2xl mx-auto select-none', className)}>
      {/* Top Controller Bar */}
      <div className="flex items-center justify-between px-3 py-1.5 mb-2 bg-ink-900/90 backdrop-blur-md rounded-t-lg border border-ink-800 text-xs text-slate-300">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-lens-400 animate-pulse" />
          <span className="font-mono text-[11px] tracking-wider text-lens-300 uppercase font-semibold">
            Signature Animation 3 · Live Document Reading
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-ink-800 hover:bg-ink-700 text-slate-300 hover:text-white transition-colors"
            title={isPlaying ? 'Pause simulation' : 'Play simulation'}
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span className="text-[10px] font-medium">{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            onClick={() => {
              setBeamPosition(0);
              setIsPlaying(true);
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-ink-800 hover:bg-ink-700 text-slate-300 hover:text-white transition-colors"
            title="Replay from start"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="text-[10px] font-medium">Replay</span>
          </button>
        </div>
      </div>

      {/* Main Document Canvas Card */}
      <div className="relative bg-white rounded-b-xl shadow-2xl border border-slate-200 overflow-hidden font-sans text-slate-800">
        {/* Paper Watermark & Header */}
        <div className="pt-6 pb-4 px-6 sm:px-8 border-b border-slate-200 text-center bg-radial from-slate-50 to-white">
          <div className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-mono text-slate-600 mb-2">
            <span>OFFICIAL MOCK SPECIMEN</span>
            <span>·</span>
            <span>CBSE / STATE BOARD CLASS XII</span>
          </div>
          <h2 className="text-sm sm:text-base font-serif font-bold text-ink-900 tracking-wide uppercase">
            State Board of Secondary Education
          </h2>
          <p className="text-[11px] text-slate-500 font-medium">
            Statement of Marks · Senior Secondary Examination 2024
          </p>

          {/* Student Bio Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 text-left text-xs">
            <div>
              <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-mono">Candidate Name</span>
              <span className="font-semibold text-slate-900 text-[11px]">AARAV SHARMA</span>
            </div>
            <div>
              <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-mono">Roll Number</span>
              <span className="font-mono font-medium text-slate-900 text-[11px]">2024-SC-04182</span>
            </div>
            <div>
              <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-mono">Date of Birth</span>
              <span className="font-mono text-slate-700 text-[11px]">14/03/2006</span>
            </div>
            <div>
              <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-mono">School</span>
              <span className="text-slate-700 text-[11px] truncate">Greenfield Sr. Sec.</span>
            </div>
          </div>
        </div>

        {/* Subjects & Marks Table */}
        <div className="px-6 sm:px-8 py-4 relative">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-mono uppercase text-slate-400">
                <th className="pb-1.5 font-semibold">Subject</th>
                <th className="pb-1.5 font-semibold text-right">Max</th>
                <th className="pb-1.5 font-semibold text-right">Obtained</th>
                <th className="pb-1.5 font-semibold text-right pr-2">Confidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SUBJECT_ROWS.map((row, idx) => {
                const isDiscovered = beamPosition >= (idx + 1) * 14;
                return (
                  <tr
                    key={row.code}
                    onMouseEnter={() => setHighlightedRow(idx)}
                    onMouseLeave={() => setHighlightedRow(null)}
                    className={cn(
                      'transition-colors text-[11px]',
                      highlightedRow === idx ? 'bg-lens-50/60' : 'hover:bg-slate-50/60'
                    )}
                  >
                    <td className="py-2 font-medium text-slate-800">
                      {row.name}{' '}
                      <span className="font-mono text-[9px] text-slate-400">({row.code})</span>
                    </td>
                    <td className="py-2 font-mono text-slate-500 text-right">{row.max}</td>
                    <td className="py-2 font-mono font-semibold text-slate-900 text-right">
                      {row.obtained}
                    </td>
                    <td className="py-2 font-mono text-right pr-2">
                      <span
                        className={cn(
                          'inline-block px-1.5 py-0.5 rounded text-[10px] transition-opacity duration-300 font-mono',
                          isDiscovered ? 'opacity-100' : 'opacity-20',
                          row.confidence >= 0.98
                            ? 'bg-lens-50 text-lens-700 border border-lens-200 font-medium'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        )}
                      >
                        {row.confidence.toFixed(2)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              {/* Grand Total Row */}
              <tr className="border-t-2 border-slate-200 text-xs font-semibold">
                <td className="pt-2 text-slate-900 font-mono">TOTAL AGGREGATE</td>
                <td className="pt-2 text-slate-600 font-mono text-right">600</td>
                <td className="pt-2 text-ink-900 font-mono font-bold text-right text-sm">518</td>
                <td className="pt-2 text-right pr-2">
                  <span className="inline-flex items-center gap-1 text-[10px] text-seal-700 font-mono">
                    <CheckCircle2 className="w-3 h-3 text-seal-600 inline" /> Recomputed
                  </span>
                </td>
              </tr>
              {/* Printed Percentage Row (with arithmetic discrepancy callout) */}
              <tr id="marksheet-percentage-row" className="bg-amber-50/70 text-xs border border-amber-200/80 rounded">
                <td className="py-2.5 px-2 font-semibold text-amber-950 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Printed Percentage on Page</span>
                </td>
                <td className="py-2.5 text-slate-500 font-mono text-right">—</td>
                <td className="py-2.5 text-right font-mono font-bold text-amber-900 text-sm">
                  88.33%
                </td>
                <td className="py-2.5 text-right pr-2">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-800 border border-amber-300">
                    Needs Check (0.71)
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Real Arithmetic Callout Floating Box (Blueprint Page 57) */}
          <div className="mt-4 p-3 rounded-lg bg-white border-2 border-amber-500/80 shadow-lg text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="p-1.5 rounded-md bg-amber-100 text-amber-800 shrink-0 mt-0.5">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-ink-900 font-sans">The Honesty Rule: Nothing Was Guessed</span>
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-lens-100 text-lens-800 font-semibold">
                    Arithmetic Recheck
                  </span>
                </div>
                <p className="text-slate-600 text-[11px] mt-0.5 leading-snug">
                  Printed says <strong className="text-amber-900 font-mono font-semibold">88.33%</strong>, but 518 / 600 recomputes to <strong className="text-lens-800 font-mono font-semibold">86.33%</strong>.
                  CertiScholar never guesses — it flags the variance and queues it for an officer.
                </p>
              </div>
            </div>
            <div className="shrink-0 flex items-center gap-2 self-end sm:self-center">
              <span className="px-2 py-1 rounded bg-ink-900 text-white font-mono text-[10px] font-medium tracking-tight">
                Triage: Queue to Officer
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Scanning Laser Beam Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 h-10 transition-transform duration-75"
          style={{
            top: `${Math.min(beamPosition, 85)}%`,
            background: 'linear-gradient(180deg, rgba(14, 124, 134, 0) 0%, rgba(14, 124, 134, 0.18) 70%, rgba(111, 208, 216, 0.6) 100%)',
            borderBottom: '2px solid rgba(14, 124, 134, 0.9)',
            boxShadow: '0 4px 14px rgba(14, 124, 134, 0.35)',
            opacity: beamPosition < 95 ? 1 : 0,
          }}
        >
          <div className="absolute right-4 -top-3 px-2 py-0.5 rounded bg-lens-600 text-white text-[9px] font-mono tracking-wider shadow-sm uppercase">
            OCR Scanning Lens (1.4s)
          </div>
        </div>
      </div>

      {/* Trust Indicator Underneath */}
      <div className="mt-3 flex items-center justify-between text-xs text-slate-500 px-2 font-sans">
        <span className="flex items-center gap-1.5 text-[11px]">
          <ShieldCheck className="w-3.5 h-3.5 text-lens-600" />
          <span>Real-time spatial bounding boxes mapped with PyMuPDF coordinate scaling</span>
        </span>
        <span className="font-mono text-[10px] text-slate-400">
          Latency: 1.4s · Zero Hallucination
        </span>
      </div>
    </div>
  );
}
