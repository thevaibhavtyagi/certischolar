'use client';

import React from 'react';
import Link from 'next/link';
import type {
  ScholarshipRecommendationItem,
  RecommendationCategory,
} from '@certischolar/shared';

interface RecommendationCardProps {
  recommendation: ScholarshipRecommendationItem;
  isSelectedForComparison: boolean;
  onToggleComparison: (scholarshipId: string) => void;
  onOpenExplainability: (recommendation: ScholarshipRecommendationItem) => void;
  onApply?: (scholarshipCode: string) => void;
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  recommendation,
  isSelectedForComparison,
  onToggleComparison,
  onOpenExplainability,
  onApply,
}) => {
  const {
    scholarshipId,
    scholarshipCode,
    scholarshipName,
    grantAmount,
    category,
    fundingOrganization,
    rank,
    compositeScore,
    recommendationCategory,
    m8EligibilityStatus,
    matchingFactors,
    missingInformation,
    daysUntilDeadline,
    nextRecommendedAction,
  } = recommendation;

  const getCategoryBadge = (cat: RecommendationCategory) => {
    switch (cat) {
      case 'STRONG_MATCH':
        return {
          bg: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300',
          label: 'Strong Match',
          dot: 'bg-emerald-500',
        };
      case 'POTENTIAL_MATCH':
        return {
          bg: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300',
          label: 'Potential Match',
          dot: 'bg-blue-500',
        };
      case 'REQUIRES_DOCUMENT_REVIEW':
        return {
          bg: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300',
          label: 'Review Pending',
          dot: 'bg-amber-500',
        };
      case 'REQUIRES_VERIFICATION':
        return {
          bg: 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950 dark:text-orange-300',
          label: 'Verification Pending',
          dot: 'bg-orange-500',
        };
      case 'INCOMPLETE_DOCUMENTS':
        return {
          bg: 'bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-950 dark:text-yellow-300',
          label: 'Missing Documents',
          dot: 'bg-yellow-500',
        };
      case 'ALREADY_APPLIED':
        return {
          bg: 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950 dark:text-purple-300',
          label: 'Already Applied',
          dot: 'bg-purple-500',
        };
      case 'DEADLINE_CLOSED':
        return {
          bg: 'bg-stone-100 text-stone-800 border-stone-300 dark:bg-stone-900 dark:text-stone-300',
          label: 'Window Closed',
          dot: 'bg-stone-400',
        };
      case 'NOT_ELIGIBLE':
      default:
        return {
          bg: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300',
          label: 'Not Eligible',
          dot: 'bg-rose-500',
        };
    }
  };

  const badge = getCategoryBadge(recommendationCategory);
  const safeMatchingFactors = matchingFactors || [];
  const safeMissingInfo = missingInformation || [];
  const safeNextAction = nextRecommendedAction || {
    actionType: 'VIEW_SCHOLARSHIP',
    label: 'View Scholarship',
    navigationRoute: '/scholarships',
    isActionableNow: true,
  };

  return (
    <div
      className={`relative flex flex-col justify-between rounded-xl border bg-white p-6 shadow-sm transition-all hover:shadow-md dark:bg-stone-900 ${
        isSelectedForComparison
          ? 'border-blue-600 ring-2 ring-blue-500/20 dark:border-blue-500'
          : 'border-stone-200 dark:border-stone-800'
      }`}
    >
      {/* Top Header: Rank, Category Badge & Comparison Checkbox */}
      <div>
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-stone-100 text-xs font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              #{rank}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.bg}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
              {badge.label}
            </span>
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200">
            <input
              type="checkbox"
              checked={isSelectedForComparison}
              onChange={() => onToggleComparison(scholarshipId)}
              className="h-4 w-4 rounded border-stone-300 text-blue-600 focus:ring-blue-500 dark:border-stone-700"
            />
            <span>Compare</span>
          </label>
        </div>

        {/* Title, Code & Organization */}
        <div className="mt-1">
          <h3 className="line-clamp-2 text-lg font-bold text-stone-900 dark:text-white">
            {scholarshipName}
          </h3>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
            <span className="font-mono font-medium text-stone-700 dark:text-stone-300">
              {scholarshipCode}
            </span>{' '}
            • {fundingOrganization} • <span className="font-medium text-stone-600 dark:text-stone-300">{category}</span>
          </p>
        </div>

        {/* Grant Amount & Match Score Bar */}
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-3 dark:bg-stone-800/60">
          <div>
            <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              Grant Benefit
            </span>
            <p className="text-base font-extrabold text-stone-900 dark:text-white">
              ₹{(grantAmount || 0).toLocaleString('en-IN')}
              <span className="text-xs font-normal text-stone-500"> / year</span>
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-stone-500 dark:text-stone-400">Match Score</span>
              <span className="font-bold text-stone-900 dark:text-white">{compositeScore ?? 0}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  compositeScore >= 80
                    ? 'bg-emerald-500'
                    : compositeScore >= 60
                    ? 'bg-blue-500'
                    : compositeScore >= 40
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${compositeScore}%` }}
              />
            </div>
          </div>
        </div>

        {/* Key Highlights / Matching Factors Preview */}
        <div className="mt-4 space-y-1.5">
          <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
            Key Factors:
          </span>
          {safeMatchingFactors.slice(0, 2).map((factor, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-xs text-stone-600 dark:text-stone-400">
              <svg
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
              <span className="line-clamp-1">{factor.title}: {factor.description}</span>
            </div>
          ))}

          {safeMissingInfo.length > 0 && recommendationCategory === 'INCOMPLETE_DOCUMENTS' && (
            <div className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
              <svg
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <span className="line-clamp-1">{safeMissingInfo[0]?.title || 'Missing required document'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Card Footer: Deadline & Action Buttons */}
      <div className="mt-6 border-t border-stone-100 pt-4 dark:border-stone-800">
        <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
          <span>
            {daysUntilDeadline !== undefined ? (
              <span className={daysUntilDeadline <= 14 ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>
                ⏳ {daysUntilDeadline} days remaining
              </span>
            ) : (
              '📅 Rolling applications'
            )}
          </span>
          <span>
            {m8EligibilityStatus === 'ELIGIBLE' ? (
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">✓ M8 Eligible</span>
            ) : m8EligibilityStatus === 'NOT_ELIGIBLE' ? (
              <span className="font-semibold text-rose-600 dark:text-rose-400">✕ M8 Ineligible</span>
            ) : (
              <span className="font-semibold text-amber-600 dark:text-amber-400">⚡ Check Pending</span>
            )}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          {/* Why is this recommended button */}
          <button
            type="button"
            onClick={() => onOpenExplainability(recommendation)}
            className="flex-1 rounded-lg border border-stone-300 bg-white py-2 px-3 text-center text-xs font-semibold text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            Why Recommended?
          </button>

          {/* Primary Action Button */}
          {recommendationCategory === 'ALREADY_APPLIED' ? (
            <Link
              href="/applications"
              className="flex-1 rounded-lg bg-emerald-50 border border-emerald-200 py-2 px-3 text-center text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 flex items-center justify-center gap-1 shadow-2xs"
            >
              <span>Track Application Status</span>
              <span>&rarr;</span>
            </Link>
          ) : safeNextAction.actionType === 'APPLY_NOW' ? (
            <button
              type="button"
              onClick={() => onApply?.(scholarshipCode)}
              className="flex-1 rounded-lg bg-blue-600 py-2 px-3 text-center text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
            >
              Apply Now
            </button>
          ) : (
            <a
              href={safeNextAction.navigationRoute}
              className={`flex-1 rounded-lg py-2 px-3 text-center text-xs font-semibold transition ${
                safeNextAction.isActionableNow
                  ? 'bg-stone-900 text-white hover:bg-black dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white'
                  : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
              }`}
            >
              {safeNextAction.label}
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
