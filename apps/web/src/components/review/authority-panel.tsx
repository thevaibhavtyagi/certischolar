'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Building2,
  FileCheck,
  AlertCircle,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Textarea } from '../ui/textarea';
import { Input } from '../ui/input';
import {
  useVerificationStatus,
  useVerificationAdapters,
  useTriggerVerification,
  useManualFallback,
} from '../../hooks/use-verification';

interface AuthorityPanelProps {
  documentId: string;
}

export function AuthorityPanel({ documentId }: AuthorityPanelProps) {
  const { data: statusData, isLoading: isStatusLoading, refetch } = useVerificationStatus(documentId);
  const { data: adapters } = useVerificationAdapters();
  const triggerMutation = useTriggerVerification();
  const manualFallbackMutation = useManualFallback();

  const [selectedAdapterId, setSelectedAdapterId] = useState<string>('DIGILOCKER_NAD');
  const [manualModalOpen, setManualModalOpen] = useState<boolean>(false);
  const [manualNote, setManualNote] = useState<string>('');
  const [manualRefNumber, setManualRefNumber] = useState<string>('');

  React.useEffect(() => {
    if (adapters && adapters.length > 0) {
      const hasSelected = adapters.some((a) => a.identifier === selectedAdapterId);
      if (!hasSelected && adapters[0]?.identifier) {
        setSelectedAdapterId(adapters[0].identifier);
      }
    }
  }, [adapters, selectedAdapterId]);

  const currentResult = statusData?.result;
  const isSimulated = currentResult?.isSimulatedData ?? true;
  const isConfirmed = statusData?.verificationStatus === 'VERIFIED' && currentResult?.authenticityConfirmed && !isSimulated;
  const isSimulatedConfirmed = currentResult?.authenticityConfirmed && isSimulated;
  const isFailed = currentResult && !currentResult.authenticityConfirmed;
  const isPending = triggerMutation.isPending;

  // Available adapters list
  const availableAdapters = adapters && adapters.length > 0
    ? adapters
    : [
        { identifier: 'digilocker', name: 'DigiLocker NAD', targetAuthority: 'National Academic Depository (MeitY)' },
        { identifier: 'cbse', name: 'CBSE Examination Registry', targetAuthority: 'Central Board of Secondary Education' },
        { identifier: 'state_board', name: 'State Secondary Board Registry', targetAuthority: 'Department of School Education' },
      ];

  const handleRunCheck = async () => {
    try {
      await triggerMutation.mutateAsync({
        documentId,
        input: { forceResubmit: false, adapterIdentifier: selectedAdapterId },
      });
      await refetch();
    } catch {
      // toast in hook
    }
  };

  const handleManualSubmit = async () => {
    if (!manualNote.trim()) return;
    try {
      await manualFallbackMutation.mutateAsync({
        documentId,
        input: {
          verifiedStatus: 'VERIFIED',
          reason: manualNote.trim(),
          externalReference: manualRefNumber.trim() || undefined,
        },
      });
      setManualModalOpen(false);
      setManualNote('');
      setManualRefNumber('');
      await refetch();
    } catch {
      // toast in hook
    }
  };

  return (
    <div className="space-y-4 text-xs font-sans">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-lens-600" />
          <h3 className="font-semibold text-ink-900 text-[13px]">Issuing authority</h3>
        </div>
        <Badge variant="outline" className="text-[11px] font-mono text-slate-500">
          Module M7
        </Badge>
      </div>

      {/* Adapter Selector & Trigger */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-3 shadow-2xs">
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-slate-700">Select registry adapter</label>
          <select
            value={selectedAdapterId}
            onChange={(e) => setSelectedAdapterId(e.target.value)}
            disabled={isPending}
            className="w-full text-xs font-sans rounded-md border border-slate-300 bg-slate-50 p-2 text-slate-900 focus:border-lens-600 focus:outline-none focus:ring-1 focus:ring-lens-600"
          >
            {availableAdapters.map((a) => (
              <option key={a.identifier} value={a.identifier}>
                {a.name} — {a.targetAuthority}
              </option>
            ))}
          </select>
        </div>

        <Button
          onClick={handleRunCheck}
          disabled={isPending || isStatusLoading}
          className="w-full bg-lens-600 hover:bg-lens-700 text-white text-xs h-8 gap-2 font-medium shadow-cs-1"
        >
          {isPending ? (
            <>
              <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Asking authority registry...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Run check</span>
            </>
          )}
        </Button>
      </div>

      {/* State Result Card */}
      <div className="space-y-3">
        {/* 1. Real Confirmed Authority Response with Signature Animation 9 Seal Press */}
        {isConfirmed && (
          <motion.div
            initial={{ scale: 1.15, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className="rounded-xl border border-seal-500 bg-seal-50/70 p-4 text-seal-900 shadow-sm relative overflow-hidden"
          >
            {/* Ripple SVG accent */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0.6 }}
              animate={{ scale: 1.6, opacity: 0 }}
              transition={{ duration: 0.64, ease: 'easeOut' }}
              className="absolute -top-6 -right-6 w-28 h-28 rounded-full border-2 border-seal-400 pointer-events-none"
            />

            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-seal-600 text-white shrink-0 shadow-xs">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-xs text-seal-900 font-sans">
                    Confirmed by {currentResult?.authorityName || 'Issuing Authority'}
                  </span>
                  <Badge className="bg-seal-600 text-white text-[10px] uppercase font-mono px-1.5 py-0">
                    Official Seal
                  </Badge>
                </div>
                <p className="text-[11px] text-seal-800 leading-relaxed">
                  Registry response matches student record with zero variance. Authority transaction record{' '}
                  <span className="font-mono font-medium">{currentResult?.authorityReferenceId || 'Verified'}</span>{' '}
                  persisted to sovereign audit log.
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {/* 2. Simulated Adapter (Non-production, demo mode) */}
        {isSimulatedConfirmed && (
          <div className="rounded-lg border-2 border-dashed border-amber-300 bg-amber-50/60 p-3 text-amber-900 space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-200 text-amber-800">
                SIMULATED — not an authority
              </span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Shown only in non-production environments. Because academic environments lack direct government API MOUs,
              this response is synthesized. No seal or green mark is displayed per Blueprint §4.7.
            </p>
          </div>
        )}

        {/* 3. Discrepancy / No Response / Not Found */}
        {isFailed && (
          <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <AlertCircle className="h-4 w-4 text-slate-500" />
              <span>No authority response / Not found</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              The external authority returned no matching record for this candidate identifier or the registry endpoint was unavailable.
              Manual verification by the officer is available as documented fallback.
            </p>
          </div>
        )}

        {/* 4. Not run yet */}
        {!currentResult && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-slate-600 space-y-1.5 text-center">
            <p className="font-medium text-slate-700 text-xs">No authority response yet</p>
            <p className="text-[11px] text-slate-500">
              Run the registry check above, or record a manual verification if checked through institutional portal.
            </p>
          </div>
        )}

        {/* Manual Verification Fallback Action */}
        <div className="pt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setManualModalOpen(true)}
            className="w-full text-slate-700 hover:text-ink-900 border-slate-300 hover:bg-slate-50 text-xs h-7.5 gap-1.5"
          >
            <FileCheck className="h-3.5 w-3.5 text-slate-500" />
            <span>Mark verified manually (Officer Fallback)</span>
          </Button>
        </div>
      </div>

      {/* Trust Level Ladder (Blueprint Page 76) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-700">Trust level</span>
          <span className="font-mono text-slate-500">
            {isConfirmed ? 'Level 3 / 3' : 'Level 1 / 3'}
          </span>
        </div>

        {/* Ladder Steps */}
        <div className="grid grid-cols-3 gap-1.5 text-center font-medium text-[11px]">
          <div className="py-1 px-2 rounded bg-slate-100 text-slate-800 font-semibold border border-slate-300">
            Read
          </div>
          <div
            className={`py-1 px-2 rounded border ${
              isConfirmed
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold'
                : 'bg-slate-50 text-slate-400 border-slate-200'
            }`}
          >
            Checked
          </div>
          <div
            className={`py-1 px-2 rounded border ${
              isConfirmed
                ? 'bg-seal-50 text-seal-700 border-seal-300 font-semibold'
                : 'bg-slate-50 text-slate-400 border-slate-200'
            }`}
          >
            Confirmed
          </div>
        </div>

        <p className="text-[11px] text-slate-500 leading-normal">
          <strong>Read.</strong> Becomes <strong>Checked</strong> once a reviewer approves and the arithmetic matches.
          Becomes <strong>Confirmed</strong> only when an authentic government registry response is validated.
        </p>
      </div>

      {/* Manual Verification Fallback Dialog */}
      <Dialog open={manualModalOpen} onOpenChange={setManualModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 rounded-xl p-5 shadow-cs-3">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-ink-900">
              Record manual verification
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600">
              Every external integration has a documented fallback to manual officer review.
              Enter the institutional portal reference or physical stamp note. This is permanently recorded in the immutable audit log under your name.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-700">
                Verification Reference / Receipt No. (Optional)
              </label>
              <Input
                placeholder="e.g. CBSE-PORTAL-LOOKUP-2026-948"
                value={manualRefNumber}
                onChange={(e) => setManualRefNumber(e.target.value)}
                className="text-xs h-8 border-slate-300"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-700">
                Verification note & justification (Required)
              </label>
              <Textarea
                placeholder="Describe how authenticity was confirmed (e.g. cross-verified against University roll list portal on 19 Nov 2026)..."
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                className="text-xs min-h-[90px] border-slate-300"
              />
            </div>

            <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-500">
              The system never marks a document genuine automatically. Manual verification indicates officer-attested verification.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setManualModalOpen(false)}
                className="text-xs h-8 text-slate-600"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleManualSubmit}
                disabled={!manualNote.trim() || manualFallbackMutation.isPending}
                className="text-xs h-8 bg-lens-600 hover:bg-lens-700 text-white font-medium"
              >
                {manualFallbackMutation.isPending ? 'Recording...' : 'Commit manual verification'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
