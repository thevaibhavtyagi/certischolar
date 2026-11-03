'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  FlaskConical,
  Sparkles,
  Play,
} from 'lucide-react';
import { useHypotheticalEvaluation } from '../../hooks/use-scholarships';
import type {
  ScholarshipItem,
  EvaluationResultItem,
  CriterionEvaluation,
} from '@certischolar/shared';

interface RuleSandboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  scholarship: ScholarshipItem | null;
}

export function RuleSandboxModal({
  isOpen,
  onClose,
  scholarship,
}: RuleSandboxModalProps) {
  const [academicPercentage, setAcademicPercentage] = useState<number>(82);
  const [sgpa, setSgpa] = useState<number>(8.5);
  const [annualIncome, setAnnualIncome] = useState<number>(180000);
  const [socialCategory, setSocialCategory] = useState<string>('OBC');
  const [domicileState, setDomicileState] = useState<string>('Maharashtra');
  const [hasMarksheet, setHasMarksheet] = useState(true);
  const [hasIncomeCert, setHasIncomeCert] = useState(true);
  const [hasIdentityDoc, setHasIdentityDoc] = useState(true);

  const [simResult, setSimResult] = useState<EvaluationResultItem | null>(null);

  const evalMutation = useHypotheticalEvaluation(scholarship?.id || '');

  const handleSimulate = async () => {
    if (!scholarship) return;
    try {
      const res = await evalMutation.mutateAsync({
        academicPercentage: Number(academicPercentage),
        sgpa: Number(sgpa),
        annualIncome: Number(annualIncome),
        socialCategory,
        domicileState,
        hasMarksheet,
        hasIncomeCert,
        hasIdentityDoc,
        hasPassedAllSubjects: true,
        isIncomeVerified: true,
      });
      setSimResult(res);
    } catch {
      // Toast handled by hook
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b pb-3">
          <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-indigo-600" />
            Hypothetical Rule Simulation Sandbox
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Simulate and verify scholarship rules for{' '}
            <strong className="text-slate-700">{scholarship?.name}</strong> without affecting real candidate records.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-sm">
          {/* Inputs Section */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Simulated Candidate Profile Inputs
            </h4>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Academic %
                </label>
                <Input
                  type="number"
                  value={academicPercentage}
                  onChange={(e) => setAcademicPercentage(Number(e.target.value))}
                  className="text-xs bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  SGPA / CGPA
                </label>
                <Input
                  type="number"
                  step="0.1"
                  value={sgpa}
                  onChange={(e) => setSgpa(Number(e.target.value))}
                  className="text-xs bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Annual Income (₹)
                </label>
                <Input
                  type="number"
                  value={annualIncome}
                  onChange={(e) => setAnnualIncome(Number(e.target.value))}
                  className="text-xs bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Social Category
                </label>
                <Select value={socialCategory} onValueChange={setSocialCategory}>
                  <SelectTrigger className="text-xs bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GENERAL">General</SelectItem>
                    <SelectItem value="OBC">OBC</SelectItem>
                    <SelectItem value="SC">SC</SelectItem>
                    <SelectItem value="ST">ST</SelectItem>
                    <SelectItem value="EWS">EWS</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Domicile State
                </label>
                <Input
                  value={domicileState}
                  onChange={(e) => setDomicileState(e.target.value)}
                  className="text-xs bg-white"
                />
              </div>
            </div>

            {/* Document toggles */}
            <div className="flex items-center gap-4 text-xs pt-1">
              <span className="font-medium text-slate-700">Uploaded Documents:</span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasMarksheet}
                  onChange={(e) => setHasMarksheet(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                Marksheet
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasIncomeCert}
                  onChange={(e) => setHasIncomeCert(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                Income Cert
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasIdentityDoc}
                  onChange={(e) => setHasIdentityDoc(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                Identity Doc
              </label>

              <Button
                size="sm"
                onClick={handleSimulate}
                disabled={evalMutation.isPending}
                className="ml-auto bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 px-3"
              >
                <Play className="w-3.5 h-3.5 mr-1" />
                {evalMutation.isPending ? 'Simulating...' : 'Run Simulation'}
              </Button>
            </div>
          </div>

          {/* Simulation Output */}
          {simResult && (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    Simulation Findings
                  </h4>
                  <span className="text-xs text-slate-500">
                    Match Score: <strong>{simResult.eligibilityScore}%</strong>
                  </span>
                </div>

                <Badge
                  className={`text-xs px-3 py-1 ${
                    simResult.overallStatus === 'ELIGIBLE'
                      ? 'bg-emerald-600 text-white'
                      : simResult.overallStatus === 'INCOMPLETE'
                      ? 'bg-slate-700 text-white'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {simResult.overallStatus}
                </Badge>
              </div>

              <Progress value={simResult.eligibilityScore} className="h-2" />

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {simResult.criteriaEvaluations.map((crit: CriterionEvaluation) => (
                  <div
                    key={crit.criterionId}
                    className="border border-slate-200 rounded p-2.5 text-xs bg-white flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{crit.name}</span>
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {crit.category}
                        </Badge>
                      </div>
                      <p className="text-slate-600 mt-1">{crit.explanation}</p>
                    </div>

                    <Badge
                      className={`text-[10px] shrink-0 ${
                        crit.isSatisfied
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {crit.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t pt-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close Sandbox
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
