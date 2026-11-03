'use client';

import React from 'react';
import type { ScholarshipComparisonMatrix } from '@certischolar/shared';

interface ScholarshipComparisonModalProps {
  matrix: ScholarshipComparisonMatrix | null;
  isOpen: boolean;
  onClose: () => void;
  onApply?: (scholarshipCode: string) => void;
}

export const ScholarshipComparisonModal: React.FC<ScholarshipComparisonModalProps> = ({
  matrix,
  isOpen,
  onClose,
  onApply,
}) => {
  if (!isOpen || !matrix || matrix.scholarships.length === 0) return null;

  const { scholarships, attributes } = matrix;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-5xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 pb-4 dark:border-stone-800">
          <div>
            <h3 className="text-xl font-bold text-stone-900 dark:text-white">
              Side-by-Side Scholarship Comparison
            </h3>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              Comparing {scholarships.length} scholarships across eligibility, grant value, and document requirements
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Comparative Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            {/* Header Row: Scholarship Names */}
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-800">
                <th className="w-1/4 p-3 font-semibold text-stone-500 dark:text-stone-400">Feature</th>
                {scholarships.map((s) => (
                  <th key={s.id} className="p-3">
                    <span className="font-mono text-[11px] text-stone-500 dark:text-stone-400">{s.code}</span>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white line-clamp-1">{s.name}</h4>
                    <span className="mt-1 inline-block rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                      Match: {s.compositeScore}%
                    </span>
                  </th>
                ))}
              </tr>
            </thead>

            {/* Body Rows: Attributes */}
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {attributes.map((attr, idx) => (
                <tr
                  key={idx}
                  className={idx % 2 === 0 ? 'bg-stone-50/50 dark:bg-stone-800/30' : 'bg-white dark:bg-stone-900'}
                >
                  <td className="p-3 font-semibold text-stone-700 dark:text-stone-300">{attr.attributeName}</td>
                  {scholarships.map((s) => {
                    const val = attr.values[s.id];
                    return (
                      <td key={s.id} className="p-3 text-stone-800 dark:text-stone-200">
                        {val !== null && val !== undefined ? String(val) : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>

            {/* Footer Row: Actions */}
            <tfoot>
              <tr className="border-t border-stone-200 dark:border-stone-800">
                <td className="p-3 font-semibold text-stone-500">Action</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onApply?.(s.code);
                      }}
                      className="w-full rounded-lg bg-blue-600 py-2 px-3 text-center text-xs font-bold text-white shadow transition hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                    >
                      Apply Now →
                    </button>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Modal Close Button */}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 bg-white px-5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
          >
            Close Comparison
          </button>
        </div>
      </div>
    </div>
  );
};
