'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useScholarships } from '../../hooks/use-scholarships';
import { useSubmitApplication, usePreCheckEligibility, useApplications } from '../../hooks/use-applications';
import { ExplainableEligibilityModal } from './explainable-eligibility-modal';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import {
  Award,
  Search,
  CheckCircle2,
  Building,
  Sparkles,
  Users,
  ArrowRight,
} from 'lucide-react';
import type { ScholarshipItem, EvaluationResultItem } from '@certischolar/shared';

export function ScholarshipCatalog() {
  const searchParams = useSearchParams();
  const applyParam = searchParams.get('apply');

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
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
  const submitApp = useSubmitApplication();
  const preCheck = usePreCheckEligibility();

  // Map applied scholarship IDs for instant visual status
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

  const categories = ['all', 'Merit', 'Merit-cum-Means', 'Special Category'];

  return (
    <div className="space-y-6">
      {/* Top Banner & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-900 to-slate-900 text-white p-6 rounded-2xl shadow-md">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Award className="w-7 h-7 text-amber-400" />
            Scholarship Discovery & Evaluation
          </h2>
          <p className="text-slate-300 text-sm mt-1 max-w-xl">
            Discover verified scholarships. CertiScholar evaluates your eligibility deterministically
            using authoritative marksheets, income certificates, and external verification records.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scholarships or providers..."
            className="pl-9 bg-slate-800/80 border-slate-700 text-white placeholder:text-slate-400 focus-visible:ring-indigo-400"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <Button
            key={cat}
            variant={selectedCategory === cat ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-full capitalize text-xs px-4 ${
              selectedCategory === cat
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {cat === 'all' ? 'All Opportunities' : cat}
          </Button>
        ))}
      </div>

      {/* Grid of Scholarships */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : data?.scholarships && data.scholarships.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.scholarships.map((sch: ScholarshipItem, idx: number) => {
            const schId = sch.id || (sch as any)._id || sch.code || `sch-${idx}`;
            const isAlreadyApplied = appliedScholarshipIds.has(String(schId)) || appliedScholarshipIds.has(String((sch as any)._id));

            return (
              <Card
                key={schId}
                className="flex flex-col justify-between border-slate-200 hover:shadow-lg transition-all hover:border-indigo-200"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="outline" className="border-indigo-200 text-indigo-700 bg-indigo-50/50">
                      {sch.category}
                    </Badge>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      {sch.code}
                    </span>
                  </div>
                  <CardTitle className="text-lg font-bold text-slate-900 mt-2 line-clamp-1">
                    {sch.name}
                  </CardTitle>
                  <CardDescription className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                    <Building className="w-3.5 h-3.5" /> {sch.fundingOrganization}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3.5 text-sm">
                  <p className="text-xs text-slate-600 line-clamp-2">{sch.description}</p>

                  {/* Key Numbers */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Grant Amount</span>
                      <strong className="text-sm font-bold text-emerald-700">
                        ₹{(sch.grantAmount || 0).toLocaleString('en-IN')}{' '}
                        <span className="text-[10px] text-slate-500 font-normal">/ yr</span>
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Slots Remaining</span>
                      <strong className="text-sm font-bold text-slate-800 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {Math.max(0, sch.maxRecipients - (sch.currentAwardedCount || 0))} / {sch.maxRecipients}
                      </strong>
                    </div>
                  </div>

                  {/* Criteria Tags */}
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">
                      Eligibility Criteria ({sch.criteria?.length || 0})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {sch.criteria?.slice(0, 3).map((crit, critIdx) => (
                        <Badge
                          key={`${schId}-crit-${crit.criterionId || critIdx}`}
                          variant="secondary"
                          className="text-[10px] font-normal px-2 py-0.5 bg-slate-100 text-slate-700"
                        >
                          {crit.name}
                        </Badge>
                      ))}
                      {sch.criteria && sch.criteria.length > 3 && (
                        <span className="text-[10px] text-slate-400 self-center">
                          +{sch.criteria.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="pt-3 border-t border-slate-100 flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                    onClick={() => handlePreCheck(sch)}
                    disabled={preCheck.isPending}
                  >
                    <Sparkles className="w-3.5 h-3.5 mr-1 text-indigo-600" /> Check Eligibility
                  </Button>

                  {isAlreadyApplied ? (
                    <Link href="/applications" className="flex-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full text-xs border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-semibold flex items-center justify-center gap-1 shadow-2xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Applied • View Status</span>
                        <ArrowRight className="w-3 h-3 ml-0.5 text-emerald-600" />
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      size="sm"
                      className="flex-1 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
                      onClick={() => handleApply(sch)}
                      disabled={submitApp.isPending}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />{' '}
                      {submitApp.isPending ? 'Applying...' : 'Apply Now'}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Award className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No Scholarships Found</h3>
          <p className="text-sm text-slate-500 max-w-sm mx-auto mt-1">
            Try adjusting your search keywords or category filters.
          </p>
        </div>
      )}

      {/* Explainable Eligibility Modal */}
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
