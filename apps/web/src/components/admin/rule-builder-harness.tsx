'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Play,
  Sparkles,
  Save,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { toast } from 'sonner';

interface RuleCondition {
  id: string;
  field: string;
  operator: string;
  value: string;
  type: 'Mandatory' | 'Weighted';
}

export function RuleBuilderHarness() {
  const [groupOp, setGroupOp] = useState<'ALL' | 'ANY'>('ALL');
  const [nestedGroupOp, setNestedGroupOp] = useState<'ALL' | 'ANY'>('ANY');

  // Top-level conditions
  const [conditions, setConditions] = useState<RuleCondition[]>([
    { id: '1', field: 'Percentage', operator: '≥', value: '85', type: 'Mandatory' },
    { id: '2', field: 'Family income', operator: '≤', value: '300000', type: 'Mandatory' },
  ]);

  // Nested conditions (Group 2)
  const [nestedConditions, setNestedConditions] = useState<RuleCondition[]>([
    { id: '3', field: 'Category', operator: 'IN', value: 'SC, ST, OBC', type: 'Weighted' },
    { id: '4', field: 'Domicile', operator: '=', value: 'Punjab', type: 'Weighted' },
  ]);

  // Test Harness Inputs (Blueprint Page 82)
  const [testPercentage, setTestPercentage] = useState<string>('86.33');
  const [testIncome, setTestIncome] = useState<string>('340000');
  const [testCategory, setTestCategory] = useState<string>('General');
  const [testDomicile, setTestDomicile] = useState<string>('Punjab');

  // Simulation Evaluation State
  const [evaluated, setEvaluated] = useState<boolean>(true);

  // Compute evaluation results based on test inputs
  const percentageMet = parseFloat(testPercentage || '0') >= 85;
  const incomeMet = parseFloat(testIncome || '0') <= 300000;
  const incomeOverDiff = parseFloat(testIncome || '0') - 300000;
  const categoryMet = ['SC', 'ST', 'OBC'].includes(testCategory.toUpperCase().trim());
  const domicileMet = testDomicile.trim().toLowerCase() === 'punjab';
  const nestedGroupMet = nestedGroupOp === 'ANY' ? (categoryMet || domicileMet) : (categoryMet && domicileMet);

  const overallEligible = percentageMet && incomeMet && nestedGroupMet;

  const handleRunEvaluation = () => {
    setEvaluated(true);
    toast.success('Hypothetical Evaluation Complete', {
      description: overallEligible ? 'Applicant satisfies all criteria.' : 'Hard condition failed: not eligible.',
    });
  };

  const handleAddCondition = () => {
    setConditions((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        field: 'Academic Score',
        operator: '≥',
        value: '75',
        type: 'Mandatory',
      },
    ]);
  };

  const handleRemoveCondition = (id: string) => {
    setConditions((prev) => prev.filter((c) => c.id !== id));
  };

  const handlePublish = () => {
    toast.success('Rule Version v2.4 Published', {
      description: 'Active policy updated. Existing submitted applications retain version v2.3.',
    });
  };

  return (
    <div className="space-y-6 font-sans">
      {/* ============================================================== */}
      {/* 1. HEADER (Blueprint Page 82)                                  */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-0.5">
            Scholarship rules &gt; Merit-cum-Means 2026
          </div>
          <h1 className="text-2xl font-semibold text-ink-900 tracking-tight">
            Rule builder
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            No-code rules with a live test harness. Changes publish without a deployment.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => toast.info('Draft saved locally')}
            className="h-8 px-3 text-xs border-slate-200 text-slate-700 hover:bg-slate-50 gap-1.5"
          >
            <Save className="h-3.5 w-3.5 text-slate-500" />
            <span>Save draft</span>
          </Button>
          <Button
            size="sm"
            onClick={handlePublish}
            className="h-8 px-3.5 text-xs bg-lens-600 hover:bg-lens-700 text-white font-medium shadow-2xs"
          >
            <span>Publish</span>
          </Button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. MAIN 2-COLUMN LAYOUT: BUILDER (LEFT) & TEST HARNESS (RIGHT) */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols): Eligibility Rules Tree */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-semibold text-ink-900">Eligibility rules</h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                Draft · unsaved
              </span>
            </div>

            {/* Root Group Operator Segmented Toggle */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setGroupOp('ALL')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold font-mono transition-colors ${
                      groupOp === 'ALL'
                        ? 'bg-ink-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-ink-900'
                    }`}
                  >
                    ALL of
                  </button>
                  <button
                    type="button"
                    onClick={() => setGroupOp('ANY')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold font-mono transition-colors ${
                      groupOp === 'ANY'
                        ? 'bg-ink-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-ink-900'
                    }`}
                  >
                    ANY of
                  </button>
                </div>
                <span className="text-xs text-slate-500">
                  {groupOp === 'ALL' ? 'every condition below must hold' : 'at least one condition must hold'}
                </span>
              </div>

              {/* Conditions List */}
              <div className="space-y-2 pt-1">
                {conditions.map((cond) => (
                  <div
                    key={cond.id}
                    className="flex items-center gap-2 bg-white p-2.5 rounded-lg border border-slate-200 text-xs"
                  >
                    {/* Field */}
                    <div className="w-36 font-medium text-ink-900">{cond.field}</div>

                    {/* Operator */}
                    <div className="w-12 text-center font-mono font-bold text-slate-600 bg-slate-100 py-1 rounded">
                      {cond.operator}
                    </div>

                    {/* Value */}
                    <Input
                      value={cond.value}
                      onChange={(e) => {
                        const val = e.target.value;
                        setConditions((prev) =>
                          prev.map((c) => (c.id === cond.id ? { ...c, value: val } : c))
                        );
                      }}
                      className="h-7 text-xs font-mono flex-1 bg-slate-50/50"
                    />

                    {/* Mandatory Badge */}
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-lens-50 text-lens-700 border border-lens-200">
                      {cond.type}
                    </span>

                    {/* Delete */}
                    <button
                      type="button"
                      onClick={() => handleRemoveCondition(cond.id)}
                      className="p-1 text-slate-400 hover:text-crimson-600 transition-colors"
                      aria-label="Remove condition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {/* Nested Group (Blueprint Page 82) */}
                <div className="p-3 bg-slate-100/70 rounded-lg border border-slate-200 space-y-2.5 ml-4">
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setNestedGroupOp('ALL')}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold font-mono transition-colors ${
                          nestedGroupOp === 'ALL'
                            ? 'bg-ink-900 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-ink-900'
                        }`}
                      >
                        ALL of
                      </button>
                      <button
                        type="button"
                        onClick={() => setNestedGroupOp('ANY')}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold font-mono transition-colors ${
                          nestedGroupOp === 'ANY'
                            ? 'bg-ink-900 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-ink-900'
                        }`}
                      >
                        ANY of
                      </button>
                    </div>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {nestedGroupOp === 'ANY' ? 'at least one' : 'all must hold'}
                    </span>
                  </div>

                  {nestedConditions.map((ncond) => (
                    <div
                      key={ncond.id}
                      className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200 text-xs"
                    >
                      <div className="w-28 font-medium text-ink-900">{ncond.field}</div>
                      <div className="w-12 text-center font-mono font-bold text-slate-600 bg-slate-100 py-0.5 rounded text-[11px]">
                        {ncond.operator}
                      </div>
                      <Input
                        value={ncond.value}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNestedConditions((prev) =>
                            prev.map((c) => (c.id === ncond.id ? { ...c, value: val } : c))
                          );
                        }}
                        className="h-6 text-xs font-mono flex-1 bg-slate-50/50"
                      />
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {ncond.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleAddCondition}
                  className="h-7 text-xs border-slate-200 text-slate-700 hover:bg-white gap-1"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add condition</span>
                </Button>
              </div>
            </div>

            {/* Plain-Language Preview Box (Blueprint Page 82, Item 4) */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Reads as
              </div>
              <p className="text-xs text-slate-700 leading-relaxed font-sans">
                Percentage is at least <strong>85%</strong>, and family income is at most{' '}
                <strong>₹3,00,000</strong>, and either category is one of{' '}
                <strong>SC, ST, OBC</strong> or domicile is <strong>Punjab</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Test with a Hypothetical Applicant (Blueprint Page 82) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-semibold text-ink-900 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-lens-600" />
                <span>Test with a hypothetical applicant</span>
              </h2>
              <span className="text-[10px] font-mono text-slate-400">Sandbox</span>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-600">Percentage</label>
                  <Input
                    value={testPercentage}
                    onChange={(e) => setTestPercentage(e.target.value)}
                    className="h-8 text-xs font-mono"
                    placeholder="86.33"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-600">Family income</label>
                  <Input
                    value={testIncome}
                    onChange={(e) => setTestIncome(e.target.value)}
                    className="h-8 text-xs font-mono"
                    placeholder="340000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-600">Category</label>
                  <Input
                    value={testCategory}
                    onChange={(e) => setTestCategory(e.target.value)}
                    className="h-8 text-xs font-mono"
                    placeholder="General"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-600">Domicile</label>
                  <Input
                    value={testDomicile}
                    onChange={(e) => setTestDomicile(e.target.value)}
                    className="h-8 text-xs font-mono"
                    placeholder="Punjab"
                  />
                </div>
              </div>

              <Button
                onClick={handleRunEvaluation}
                className="w-full h-8 text-xs bg-ink-900 hover:bg-ink-800 text-white font-medium gap-1.5 shadow-2xs"
              >
                <Play className="h-3 w-3" />
                <span>Evaluate</span>
              </Button>
            </div>

            {/* Test Results: Rule Cascade (Blueprint Page 82, Item 6) */}
            {evaluated && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-mono uppercase text-slate-400 font-semibold">
                    Evaluation Result
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                      overallEligible
                        ? 'bg-seal-50 text-seal-700 border border-seal-200'
                        : 'bg-crimson-50 text-crimson-700 border border-crimson-200'
                    }`}
                  >
                    Result: {overallEligible ? 'Eligible' : 'Not eligible'}
                  </span>
                </div>

                {/* Condition Breakdown */}
                <div className="space-y-2 text-xs">
                  {/* Condition 1 */}
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200 flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-seal-600" />
                        <span>Percentage ≥ 85</span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Applicant: {testPercentage}% (Passes threshold)
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-seal-700 font-semibold bg-seal-50 px-1.5 py-0.5 rounded">
                      Met
                    </span>
                  </div>

                  {/* Condition 2 */}
                  <div
                    className={`p-2.5 rounded border flex items-start justify-between gap-2 ${
                      incomeMet
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-crimson-50/50 border-crimson-200'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        {incomeMet ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-seal-600" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-crimson-600" />
                        )}
                        <span>Family income ≤ ₹3,00,000</span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {incomeMet
                          ? `Applicant: ₹${Number(testIncome).toLocaleString('en-IN')}`
                          : `Failed: ₹${Number(testIncome).toLocaleString('en-IN')} (₹${incomeOverDiff.toLocaleString('en-IN')} over ceiling)`}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                        incomeMet
                          ? 'text-seal-700 bg-seal-50'
                          : 'text-crimson-700 bg-crimson-50 border border-crimson-200'
                      }`}
                    >
                      {incomeMet ? 'Met' : 'Failed'}
                    </span>
                  </div>

                  {/* Condition 3 */}
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200 flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-seal-600" />
                        <span>Category or domicile</span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Domicile {testDomicile} satisfied
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-seal-700 font-semibold bg-seal-50 px-1.5 py-0.5 rounded">
                      Met
                    </span>
                  </div>
                </div>

                <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-600 font-mono">
                  <strong>Safety guarantee:</strong> Applications keep the exact rule version they were evaluated under.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
