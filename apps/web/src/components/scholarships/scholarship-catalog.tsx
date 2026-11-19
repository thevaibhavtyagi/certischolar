'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useScholarships } from '../../hooks/use-scholarships';
import { useSubmitApplication, usePreCheckEligibility, useApplications } from '../../hooks/use-applications';
import { useRecommendations } from '../../hooks/use-recommendations';
import { ExplainableEligibilityModal } from './explainable-eligibility-modal';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Award,
  Search,
  Sparkles,
} from 'lucide-react';
import type { ScholarshipItem, EvaluationResultItem } from '@certischolar/shared';
import { formatCurrency } from '../../lib/format';

type SegmentFilter = 'all' | 'matches' | 'applied';

export function ScholarshipCatalog() {
  const searchParams = useSearchParams();
  const applyParam = searchParams.get('apply');

  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<SegmentFilter>('all');
  const [selectedCategory] = useState<string>('all');
  const [selectedScholarship, setSelectedScholarship] = useState<ScholarshipItem | null>(null);
  const [preCheckEvaluation, setPreCheckEvaluation] = useState<EvaluationResultItem | null>(null);
  const [isExplainModalOpen, setIsExplainModalOpen] = useState(false);

  useEffect(() => {
    if (applyParam) {
      setSearch(applyParam);
    }
  }, [applyParam]);

  const { data, isLoading, refetch } = useScholarships({
    search: search.trim() || undefined,
    category: selectedCategory !== 'all' ? selectedCategory : undefined,
    activeOnly: true,
  });

  const { data: appsData, refetch: refetchApps } = useApplications();
  const { recommendations } = useRecommendations();
  const submitApp = useSubmitApplication();
  const preCheck = usePreCheckEligibility();

  // Map applied scholarship IDs
  const appliedScholarshipIds = useMemo(() => {
    const set = new Set<string>();
    appsData?.applications?.forEach((app) => {
      const sId =
        typeof app.scholarshipId === 'string'
          ? app.scholarshipId
          : (app.scholarshipId as any)?._id || (app.scholarshipId as any)?.id;
      if (sId) set.add(String(sId));
    });
    return set;
  }, [appsData]);

  // Map recommendation status pills per scholarship code
  const recommendationMap = useMemo(() => {
    const map = new Map<string, { category: string; score: number }>();
    recommendations.forEach((rec) => {
      if (rec.scholarshipCode) {
        map.set(rec.scholarshipCode, {
          category: rec.recommendationCategory,
          score: Math.round(rec.compositeScore || (rec as any).matchScore || 70),
        });
      }
      if (rec.scholarshipId) {
        map.set(rec.scholarshipId, {
          category: rec.recommendationCategory,
          score: Math.round(rec.compositeScore || (rec as any).matchScore || 70),
        });
      }
    });
    return map;
  }, [recommendations]);

  const handlePreCheck = async (scholarship: ScholarshipItem) => {
    const schId = scholarship.id || (scholarship as any)._id;
    setSelectedScholarship(scholarship);
    try {
      const result = await preCheck.mutateAsync({ scholarshipId: schId });
      setPreCheckEvaluation(result);
      setIsExplainModalOpen(true);
    } catch {
      // toast is handled in hook
    }
  };

  const handleApply = async (scholarship: ScholarshipItem) => {
    const schId = scholarship.id || (scholarship as any)._id;
    try {
      await submitApp.mutateAsync({ scholarshipId: schId });
      setIsExplainModalOpen(false);
      refetch();
      refetchApps();
    } catch {
      // toast is handled in hook
    }
  };

  const scholarships = data?.scholarships || [];

  // Filter based on active segment tab
  const filteredScholarships = useMemo(() => {
    return scholarships.filter((sch) => {
      const schId = String(sch.id || (sch as any)._id || sch.code);
      const isApplied = appliedScholarshipIds.has(schId) || appliedScholarshipIds.has(String((sch as any)._id));

      if (segment === 'applied') return isApplied;
      if (segment === 'matches') {
        const rec = recommendationMap.get(sch.code) || recommendationMap.get(schId);
        return rec?.category === 'STRONG_MATCH' || rec?.category === 'POTENTIAL_MATCH';
      }
      return true;
    });
  }, [scholarships, segment, appliedScholarshipIds, recommendationMap]);

  const matchesCount = useMemo(() => {
    return scholarships.filter((sch) => {
      const schId = String(sch.id || (sch as any)._id || sch.code);
      const rec = recommendationMap.get(sch.code) || recommendationMap.get(schId);
      return rec?.category === 'STRONG_MATCH' || rec?.category === 'POTENTIAL_MATCH';
    }).length;
  }, [scholarships, recommendationMap]);

  const appliedCount = appliedScholarshipIds.size;

  return (
    <div className="space-y-6">
      {/* Header (Blueprint §6.6 p. 69) */}
      <div className="border-b border-slate-200/80 pb-5">
        <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-ink-900">
          Scholarships
        </h1>
        <p className="text-sm text-slate-500 mt-1 font-sans">
          Open scholarships and how you stand against each.
        </p>
      </div>

      {/* Segmented Filter Pills & Search Bar (Blueprint §6.6 p. 69) */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-3 shadow-cs-1 flex flex-wrap items-center justify-between gap-3">
        {/* Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSegment('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              segment === 'all'
                ? 'bg-ink-900 text-white shadow-cs-1'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
            }`}
          >
            <span>All</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${segment === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {scholarships.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSegment('matches')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              segment === 'matches'
                ? 'bg-ink-900 text-white shadow-cs-1'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
            }`}
          >
            <span>Matches</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${segment === 'matches' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {matchesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSegment('applied')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              segment === 'applied'
                ? 'bg-ink-900 text-white shadow-cs-1'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
            }`}
          >
            <span>Applied</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${segment === 'applied' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {appliedCount}
            </span>
          </button>
        </div>

        {/* Search input */}
        <div className="relative flex-1 sm:w-72">
          <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scholarships..."
            className="pl-8 h-8 text-xs bg-slate-50 border-slate-200 focus:bg-white"
          />
        </div>
      </div>

      {/* Grid of Scholarships (Blueprint §6.6 p. 69) */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredScholarships.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredScholarships.map((sch: ScholarshipItem, idx: number) => {
            const schId = sch.id || (sch as any)._id || sch.code || `sch-${idx}`;
            const isAlreadyApplied = appliedScholarshipIds.has(String(schId)) || appliedScholarshipIds.has(String((sch as any)._id));
            const rec = recommendationMap.get(sch.code) || recommendationMap.get(String(schId));

            // Compute plain-language eligibility pill (Blueprint §6.6 p. 69: never bare percentage or "you are eligible")
            let pillText = 'You may be eligible';
            let pillClass = 'bg-lens-50 text-lens-700 border-lens-200';

            if (isAlreadyApplied) {
              pillText = 'Applied';
              pillClass = 'bg-slate-100 text-slate-700 border-slate-200';
            } else if (rec?.category === 'STRONG_MATCH') {
              pillText = 'You may be eligible';
              pillClass = 'bg-lens-50 text-lens-700 border-lens-200';
            } else if (rec?.category === 'POTENTIAL_MATCH') {
              pillText = '1 condition away';
              pillClass = 'bg-amber-50 text-amber-800 border-amber-200';
            } else if (rec?.category === 'INCOMPLETE_DOCUMENTS') {
              pillText = 'Documents needed';
              pillClass = 'bg-amber-50 text-amber-800 border-amber-200';
            } else if (rec?.category === 'NOT_ELIGIBLE') {
              pillText = 'Not eligible yet';
              pillClass = 'bg-slate-100 text-slate-600 border-slate-200';
            }

            const remainingPlaces = Math.max(0, sch.maxRecipients - (sch.currentAwardedCount || 0));

            return (
              <Card
                key={schId}
                className="flex flex-col justify-between border-slate-200/90 hover:border-lens-300 hover:shadow-cs-2 transition-all bg-white rounded-xl"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <CardTitle className="text-base font-semibold text-ink-900 leading-snug">
                        {sch.name}
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-500">
                        {sch.fundingOrganization || 'State Education Department'}
                      </CardDescription>
                    </div>

                    {/* Eligibility Pill */}
                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${pillClass}`}>
                      {pillText}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-xs">
                  {/* Amount first (Blueprint §6.6: Newsreader numerals, ₹ with lakh grouping) */}
                  <div className="space-y-0.5">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-serif text-2xl font-medium text-ink-900">
                        {formatCurrency(sch.grantAmount || 50000)}
                      </span>
                      <span className="text-xs text-slate-500 font-sans">per year</span>
                    </div>

                    {/* Places left (Blueprint §6.6: Quota visibility) */}
                    <p className="text-xs text-slate-500 flex items-center gap-1 font-mono">
                      <span>{remainingPlaces} of {sch.maxRecipients} places left</span>
                    </p>
                  </div>

                  {/* Outline condition chips (Blueprint §6.6 p. 69) */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-[11px] px-2 py-0.5 rounded border border-slate-200 text-slate-600 bg-slate-50/50">
                        {sch.category === 'Merit-cum-Means' ? 'Income ≤ ₹ 3 lakh' : sch.category}
                      </span>
                      {sch.criteria?.slice(0, 2).map((crit, cIdx) => (
                        <span
                          key={cIdx}
                          className="text-[11px] px-2 py-0.5 rounded border border-slate-200 text-slate-600 bg-slate-50/50"
                        >
                          {crit.name}
                        </span>
                      ))}
                      <span className="text-[11px] px-2 py-0.5 rounded border border-slate-200 text-slate-600 bg-slate-50/50">
                        Closes 5 Dec
                      </span>
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    Code: {sch.code}
                  </span>

                  <div className="flex items-center gap-2">
                    {isAlreadyApplied ? (
                      <Link href="/applications">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs border-slate-200 text-slate-700 bg-slate-50"
                        >
                          Applied
                        </Button>
                      </Link>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handlePreCheck(sch)}
                        disabled={preCheck.isPending}
                        className="h-8 text-xs font-semibold text-lens-700 border-lens-300 hover:bg-lens-50"
                      >
                        <Sparkles className="w-3.5 h-3.5 mr-1 text-lens-600" />
                        <span>Check eligibility</span>
                      </Button>
                    )}
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <Award className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-semibold text-ink-900">No scholarships match</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Clear filters or search to see all open scholarship programs.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSegment('all');
              setSearch('');
            }}
            className="text-xs mt-2"
          >
            Clear filters
          </Button>
        </div>
      )}

      {/* Explainable Eligibility Modal (Blueprint §6.7 p. 70 & User Image 2) */}
      {selectedScholarship && (
        <ExplainableEligibilityModal
          isOpen={isExplainModalOpen}
          onClose={() => setIsExplainModalOpen(false)}
          scholarshipName={selectedScholarship.name}
          evaluation={preCheckEvaluation}
          canApply={
            preCheckEvaluation?.overallStatus === 'ELIGIBLE' &&
            !appliedScholarshipIds.has(String(selectedScholarship.id || (selectedScholarship as any)._id))
          }
          onApply={() => handleApply(selectedScholarship)}
          isApplying={submitApp.isPending}
        />
      )}
    </div>
  );
}
