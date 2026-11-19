'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { AlertTriangle, RotateCcw, XCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import type { DocumentCategory } from '@certischolar/shared';

// ==========================================
// 1. Return For Correction Dialog (Blueprint Page 77)
// ==========================================
interface ReturnForCorrectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (instructions: string) => Promise<void>;
  isSubmitting?: boolean;
}

const RETURN_PRESETS = [
  { label: 'Page cut off', text: 'The bottom/corners of the page are cut off. Please upload a clear photo showing the entire certificate.' },
  { label: 'Blurry', text: 'The document image is blurry or out of focus. Key details cannot be read reliably. Please provide a sharp, well-lit scan.' },
  { label: 'Wrong document', text: 'The uploaded file does not match the requested document type. Please check the requirement and upload the correct certificate.' },
  { label: 'Missing page', text: 'This credential requires all semesters or both sides. Please upload a complete multi-page document.' },
];

export function ReturnForCorrectionDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
}: ReturnForCorrectionDialogProps) {
  const [instructions, setInstructions] = useState<string>('');

  const handleApplyPreset = (presetText: string) => {
    if (!instructions.trim()) {
      setInstructions(presetText);
    } else {
      setInstructions(`${instructions.trim()} ${presetText}`);
    }
  };

  const handleSubmit = async () => {
    if (!instructions.trim()) return;
    await onSubmit(instructions.trim());
    setInstructions('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white border border-slate-200 rounded-xl p-5 shadow-cs-3">
        <DialogHeader>
          <div className="flex items-center gap-2 text-amber-600 mb-1">
            <RotateCcw className="h-4 w-4" />
            <DialogTitle className="text-sm font-semibold text-ink-900">
              Return for correction
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-600">
            Choose what the student should fix. They will see your exact note in their document vault and email alert.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pt-2">
          {/* Preset chips */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-600">Quick feedback presets</label>
            <div className="flex flex-wrap gap-1.5">
              {RETURN_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleApplyPreset(p.text)}
                  className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors"
                >
                  + {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Instructions Input */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-700">
              Return instructions (Required)
            </label>
            <Textarea
              placeholder="Explain clearly what needs to be fixed..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="text-xs min-h-[90px] border-slate-300 focus:border-lens-600"
            />
          </div>

          {/* Real-time Student Preview (Blueprint Page 77) */}
          <div className="rounded-lg bg-amber-50/70 border border-amber-200/80 p-2.5 text-xs space-y-1 text-amber-900">
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-700 font-semibold">
              Student will see:
            </div>
            <p className="text-[11px] italic text-amber-900 line-clamp-3">
              &ldquo;Returned — {instructions.trim() || 'Please upload the full page.'}&rdquo;
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs h-8 text-slate-600"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={!instructions.trim() || isSubmitting}
              className="text-xs h-8 bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-cs-1"
            >
              {isSubmitting ? 'Returning...' : 'Return to student'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ==========================================
// 2. Reject Document Dialog (Blueprint Page 77 & U11)
// ==========================================
interface RejectDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (reason: string, remarks?: string) => Promise<void>;
  isSubmitting?: boolean;
}

const REJECT_TAXONOMY = [
  { id: 'not_supported', label: 'Not a supported document for this scholarship' },
  { id: 'mismatched_info', label: 'Information does not match other submitted documents' },
  { id: 'altered_document', label: 'Document appears altered — referred to administrator' },
  { id: 'other', label: 'Other (note required)' },
];

export function RejectDocumentDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
}: RejectDocumentDialogProps) {
  const [selectedReason, setSelectedReason] = useState<string>('not_supported');
  const [remarks, setRemarks] = useState<string>('');

  const handleSubmit = async () => {
    if (selectedReason === 'other' && !remarks.trim()) return;
    await onSubmit(selectedReason, remarks.trim() || undefined);
    setRemarks('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white border border-slate-200 rounded-xl p-5 shadow-cs-3">
        <DialogHeader>
          <div className="flex items-center gap-2 text-crimson-600 mb-1">
            <XCircle className="h-4 w-4" />
            <DialogTitle className="text-sm font-semibold text-ink-900">
              Reject this document?
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-600">
            Choose a reason. This is an officer&apos;s authoritative decision and is permanently recorded in the audit trail under your name.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pt-2">
          {/* Radio Taxonomy List */}
          <div className="space-y-2">
            {REJECT_TAXONOMY.map((item) => (
              <label
                key={item.id}
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  selectedReason === item.id
                    ? 'border-crimson-300 bg-crimson-50/50 text-crimson-900 font-medium'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="reject-reason"
                  checked={selectedReason === item.id}
                  onChange={() => setSelectedReason(item.id)}
                  className="mt-0.5 text-crimson-600 focus:ring-crimson-500"
                />
                <span className="flex-1 leading-snug">{item.label}</span>
              </label>
            ))}
          </div>

          {/* Remarks text input */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-700">
              {selectedReason === 'other' ? 'Rejection reason note (Required)' : 'Additional remarks (Optional)'}
            </label>
            <Textarea
              placeholder="State clear, defensible reason for rejection..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="text-xs min-h-[70px] border-slate-300 focus:border-crimson-600"
            />
          </div>

          {/* Authenticity guardrail note (Blueprint Page 77) */}
          <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-500 leading-relaxed">
            <strong>Authenticity Guardrail:</strong> The system never labels a document &ldquo;fraudulent&rdquo; on its own. Rejections reflect human officer review.
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs h-8 text-slate-600"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={(selectedReason === 'other' && !remarks.trim()) || isSubmitting}
              className="text-xs h-8 bg-crimson-600 hover:bg-crimson-700 text-white font-medium shadow-cs-1"
            >
              {isSubmitting ? 'Rejecting...' : 'Reject document'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ==========================================
// 3. Classification Override Dialog (Blueprint Page 77)
// ==========================================
interface ClassificationOverrideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCategory?: string;
  confidence?: number;
  onSubmit: (newCategory: DocumentCategory, reason: string) => Promise<void>;
  isSubmitting?: boolean;
}

const CATEGORY_CHOICES: Array<{ id: DocumentCategory; label: string }> = [
  { id: 'academic_marksheet' as DocumentCategory, label: 'Academic Marksheet (10th / 12th / University)' },
  { id: 'income_certificate' as DocumentCategory, label: 'Income Certificate (Revenue / Tehsildar)' },
  { id: 'identity_proof' as DocumentCategory, label: 'Identity Document (Aadhaar / Passport / Voter ID)' },
  { id: 'caste_certificate' as DocumentCategory, label: 'Caste Certificate (SC / ST / OBC-NCL / EWS)' },
  { id: 'domicile_certificate' as DocumentCategory, label: 'Domicile / Residence Certificate' },
  { id: 'bonafide_certificate' as DocumentCategory, label: 'Bonafide / Enrollment Certificate' },
  { id: 'disability_certificate' as DocumentCategory, label: 'Disability Certificate (UDID / Medical Board)' },
];

export function ClassificationOverrideDialog({
  open,
  onOpenChange,
  currentCategory = 'academic_marksheet',
  confidence = 0.94,
  onSubmit,
  isSubmitting = false,
}: ClassificationOverrideDialogProps) {
  const [newCategory, setNewCategory] = useState<DocumentCategory>(currentCategory as DocumentCategory);
  const [reason, setReason] = useState<string>('');

  const handleSubmit = async () => {
    if (!reason.trim()) return;
    await onSubmit(newCategory, reason.trim());
    setReason('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white border border-slate-200 rounded-xl p-5 shadow-cs-3">
        <DialogHeader>
          <div className="flex items-center gap-2 text-lens-600 mb-1">
            <RefreshCw className="h-4 w-4" />
            <DialogTitle className="text-sm font-semibold text-ink-900">
              Change document type
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-600">
            The system classified this file as <strong>{currentCategory.replace(/_/g, ' ')}</strong> ({(confidence * 100).toFixed(0)}% confidence).
            Changing the type re-runs OCR extraction using the target schema.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pt-2">
          {/* New Category selector */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-700">New document category</label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as DocumentCategory)}
              className="w-full text-xs font-sans rounded-md border border-slate-300 bg-slate-50 p-2 text-slate-900 focus:border-lens-600 focus:outline-none"
            >
              {CATEGORY_CHOICES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Mandatory reason */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-700">Reason for override (Required)</label>
            <Textarea
              placeholder="e.g. Header shows State Revenue Tahsildar seal, this is an Income Certificate rather than Marksheet..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="text-xs min-h-[70px] border-slate-300 focus:border-lens-600"
            />
          </div>

          <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-normal">
            <strong>Note:</strong> Changing document classification will archive current extractions and trigger fresh schema-specific extraction.
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs h-8 text-slate-600"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={!reason.trim() || isSubmitting}
              className="text-xs h-8 bg-lens-600 hover:bg-lens-700 text-white font-medium shadow-cs-1"
            >
              {isSubmitting ? 'Re-extracting...' : 'Change and re-extract'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ==========================================
// 4. Approve Decision Dialog (Blueprint Page 75 & 77)
// ==========================================
interface ApproveDecisionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentTitle: string;
  flaggedCount: number;
  correctionsCount: number;
  onConfirm: () => Promise<void>;
  isSubmitting?: boolean;
}

export function ApproveDecisionDialog({
  open,
  onOpenChange,
  documentTitle,
  flaggedCount,
  correctionsCount,
  onConfirm,
  isSubmitting = false,
}: ApproveDecisionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white border border-slate-200 rounded-xl p-5 shadow-cs-3">
        <DialogHeader>
          <div className="flex items-center gap-2 text-lens-600 mb-1">
            <CheckCircle2 className="h-5 w-5" />
            <DialogTitle className="text-sm font-semibold text-ink-900">
              Approve and release document?
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-600">
            You are approving <strong>{documentTitle}</strong>. This locks the verified values and releases the document to the scholarship rule engine.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pt-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-700">
              <span>Unresolved low confidence items:</span>
              <span className={`font-mono font-semibold ${flaggedCount > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
                {flaggedCount}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-700">
              <span>Audited human corrections committed:</span>
              <span className="font-mono font-semibold text-indigo-700">
                {correctionsCount}
              </span>
            </div>
          </div>

          {flaggedCount > 0 && (
            <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                {flaggedCount} values remain below the 0.80 threshold. By approving, you confirm that you have visually verified these values against the document.
              </span>
            </div>
          )}

          <div className="p-2.5 rounded bg-slate-100 text-[11px] text-slate-600">
            <strong>Audit Record:</strong> This approval is logged with your officer ID, timestamp, and client IP address in accordance with sovereign audit policies.
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs h-8 text-slate-600"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="text-xs h-8 bg-lens-600 hover:bg-lens-700 text-white font-medium shadow-cs-1"
            >
              {isSubmitting ? 'Approving...' : 'Confirm approval (⌘↵)'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
