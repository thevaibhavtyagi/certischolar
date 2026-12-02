'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  useApplications,
  useApplication,
  useDecideApplication,
  useReEvaluateApplication,
} from '../../hooks/use-applications';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from '../ui/table';
import {
  Award,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Eye,
  FileText,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import type {
  ScholarshipApplicationItem,
  ApplicationStatus,
  CriterionEvaluation,
} from '@certischolar/shared';
import { ExplainableEligibilityModal } from './explainable-eligibility-modal';
import {
  formatCriterionValue,
  resolveApplicationEvaluation,
  resolveScholarshipMeta,
} from './evaluation-helpers';

interface ScholarshipOfficerDeskProps {
  readOnly?: boolean;
}

export function ScholarshipOfficerDesk({ readOnly = false }: ScholarshipOfficerDeskProps) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
  const [explainApp, setExplainApp] = useState<ScholarshipApplicationItem | null>(null);
  const [isExplainModalOpen, setIsExplainModalOpen] = useState(false);

  // Decision state
  const [decisionAction, setDecisionAction] = useState<'AWARDED' | 'REJECTED'>('AWARDED');
  const [decisionRemarks, setDecisionRemarks] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  const { data, isLoading, isFetching, error: appsError, refetch } = useApplications({
    status: statusFilter as any,
    search: search.trim() || undefined,
  });

  const { data: selectedApp, isLoading: isAppLoading, refetch: refetchSelectedApp } = useApplication(
    selectedAppId || '',
    Boolean(selectedAppId)
  );
  const selectedEvaluation = resolveApplicationEvaluation(selectedApp);

  const explainAppId = explainApp ? String(explainApp.id || (explainApp as any)._id || '') : '';
  const { data: detailedExplainApp, isLoading: isExplainLoading } = useApplication(
    explainAppId,
    Boolean(isExplainModalOpen && explainAppId && !resolveApplicationEvaluation(explainApp))
  );
  const activeExplainApp = detailedExplainApp || explainApp;
  const activeExplainEvaluation = resolveApplicationEvaluation(activeExplainApp);

  const decideMutation = useDecideApplication();
  const reEvaluateMutation = useReEvaluateApplication();

  const handleOpenDecision = (app: ScholarshipApplicationItem) => {
    setSelectedAppId(String(app.id || (app as any)._id));
    setDecisionRemarks('');
    setRejectionReason('');
    setDecisionAction('AWARDED');
    setIsDecisionModalOpen(true);
  };

  const handleOpenExplain = (app: ScholarshipApplicationItem) => {
    setExplainApp(app);
    setIsExplainModalOpen(true);
  };

  const handleExecuteDecision = async () => {
    if (!selectedAppId) return;

    try {
      await decideMutation.mutateAsync({
        id: selectedAppId,
        input: {
          status: decisionAction,
          remarks: decisionRemarks.trim() || undefined,
          rejectionReason:
            decisionAction === 'REJECTED' ? rejectionReason.trim() || 'Criteria threshold not satisfied' : undefined,
          awardedAmount: decisionAction === 'AWARDED' ? selectedApp?.grantAmount : undefined,
        },
      });
      setIsDecisionModalOpen(false);
      refetch();
    } catch {
      // Toast handled by hook
    }
  };

  const handleReEvaluate = async () => {
    if (!selectedAppId) return;
    try {
      await reEvaluateMutation.mutateAsync(selectedAppId);
      await Promise.all([refetchSelectedApp(), refetch()]);
    } catch {
      // Toast handled by hook
    }
  };

  const getStatusBadge = (status: ApplicationStatus) => {
    switch (status) {
      case 'AWARDED':
        return (
          <Badge className="bg-emerald-600 text-white hover:bg-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Awarded
          </Badge>
        );
      case 'ELIGIBLE':
        return (
          <Badge className="bg-blue-600 text-white hover:bg-blue-700">
            <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Verified Eligible
          </Badge>
        );
      case 'INELIGIBLE':
        return (
          <Badge className="bg-rose-600 text-white hover:bg-rose-700">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Ineligible
          </Badge>
        );
      case 'REJECTED':
        return (
          <Badge className="bg-slate-700 text-white hover:bg-slate-800">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Rejected
          </Badge>
        );
      case 'UNDER_REVIEW':
        return (
          <Badge className="bg-[#E27335] text-white hover:bg-[#CC6328]">
            <Clock className="w-3.5 h-3.5 mr-1" /> Under Review
          </Badge>
        );
      case 'SUBMITTED':
      default:
        return (
          <Badge variant="outline" className="text-slate-600 border-slate-300">
            <Clock className="w-3.5 h-3.5 mr-1" /> Submitted
          </Badge>
        );
    }
  };

  const filterTabs = [
    { key: 'all', label: 'All Applications' },
    { key: 'PENDING_TRIAGE', label: 'Triage Queue' },
    { key: 'ELIGIBLE', label: 'Eligible for Award' },
    { key: 'INELIGIBLE', label: 'Ineligible' },
    { key: 'AWARDED', label: 'Awarded' },
    { key: 'REJECTED', label: 'Rejected' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-ink-900 flex items-center gap-2">
            <Award className="w-6 h-6 text-lens-600" />
            {readOnly
              ? 'Scholarship Applications · Explainable Criteria Review'
              : 'Scholarship Officer Review & Award Desk'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {readOnly
              ? 'Read-only eligibility inspection and deterministic rule evidence across candidate applications.'
              : 'Triage submitted applications, inspect explainable rule criteria, verify authority evidence, and record official award decisions.'}
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student or app #..."
              className="pl-9 text-sm"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="h-9 px-3 text-xs gap-1.5 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {appsError && (
        <div className="p-3.5 rounded-xl bg-crimson-50 border border-crimson-200 text-xs text-crimson-700 flex items-center justify-between gap-3">
          <span>
            <strong>Failed to load application queue:</strong>{' '}
            {(appsError as any)?.message || 'Check API connection and retry.'}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            className="h-7 px-2.5 text-[11px] border-crimson-200 text-crimson-700 hover:bg-crimson-100 shrink-0"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {filterTabs.map((tab) => (
          <Button
            key={tab.key}
            variant={statusFilter === tab.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-full text-xs px-3.5 ${
              statusFilter === tab.key
                ? 'bg-ink-900 hover:bg-ink-800 text-white shadow-cs-1'
                : 'text-slate-700'
            }`}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Applications Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table className="w-full">
            <TableHeader>
              <TableRow className="bg-slate-50 text-[11px]">
                <TableHead className="px-3 whitespace-nowrap">Application #</TableHead>
                <TableHead className="px-3">Candidate</TableHead>
                <TableHead className="px-3">Scholarship</TableHead>
                <TableHead className="px-2.5 whitespace-nowrap">Grant</TableHead>
                <TableHead className="px-2.5 whitespace-nowrap">Score</TableHead>
                <TableHead className="px-2.5 whitespace-nowrap">Status</TableHead>
                <TableHead className="px-3 text-right whitespace-nowrap">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-slate-400">
                    Loading scholarship application queue...
                  </TableCell>
                </TableRow>
              ) : data?.applications && data.applications.length > 0 ? (
                data.applications.map((app: any) => {
                  const appId = app.id || app._id;
                  const rowEvaluation = resolveApplicationEvaluation(app);
                  const rowSchMeta = resolveScholarshipMeta(app);
                  return (
                    <TableRow key={appId} className="text-sm hover:bg-slate-50/80">
                      <TableCell className="px-3 whitespace-nowrap">
                        {readOnly ? (
                          <button
                            type="button"
                            onClick={() => handleOpenExplain(app)}
                            className="font-mono text-[11.5px] font-semibold text-ink-900 hover:text-lens-600 transition-colors block text-left"
                          >
                            {app.applicationNumber}
                          </button>
                        ) : (
                          <Link
                            href={`/applications/${appId}`}
                            className="font-mono text-[11.5px] font-semibold text-ink-900 hover:text-lens-600 transition-colors block"
                          >
                            {app.applicationNumber}
                          </Link>
                        )}
                        <div className="text-[10.5px] text-slate-400 font-mono">
                          {new Date(app.submittedAt).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell className="px-3 max-w-[165px]">
                        {readOnly ? (
                          <span className="font-medium text-ink-900 block truncate text-xs">
                            {app.studentName || 'Student'}
                          </span>
                        ) : (
                          <Link
                            href={`/applications/${appId}`}
                            className="font-medium text-ink-900 hover:text-lens-600 transition-colors block truncate text-xs"
                          >
                            {app.studentName || 'Student'}
                          </Link>
                        )}
                        <div className="text-[11px] text-slate-500 truncate">{app.studentEmail}</div>
                      </TableCell>
                      <TableCell className="px-3 font-medium text-slate-800 max-w-[175px]">
                        <span className="line-clamp-2 text-xs leading-snug">
                          {rowSchMeta.name}
                        </span>
                      </TableCell>
                      <TableCell className="px-2.5 font-semibold text-emerald-700 whitespace-nowrap text-xs font-mono">
                        ₹{rowSchMeta.grantAmount.toLocaleString('en-IN')}
                      </TableCell>
                      <TableCell className="px-2.5 whitespace-nowrap">
                        {rowEvaluation?.eligibilityScore !== undefined ? (
                          <button
                            type="button"
                            onClick={() => handleOpenExplain(app)}
                            title="Open Explainable Criteria Breakdown"
                            className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200/70 px-2 py-0.5 rounded font-mono text-xs transition-colors"
                          >
                            <span>{rowEvaluation.eligibilityScore}%</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenExplain(app)}
                            className="text-xs text-slate-400 hover:text-slate-600 underline decoration-dotted"
                          >
                            N/A
                          </button>
                        )}
                      </TableCell>
                      <TableCell className="px-2.5 whitespace-nowrap">{getStatusBadge(app.status)}</TableCell>
                      <TableCell className="px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                            onClick={() => handleOpenExplain(app)}
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" /> Explainable Criteria
                          </Button>
                          {!readOnly && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs border-slate-300 text-ink-900 hover:bg-slate-50"
                                onClick={() => handleOpenDecision(app)}
                              >
                                <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Triage
                              </Button>
                              <Link href={`/applications/${appId}`}>
                                <Button
                                  size="sm"
                                  className="h-7 px-2.5 text-xs bg-lens-600 hover:bg-lens-700 text-white font-medium gap-1"
                                >
                                  <span>Workspace</span>
                                  <ArrowRight className="w-3 h-3" />
                                </Button>
                              </Link>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-slate-500">
                    <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    No scholarship applications found in this queue.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Inspect & Decision Dialog */}
      <Dialog open={isDecisionModalOpen} onOpenChange={setIsDecisionModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader className="border-b pb-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Award className="w-5 h-5 text-indigo-600" />
                  Application #{selectedApp?.applicationNumber}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Candidate: <strong className="text-slate-700">{selectedApp?.studentName}</strong> (
                  {selectedApp?.studentEmail}) | Scholarship:{' '}
                  <strong className="text-slate-700">{selectedApp?.scholarshipName}</strong>
                </DialogDescription>
              </div>

              {selectedApp && getStatusBadge(selectedApp.status)}
            </div>
          </DialogHeader>

          {isAppLoading ? (
            <div className="py-12 text-center text-slate-400">Loading details...</div>
          ) : selectedApp ? (
            <div className="space-y-4 py-2">
              {/* Quick Actions Header */}
              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="text-xs text-slate-600">
                  <span>Grant Amount: </span>
                  <strong className="text-sm font-bold text-emerald-700">
                    ₹{(selectedApp.grantAmount || 0).toLocaleString('en-IN')}
                  </strong>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (selectedApp) {
                        handleOpenExplain(selectedApp);
                      }
                    }}
                    className="text-xs border-slate-300 text-ink-900 hover:bg-slate-100"
                  >
                    <Eye className="w-3.5 h-3.5 mr-1.5" /> Explainable Criteria
                  </Button>
                  {!readOnly && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleReEvaluate}
                      disabled={reEvaluateMutation.isPending}
                      className="text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 mr-1.5 ${
                          reEvaluateMutation.isPending ? 'animate-spin' : ''
                        }`}
                      />
                      Re-evaluate Rules (M8)
                    </Button>
                  )}
                </div>
              </div>

              {/* Criterion Breakdown */}
              {selectedEvaluation && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    Automated Criteria Verification Findings ({selectedEvaluation.eligibilityScore}%)
                  </h4>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {selectedEvaluation.criteriaEvaluations.map(
                      (crit: CriterionEvaluation) => (
                        <div
                          key={crit.criterionId}
                          className="border border-slate-200 rounded p-2.5 text-xs bg-white flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-slate-900">{crit.name}</span>
                              <Badge variant="outline" className="text-[10px] uppercase">
                                {crit.category}
                              </Badge>
                              <span className="text-[10px] font-mono text-slate-500">
                                {crit.operator} {formatCriterionValue(crit.targetValue, crit)} · Actual:{' '}
                                {formatCriterionValue(crit.actualValue, crit)}
                              </span>
                            </div>
                            <p className="text-slate-600 mt-1">{crit.explanation}</p>
                            <span className="text-[10px] text-slate-400 block mt-1">
                              Source: {crit.dataSource}
                            </span>
                          </div>

                          <Badge
                            className={`text-[10px] shrink-0 ${
                              crit.isSatisfied
                                ? 'bg-emerald-600 text-white'
                                : crit.status === 'MISSING_DATA'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-rose-600 text-white'
                            }`}
                          >
                            {crit.status}
                          </Badge>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Decision Section */}
              {!readOnly && (
              <div className="border-t border-slate-200 pt-3 space-y-3">
                <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                  Record Officer Award Decision
                </h4>

                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    size="sm"
                    variant={decisionAction === 'AWARDED' ? 'default' : 'outline'}
                    onClick={() => setDecisionAction('AWARDED')}
                    className={
                      decisionAction === 'AWARDED'
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'border-slate-300'
                    }
                  >
                    <CheckCircle2 className="w-4 h-4 mr-1.5" /> Approve & Award
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={decisionAction === 'REJECTED' ? 'default' : 'outline'}
                    onClick={() => setDecisionAction('REJECTED')}
                    className={
                      decisionAction === 'REJECTED'
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'border-slate-300'
                    }
                  >
                    <XCircle className="w-4 h-4 mr-1.5" /> Reject Application
                  </Button>
                </div>

                {decisionAction === 'REJECTED' && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      Rejection Reason (Required)
                    </label>
                    <Input
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="e.g. Annual family income exceeds ₹2,50,000 threshold."
                      className="text-xs"
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Officer Remarks / Justification
                  </label>
                  <Textarea
                    value={decisionRemarks}
                    onChange={(e) => setDecisionRemarks(e.target.value)}
                    placeholder="Enter audit remarks, verified board roll number, or allocation notes..."
                    rows={2}
                    className="text-xs"
                  />
                </div>
              </div>
              )}
            </div>
          ) : null}

          <DialogFooter className="border-t pt-3">
            <Button variant="outline" size="sm" onClick={() => setIsDecisionModalOpen(false)}>
              {readOnly ? 'Close' : 'Cancel'}
            </Button>
            {!readOnly && (
              <Button
                size="sm"
                onClick={handleExecuteDecision}
                disabled={decideMutation.isPending || (decisionAction === 'REJECTED' && !rejectionReason.trim())}
                className={
                  decisionAction === 'AWARDED'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }
              >
                {decideMutation.isPending ? 'Saving...' : `Confirm ${decisionAction}`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {activeExplainApp && (
        <ExplainableEligibilityModal
          isOpen={isExplainModalOpen}
          onClose={() => setIsExplainModalOpen(false)}
          scholarshipName={resolveScholarshipMeta(activeExplainApp).name}
          evaluation={activeExplainEvaluation}
          applicationStatus={activeExplainApp.status}
          applicationNumber={activeExplainApp.applicationNumber}
          isLoading={Boolean(isExplainLoading && !activeExplainEvaluation)}
          roleMode="officer"
        />
      )}
    </div>
  );
}
