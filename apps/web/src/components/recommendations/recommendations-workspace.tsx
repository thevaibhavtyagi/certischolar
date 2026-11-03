'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useRecommendations } from '../../hooks/use-recommendations';
import { RecommendationCard } from './recommendation-card';
import { ExplainableRecommendationDrawer } from './explainable-recommendation-drawer';
import { ScholarshipComparisonModal } from './scholarship-comparison-modal';

export const RecommendationsWorkspace: React.FC = () => {
  const router = useRouter();
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'matchScore' | 'grantAmount' | 'deadline'>('matchScore');

  const queryParams = React.useMemo(
    () => ({
      sortBy,
      sortOrder: (sortBy === 'deadline' ? 'asc' : 'desc') as 'asc' | 'desc',
    }),
    [sortBy]
  );

  const {
    batch,
    recommendations,
    isLoading,
    isRefreshing,
    error,
    refreshRecommendations,
    selectedForComparison,
    toggleComparisonSelection,
    clearComparisonSelection,
    comparisonMatrix,
    setComparisonMatrix,
    runComparison,
    isComparing,
    selectedExplainItem,
    setSelectedExplainItem,
  } = useRecommendations(queryParams);

  // Filter recommendations based on active pill
  const filteredRecs = recommendations.filter((rec) => {
    if (selectedFilter === 'all') return true;
    if (selectedFilter === 'strong') return rec.recommendationCategory === 'STRONG_MATCH';
    if (selectedFilter === 'potential') return rec.recommendationCategory === 'POTENTIAL_MATCH';
    if (selectedFilter === 'action') {
      return [
        'INCOMPLETE_DOCUMENTS',
        'REQUIRES_DOCUMENT_REVIEW',
        'REQUIRES_VERIFICATION',
      ].includes(rec.recommendationCategory);
    }
    if (selectedFilter === 'applied') return rec.recommendationCategory === 'ALREADY_APPLIED';
    if (selectedFilter === 'ineligible') return rec.recommendationCategory === 'NOT_ELIGIBLE';
    return true;
  });

  const handleApply = (scholarshipCode: string) => {
    router.push(`/scholarships?apply=${encodeURIComponent(scholarshipCode)}`);
  };

  const strongMatchesCount = recommendations.filter((r) => r.recommendationCategory === 'STRONG_MATCH').length;
  const potentialMatchesCount = recommendations.filter((r) => r.recommendationCategory === 'POTENTIAL_MATCH').length;
  const actionRequiredCount = recommendations.filter((r) =>
    ['INCOMPLETE_DOCUMENTS', 'REQUIRES_DOCUMENT_REVIEW', 'REQUIRES_VERIFICATION'].includes(r.recommendationCategory)
  ).length;
  const alreadyAppliedCount = recommendations.filter((r) => r.recommendationCategory === 'ALREADY_APPLIED').length;
  const ineligibleCount = recommendations.filter((r) => r.recommendationCategory === 'NOT_ELIGIBLE').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
              Scholarship Recommendations
            </h1>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              M9 AI Guidance
            </span>
          </div>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Personalized, explainable scholarship opportunities synthesized from your verified academic records, reviewed documents, and eligibility evaluations.
          </p>
        </div>

        {/* Refresh Button & Timestamp */}
        <div className="flex items-center gap-3">
          {batch && (
            <span className="text-xs text-stone-400">
              Updated: {new Date(batch.lastRefreshedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}

          <button
            type="button"
            onClick={refreshRecommendations}
            disabled={isRefreshing}
            className="flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 shadow-sm transition hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            <svg
              className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-blue-600' : 'text-stone-500'}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {isRefreshing ? 'Refreshing...' : 'Refresh Matches'}
          </button>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Evaluated Fellowships</p>
          <p className="mt-1 text-2xl font-black text-stone-900 dark:text-white">
            {batch?.totalEvaluated ?? recommendations.length}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/20">
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">Strong Matches</p>
          <p className="mt-1 text-2xl font-black text-emerald-700 dark:text-emerald-400">{strongMatchesCount}</p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 shadow-sm dark:border-blue-900 dark:bg-blue-950/20">
          <p className="text-xs font-medium text-blue-800 dark:text-blue-300">Potential Matches</p>
          <p className="mt-1 text-2xl font-black text-blue-700 dark:text-blue-400">{potentialMatchesCount}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 shadow-sm dark:border-amber-900 dark:bg-amber-950/20">
          <p className="text-xs font-medium text-amber-800 dark:text-amber-300">Action Required</p>
          <p className="mt-1 text-2xl font-black text-amber-700 dark:text-amber-400">{actionRequiredCount}</p>
        </div>
      </div>

      {/* Filters & Sort Controls */}
      <div className="flex flex-col gap-4 border-b border-stone-200 pb-4 dark:border-stone-800 sm:flex-row sm:items-center sm:justify-between">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Opportunities', count: recommendations.length },
            { id: 'strong', label: 'Strong Matches', count: strongMatchesCount },
            { id: 'potential', label: 'Potential Matches', count: potentialMatchesCount },
            { id: 'action', label: 'Action Required', count: actionRequiredCount },
            { id: 'applied', label: 'Already Applied', count: alreadyAppliedCount },
            { id: 'ineligible', label: 'Not Eligible', count: ineligibleCount },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setSelectedFilter(pill.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                selectedFilter === pill.id
                  ? 'bg-blue-600 text-white shadow-sm dark:bg-blue-500'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700'
              }`}
            >
              {pill.label} {pill.count !== undefined ? `(${pill.count})` : ''}
            </button>
          ))}
        </div>

        {/* Sort Selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-stone-500">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="rounded-lg border border-stone-300 bg-white py-1.5 px-2.5 text-xs font-semibold text-stone-700 shadow-sm focus:border-blue-500 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
          >
            <option value="matchScore">Best Match Score</option>
            <option value="grantAmount">Highest Grant Amount</option>
            <option value="deadline">Approaching Deadline</option>
          </select>
        </div>
      </div>

      {/* Floating Comparison Bar when items are selected */}
      {selectedForComparison.length > 0 && (
        <div className="sticky top-4 z-20 flex items-center justify-between rounded-xl border border-blue-300 bg-blue-50 p-4 shadow-lg dark:border-blue-800 dark:bg-blue-950">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
              {selectedForComparison.length}
            </span>
            <span className="text-xs font-semibold text-blue-900 dark:text-blue-200">
              {selectedForComparison.length} scholarship{selectedForComparison.length > 1 ? 's' : ''} selected for comparison (Max 3)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearComparisonSelection}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-200/60 dark:text-stone-300"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={runComparison}
              disabled={selectedForComparison.length < 2 || isComparing}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow transition hover:bg-blue-700 disabled:opacity-50"
            >
              {isComparing ? 'Comparing...' : 'Compare Side-by-Side →'}
            </button>
          </div>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-xl border border-stone-200 bg-stone-100 p-6 dark:border-stone-800 dark:bg-stone-800"
            />
          ))}
        </div>
      ) : filteredRecs.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 py-16 text-center dark:border-stone-800">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-400 dark:bg-stone-800">
            🔍
          </div>
          <h3 className="mt-3 text-base font-bold text-stone-900 dark:text-white">
            No scholarships found in this filter
          </h3>
          <p className="mt-1 max-w-sm text-xs text-stone-500">
            Try adjusting your category filter pills or refresh your recommendations against your uploaded documents.
          </p>
          <button
            type="button"
            onClick={() => setSelectedFilter('all')}
            className="mt-4 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-black dark:bg-stone-100 dark:text-stone-900"
          >
            Show All Opportunities
          </button>
        </div>
      ) : (
        /* Recommendations Grid */
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredRecs.map((rec) => (
            <RecommendationCard
              key={rec.scholarshipId}
              recommendation={rec}
              isSelectedForComparison={selectedForComparison.includes(rec.scholarshipId)}
              onToggleComparison={toggleComparisonSelection}
              onOpenExplainability={(item) => setSelectedExplainItem(item)}
              onApply={handleApply}
            />
          ))}
        </div>
      )}

      {/* Deep Explainability Drawer */}
      <ExplainableRecommendationDrawer
        recommendation={selectedExplainItem}
        isOpen={Boolean(selectedExplainItem)}
        onClose={() => setSelectedExplainItem(null)}
        onApply={handleApply}
      />

      {/* Side-by-Side Comparison Modal */}
      <ScholarshipComparisonModal
        matrix={comparisonMatrix}
        isOpen={Boolean(comparisonMatrix)}
        onClose={() => setComparisonMatrix(null)}
        onApply={handleApply}
      />
    </div>
  );
};
