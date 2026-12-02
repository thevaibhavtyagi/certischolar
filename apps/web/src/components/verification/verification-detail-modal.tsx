'use client';

import React, { useState } from 'react';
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
  AlertTriangle,
  RotateCcw,
  Building2,
  FileCheck2,
  History,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ShieldAlert as ShieldIcon,
  ShieldCheck,
  Cpu,
  Layers,
  ServerOff,
} from 'lucide-react';
import {
  useVerificationStatus,
  useVerificationHistory,
  useVerificationAdapters,
  useTriggerVerification,
  useManualFallback,
} from '../../hooks/use-verification';
import { VerificationStatusBadge } from './verification-status-badge';
import { LoadingSpinner } from '../common/loading-spinner';
import type { AuthorityVerificationClaim } from '@certischolar/shared';

interface VerificationDetailModalProps {
  documentId: string | null;
  documentFilename?: string;
  isOpen: boolean;
  onClose: () => void;
  userRole?: string;
}

export function VerificationDetailModal({
  documentId,
  documentFilename,
  isOpen,
  onClose,
  userRole,
}: VerificationDetailModalProps) {
  const [selectedAdapter, setSelectedAdapter] = useState<string>('');
  const [isManualFallbackOpen, setIsManualFallbackOpen] = useState(false);
  const [manualStatus, setManualStatus] = useState<'VERIFIED' | 'NOT_VERIFIED'>('VERIFIED');
  const [manualReason, setManualReason] = useState('');
  const [manualRef, setManualRef] = useState('');

  const {
    data: statusData,
    isLoading: isStatusLoading,
  } = useVerificationStatus(documentId || '', isOpen && Boolean(documentId));

  const {
    data: historyData,
    isLoading: isHistoryLoading,
  } = useVerificationHistory(documentId || '', isOpen && Boolean(documentId));

  const { data: adapters } = useVerificationAdapters(isOpen);

  const triggerMutation = useTriggerVerification();
  const fallbackMutation = useManualFallback();

  if (!isOpen || !documentId) return null;

  const normalizedRole = userRole?.toLowerCase();
  const isOfficerOrAdmin =
    normalizedRole === 'verification_officer' ||
    normalizedRole === 'scholarship_officer' ||
    normalizedRole === 'admin';
  const canApplyManualFallback =
    normalizedRole === 'verification_officer' ||
    normalizedRole === 'admin';

  const result = statusData?.result;
  const isSimulated = Boolean(result?.isSimulatedData);

  const handleTriggerVerification = () => {
    triggerMutation.mutate({
      documentId,
      input: {
        adapterIdentifier: selectedAdapter || undefined,
        forceResubmit: true,
      },
    });
  };

  const handleApplyManualFallback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualReason.trim() || manualReason.trim().length < 5) return;

    fallbackMutation.mutate(
      {
        documentId,
        input: {
          verifiedStatus: manualStatus,
          reason: manualReason.trim(),
          externalReference: manualRef.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          setIsManualFallbackOpen(false);
          setManualReason('');
          setManualRef('');
        },
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-indigo-50 text-indigo-700">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-slate-900">
                  Authorised Document Verification
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 font-mono mt-0.5">
                  {documentFilename || 'Document'} · ID: {documentId}
                </DialogDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <VerificationStatusBadge
                status={statusData?.verificationStatus}
                isSimulated={isSimulated}
              />
              {isOfficerOrAdmin && (
                <div className="flex items-center gap-1.5">
                  {adapters && adapters.length > 1 && (
                    <select
                      className="text-xs border rounded-lg px-2 py-1 bg-white"
                      value={selectedAdapter}
                      onChange={(e) => setSelectedAdapter(e.target.value)}
                    >
                      <option value="">Default Provider</option>
                      {adapters.map((a) => (
                        <option key={a.identifier} value={a.identifier}>
                          {a.name} {a.isSimulated ? '(Sim)' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleTriggerVerification}
                    disabled={triggerMutation.isPending}
                    className="gap-1.5 h-8 text-xs font-medium"
                  >
                    <RotateCcw
                      className={`h-3.5 w-3.5 ${
                        triggerMutation.isPending ? 'animate-spin' : ''
                      }`}
                    />
                    <span>Verify with Authority</span>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </DialogHeader>

        {isStatusLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <LoadingSpinner size="lg" />
            <p className="text-sm text-slate-500">Checking external authority records...</p>
          </div>
        ) : (
          <div className="space-y-6 pt-2">
            {/* Strict Guardrail Simulation Warning Banner */}
            {isSimulated && (
              <div className="rounded-xl border border-amber-300 bg-amber-500/10 p-4 text-amber-900 flex items-start gap-3 shadow-sm">
                <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                <div className="space-y-1 text-xs">
                  <div className="font-bold uppercase tracking-wider text-amber-800 flex items-center gap-2">
                    <span>SIMULATED TEST DATA — NOT AUTHENTIC</span>
                    <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 text-[10px]">
                      DEV / DEMO MODE
                    </Badge>
                  </div>
                  <p className="text-amber-700 leading-relaxed">
                    This verification response was produced by the simulated authority adapter. Direct government issuing authorities (DigiLocker NAD, CBSE Examination Board, State Revenue Portals) require institutional MOUs and enterprise credentials that cannot be granted to individual academic projects.
                  </p>
                  <p className="text-amber-800 font-medium">
                    The platform implements an extensible Provider-Adapter architecture (EduRev Section 12) with documented fallback to Manual Officer Verification (Module M5), ensuring simulated data is never misrepresented as genuine.
                  </p>
                </div>
              </div>
            )}

            {/* Authority Overview Card */}
            {result ? (
              <Card className="border border-slate-200/90 shadow-sm bg-slate-50/50">
                <CardContent className="p-4 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block mb-0.5">Issuing Authority:</span>
                    <strong className="text-slate-800 font-semibold block text-sm">
                      {result.authorityName}
                    </strong>
                    <span className="text-[11px] font-mono text-slate-500">
                      [{result.adapterIdentifier}]
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block mb-0.5">Authority Reference:</span>
                    <span className="font-mono font-medium text-slate-800 block text-xs truncate">
                      {result.authorityReferenceId || 'N/A'}
                    </span>
                    <span className="text-[10px] text-slate-400">Cryptographic Reference ID</span>
                  </div>

                  <div>
                    <span className="text-slate-500 block mb-0.5">Authenticity Verdict:</span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {result.authenticityConfirmed ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span className="font-bold text-emerald-700">Confirmed Authentic</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 text-rose-600" />
                          <span className="font-bold text-rose-700">Discrepancy / Unconfirmed</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-500 block mb-0.5">Verification Date:</span>
                    <span className="text-slate-700 font-medium block">
                      {result.verifiedAt ? new Date(result.verifiedAt).toLocaleString() : 'Recent'}
                    </span>
                    {result.responseSignatureHash && (
                      <span className="text-[10px] font-mono text-slate-400 truncate block">
                        Sig: {result.responseSignatureHash.slice(0, 16)}...
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border border-dashed border-slate-300 p-6 text-center">
                <ShieldIcon className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                <h4 className="text-sm font-semibold text-slate-700">
                  Document Not Yet Verified with Authority
                </h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                  This document has undergone OCR and extraction, but has not yet been matched
                  against an external issuing authority registry.
                </p>
                {isOfficerOrAdmin && (
                  <Button
                    size="sm"
                    onClick={handleTriggerVerification}
                    disabled={triggerMutation.isPending}
                    className="gap-1.5"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Run External Verification Now</span>
                  </Button>
                )}
              </Card>
            )}

            {/* Main Tabs: Claims Comparison, Audit History & Defense Architecture */}
            <Tabs defaultValue="claims" className="w-full">
              <TabsList className="grid grid-cols-3 max-w-lg">
                <TabsTrigger value="claims" className="text-xs gap-1.5">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span>Authority Claims ({result?.claims?.length || 0})</span>
                </TabsTrigger>
                <TabsTrigger value="history" className="text-xs gap-1.5">
                  <History className="h-3.5 w-3.5" />
                  <span>Audit History</span>
                </TabsTrigger>
                <TabsTrigger value="defense" className="text-xs gap-1.5 font-semibold text-indigo-700">
                  <Cpu className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Defense & Demo</span>
                </TabsTrigger>
              </TabsList>

              {/* Claims Comparison Matrix */}
              <TabsContent value="claims" className="mt-4 space-y-4">
                {result?.claims && result.claims.length > 0 ? (
                  <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100/80 text-slate-700 border-b border-slate-200 font-semibold">
                          <th className="py-2.5 px-3">Field / Claim</th>
                          <th className="py-2.5 px-3">Extracted / Reviewed Value (M4/M5)</th>
                          <th className="py-2.5 px-3">Authority Registry Value</th>
                          <th className="py-2.5 px-3 text-center">Match Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {result.claims.map((claim: AuthorityVerificationClaim, idx: number) => (
                          <tr
                            key={idx}
                            className={`hover:bg-slate-50/70 transition-colors ${
                              !claim.isMatched ? 'bg-rose-50/40' : ''
                            }`}
                          >
                            <td className="py-2.5 px-3 font-medium text-slate-800 capitalize">
                              {claim.claimName.replace(/_/g, ' ')}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-700">
                              {claim.documentExtractedValue !== undefined && claim.documentExtractedValue !== null
                                ? String(claim.documentExtractedValue)
                                : '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-700 font-medium">
                              {claim.authorityReturnedValue !== undefined && claim.authorityReturnedValue !== null
                                ? String(claim.authorityReturnedValue)
                                : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {claim.isMatched ? (
                                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] gap-1">
                                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                  <span>Matched</span>
                                </Badge>
                              ) : (
                                <div className="space-y-0.5">
                                  <Badge className="bg-rose-100 text-rose-800 border-rose-200 text-[10px] gap-1">
                                    <XCircle className="h-3 w-3 text-rose-600" />
                                    <span>Mismatch</span>
                                  </Badge>
                                  {claim.varianceNote && (
                                    <span className="block text-[10px] text-rose-600 italic">
                                      {claim.varianceNote}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
                    No field comparison claims available for this verification record.
                  </div>
                )}

                {/* Officer Manual Fallback Action Box */}
                {canApplyManualFallback && (
                  <div className="pt-2 flex justify-between items-center text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span>
                      External authority gateway offline or experiencing service disruption?
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsManualFallbackOpen(true)}
                      className="text-xs h-7 gap-1 border-slate-300"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>Apply Officer Manual Fallback</span>
                    </Button>
                  </div>
                )}
              </TabsContent>

              {/* Audit History Timeline */}
              <TabsContent value="history" className="mt-4 space-y-3">
                {isHistoryLoading ? (
                  <div className="py-8 text-center">
                    <LoadingSpinner size="md" />
                  </div>
                ) : historyData && historyData.length > 0 ? (
                  <div className="space-y-2.5">
                    {historyData.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 bg-white rounded-xl border border-slate-200 text-xs flex justify-between items-center"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800">
                              {item.adapterIdentifier}
                            </span>
                            {item.isSimulatedProvider && (
                              <Badge variant="outline" className="text-[10px] text-amber-700 bg-amber-50 border-amber-200">
                                Simulated
                              </Badge>
                            )}
                            <Badge
                              variant="secondary"
                              className={`text-[10px] ${
                                item.status === 'SUCCESS'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {item.status}
                            </Badge>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono">
                            Dispatched: {new Date(item.dispatchedAt).toLocaleString()}
                          </span>
                        </div>

                        {item.errorMessage && (
                          <span className="text-rose-600 text-[11px] max-w-xs truncate">
                            Error: {item.errorMessage}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
                    No prior verification dispatch history recorded for this document.
                  </div>
                )}
              </TabsContent>

              {/* Defense & Architecture Demonstration Tab (EduRev Section 12) */}
              <TabsContent value="defense" className="mt-4 space-y-4">
                {/* Academic Mandate Banner */}
                <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/60 text-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs uppercase tracking-wider">
                    <ShieldCheck className="h-4 w-4 text-indigo-600" />
                    <span>Academic Project Defense Architecture (EduRev Specification P12)</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Core Architectural Mandate:</strong> OCR and internal consistency checks do <em>not</em> prove authenticity. Authenticity can only originate from an authorized issuing authority or trusted credential source. The system presents its output as <em>extraction and consistency assessment</em>, never as verified genuine, unless an authorized provider has responded.
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Because academic projects lack official API keys for CBSE, DigiLocker, or State Revenue Portals, CertiScholar implements an enterprise <strong>Provider-Adapter Pattern</strong> (<code>IVerificationAdapter</code>) with transparent simulation labelling, outage handling, and manual officer fallback.
                  </p>
                </div>

                {/* Interactive Evaluation Scenarios */}
                <div className="border border-slate-200 rounded-xl p-4 bg-white shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                        Live Defense Demonstration Scenarios
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Click below to simulate real-world authority responses live for your presentation committee.
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-slate-50 text-slate-600">
                      Non-Production Sandbox
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                    {/* Scenario 1: Authentic Match */}
                    <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/30 flex flex-col justify-between space-y-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>Scenario 1: Registry Match</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-normal">
                          Simulates an issuing authority confirming that student marks and name match official records.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="w-full text-xs h-7 bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                        disabled={triggerMutation.isPending}
                        onClick={() =>
                          triggerMutation.mutate({
                            documentId,
                            input: {
                              adapterIdentifier: 'SIMULATED_PROVIDER',
                              identityPayloadOverrides: {
                                rollNumber: 'CBSE-2026-AUTHENTIC-PASS',
                              },
                              forceResubmit: true,
                            },
                          })
                        }
                      >
                        <RotateCcw className={`h-3 w-3 ${triggerMutation.isPending ? 'animate-spin' : ''}`} />
                        <span>Run Match Demo</span>
                      </Button>
                    </div>

                    {/* Scenario 2: Tampered Marksheet Discrepancy */}
                    <div className="p-3 rounded-lg border border-rose-200 bg-rose-50/30 flex flex-col justify-between space-y-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                          <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                          <span>Scenario 2: Registry Discrepancy</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-normal">
                          Simulates a student altering marks (400 submitted vs 350 on registry), triggering <code>VERIFICATION_MISMATCH</code>.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="w-full text-xs h-7 bg-rose-600 hover:bg-rose-700 text-white gap-1"
                        disabled={triggerMutation.isPending}
                        onClick={() =>
                          triggerMutation.mutate({
                            documentId,
                            input: {
                              adapterIdentifier: 'SIMULATED_PROVIDER',
                              identityPayloadOverrides: {
                                rollNumber: 'DISCREPANCY-TAMPERED-SAMPLE',
                              },
                              forceResubmit: true,
                            },
                          })
                        }
                      >
                        <RotateCcw className={`h-3 w-3 ${triggerMutation.isPending ? 'animate-spin' : ''}`} />
                        <span>Run Mismatch Demo</span>
                      </Button>
                    </div>

                    {/* Scenario 3: Authority Outage & Fallback */}
                    <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/30 flex flex-col justify-between space-y-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                          <ServerOff className="h-4 w-4 text-amber-600 shrink-0" />
                          <span>Scenario 3: Gateway Outage</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-normal">
                          Dispatches to CBSE adapter without credentials. Returns <code>UNAVAILABLE</code> and unlocks manual fallback desk.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="w-full text-xs h-7 bg-[#E27335] hover:bg-[#CC6328] text-white gap-1"
                        disabled={triggerMutation.isPending}
                        onClick={() =>
                          triggerMutation.mutate({
                            documentId,
                            input: {
                              adapterIdentifier: 'CENTRAL_BOARD_CBSE',
                              forceResubmit: true,
                            },
                          })
                        }
                      >
                        <RotateCcw className={`h-3 w-3 ${triggerMutation.isPending ? 'animate-spin' : ''}`} />
                        <span>Run Outage Demo</span>
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Architecture Flow Explanation Card */}
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3 text-xs">
                  <div className="flex items-center gap-2 font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    <Layers className="h-4 w-4 text-indigo-600" />
                    <span>Technical Architecture & Production Guardrails</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-center text-slate-700">
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <span className="font-bold block text-slate-900">1. Intake & OCR</span>
                      <span className="text-[10px] text-slate-500">M1-M4 Pipeline</span>
                      <p className="text-[10px] text-slate-600 mt-1">Extracts text and marks with bounding-box coordinates.</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <span className="font-bold block text-slate-900">2. Adapter Dispatch</span>
                      <span className="text-[10px] text-slate-500">M7 Adapter Interface</span>
                      <p className="text-[10px] text-slate-600 mt-1">Standardized contract routes payload to target authority.</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <span className="font-bold block text-slate-900">3. Fatal Guardrail</span>
                      <span className="text-[10px] text-slate-500">Production Defense</span>
                      <p className="text-[10px] text-slate-600 mt-1">Halts system if simulated adapter is active in production.</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                      <span className="font-bold block text-slate-900">4. Manual Fallback</span>
                      <span className="text-[10px] text-slate-500">Officer Attestation</span>
                      <p className="text-[10px] text-slate-600 mt-1">Logged with officer signature and ledger proof reference.</p>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}

        {/* Modal for Manual Officer Fallback */}
        {isManualFallbackOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl border">
              <h3 className="text-base font-bold text-slate-900">
                Authorised Officer Manual Attestation
              </h3>
              <p className="text-xs text-slate-500">
                Use this manual override only when official authority gateways (DigiLocker, State Portals, CBSE)
                are experiencing service outages and you have physically or externally confirmed authenticity.
              </p>

              <form onSubmit={handleApplyManualFallback} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Verification Outcome
                  </label>
                  <select
                    className="w-full border rounded-lg p-2 bg-white"
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value as any)}
                  >
                    <option value="VERIFIED">VERIFIED (Authenticity Attested)</option>
                    <option value="NOT_VERIFIED">NOT VERIFIED (Discrepancy / Rejected)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Mandatory Justification / Proof Notes *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Provide detailed justification (e.g. Verified against physical registry ledger at CBSE regional center, volume #42)..."
                    className="w-full border rounded-lg p-2 resize-none"
                    value={manualReason}
                    onChange={(e) => setManualReason(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    External Reference ID / Ledger Ref (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. CBSE-REG-LEDGER-2026-441"
                    className="w-full border rounded-lg p-2"
                    value={manualRef}
                    onChange={(e) => setManualRef(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsManualFallbackOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={fallbackMutation.isPending || manualReason.trim().length < 5}
                  >
                    Submit Attestation
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
