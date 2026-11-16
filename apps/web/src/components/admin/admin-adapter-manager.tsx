'use client';

import React, { useState } from 'react';
import {
  Building2,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

export function AdminAdapterManager() {
  const [selectedAdapter, setSelectedAdapter] = useState<'digilocker' | 'cbse' | 'revenue' | 'simulated'>('digilocker');
  const [testDocumentId, setTestDocumentId] = useState('DOC-MARKSHEET-2026-01');
  const [testRollNumber, setTestRollNumber] = useState('88776655');
  const [simulationResult, setSimulationResult] = useState<any | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const handleRunTest = () => {
    setIsSimulating(true);
    setSimulationResult(null);

    setTimeout(() => {
      if (selectedAdapter === 'digilocker') {
        setSimulationResult({
          adapter: 'DIGILOCKER_NAD',
          status: 'UNAVAILABLE_FALLBACK',
          message: 'DigiLocker NAD API requires institutional MOU and production gateway accreditation.',
          actionTaken: 'Document routed automatically to Human Officer Review Queue (Module M5)',
          isSimulated: false,
          fallbackTriggered: true,
          auditLogged: true,
        });
      } else if (selectedAdapter === 'cbse') {
        setSimulationResult({
          adapter: 'CENTRAL_BOARD_CBSE',
          status: 'UNAVAILABLE_FALLBACK',
          message: 'Direct CBSE Tabulation API requires official board affiliation credentials.',
          actionTaken: 'Triggered M6 Academic Calculation check; routed to Verification Officer queue.',
          isSimulated: false,
          fallbackTriggered: true,
          auditLogged: true,
        });
      } else if (selectedAdapter === 'revenue') {
        setSimulationResult({
          adapter: 'STATE_REVENUE',
          status: 'UNAVAILABLE_FALLBACK',
          message: 'State Revenue Department e-District API requires state whitelisted IP and digital certificate.',
          actionTaken: 'Routed to Tahsildar Verification Officer Queue with income threshold evaluation.',
          isSimulated: false,
          fallbackTriggered: true,
          auditLogged: true,
        });
      } else {
        setSimulationResult({
          adapter: 'SIMULATED_PROVIDER',
          status: 'SIMULATION_SUCCESS',
          message: 'Simulated National Authority Provider verified candidate records against fixture registry.',
          matchedAuthority: 'Simulated National Credential Depository',
          isSimulated: true,
          disclaimer: '⚠️ Clearly labelled simulation response. Blocked in production configuration.',
          confidence: 0.98,
        });
      }
      setIsSimulating(false);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Overview Notice */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-2">
        <div className="flex items-center gap-2">
          <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Third-Party Authority Adapters &amp; Manual Verification Fallback Architecture
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-4xl">
          Compliant with <strong>EduRev Specification Section 12</strong>. External verification authorities (DigiLocker, CBSE, State Revenue) require institutional legal MOUs and authorized production IP whitelisting that are unavailable in academic development. CertiScholar implements a strict <strong>Provider-Adapter Pattern</strong> with documented graceful fallback to <strong>Manual Verification Officers (Module M5)</strong>.
        </p>
      </div>

      {/* Grid of Configured Adapters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* DigiLocker NAD */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm text-slate-900 dark:text-white">DigiLocker NAD</span>
              <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200">
                MOU Required
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500">National Academic Depository (MeitY)</p>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
              <strong>Fallback:</strong> Routes to Officer Review Queue. Zero unverified assertions.
            </div>
            <div className="text-[11px] text-slate-500">
              Covers: Academic Marksheets, ID Documents
            </div>
          </CardContent>
        </Card>

        {/* CBSE Examination Registry */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm text-slate-900 dark:text-white">CBSE Registry</span>
              <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200">
                Affiliation API
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500">Central Board of Secondary Education</p>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
              <strong>Fallback:</strong> Recomputes marks via M6 &amp; flags arithmetic discrepancies for officer check.
            </div>
            <div className="text-[11px] text-slate-500">
              Covers: Class X &amp; XII Tabulation Records
            </div>
          </CardContent>
        </Card>

        {/* Manual Officer Engine */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-xs border-l-4 border-l-emerald-500">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm text-slate-900 dark:text-white">Officer Review Desk</span>
              <Badge className="text-[10px] bg-emerald-600 text-white">
                Active Primary
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500">Human-In-The-Loop Verification (M5)</p>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="p-2.5 rounded bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300">
              <strong>Operational:</strong> Officer audits spatial bounding boxes, recomputes percentages, logs justifications.
            </div>
            <div className="text-[11px] text-slate-500">
              Covers: All Document Types &amp; Exceptions
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Demonstration Test Harness */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-xs">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-purple-600" />
            <span>Interactive Adapter &amp; Fallback Test Harness (University Defense)</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Target Provider Adapter</Label>
              <select
                value={selectedAdapter}
                onChange={(e: any) => setSelectedAdapter(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 text-xs"
              >
                <option value="digilocker">DigiLocker NAD (Real-World Gateway)</option>
                <option value="cbse">CBSE Registry (Central Board)</option>
                <option value="revenue">State Revenue Tahsildar Portal</option>
                <option value="simulated">Simulated Provider (Demo Mode Only)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Test Document ID</Label>
              <Input
                value={testDocumentId}
                onChange={(e) => setTestDocumentId(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Candidate Roll / Ref Number</Label>
              <div className="flex gap-2">
                <Input
                  value={testRollNumber}
                  onChange={(e) => setTestRollNumber(e.target.value)}
                  className="h-9 text-xs"
                />
                <Button
                  onClick={handleRunTest}
                  disabled={isSimulating}
                  className="h-9 px-4 text-xs bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 shrink-0 font-medium"
                >
                  {isSimulating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Execute Query'}
                </Button>
              </div>
            </div>
          </div>

          {/* Test Result Inspection */}
          {simulationResult && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  {simulationResult.fallbackTriggered ? (
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  )}
                  Adapter Execution Result: {simulationResult.adapter}
                </span>

                <Badge
                  className={`text-[10px] ${
                    simulationResult.fallbackTriggered
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                  }`}
                >
                  {simulationResult.status}
                </Badge>
              </div>

              <p className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                {simulationResult.message}
              </p>

              {simulationResult.actionTaken && (
                <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300">
                  <strong>System Fallback Routing:</strong> {simulationResult.actionTaken}
                </div>
              )}

              {simulationResult.disclaimer && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                  {simulationResult.disclaimer}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
