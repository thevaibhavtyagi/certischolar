'use client';

import React, { useState } from 'react';
import {
  TrustRail,
  PipelineStrip,
  StatusChip,
  ConfidenceBar,
  FieldRow,
  SealBadge,
  EmptyState,
} from '../../components/domain';
import {
  getDocumentPresentation,
  type DocPresentationInput,
  type CalculationPresentationInput,
  type VerificationPresentationInput,
} from '../../lib/presentation';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { toast } from 'sonner';

export default function DomainTestPage() {
  const [activeTetherField, setActiveTetherField] = useState<string | null>(null);

  // Demo status samples representing all 11 core plain-language states from Page 14
  const samples: Array<{
    title: string;
    doc: DocPresentationInput;
    calc?: CalculationPresentationInput;
    verification?: VerificationPresentationInput;
  }> = [
    {
      title: '1. Ingestion / Uploading',
      doc: { status: 'uploading', originalFilename: 'marksheet_xii.pdf' },
    },
    {
      title: '2. Security Screening',
      doc: { status: 'scanning', originalFilename: 'income_certificate.pdf' },
    },
    {
      title: '3. Blocked by Security Scan (Malware)',
      doc: {
        status: 'scan_infected',
        rejectionReason: 'Trojan payload detected in embedded stream',
      },
    },
    {
      title: '4. Retryable OCR Failure',
      doc: { status: 'ocr_failed', originalFilename: 'caste_cert_skewed.png' },
    },
    {
      title: '5. Machine Reading / OCR',
      doc: { status: 'ocr_processing', originalFilename: 'cbse_grade12.pdf' },
    },
    {
      title: '6. Field Extraction In Progress',
      doc: { status: 'extracting', originalFilename: 'cbse_grade12.pdf' },
    },
    {
      title: '7. In Triage Queue (Waiting for Reviewer)',
      doc: { status: 'review_pending', overallConfidence: 0.94 },
    },
    {
      title: '8. In Triage Queue (Low Confidence <0.80)',
      doc: { status: 'review_pending', overallConfidence: 0.73 },
    },
    {
      title: '9. Active Officer Audit (Locked)',
      doc: { status: 'review_in_progress' },
    },
    {
      title: '10. Action Needed — Returned for Correction',
      doc: {
        status: 'returned_for_correction',
        returnInstructions: 'Bottom corner seal is cut off. Please re-upload complete uncropped document.',
      },
    },
    {
      title: '11. Arithmetic Mismatch (M6 Ledger Discrepancy)',
      doc: { status: 'reviewed' },
      calc: {
        overallStatus: 'discrepancy_detected',
        calculatedPercentage: 86.2,
        declaredPercentage: 90.0,
        consistencyChecks: [
          {
            ruleId: 'M6-SUM',
            status: 'FAIL',
            explanation: 'Subject marks sum to 431, but declared grand total is 450.',
          },
        ],
      },
    },
    {
      title: '12. Officer Reviewed & Approved',
      doc: { status: 'reviewed' },
    },
    {
      title: '13. Simulated Verification (Demo / Test Harness)',
      doc: { status: 'verified' },
      verification: {
        authenticityConfirmed: true,
        isSimulatedData: true,
        authorityName: 'CBSE Sandbox Adapter',
      },
    },
    {
      title: '14. Authoritative Registry Confirmed (Real Seal)',
      doc: { status: 'verified' },
      verification: {
        authenticityConfirmed: true,
        isSimulatedData: false,
        authorityName: 'DigiLocker / CBSE Examination Records',
        authorityReferenceId: 'DL-CBSE-2026-904128',
      },
    },
    {
      title: '15. Officer Rejection (Eligibility / Inadmissible)',
      doc: {
        status: 'rejected',
        rejectionReason: 'Passing year 2021 does not satisfy the 2025/2026 scholarship batch criteria.',
      },
    },
  ];

  const handleTetherClick = (field: string) => {
    setActiveTetherField(field);
    toast.info(`Tethered to bounding box: ${field}`, {
      description: 'Connected right-rail field to spatial document coordinates.',
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Header */}
        <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-lens-700 font-bold mb-1">
            Phase 3 Domain Test Harness
          </div>
          <h1 className="text-2xl font-black text-ink-900 dark:text-white tracking-tight">
            The Trust Ladder &amp; Domain Presentation Architecture
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Verifying the single presentation function (<code>presentation.ts</code>), the 3-stage Trust Ladder,
            7-stage pipeline strips, precision confidence gauges, and authoritative seal gating.
          </p>
        </div>

        {/* Section 1: The 3-Stage Trust Ladder */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold">1. Trust Ladder Rails (Read → Checked → Confirmed)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Tier 1: Machine Read</span>
                <TrustRail tier="Read" />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Tier 2: Officer Checked &amp; Calculated</span>
                <TrustRail tier="Checked" />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Tier 3: Simulated Verification (Muted, Not Green)</span>
                <TrustRail tier="Confirmed" isSimulated={true} />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-seal-900 dark:text-seal-300 font-bold">Tier 3: Authoritative Confirmed (Seal Green)</span>
                <TrustRail tier="Confirmed" isConfirmedReal={true} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section 2: 7-Stage Pipeline Visualizer */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold">2. Seven-Stage Pipeline Strip</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-xs text-slate-500 mb-1.5 font-medium">Stage 4: Extract (Active Pulse)</div>
              <PipelineStrip
                currentStage="Extract"
                completedStages={['Secure', 'Read', 'Classify']}
              />
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1.5 font-medium">Stage 7: Authority Confirmed (All Passed)</div>
              <PipelineStrip
                currentStage="Authority"
                completedStages={['Secure', 'Read', 'Classify', 'Extract', 'Review', 'Check', 'Authority']}
              />
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1.5 font-medium">Stage 1: Malware Ingestion Block (Failed)</div>
              <PipelineStrip
                currentStage="Secure"
                completedStages={[]}
                isBlocked={true}
                failedStage="Secure"
              />
            </div>
          </CardContent>
        </Card>

        {/* Section 3: 15 Sample Document Statuses */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold">3. All 11 Plain-Language Statuses (Single Presentation Engine)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {samples.map((item, idx) => {
                const pres = getDocumentPresentation(item.doc, item.calc, item.verification);
                return (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">{item.title}</span>
                      <StatusChip presentation={pres} size="sm" />
                    </div>

                    <p className="text-[11px] text-slate-500 line-clamp-2">{pres.description}</p>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span>Tier: {pres.trustTier}</span>
                      <span>Stage: {pres.currentPipelineStage}</span>
                      <span className="capitalize text-slate-600 dark:text-slate-300">Tone: {pres.tone}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Section 4: Confidence Bars & High-Density Field Rows */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold">4. Precision Confidence Gauges &amp; Field Rows</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 mb-4">
              <div>
                <div className="text-[11px] text-slate-500 mb-1">High (≥0.90)</div>
                <ConfidenceBar confidence={0.962} />
              </div>
              <div>
                <div className="text-[11px] text-slate-500 mb-1">Acceptable (0.80 - 0.89)</div>
                <ConfidenceBar confidence={0.841} />
              </div>
              <div>
                <div className="text-[11px] text-slate-500 mb-1">Low Warning (&lt;0.80)</div>
                <ConfidenceBar confidence={0.684} />
              </div>
            </div>

            <FieldRow
              fieldName="candidate_name"
              label="Candidate Name"
              value="Aarav Sharma"
              confidence={0.97}
              pageNumber={1}
              isHighlighted={activeTetherField === 'candidate_name'}
              onTetherClick={handleTetherClick}
            />

            <FieldRow
              fieldName="roll_number"
              label="Roll Number (CBSE)"
              value="1468204"
              confidence={0.89}
              pageNumber={1}
              isHighlighted={activeTetherField === 'roll_number'}
              onTetherClick={handleTetherClick}
            />

            <FieldRow
              fieldName="grand_total"
              label="Grand Total"
              value={450}
              confidence={0.74}
              pageNumber={1}
              isCorrected={true}
              correctionJustification="Discrepancy resolved: adjusted OCR misread 431 to verified printed 450."
              correctedBy="Vikram Mehta (VO-08)"
              isHighlighted={activeTetherField === 'grand_total'}
              onTetherClick={handleTetherClick}
            />

            <FieldRow
              fieldName="school_code"
              label="School Affiliation Code"
              value={null}
              pageNumber={1}
              isHighlighted={activeTetherField === 'school_code'}
              onTetherClick={handleTetherClick}
            />
          </CardContent>
        </Card>

        {/* Section 5: Authoritative Seal Badges & Empty State */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold">5. Authoritative Seal Badges</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <SealBadge
                authorityName="DigiLocker / CBSE Depository"
                referenceId="DL-CBSE-2026-904128"
                verifiedAt="2026-11-18"
                isSimulated={false}
                ledgerHash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
              />

              <SealBadge
                authorityName="Simulated State Board Adapter"
                referenceId="SIM-2026-TEST-001"
                verifiedAt="2026-11-18"
                isSimulated={true}
                ledgerHash="d41d8cd98f00b204e9800998ecf8427e"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold">6. Illustration-Free Empty State</CardTitle>
            </CardHeader>
            <CardContent>
              <EmptyState
                title="No documents awaiting review"
                description="All uploaded academic credentials have been processed and reconciled against registry records."
                action={{
                  label: 'Upload new document',
                  onClick: () => toast.info('Navigating to document upload...'),
                }}
                secondaryAction={{
                  label: 'View audit logs',
                  onClick: () => toast.info('Viewing audit logs...'),
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
