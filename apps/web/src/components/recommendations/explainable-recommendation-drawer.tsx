'use client';

import React, { useState } from 'react';
import type { ScholarshipRecommendationItem } from '@certischolar/shared';

interface ExplainableRecommendationDrawerProps {
  recommendation: ScholarshipRecommendationItem | null;
  isOpen: boolean;
  onClose: () => void;
  onApply?: (scholarshipCode: string) => void;
}

export const ExplainableRecommendationDrawer: React.FC<ExplainableRecommendationDrawerProps> = ({
  recommendation,
  isOpen,
  onClose,
  onApply,
}) => {
  const [activeTab, setActiveTab] = useState<'matches' | 'pending' | 'mandatory' | 'nextSteps'>('matches');

  if (!isOpen || !recommendation) return null;

  const {
    scholarshipCode,
    scholarshipName,
    grantAmount,
    fundingOrganization,
    compositeScore,
    recommendationCategory,
    m8EligibilityStatus,
    matchingFactors,
    pendingChecks,
    missingInformation,
    failedMandatoryFactors,
    nextRecommendedAction,
    daysUntilDeadline,
    requiredDocumentCategories,
  } = recommendation;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-sm transition-opacity">
      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div className="w-screen max-w-xl bg-white shadow-2xl dark:bg-stone-900">
          <div className="flex h-full flex-col">
            {/* Header */}
            <div className="border-b border-stone-200 bg-stone-50 px-6 py-5 dark:border-stone-800 dark:bg-stone-800/60">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    Match Score: {compositeScore}%
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-stone-900 dark:text-white">
                    {scholarshipName}
                  </h2>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    <span className="font-mono font-medium text-stone-700 dark:text-stone-300">
                      {scholarshipCode}
                    </span>{' '}
                    • {fundingOrganization} • ₹{grantAmount.toLocaleString('en-IN')}/year
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Status Pills */}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md border border-stone-200 bg-white px-2 py-1 font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  Recommendation: <strong className="capitalize">{recommendationCategory.replace(/_/g, ' ')}</strong>
                </span>
                <span className="rounded-md border border-stone-200 bg-white px-2 py-1 font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  M8 Eligibility: <strong>{m8EligibilityStatus.replace(/_/g, ' ')}</strong>
                </span>
                {daysUntilDeadline !== undefined && (
                  <span className="rounded-md border border-stone-200 bg-white px-2 py-1 font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    ⏳ {daysUntilDeadline} days left
                  </span>
                )}
              </div>

              {/* Tab Navigation */}
              <div className="mt-5 flex gap-2 border-b border-stone-200 text-xs font-semibold dark:border-stone-700">
                <button
                  type="button"
                  onClick={() => setActiveTab('matches')}
                  className={`border-b-2 pb-2 transition ${
                    activeTab === 'matches'
                      ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                      : 'border-transparent text-stone-500 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Why It Matches ({matchingFactors.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pending')}
                  className={`border-b-2 pb-2 transition ${
                    activeTab === 'pending'
                      ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                      : 'border-transparent text-stone-500 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Pending & Missing ({pendingChecks.length + missingInformation.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('mandatory')}
                  className={`border-b-2 pb-2 transition ${
                    activeTab === 'mandatory'
                      ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                      : 'border-transparent text-stone-500 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Criteria Check ({failedMandatoryFactors.length === 0 ? '✓ All Passed' : `${failedMandatoryFactors.length} Failed`})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('nextSteps')}
                  className={`border-b-2 pb-2 transition ${
                    activeTab === 'nextSteps'
                      ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                      : 'border-transparent text-stone-500 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Next Steps
                </button>
              </div>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Tab 1: Why It Matches */}
              {activeTab === 'matches' && (
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                    Verified Matching Criteria
                  </h4>
                  {matchingFactors.length === 0 ? (
                    <p className="text-xs text-stone-500">No matching criteria recorded.</p>
                  ) : (
                    matchingFactors.map((factor, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/30"
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-200 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                            ✓
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{factor.title}</span>
                        </div>
                        <p className="mt-1 text-stone-700 dark:text-stone-300">{factor.description}</p>
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                          <span className="font-medium text-stone-600 dark:text-stone-400">Source:</span>
                          <span className="rounded bg-white px-1.5 py-0.5 border border-stone-200 dark:bg-stone-800 dark:border-stone-700">
                            {factor.dataSource}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Tab 2: Pending Checks & Missing Information */}
              {activeTab === 'pending' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white">Pending Operational Checks</h4>
                    {pendingChecks.length === 0 ? (
                      <p className="mt-1 text-xs text-stone-500">No external verifications or desk reviews pending.</p>
                    ) : (
                      pendingChecks.map((check, idx) => (
                        <div
                          key={idx}
                          className="mt-2 rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/30"
                        >
                          <div className="font-bold text-stone-900 dark:text-white">{check.title}</div>
                          <p className="mt-1 text-stone-700 dark:text-stone-300">{check.description}</p>
                          <p className="mt-1 text-[11px] text-stone-500">Dependent: {check.dependentAuthority}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="border-t border-stone-200 pt-4 dark:border-stone-800">
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white">Missing Supporting Documents</h4>
                    {missingInformation.length === 0 ? (
                      <p className="mt-1 text-xs text-stone-500">All required documents have been uploaded.</p>
                    ) : (
                      missingInformation.map((info, idx) => (
                        <div
                          key={idx}
                          className="mt-2 rounded-lg border border-yellow-200 bg-yellow-50/50 p-3 text-xs dark:border-yellow-900 dark:bg-yellow-950/30"
                        >
                          <div className="font-bold text-stone-900 dark:text-white">{info.title}</div>
                          <p className="mt-1 text-stone-700 dark:text-stone-300">{info.description}</p>
                          <p className="mt-1.5 font-semibold text-yellow-800 dark:text-yellow-300">
                            Action: {info.actionRequired}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Mandatory Criteria Check */}
              {activeTab === 'mandatory' && (
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                    Authoritative M8 Eligibility Findings
                  </h4>
                  {failedMandatoryFactors.length === 0 ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs dark:border-emerald-900 dark:bg-emerald-950/40">
                      <p className="font-bold text-emerald-900 dark:text-emerald-200">
                        All Mandatory Conditions Satisfied
                      </p>
                      <p className="mt-1 text-emerald-700 dark:text-emerald-300">
                        The candidate meets all required academic thresholds, income caps, and verification conditions.
                      </p>
                    </div>
                  ) : (
                    failedMandatoryFactors.map((failed, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-rose-200 bg-rose-50/60 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/30"
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-200 text-rose-800 dark:bg-rose-900 dark:text-rose-200">
                            ✕
                          </span>
                          <span className="font-bold text-rose-900 dark:text-rose-200">{failed.title}</span>
                        </div>
                        <p className="mt-1 text-stone-700 dark:text-stone-300">{failed.description}</p>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                          <div className="rounded bg-white p-1.5 border border-stone-200 dark:bg-stone-800 dark:border-stone-700">
                            <span className="text-stone-500">Candidate Value:</span>{' '}
                            <strong className="text-stone-900 dark:text-white">{failed.currentValue}</strong>
                          </div>
                          <div className="rounded bg-white p-1.5 border border-stone-200 dark:bg-stone-800 dark:border-stone-700">
                            <span className="text-stone-500">Required:</span>{' '}
                            <strong className="text-stone-900 dark:text-white">{failed.requiredValue}</strong>
                          </div>
                        </div>
                      </div>
                    ))
                  )}

                  <div className="mt-4 rounded-lg bg-stone-100 p-3 text-[11px] text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                    <strong>Required Document Categories:</strong>{' '}
                    {requiredDocumentCategories.join(', ') || 'None specified'}
                  </div>
                </div>
              )}

              {/* Tab 4: Recommended Next Steps */}
              {activeTab === 'nextSteps' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/30">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      Recommended Action
                    </span>
                    <h4 className="mt-1 text-base font-extrabold text-stone-900 dark:text-white">
                      {nextRecommendedAction.label}
                    </h4>
                    <p className="mt-2 text-xs text-stone-600 dark:text-stone-300">
                      Based on your current document review state and eligibility score, this is the most effective
                      next step to secure this fellowship opportunity.
                    </p>
                  </div>

                  <div className="space-y-2 text-xs text-stone-700 dark:text-stone-300">
                    <p className="font-semibold text-stone-900 dark:text-white">Application Tips:</p>
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Review all declared marks and family income certificates before final submission.</li>
                      <li>Signed undertaking forms cannot be modified once an officer initiates desk triage.</li>
                      <li>Seat allocation is processed strictly based on verified merit-cum-means ranks.</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Action Bar */}
            <div className="border-t border-stone-200 bg-stone-50 p-4 dark:border-stone-800 dark:bg-stone-800/60 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
              >
                Close Drawer
              </button>

              {nextRecommendedAction.actionType === 'APPLY_NOW' ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onApply?.(scholarshipCode);
                  }}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                >
                  Proceed to Application →
                </button>
              ) : (
                <a
                  href={nextRecommendedAction.navigationRoute}
                  className="rounded-lg bg-stone-900 px-5 py-2 text-xs font-bold text-white hover:bg-black dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
                >
                  {nextRecommendedAction.label} →
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
