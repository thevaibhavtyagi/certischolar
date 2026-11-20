'use client';

import React, { useState } from 'react';
import {
  FileText,
  Sliders,
  Building2,
  Users,
  ShieldCheck,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../ui/button';
import { toast } from 'sonner';

type ConfigTab = 'profiles' | 'thresholds' | 'providers' | 'users' | 'retention' | 'health';

export function AdminConfigurationSuite({ initialTab = 'profiles' }: { initialTab?: ConfigTab }) {
  const [activeTab, setActiveTab] = useState<ConfigTab>(initialTab);

  // Thresholds state
  const [autoAssignThreshold, setAutoAssignThreshold] = useState<number>(0.7);
  const [identityThreshold, setIdentityThreshold] = useState<number>(0.9);
  const [numericalThreshold, setNumericalThreshold] = useState<number>(0.85);

  // Providers state
  const [digilockerEnabled, setDigilockerEnabled] = useState<boolean>(true);
  const [edistrictEnabled, setEdistrictEnabled] = useState<boolean>(false);

  // Retention state
  const [rejectedRetention, setRejectedRetention] = useState<string>('90 days');
  const [awardedRetention, setAwardedRetention] = useState<string>('7 years');
  const [auditRetention, setAuditRetention] = useState<string>('7 years');

  const tabs: { key: ConfigTab; label: string; icon: React.ElementType }[] = [
    { key: 'profiles', label: 'Extraction profiles', icon: FileText },
    { key: 'thresholds', label: 'Confidence thresholds', icon: Sliders },
    { key: 'providers', label: 'Verification providers', icon: Building2 },
    { key: 'users', label: 'Users and access', icon: Users },
    { key: 'retention', label: 'Retention policy', icon: ShieldCheck },
    { key: 'health', label: 'System health', icon: Activity },
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* ============================================================== */}
      {/* 1. HEADER (Blueprint Page 83)                                  */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900 tracking-tight">
            Configuration screens
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Six configuration surfaces required by the brief, designed as one consistent pattern.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => toast.success('Configuration synchronized with server')}
            className="h-8 px-3 text-xs border-slate-200 text-slate-600 hover:text-ink-900 gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync</span>
          </Button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. TABS BAR                                                    */}
      {/* ============================================================== */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl overflow-x-auto border border-slate-200">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-white text-ink-900 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-ink-900'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-lens-600' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* 3. SURFACE CONTENT CARDS (Blueprint Page 83)                   */}
      {/* ============================================================== */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
        {/* Surface 1: Extraction Profiles */}
        {activeTab === 'profiles' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-semibold text-ink-900">Extraction profiles</h3>
                <p className="text-xs text-slate-500">
                  Pre-configured field boundary rules and anchors per document type.
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-seal-50 text-seal-700 border border-seal-200">
                Published
              </span>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-ink-900">
                  Marksheet · profile v3
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  14 fields · keyword anchors · normalisers
                </span>
              </div>

              <div className="space-y-2 pt-1 text-xs">
                <div className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="font-medium text-slate-800">Student name</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-lens-50 text-lens-700 border border-lens-200">
                    required
                  </span>
                </div>
                <div className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="font-medium text-slate-800">Roll number</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-lens-50 text-lens-700 border border-lens-200">
                    required
                  </span>
                </div>
                <div className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="font-medium text-slate-800">Percentage</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                    optional
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Surface 2: Confidence Thresholds */}
        {activeTab === 'thresholds' && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-ink-900">Confidence thresholds</h3>
              <p className="text-xs text-slate-500">
                Shows the labelled-set error rate behind each value.
              </p>
            </div>

            <div className="space-y-4 max-w-xl">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">Classification auto-assign</span>
                  <span className="font-mono font-bold text-ink-900">{autoAssignThreshold}</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="0.95"
                  step="0.05"
                  value={autoAssignThreshold}
                  onChange={(e) => setAutoAssignThreshold(parseFloat(e.target.value))}
                  className="w-full accent-lens-600 cursor-pointer"
                />
                <div className="text-[11px] text-slate-400 font-mono">
                  Documents with classifier confidence ≥ 0.70 are categorized automatically.
                </div>
              </div>

              <div className="space-y-1.5 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">Field: names, IDs</span>
                  <span className="font-mono font-bold text-ink-900">{identityThreshold}</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="0.99"
                  step="0.01"
                  value={identityThreshold}
                  onChange={(e) => setIdentityThreshold(parseFloat(e.target.value))}
                  className="w-full accent-lens-600 cursor-pointer"
                />
                <div className="text-[11px] text-slate-400 font-mono">
                  Candidate identity fields require 0.90 confidence before skipping review.
                </div>
              </div>

              <div className="space-y-1.5 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">Field: marks, amounts</span>
                  <span className="font-mono font-bold text-ink-900">{numericalThreshold}</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="0.99"
                  step="0.01"
                  value={numericalThreshold}
                  onChange={(e) => setNumericalThreshold(parseFloat(e.target.value))}
                  className="w-full accent-lens-600 cursor-pointer"
                />
                <div className="text-[11px] text-slate-400 font-mono">
                  Numerical values below 0.85 trigger mandatory human review (M5).
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Surface 3: Verification Providers */}
        {activeTab === 'providers' && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-ink-900">Verification providers</h3>
              <p className="text-xs text-slate-500">
                Configure official issuing authority integration adapters (M7).
              </p>
            </div>

            <div className="space-y-3">
              {/* DigiLocker NAD */}
              <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-200 bg-white">
                <div className="space-y-0.5">
                  <div className="font-semibold text-sm text-ink-900 flex items-center gap-2">
                    <span>DigiLocker NAD</span>
                    <span className="px-2 py-0.2 rounded-full text-[10px] font-mono bg-seal-50 text-seal-700 border border-seal-200">
                      National Depository
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Direct integration with National Academic Depository marksheet registry.
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDigilockerEnabled(!digilockerEnabled)}
                  className={`h-7 text-xs font-mono font-medium ${
                    digilockerEnabled
                      ? 'bg-seal-50 text-seal-700 border-seal-200 hover:bg-seal-100'
                      : 'text-slate-600'
                  }`}
                >
                  {digilockerEnabled ? 'Enabled' : 'Disabled'}
                </Button>
              </div>

              {/* State e-District */}
              <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-200 bg-white">
                <div className="space-y-0.5">
                  <div className="font-semibold text-sm text-ink-900">State e-District</div>
                  <div className="text-xs text-slate-500">
                    State revenue department income and caste certificate lookup.
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEdistrictEnabled(!edistrictEnabled)}
                  className={`h-7 text-xs font-mono font-medium ${
                    edistrictEnabled
                      ? 'bg-seal-50 text-seal-700 border-seal-200'
                      : 'text-slate-500 bg-slate-50'
                  }`}
                >
                  {edistrictEnabled ? 'Enabled' : 'Disabled'}
                </Button>
              </div>

              {/* Simulated Provider (Blueprint Page 83 Guardrail) */}
              <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/50 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-sm text-ink-900 flex items-center gap-2">
                      <span>Simulated provider</span>
                      <span className="px-2 py-0.2 rounded text-[10px] font-mono font-semibold bg-amber-100 text-amber-800 border border-dashed border-amber-300">
                        SIMULATED
                      </span>
                    </div>
                    <div className="text-xs text-amber-900">
                      Mock fallback for local development and offline environments.
                    </div>
                  </div>
                </div>
                <div className="text-[11px] font-mono text-amber-800 flex items-center gap-1.5 pt-1">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span>Simulated provider is blocked in production configuration.</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Surface 4: Users and Access */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-semibold text-ink-900">Users and access</h3>
                <p className="text-xs text-slate-500">
                  Institutional staff roles and review permission management.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => toast.info('Staff invitation modal opened')}
                className="h-8 px-3 text-xs bg-lens-600 hover:bg-lens-700 text-white gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Invite user</span>
              </Button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-ink-900">Vikram Mehta</div>
                  <div className="text-[11px] text-slate-500 font-mono">Verification officer</div>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-seal-50 text-seal-700 border border-seal-200">
                  Active
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-ink-900">Ananya Deshmukh</div>
                  <div className="text-[11px] text-slate-500 font-mono">Scholarship officer</div>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-seal-50 text-seal-700 border border-seal-200">
                  Active
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-ink-900">Neha Kapoor</div>
                  <div className="text-[11px] text-slate-500 font-mono">Verification officer</div>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-amber-50 text-amber-700 border border-amber-200">
                  Invited
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Surface 5: Retention Policy */}
        {activeTab === 'retention' && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-ink-900">Retention policy</h3>
              <p className="text-xs text-slate-500">
                Institutional statutory compliance for document purge and audit archiving.
              </p>
            </div>

            <div className="space-y-3 max-w-xl text-xs">
              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50">
                <span className="font-medium text-slate-800">Rejected documents</span>
                <select
                  value={rejectedRetention}
                  onChange={(e) => {
                    setRejectedRetention(e.target.value);
                    toast.success(`Rejected documents retention set to ${e.target.value}`);
                  }}
                  className="font-mono font-bold text-ink-900 bg-white border border-slate-200 rounded px-2 py-1 text-xs"
                >
                  <option value="30 days">30 days</option>
                  <option value="90 days">90 days</option>
                  <option value="180 days">180 days</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50">
                <span className="font-medium text-slate-800">Awarded applications</span>
                <select
                  value={awardedRetention}
                  onChange={(e) => {
                    setAwardedRetention(e.target.value);
                    toast.success(`Awarded applications retention set to ${e.target.value}`);
                  }}
                  className="font-mono font-bold text-ink-900 bg-white border border-slate-200 rounded px-2 py-1 text-xs"
                >
                  <option value="3 years">3 years</option>
                  <option value="5 years">5 years</option>
                  <option value="7 years">7 years</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50">
                <span className="font-medium text-slate-800">Audit entries</span>
                <select
                  value={auditRetention}
                  onChange={(e) => {
                    setAuditRetention(e.target.value);
                    toast.success(`Audit entries retention set to ${e.target.value}`);
                  }}
                  className="font-mono font-bold text-ink-900 bg-white border border-slate-200 rounded px-2 py-1 text-xs"
                >
                  <option value="5 years">5 years</option>
                  <option value="7 years">7 years</option>
                  <option value="10 years">10 years</option>
                </select>
              </div>

              <div className="text-[11px] font-mono text-slate-400 pt-1">
                Policy conforms to UGC / AICTE statutory record retention mandates.
              </div>
            </div>
          </div>
        )}

        {/* Surface 6: System Health */}
        {activeTab === 'health' && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-ink-900">System health</h3>
              <p className="text-xs text-slate-500">
                Operational connectivity to microservices, queues, and databases.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
                <div className="text-slate-500 font-mono text-[11px]">API</div>
                <div className="text-sm font-bold text-seal-700 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-seal-600" />
                  <span>Healthy</span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
                <div className="text-slate-500 font-mono text-[11px]">OCR service</div>
                <div className="text-sm font-bold text-seal-700 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-seal-600" />
                  <span>Healthy</span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/50 space-y-1">
                <div className="text-amber-800 font-mono text-[11px]">Queue: ocr</div>
                <div className="text-sm font-bold text-amber-700 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>64 waiting</span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
                <div className="text-slate-500 font-mono text-[11px]">Redis</div>
                <div className="text-sm font-bold text-seal-700 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-seal-600" />
                  <span>Healthy</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
