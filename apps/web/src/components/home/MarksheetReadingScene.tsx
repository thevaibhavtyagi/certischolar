'use client';

import React, { useState, useEffect, useRef } from 'react';
import { cn } from '../../lib/utils';
import { RotateCcw, AlertTriangle } from 'lucide-react';

export function MarksheetReadingScene({ className }: { className?: string }) {
  const [beamActive, setBeamActive] = useState(true);
  const [revealedBoxes, setRevealedBoxes] = useState<number[]>([]);
  const [calloutVisible, setCalloutVisible] = useState(false);
  const [tetherD, setTetherD] = useState<string>('');
  const [tetherPoints, setTetherPoints] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const flaggedBoxRef = useRef<HTMLSpanElement>(null);
  const calloutCardRef = useRef<HTMLDivElement>(null);

  const startSequence = () => {
    setBeamActive(false);
    setRevealedBoxes([]);
    setCalloutVisible(false);
    setTetherD('');
    setTetherPoints(null);

    // 1. Beam begins sweep
    setTimeout(() => {
      setBeamActive(true);
    }, 100);

    // 2. Boxes reveal progressively
    for (let i = 0; i <= 12; i++) {
      setTimeout(() => {
        setRevealedBoxes((prev) => (prev.includes(i) ? prev : [...prev, i]));
      }, 350 + i * 85);
    }

    // 3. Callout card appears
    setTimeout(() => {
      setCalloutVisible(true);
    }, 1450);
  };

  useEffect(() => {
    startSequence();
  }, []);

  // Update curved tether path whenever callout becomes visible or window resizes
  useEffect(() => {
    if (!calloutVisible) return;

    const updateTether = () => {
      if (typeof window === 'undefined' || window.innerWidth < 640) {
        setTetherD('');
        setTetherPoints(null);
        return;
      }

      if (!wrapRef.current || !flaggedBoxRef.current || !calloutCardRef.current) return;

      const wrapRect = wrapRef.current.getBoundingClientRect();
      const boxRect = flaggedBoxRef.current.getBoundingClientRect();
      const cardRect = calloutCardRef.current.getBoundingClientRect();

      const x1 = cardRect.right - wrapRect.left - 2;
      const y1 = cardRect.top + 38 - wrapRect.top;
      const x2 = boxRect.left + boxRect.width / 2 - wrapRect.left;
      const y2 = boxRect.bottom - wrapRect.top + 2;

      const cx1 = x1 + (x2 - x1) * 0.55;
      const cy1 = y1;
      const cx2 = x2;
      const cy2 = y1 + (y2 - y1) * 0.35;

      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      setTetherD(d);
      setTetherPoints({ x1, y1, x2, y2 });
    };

    const timer = setTimeout(updateTether, 50);
    window.addEventListener('resize', updateTether);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateTether);
    };
  }, [calloutVisible]);

  return (
    <div className={cn('relative w-full max-w-[530px] mx-auto select-none', className)}>
      <div ref={wrapRef} id="hero-scene-wrap" className="relative mx-auto">
        {/* SVG Curved Dashed Tether Line connecting callout card to 88.33% flagged box */}
        {tetherD && tetherPoints && (
          <svg
            className="pointer-events-none hidden sm:block absolute inset-0 w-full h-full z-30 overflow-visible"
            aria-hidden="true"
          >
            <path
              d={tetherD}
              fill="none"
              stroke="#C21F3A"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
            <circle cx={tetherPoints.x1} cy={tetherPoints.y1} r="4" fill="#C21F3A" />
            <circle cx={tetherPoints.x2} cy={tetherPoints.y2} r="4" fill="#C21F3A" />
          </svg>
        )}

        {/* Raster-free HTML/CSS Marksheet Specimen */}
        <div
          id="hero-doc-card"
          className="relative bg-[#FDFCFA] text-[#0E1F38] rounded-xl shadow-cs-3 border border-slate-200 p-5 sm:p-6 overflow-hidden"
        >
          {/* Signature Animation 3: Teal Scan Beam */}
          {beamActive && (
            <div
              className="absolute inset-x-0 h-14 bg-gradient-to-b from-[#6FD0D8]/0 via-[#6FD0D8]/35 to-[#12A0AB]/65 border-b-2 border-[#12A0AB] z-20 pointer-events-none animate-[scanSweep_2.2s_ease-in-out_infinite]"
              style={{
                animationDuration: '2.4s',
              }}
            />
          )}

          {/* Inner document double-rule frame */}
          <div className="border border-slate-300/90 p-4 sm:p-5 relative rounded-md bg-white">
            {/* Board Header */}
            <div className="flex items-start gap-3 border-b border-slate-300 pb-3 mb-3.5">
              <div className="w-9 h-9 rounded-full border-2 border-slate-400/70 bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                <div className="w-5 h-5 rounded-full border border-slate-400/60" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-serif-brand font-semibold text-[12.5px] sm:text-[13.5px] tracking-[0.04em] uppercase text-[#0E1F38]">
                  State Board of Secondary Education
                </div>
                <div className="font-serif-brand italic text-[11.5px] text-slate-600 mt-0.5">
                  Statement of Marks
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 mt-0.5 font-sans">
                  <span>Senior Secondary Examination,</span>
                  <span
                    className={cn(
                      'font-mono font-medium text-[11px] px-1.5 py-0.2 rounded-[3px] border transition-all duration-200',
                      revealedBoxes.includes(0)
                        ? 'border-[#12A0AB] bg-[#EEF9FA] text-[#0E1F38]'
                        : 'border-transparent text-slate-700'
                    )}
                  >
                    2024
                  </span>
                </div>
              </div>
            </div>

            {/* Candidate Identity Rows */}
            <div className="grid grid-cols-12 gap-y-1.5 text-[11px] mb-3.5">
              <div className="col-span-4 text-slate-500 self-center">Name of candidate</div>
              <div className="col-span-8">
                <span
                  className={cn(
                    'relative inline-block w-full px-2 py-0.5 rounded-[3px] border font-semibold tracking-wide text-[#0E1F38] transition-all duration-200',
                    revealedBoxes.includes(1)
                      ? 'border-[#12A0AB] bg-[#EEF9FA]/85 shadow-xs'
                      : 'border-transparent'
                  )}
                >
                  {revealedBoxes.includes(1) && (
                    <span className="absolute -top-3.5 left-0 px-1.5 py-[1px] bg-[#0E7C86] text-white text-[8.5px] font-sans font-medium rounded-t-sm">
                      Student name
                    </span>
                  )}
                  AARAV SHARMA
                </span>
              </div>

              <div className="col-span-4 text-slate-500 self-center">Roll number</div>
              <div className="col-span-8">
                <span
                  className={cn(
                    'inline-block px-2 py-0.5 rounded-[3px] border font-mono font-medium text-[#0E1F38] transition-all duration-200',
                    revealedBoxes.includes(2)
                      ? 'border-[#12A0AB] bg-[#EEF9FA]/85'
                      : 'border-transparent'
                  )}
                >
                  2024-SC-04182
                </span>
              </div>

              <div className="col-span-4 text-slate-500 self-center">Date of birth</div>
              <div className="col-span-8">
                <span
                  className={cn(
                    'inline-block px-2 py-0.5 rounded-[3px] border font-mono text-[#0E1F38] transition-all duration-200',
                    revealedBoxes.includes(3)
                      ? 'border-[#12A0AB] bg-[#EEF9FA]/85'
                      : 'border-transparent'
                  )}
                >
                  14/03/2006
                </span>
              </div>

              <div className="col-span-4 text-slate-500 self-center">School</div>
              <div className="col-span-8">
                <span
                  className={cn(
                    'inline-block w-full px-2 py-0.5 rounded-[3px] border text-[#0E1F38] truncate transition-all duration-200',
                    revealedBoxes.includes(4)
                      ? 'border-[#12A0AB] bg-[#EEF9FA]/85'
                      : 'border-transparent'
                  )}
                >
                  Greenfield Sr. Secondary School
                </span>
              </div>
            </div>

            {/* Subject Marks Table */}
            <div className="border-t border-b border-slate-300 py-1.5 mb-2">
              <div className="grid grid-cols-12 text-[9.5px] font-semibold uppercase tracking-wider text-slate-500 pb-1 border-b border-slate-200">
                <div className="col-span-7">Subject</div>
                <div className="col-span-2 text-right">Max</div>
                <div className="col-span-3 text-right pr-1">Obtained</div>
              </div>
              <div className="divide-y divide-slate-200/70 text-[11.5px] font-serif-brand">
                {[
                  { name: 'English', max: 100, obt: 78, idx: 5 },
                  { name: 'Mathematics', max: 100, obt: 92, idx: 6 },
                  { name: 'Physics', max: 100, obt: 85, idx: 7 },
                  { name: 'Chemistry', max: 100, obt: 81, idx: 8 },
                  { name: 'Computer Science', max: 100, obt: 94, idx: 9 },
                  { name: 'Physical Education', max: 100, obt: 88, idx: 10 },
                ].map((row) => (
                  <div key={row.name} className="grid grid-cols-12 items-center py-1">
                    <div className="col-span-7">{row.name}</div>
                    <div className="col-span-2 text-right font-mono text-[11px] text-slate-600">
                      {row.max}
                    </div>
                    <div className="col-span-3 flex justify-end">
                      <span
                        className={cn(
                          'font-mono text-[11px] px-1.5 rounded-[2px] border transition-all duration-200',
                          revealedBoxes.includes(row.idx)
                            ? 'border-[#12A0AB] bg-[#EEF9FA]/80'
                            : 'border-transparent text-slate-700'
                        )}
                      >
                        {row.obt}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals & Flagged Percentage Row */}
            <div className="space-y-1.5 text-[11.5px]">
              <div className="grid grid-cols-12 items-center font-semibold">
                <div className="col-span-7 uppercase tracking-wide text-[10.5px]">Total</div>
                <div className="col-span-2 text-right font-mono">600</div>
                <div className="col-span-3 flex justify-end">
                  <span
                    className={cn(
                      'font-mono px-1.5 rounded-[2px] border transition-all duration-200',
                      revealedBoxes.includes(11)
                        ? 'border-[#12A0AB] bg-[#EEF9FA]'
                        : 'border-transparent text-slate-700'
                    )}
                  >
                    518
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-12 items-center pt-0.5">
                <div className="col-span-7 text-slate-600">Percentage</div>
                <div className="col-span-5 flex justify-end">
                  <span
                    ref={flaggedBoxRef}
                    id="hero-flagged-box"
                    className={cn(
                      'relative inline-flex items-center px-2 py-0.5 rounded-[3px] border-2 font-mono font-semibold transition-all duration-300',
                      revealedBoxes.includes(12)
                        ? 'border-[#C21F3A] bg-[#FBE0E4]/75 text-[#A3182E] shadow-xs'
                        : 'border-transparent text-slate-800'
                    )}
                  >
                    {revealedBoxes.includes(12) && (
                      <span className="absolute -top-3.5 right-0 px-1.5 py-[1px] bg-[#C21F3A] text-white text-[8px] font-sans font-semibold rounded-t-sm whitespace-nowrap">
                        Percentage (printed)
                      </span>
                    )}
                    88.33 %
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-12 items-center pt-1 text-[10.5px]">
                <div className="col-span-4 text-slate-500">Result</div>
                <div className="col-span-8 font-semibold tracking-wide text-[#0E1F38]">
                  PASS · FIRST DIVISION
                </div>
              </div>
            </div>

            {/* Bottom issue date, mini seal & signature */}
            <div className="mt-4 pt-2.5 border-t border-slate-200 flex items-end justify-between text-[9.5px] text-slate-400">
              <div>
                <div>Date of issue: 12/07/2024</div>
                <div className="italic mt-0.5">This statement is issued for illustration only.</div>
              </div>
              <div className="text-right">
                <svg
                  width="68"
                  height="16"
                  viewBox="0 0 68 16"
                  fill="none"
                  className="ml-auto stroke-slate-400"
                  aria-hidden="true"
                >
                  <path
                    d="M3 12C11 3 17 13 25 7C33 1 39 12 47 8C55 3 60 10 65 6"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                </svg>
                <div>Controller of Examinations</div>
              </div>
            </div>
          </div>
        </div>

        {/* Floating Flagged Field Callout Card (Blueprint p. 57 item 5) */}
        {calloutVisible && (
          <div
            ref={calloutCardRef}
            id="hero-callout-card"
            className="mt-4 sm:mt-0 sm:absolute sm:-bottom-7 sm:-left-8 z-40 w-full sm:w-[292px] bg-white text-ink-900 rounded-xl shadow-cs-4 border border-slate-200 p-4 transition-all duration-300 animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[12.5px] font-semibold text-ink-900">Percentage (printed)</span>
              <span className="inline-flex items-center gap-1 px-2 h-[20px] rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold">
                Needs a check
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <div className="text-[11px] text-slate-500">Printed</div>
                <div className="font-mono text-[15px] font-semibold text-ink-900">88.33 %</div>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-16 h-1.5 bg-slate-200 rounded-full relative overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: '71%' }} />
                  {/* Threshold tick at 0.80 */}
                  <div className="absolute top-0 bottom-0 left-[80%] w-[1.5px] bg-ink-900/60" />
                </div>
                <span className="font-mono text-[12px] font-medium text-amber-700">0.71</span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-crimson-100/75 border border-crimson-500/30 text-crimson-700 text-[12px] leading-snug flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" />
              <div>
                <span className="font-medium">Marks add up to 86.33%.</span> Sent to an officer.
                <strong className="block mt-0.5">Nothing was guessed.</strong>
              </div>
            </div>
          </div>
        )}

        {/* Quiet replay control tucked under marksheet */}
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={startSequence}
            className="inline-flex items-center gap-1.5 text-[12px] text-slate-500 hover:text-lens-700 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Replay reading sequence</span>
          </button>
        </div>
      </div>
    </div>
  );
}
