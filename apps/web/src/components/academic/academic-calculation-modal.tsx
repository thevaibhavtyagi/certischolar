'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent } from '../ui/card';
import {
  Calculator,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Layers,
  Scale,
  ShieldAlert,
  BookOpen,
} from 'lucide-react';
import {
  useAcademicCalculation,
  useRecalculateAcademic,
} from '../../hooks/use-academic';
import { LoadingSpinner } from '../common/loading-spinner';

interface AcademicCalculationModalProps {
  documentId: string | null;
  documentFilename?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function AcademicCalculationModal({
  documentId,
  documentFilename,
  isOpen,
  onClose,
}: AcademicCalculationModalProps) {
  const {
    data: calc,
    isLoading,
    error,
    refetch,
  } = useAcademicCalculation(documentId || '', isOpen && Boolean(documentId));

  const recalculateMutation = useRecalculateAcademic();

  if (!isOpen || !documentId) return null;

  const handleRecalculate = () => {
    recalculateMutation.mutate({
      documentId,
      options: { force: true },
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'passed':
        return (
          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 text-xs">
            <CheckCircle2 className="h-3 w-3" />
            <span>Passed Consistency</span>
          </Badge>
        );
      case 'warning':
        return (
          <Badge className="bg-amber-500 hover:bg-[#E27335] text-white gap-1 text-xs">
            <AlertTriangle className="h-3 w-3" />
            <span>Minor Variance</span>
          </Badge>
        );
      case 'discrepancy_detected':
        return (
          <Badge className="bg-rose-600 hover:bg-rose-700 text-white gap-1 text-xs">
            <AlertTriangle className="h-3 w-3" />
            <span>Discrepancy Detected</span>
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-xs">
            <span>Incomplete Records</span>
          </Badge>
        );
    }
  };

  const getCheckStatusBadge = (status: 'PASS' | 'WARNING' | 'FAIL') => {
    switch (status) {
      case 'PASS':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="h-3 w-3" /> PASS
          </span>
        );
      case 'WARNING':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
            <AlertTriangle className="h-3 w-3" /> WARNING
          </span>
        );
      case 'FAIL':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
            <AlertTriangle className="h-3 w-3" /> DISCREPANCY
          </span>
        );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white">
        {/* Modal Header */}
        <DialogHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex flex-row items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Badge className="bg-indigo-600 text-white text-[11px] gap-1 px-2 py-0.5">
                <Calculator className="h-3 w-3" />
                Module M6
              </Badge>
              <span className="font-mono text-xs text-slate-500">
                ID: {calc?.publicDocumentId || documentId}
              </span>
              {calc?.overallStatus && getStatusBadge(calc.overallStatus)}
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900 mt-1">
              Academic Calculation & Consistency Engine
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Document: <span className="font-medium text-slate-800">{documentFilename || calc?.publicDocumentId}</span>
              {calc?.institutionName && ` • ${calc.institutionName}`}
              {calc?.examinationYear && ` • Passing Year: ${calc.examinationYear}`}
            </DialogDescription>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRecalculate}
              disabled={recalculateMutation.isPending}
              className="h-8 text-xs gap-1.5 text-slate-700"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${recalculateMutation.isPending ? 'animate-spin' : ''}`} />
              <span>{recalculateMutation.isPending ? 'Re-computing...' : 'Re-compute Math'}</span>
            </Button>
          </div>
        </DialogHeader>

        {/* Modal Body */}
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-3">
            <LoadingSpinner size="lg" />
            <p className="text-xs text-slate-500 font-medium">
              Executing academic calculation & consistency verification rules...
            </p>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-3 text-center">
            <div className="p-3 bg-rose-100 text-rose-600 rounded-full">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <h4 className="font-bold text-base text-slate-900">Academic Data Unavailable</h4>
            <p className="text-xs text-slate-500 max-w-md">
              {error.message || 'Unable to retrieve academic calculation records for this document.'}
            </p>
            <Button size="sm" variant="outline" onClick={() => refetch()} className="gap-1.5 text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
          </div>
        ) : calc ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Top Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Obtained / Max Marks */}
              <Card className="border-slate-200 shadow-xs bg-slate-50/50">
                <CardContent className="p-4 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Aggregate Marks
                  </span>
                  <div className="text-2xl font-bold text-slate-900">
                    {calc.calculatedValues.totalMarksObtained !== undefined ? (
                      <>
                        {calc.calculatedValues.totalMarksObtained}{' '}
                        <span className="text-base font-normal text-slate-400">
                          / {calc.calculatedValues.maximumMarks ?? '—'}
                        </span>
                      </>
                    ) : (
                      '—'
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {calc.subjects.length > 0
                      ? `${calc.subjects.length} evaluated subjects`
                      : 'Aggregate marks declared'}
                  </p>
                </CardContent>
              </Card>

              {/* Recomputed Percentage */}
              <Card className="border-indigo-100 shadow-xs bg-indigo-50/40">
                <CardContent className="p-4 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                    Recomputed Percentage
                  </span>
                  <div className="text-2xl font-bold text-indigo-700">
                    {calc.calculatedValues.calculatedPercentage !== undefined
                      ? `${calc.calculatedValues.calculatedPercentage.toFixed(2)}%`
                      : '—'}
                  </div>
                  <p className="text-[11px] text-indigo-600">
                    Formula: (Obtained / Max) × 100
                  </p>
                </CardContent>
              </Card>

              {/* Declared vs Difference */}
              <Card className="border-slate-200 shadow-xs bg-slate-50/50">
                <CardContent className="p-4 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Declared Percentage
                  </span>
                  <div className="text-2xl font-bold text-slate-900">
                    {calc.calculatedValues.declaredPercentage !== undefined
                      ? `${calc.calculatedValues.declaredPercentage.toFixed(2)}%`
                      : '—'}
                  </div>
                  {calc.calculatedValues.percentageDiscrepancy !== undefined && (
                    <div className="text-[11px] font-semibold">
                      {calc.calculatedValues.percentageDiscrepancy === 0 ? (
                        <span className="text-emerald-600">Exact match (0.00% diff)</span>
                      ) : (
                        <span className="text-rose-600">
                          Difference: {calc.calculatedValues.percentageDiscrepancy.toFixed(2)}%
                        </span>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* SGPA / CGPA */}
              <Card className="border-slate-200 shadow-xs bg-slate-50/50">
                <CardContent className="p-4 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Academic Grade / GPA
                  </span>
                  <div className="text-2xl font-bold text-slate-900">
                    {calc.calculatedValues.sgpa !== undefined
                      ? `SGPA: ${calc.calculatedValues.sgpa.toFixed(2)}`
                      : calc.calculatedValues.cgpa !== undefined
                      ? `CGPA: ${calc.calculatedValues.cgpa.toFixed(2)}`
                      : calc.calculatedValues.divisionOrGrade || 'Standard'}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Passing Status: {calc.calculatedValues.isPassed ? 'Passed' : 'Flagged'}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Main Tabs */}
            <Tabs defaultValue="consistency" className="space-y-4">
              <TabsList className="bg-slate-100 border border-slate-200 p-1">
                <TabsTrigger value="consistency" className="text-xs gap-1.5">
                  <Scale className="h-3.5 w-3.5" />
                  <span>Consistency Rules ({calc.consistencyChecks.length})</span>
                </TabsTrigger>
                <TabsTrigger value="subjects" className="text-xs gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Subject Breakdown ({calc.subjects.length})</span>
                </TabsTrigger>
                <TabsTrigger value="inputs" className="text-xs gap-1.5">
                  <Layers className="h-3.5 w-3.5" />
                  <span>Authoritative Inputs & Lineage ({calc.authoritativeInputs.length})</span>
                </TabsTrigger>
              </TabsList>

              {/* TAB 1: Consistency Rules */}
              <TabsContent value="consistency" className="space-y-3">
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
                  {calc.consistencyChecks.map((rule, idx) => (
                    <div
                      key={idx}
                      className={`p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                        rule.status === 'FAIL'
                          ? 'bg-rose-50/40'
                          : rule.status === 'WARNING'
                          ? 'bg-amber-50/30'
                          : 'bg-white'
                      }`}
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900">{rule.ruleName}</span>
                          <span className="font-mono text-[10px] text-slate-400">({rule.ruleId})</span>
                          {rule.requiresReview && (
                            <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                              Requires Officer Review
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{rule.explanation}</p>
                        {(rule.expectedValue || rule.observedValue) && (
                          <div className="flex flex-wrap items-center gap-3 text-xs pt-1 text-slate-500 font-mono">
                            {rule.expectedValue && (
                              <span>Expected: <strong className="text-slate-800">{rule.expectedValue}</strong></span>
                            )}
                            {rule.observedValue && (
                              <span>Observed: <strong className="text-slate-800">{rule.observedValue}</strong></span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="shrink-0 self-end sm:self-center">
                        {getCheckStatusBadge(rule.status)}
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>

              {/* TAB 2: Subjects Breakdown */}
              <TabsContent value="subjects" className="space-y-3">
                {calc.subjects.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-slate-200 rounded-xl bg-slate-50">
                    No individual subject rows were parsed in this document. Calculations performed on declared aggregate marks.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b border-slate-200 font-semibold">
                        <tr>
                          <th className="px-4 py-3">Subject Code</th>
                          <th className="px-4 py-3">Subject Name</th>
                          <th className="px-4 py-3 text-right">Marks / Max</th>
                          <th className="px-4 py-3 text-center">Grade / GP</th>
                          <th className="px-4 py-3 text-center">Credits</th>
                          <th className="px-4 py-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {calc.subjects.map((sub, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-mono text-slate-500">{sub.subjectCode || '—'}</td>
                            <td className="px-4 py-2.5 font-semibold text-slate-900">{sub.subjectName}</td>
                            <td className="px-4 py-2.5 text-right font-mono">
                              {sub.marksObtained !== undefined ? (
                                <>
                                  {sub.marksObtained}{' '}
                                  <span className="text-slate-400">/ {sub.maximumMarks ?? 100}</span>
                                </>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-center font-mono">
                              {sub.grade || (sub.gradePoint !== undefined ? `GP: ${sub.gradePoint}` : '—')}
                            </td>
                            <td className="px-4 py-2.5 text-center font-mono">{sub.credits ?? '—'}</td>
                            <td className="px-4 py-2.5 text-center">
                              {sub.isPass ? (
                                <span className="text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded text-[10px]">
                                  PASS
                                </span>
                              ) : (
                                <span className="text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded text-[10px]">
                                  FAIL
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </TabsContent>

              {/* TAB 3: Authoritative Inputs Lineage */}
              <TabsContent value="inputs" className="space-y-3">
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b border-slate-200 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Academic Field</th>
                        <th className="px-4 py-3">Authoritative Value</th>
                        <th className="px-4 py-3">Source Origin</th>
                        <th className="px-4 py-3">Confidence</th>
                        <th className="px-4 py-3">Audit Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {calc.authoritativeInputs.map((input, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-mono text-slate-700">{input.fieldName}</td>
                          <td className="px-4 py-2.5 font-bold text-slate-900">
                            {String(input.value ?? '—')}
                          </td>
                          <td className="px-4 py-2.5">
                            {input.source === 'm5_correction' ? (
                              <Badge className="bg-indigo-600 text-white text-[10px]">
                                M5 Human Correction
                              </Badge>
                            ) : input.source === 'm4_extraction' ? (
                              <Badge variant="outline" className="text-emerald-700 border-emerald-300 text-[10px]">
                                M4 Extracted Field
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px]">
                                M2 OCR Raw
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-slate-500">
                            {Math.round(input.confidence * 100)}%
                          </td>
                          <td className="px-4 py-2.5 text-slate-500 text-[11px] max-w-xs truncate">
                            {input.justification || 'Automated profile extraction'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
            </Tabs>

            {/* Authenticity Mandate Banner */}
            <div className="p-3.5 rounded-xl bg-slate-900 text-white text-xs flex items-start gap-2.5 shadow-sm">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-slate-300 leading-relaxed text-[11px]">
                <strong className="text-amber-300">Core Authenticity Principle:</strong>{' '}
                {calc.disclaimer}
              </div>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
