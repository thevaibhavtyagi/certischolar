'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  RotateCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Lock,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  RotateCcw as ReturnIcon,
  XCircle,
  Edit3,
  Layers,
  FileText,
  Clock,
  Save,
  ExternalLink,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { LoadingSpinner } from '../common/loading-spinner';
import { PipelineStrip } from '../domain/PipelineStrip';
import { EvidenceTether, type TetherPoint } from './evidence-tether';
import { ConsistencyLedger } from './consistency-ledger';
import { AuthorityPanel } from './authority-panel';
import {
  ReturnForCorrectionDialog,
  RejectDocumentDialog,
  ClassificationOverrideDialog,
  ApproveDecisionDialog,
} from './decision-dialogs';
import {
  useReviewDossier,
  useCorrectField,
  useSubmitReviewDecision,
  useReviewQueue,
} from '../../hooks/use-review';
import { classificationService } from '../../services/classification.service';
import { formatDate } from '../../lib/utils';
import type { ExtractedField, DocumentCategory, ReviewDecisionType } from '@certischolar/shared';
import { toast } from 'sonner';

interface ReviewWorkspaceProps {
  documentId: string;
}

export function ReviewWorkspace({ documentId }: ReviewWorkspaceProps) {
  const router = useRouter();

  // Queries & Mutations
  const { data: dossier, isLoading, error, refetch } = useReviewDossier(documentId, Boolean(documentId));
  const { data: queueData } = useReviewQueue({ status: 'review_pending' });
  const correctFieldMutation = useCorrectField();
  const decisionMutation = useSubmitReviewDecision();

  // UI state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [showAllOcrBoxes, setShowAllOcrBoxes] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'fields' | 'checks' | 'authority' | 'history'>('fields');
  const [fieldFilter, setFieldFilter] = useState<'all' | 'needs_attention'>('all');

  // Active / Selected Field for Evidence Tether & Inspector
  const [activeFieldName, setActiveFieldName] = useState<string | null>(null);
  const [hoveredBoxFieldName, setHoveredBoxFieldName] = useState<string | null>(null);

  // Tether anchor points
  const [sourcePoint, setSourcePoint] = useState<TetherPoint | null>(null);
  const [targetPoint, setTargetPoint] = useState<TetherPoint | null>(null);

  // Inline Field Correction State (Signature Animation 7)
  const [editingFieldName, setEditingFieldName] = useState<string | null>(null);
  const [correctionValue, setCorrectionValue] = useState<string>('');
  const [correctionReason, setCorrectionReason] = useState<string>('');

  // Decision Dialog States
  const [returnDialogOpen, setReturnDialogOpen] = useState<boolean>(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState<boolean>(false);
  const [overrideDialogOpen, setOverrideDialogOpen] = useState<boolean>(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState<boolean>(false);

  // DOM Refs
  const workspaceRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const fieldListRef = useRef<HTMLDivElement>(null);

  const doc = dossier?.document;
  const extraction = dossier?.extraction;
  const ocr = dossier?.ocr;
  const classification = dossier?.classification;
  const history = dossier?.reviewHistory || [];

  const fields: ExtractedField[] = extraction?.fields || [];
  const totalPages = doc?.totalPages || ocr?.total_pages || 1;

  // Filter fields
  const filteredFields = fields.filter((f) => {
    if (fieldFilter === 'needs_attention') {
      return f.confidence < 0.80 || f.isLowConfidence || f.validationStatus === 'invalid';
    }
    return true;
  });

  const flaggedFieldsCount = fields.filter(
    (f) => f.confidence < 0.80 || f.isLowConfidence || f.validationStatus === 'invalid'
  ).length;

  const correctionsCount = extraction?.corrections?.length || 0;

  // Initialize active field
  useEffect(() => {
    if (fields.length > 0 && !activeFieldName) {
      const firstFlagged = fields.find((f) => f.confidence < 0.80 || f.isLowConfidence);
      setActiveFieldName(firstFlagged?.fieldName || fields[0]?.fieldName || null);
    }
  }, [fields, activeFieldName]);

  // Next Document Finder
  const nextDocId = queueData?.items?.find((i) => i.id !== documentId)?.id;

  const navigateToNext = useCallback(() => {
    if (nextDocId) {
      router.push(`/documents/${nextDocId}/review`);
    } else {
      router.push('/documents');
      toast.info('Review Queue Completed', {
        description: 'No more pending documents requiring human review in queue.',
      });
    }
  }, [nextDocId, router]);

  // Recalculate Tether Coordinates
  const updateTetherPoints = useCallback(() => {
    if (!workspaceRef.current || !activeFieldName) {
      setSourcePoint(null);
      setTargetPoint(null);
      return;
    }

    const wsRect = workspaceRef.current.getBoundingClientRect();

    // Source Point: Left edge of active field card in right panel
    const activeFieldEl = document.getElementById(`field-card-${activeFieldName}`);
    if (activeFieldEl) {
      const fieldRect = activeFieldEl.getBoundingClientRect();
      setSourcePoint({
        x: fieldRect.left - wsRect.left,
        y: fieldRect.top + fieldRect.height / 2 - wsRect.top,
      });
    } else {
      setSourcePoint(null);
    }

    // Target Point: Center or right edge of active bounding box on canvas
    const activeBoxEl = document.getElementById(`bbox-${activeFieldName}`);
    if (activeBoxEl) {
      const boxRect = activeBoxEl.getBoundingClientRect();
      setTargetPoint({
        x: boxRect.right - wsRect.left,
        y: boxRect.top + boxRect.height / 2 - wsRect.top,
      });
    } else {
      setTargetPoint(null);
    }
  }, [activeFieldName]);

  useEffect(() => {
    updateTetherPoints();
    window.addEventListener('resize', updateTetherPoints);
    return () => window.removeEventListener('resize', updateTetherPoints);
  }, [updateTetherPoints, zoom, rotation, activeFieldName]);

  // Keyboard Shortcuts (Blueprint Page 74 & 75)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = (e.target as HTMLElement)?.tagName;
      const isInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;

      // If user is actively typing in a form input, only handle Esc or Enter
      if (isInput) {
        if (e.key === 'Escape') {
          setEditingFieldName(null);
        }
        return;
      }

      // Next field: 'J'
      if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        const currentIndex = filteredFields.findIndex((f) => f.fieldName === activeFieldName);
        if (currentIndex < filteredFields.length - 1) {
          const next = filteredFields[currentIndex + 1];
          if (next?.fieldName) {
            setActiveFieldName(next.fieldName);
          }
        }
      }

      // Previous field: 'K'
      if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        const currentIndex = filteredFields.findIndex((f) => f.fieldName === activeFieldName);
        if (currentIndex > 0) {
          const prev = filteredFields[currentIndex - 1];
          if (prev?.fieldName) {
            setActiveFieldName(prev.fieldName);
          }
        }
      }

      // Edit field: 'E'
      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        if (activeFieldName) {
          const active = fields.find((f) => f.fieldName === activeFieldName);
          if (active) {
            setEditingFieldName(active.fieldName);
            setCorrectionValue(String(active.value || active.rawValue || ''));
            setCorrectionReason('');
          }
        }
      }

      // Approve & next: ⌘↵ or Ctrl+Enter
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        setApproveDialogOpen(true);
      }

      // Return document: 'R'
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setReturnDialogOpen(true);
      }

      // Reject document: 'X'
      if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        setRejectDialogOpen(true);
      }

      // Next document: 'N'
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        navigateToNext();
      }

      // Alt key toggles OCR boxes
      if (e.altKey) {
        setShowAllOcrBoxes(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!e.altKey) {
        setShowAllOcrBoxes(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [activeFieldName, filteredFields, fields, navigateToNext]);

  // Save Inline Field Correction (Signature Animation 7)
  const handleSaveCorrection = async () => {
    if (!editingFieldName || !correctionReason.trim()) return;
    const currentField = fields.find((f) => f.fieldName === editingFieldName);
    if (!currentField) return;

    try {
      await correctFieldMutation.mutateAsync({
        documentId,
        input: {
          fieldName: editingFieldName,
          correctedValue: correctionValue.trim(),
          justification: correctionReason.trim(),
        },
      });
      setEditingFieldName(null);
      setCorrectionValue('');
      setCorrectionReason('');
      await refetch();
    } catch {
      // toast in hook
    }
  };

  // Submit Final Review Decision
  const handleApprove = async () => {
    try {
      await decisionMutation.mutateAsync({
        documentId,
        input: {
          decision: 'approved' as ReviewDecisionType,
          remarks: 'All required academic values verified against source document.',
        },
      });
      setApproveDialogOpen(false);
      navigateToNext();
    } catch {
      // toast in hook
    }
  };

  const handleReturn = async (instructions: string) => {
    try {
      await decisionMutation.mutateAsync({
        documentId,
        input: {
          decision: 'returned_for_correction' as ReviewDecisionType,
          returnInstructions: instructions,
        },
      });
      setReturnDialogOpen(false);
      navigateToNext();
    } catch {
      // toast in hook
    }
  };

  const handleReject = async (reason: string, remarks?: string) => {
    try {
      await decisionMutation.mutateAsync({
        documentId,
        input: {
          decision: 'rejected' as ReviewDecisionType,
          rejectionReason: reason,
          remarks: remarks || `Rejected by officer due to: ${reason}`,
        },
      });
      setRejectDialogOpen(false);
      navigateToNext();
    } catch {
      // toast in hook
    }
  };

  const handleOverrideClassification = async (newCategory: DocumentCategory, reason: string) => {
    try {
      await classificationService.overrideClassification(documentId, newCategory, reason);
      toast.success('Classification Overridden', {
        description: `Document reassigned to ${newCategory}. Extraction re-queued.`,
      });
      setOverrideDialogOpen(false);
      await refetch();
    } catch (err: any) {
      toast.error('Override Failed', {
        description: err?.message || 'Could not change document category.',
      });
    }
  };

  // Signed access URL for real raster preview
  const [previewImgError, setPreviewImgError] = useState<boolean>(false);
  const rawStorageUrl = doc?.storageUrl || null;
  const isPdf = Boolean(doc?.originalFilename?.toLowerCase().endsWith('.pdf'));

  useEffect(() => {
    setPreviewImgError(false);
  }, [documentId, currentPage, rawStorageUrl]);

  const previewImgUrl = rawStorageUrl
    ? (() => {
        try {
          const isAbsolute = /^https?:\/\//i.test(rawStorageUrl);
          const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
          const urlObj = new URL(rawStorageUrl, origin);
          urlObj.searchParams.set('renderImage', 'true');
          urlObj.searchParams.set('page', String(currentPage));
          return isAbsolute ? urlObj.toString() : `${urlObj.pathname}${urlObj.search}`;
        } catch {
          let cleaned = rawStorageUrl.replace(/([?&])renderImage=[^&]*/g, '').replace(/([?&])page=[^&]*/g, '');
          cleaned = cleaned.replace(/[?&]&+/g, '?').replace(/\?$/, '');
          const sep = cleaned.includes('?') ? '&' : '?';
          return `${cleaned}${sep}renderImage=true&page=${currentPage}`;
        }
      })()
    : null;

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-900 text-white">
        <LoadingSpinner size="lg" text="Loading review workspace and sovereign evidence..." />
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-100 p-6 space-y-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm text-center max-w-md">
          <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto mb-2" />
          <h2 className="text-base font-semibold text-ink-900">Document Dossier Unavailable</h2>
          <p className="text-xs text-slate-600 mt-1">
            {error instanceof Error ? error.message : 'Could not retrieve verification dossier for this document.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Link href="/documents">
              <Button variant="outline" size="sm">
                Return to Review Desk
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeField = fields.find((f) => f.fieldName === activeFieldName);
  const tetherVariant =
    activeField && (activeField.confidence < 0.80 || activeField.isLowConfidence)
      ? 'amber'
      : activeField && activeField.confidence === 1.0
      ? 'indigo'
      : 'lens';

  return (
    <div
      ref={workspaceRef}
      className="relative w-full h-screen flex flex-col bg-slate-100 text-slate-800 font-sans overflow-hidden select-none"
    >
      {/* Evidence Tether Bezier Line (Signature Animation 5) */}
      <EvidenceTether
        sourcePoint={sourcePoint}
        targetPoint={targetPoint}
        variant={tetherVariant}
        visible={Boolean(activeFieldName && (sourcePoint || targetPoint))}
      />

      {/* ============================================================== */}
      {/* TOP BAR: Document Title, Lock, Actions (Blueprint Page 75)      */}
      {/* ============================================================== */}
      <header className="h-[52px] bg-white border-b border-slate-200 px-4 flex items-center justify-between shrink-0 z-40 shadow-2xs">
        {/* Left: Back & Document Meta */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/documents"
            className="p-1.5 rounded-lg text-slate-500 hover:text-ink-900 hover:bg-slate-100 transition-colors"
            title="Return to Review Desk"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="min-w-0 flex items-center gap-2">
            <span className="font-semibold text-sm text-ink-900 truncate">
              {doc.originalFilename}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-600 truncate">
              {doc.ownerEmail || 'Applicant'}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <Badge
              variant="outline"
              className="text-[10px] font-mono capitalize bg-slate-50 text-slate-700 border-slate-200 shrink-0"
            >
              {doc.detectedCategory ? doc.detectedCategory.replace(/_/g, ' ') : doc.documentType}
            </Badge>

            {/* Lock Status (Blueprint Page 74 & 75) */}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-lens-50 text-lens-700 border border-lens-200 shrink-0">
              <Lock className="h-2.5 w-2.5" />
              <span>Locked to you</span>
            </span>
          </div>
        </div>

        {/* Center: Live Pipeline Strip (Mini) */}
        <div className="hidden xl:block max-w-[480px]">
          <PipelineStrip
            currentStage="Review"
            compact
            className="border-0 shadow-none py-0 bg-transparent"
          />
        </div>

        {/* Right: Next, Return, Reject, Approve & Next */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Next Doc CTA */}
          <Button
            variant="ghost"
            size="sm"
            onClick={navigateToNext}
            className="h-8 px-2.5 text-xs text-slate-600 hover:text-ink-900 gap-1.5 hidden sm:flex"
            title="Next document in queue (N)"
          >
            <span>Next document</span>
            <kbd className="text-[10px] font-mono bg-slate-100 px-1 rounded">N</kbd>
          </Button>

          {/* Return Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReturnDialogOpen(true)}
            className="h-8 px-3 text-xs border-amber-300 text-amber-800 hover:bg-amber-50 gap-1.5 font-medium"
            title="Return for correction (R)"
          >
            <ReturnIcon className="h-3.5 w-3.5 text-amber-600" />
            <span>Return</span>
            <kbd className="text-[10px] font-mono text-amber-600 bg-amber-100/60 px-1 rounded">R</kbd>
          </Button>

          {/* Reject Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRejectDialogOpen(true)}
            className="h-8 px-3 text-xs border-crimson-200 text-crimson-700 hover:bg-crimson-50 gap-1.5 font-medium"
            title="Reject document (X)"
          >
            <XCircle className="h-3.5 w-3.5 text-crimson-600" />
            <span>Reject</span>
            <kbd className="text-[10px] font-mono text-crimson-600 bg-crimson-100/60 px-1 rounded">X</kbd>
          </Button>

          {/* Approve & Next Button (Primary) */}
          <Button
            size="sm"
            onClick={() => setApproveDialogOpen(true)}
            className="h-8 px-3.5 text-xs bg-lens-600 hover:bg-lens-700 text-white gap-2 font-semibold shadow-cs-1"
            title="Approve and proceed to next (⌘↵)"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Approve &amp; next</span>
            <kbd className="text-[10px] font-mono bg-lens-700 text-lens-100 px-1 rounded">⌘↵</kbd>
          </Button>
        </div>
      </header>

      {/* ============================================================== */}
      {/* 3-PANE WORKSPACE BODY (Blueprint Page 75)                      */}
      {/* ============================================================== */}
      <div className="flex-1 flex min-h-0 w-full overflow-hidden">
        {/* ============================================================ */}
        {/* PANE 1: LEFT PAGE THUMBNAILS RAIL (160px)                     */}
        {/* ============================================================ */}
        <aside className="w-40 border-r border-slate-200 bg-white flex flex-col shrink-0 z-10 shadow-2xs">
          <div className="p-2.5 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Pages ({totalPages})</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setRotation((prev) => (prev - 90 + 360) % 360)}
                className="p-1 rounded text-slate-400 hover:text-ink-900 hover:bg-slate-100 transition-colors"
                title="Rotate counter-clockwise"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((prev) => (prev + 90) % 360)}
                className="p-1 rounded text-slate-400 hover:text-ink-900 hover:bg-slate-100 transition-colors"
                title="Rotate clockwise"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Page List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-3">
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
              const isSelected = pageNum === currentPage;
              const pageHasFlags = fields.some(
                (f) => (f.pageNumber === pageNum || totalPages === 1) && (f.confidence < 0.80 || f.isLowConfidence)
              );

              return (
                <div
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`group relative rounded-lg border-2 p-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-lens-600 bg-lens-50/50 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                  }`}
                >
                  {/* Thumbnail Container */}
                  <div className="aspect-[3/4] w-full rounded bg-white overflow-hidden border border-slate-100 flex items-center justify-center relative">
                    {previewImgUrl && !previewImgError ? (
                      <img
                        src={previewImgUrl}
                        alt={`Page ${pageNum}`}
                        onError={() => setPreviewImgError(true)}
                        className="w-full h-full object-contain pointer-events-none"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1 text-slate-400">
                        <FileText className="h-7 w-7 text-lens-600/80" />
                        <span className="text-[9px] font-mono uppercase tracking-wider text-slate-500">
                          {isPdf ? 'PDF' : 'DOC'}
                        </span>
                      </div>
                    )}

                    {/* Attention Flag Dot */}
                    {pageHasFlags && (
                      <div
                        className="absolute top-1 right-1 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white"
                        title="Items on this page need review"
                      />
                    )}
                  </div>

                  <div className="mt-1 flex items-center justify-between text-[11px] px-1 font-mono">
                    <span className={isSelected ? 'font-semibold text-lens-700' : 'text-slate-600'}>
                      Page {pageNum}
                    </span>
                    {pageHasFlags && (
                      <span className="text-[10px] text-amber-600 font-sans font-medium">flagged</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* ============================================================ */}
        {/* PANE 2: CENTER DOCUMENT RASTER CANVAS (Flexible)              */}
        {/* ============================================================ */}
        <main
          ref={canvasContainerRef}
          className="flex-1 relative bg-slate-200/80 overflow-auto flex flex-col justify-between"
        >
          {/* Canvas Scrollable Image & Bounding Box Workspace */}
          <div className="flex-1 flex items-center justify-center p-6 min-h-full">
            <div
              className="relative transition-transform duration-150 ease-out origin-center"
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
              }}
            >
              {/* The Actual Rendered Document Image (or native PDF iframe fallback) */}
              {previewImgUrl && !previewImgError ? (
                <img
                  ref={imageRef}
                  src={previewImgUrl}
                  alt={doc.originalFilename}
                  onLoad={updateTetherPoints}
                  onError={() => setPreviewImgError(true)}
                  className="max-h-[82vh] w-auto max-w-none object-contain rounded-md shadow-2xl block border border-slate-300 bg-white pointer-events-auto select-none"
                />
              ) : rawStorageUrl && isPdf ? (
                <iframe
                  src={rawStorageUrl}
                  title={doc.originalFilename}
                  className="w-[780px] max-w-[75vw] h-[80vh] rounded-md shadow-2xl border border-slate-300 bg-white"
                />
              ) : (
                <div className="h-[700px] w-[500px] bg-white rounded-md shadow-xl flex items-center justify-center text-slate-400">
                  Document Preview Unavailable
                </div>
              )}

              {/* PRECISION SVG BOUNDING BOX OVERLAYS (only interactive when raster image is loaded; let iframe remain scrollable/clickable) */}
              <div className="absolute inset-0 pointer-events-none">
                {fields.map((f) => {
                  if (!f.bbox) return null;
                  const isActive = f.fieldName === activeFieldName;
                  const isHovered = f.fieldName === hoveredBoxFieldName;
                  const isLowConf = f.confidence < 0.80 || f.isLowConfidence;
                  const isCorrected = f.confidence === 1.0;

                  // Normalize bbox coordinates
                  const leftPct = Math.max(0, Math.min(98, f.bbox.x * 100));
                  const topPct = Math.max(0, Math.min(98, f.bbox.y * 100));
                  const widthPct = Math.max(1, Math.min(100 - leftPct, f.bbox.width * 100));
                  const heightPct = Math.max(1, Math.min(100 - topPct, f.bbox.height * 100));

                  return (
                    <div
                      key={f.fieldName}
                      id={`bbox-${f.fieldName}`}
                      onClick={() => {
                        setActiveFieldName(f.fieldName);
                        const card = document.getElementById(`field-card-${f.fieldName}`);
                        card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }}
                      onMouseEnter={() => setHoveredBoxFieldName(f.fieldName)}
                      onMouseLeave={() => setHoveredBoxFieldName(null)}
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`,
                        width: `${widthPct}%`,
                        height: `${heightPct}%`,
                      }}
                      className={`pointer-events-auto absolute rounded transition-all cursor-pointer ${
                        isActive
                          ? isLowConf
                            ? 'ring-2 ring-amber-500 bg-amber-400/20 shadow-md shadow-amber-500/20 z-20'
                            : isCorrected
                            ? 'ring-2 ring-indigo-600 bg-indigo-500/20 shadow-md shadow-indigo-500/20 z-20'
                            : 'ring-2 ring-lens-600 bg-lens-500/20 shadow-md shadow-lens-600/20 z-20'
                          : isHovered
                          ? 'border border-lens-500 bg-lens-500/15 z-10'
                          : isLowConf
                          ? 'border border-dashed border-amber-500/80 bg-amber-400/10'
                          : 'border border-lens-500/30 hover:border-lens-500/80 bg-lens-500/5'
                      }`}
                    >
                      {/* Active Box Floating Tag Label (Blueprint Page 75) */}
                      {(isActive || isHovered) && (
                        <div
                          className={`absolute -top-6 left-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold whitespace-nowrap shadow-xs pointer-events-none ${
                            isLowConf
                              ? 'bg-amber-600 text-white'
                              : isCorrected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-lens-600 text-white'
                          }`}
                        >
                          {f.label || f.fieldName.replace(/_/g, ' ')} · {(f.confidence * 100).toFixed(0)}%
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Alt-Key Full Text Word Boxes Reveal (Blueprint Page 75) */}
                {showAllOcrBoxes &&
                  ocr?.pages?.[currentPage - 1]?.lines?.map((line, lIdx) => (
                    <div
                      key={lIdx}
                      style={{
                        left: `${line.bbox.x * 100}%`,
                        top: `${line.bbox.y * 100}%`,
                        width: `${line.bbox.width * 100}%`,
                        height: `${line.bbox.height * 100}%`,
                      }}
                      className="absolute border border-cyan-400/60 bg-cyan-400/10 pointer-events-none"
                    />
                  ))}
              </div>
            </div>
          </div>

          {/* BOTTOM CANVAS TOOLBAR (Blueprint Page 75) */}
          <div className="h-10 bg-white/95 backdrop-blur-xs border-t border-slate-200 px-4 flex items-center justify-between shrink-0 z-20 shadow-xs">
            {/* Zoom controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((prev) => Math.max(0.5, Number((prev - 0.15).toFixed(2))))}
                className="p-1 rounded text-slate-600 hover:text-ink-900 hover:bg-slate-100"
                title="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="font-mono text-xs font-semibold text-slate-700 w-12 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((prev) => Math.min(3.0, Number((prev + 0.15).toFixed(2))))}
                className="p-1 rounded text-slate-600 hover:text-ink-900 hover:bg-slate-100"
                title="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1.0)}
                className="px-2 py-0.5 rounded text-[11px] font-mono text-slate-600 hover:bg-slate-100"
                title="Reset zoom to 100%"
              >
                Fit
              </button>
            </div>

            {/* Boxes vs All Text Toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllOcrBoxes((prev) => !prev)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors ${
                  showAllOcrBoxes
                    ? 'bg-cyan-100 text-cyan-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
                title="Hold Alt to reveal all detected OCR word boxes"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{showAllOcrBoxes ? 'All text active' : 'Boxes'}</span>
                <kbd className="text-[10px] font-mono bg-slate-200/80 px-1 rounded">Alt</kbd>
              </button>

              <button
                type="button"
                onClick={() => setOverrideDialogOpen(true)}
                className="text-xs text-slate-600 hover:text-ink-900 hover:bg-slate-100 px-2.5 py-1 rounded transition-colors"
                title="Change document type / category"
              >
                Change type
              </button>

              {rawStorageUrl && (
                <a
                  href={rawStorageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-lens-700 hover:text-lens-800 hover:bg-lens-50 px-2.5 py-1 rounded transition-colors font-medium"
                  title="Open raw document in new tab"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open raw</span>
                </a>
              )}
            </div>

            {/* Sovereign View Audit Notice (Blueprint Page 75) */}
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
              <span className="h-1.5 w-1.5 rounded-full bg-lens-500" />
              <span>This view is logged</span>
            </div>
          </div>
        </main>

        {/* ============================================================ */}
        {/* PANE 3: RIGHT INSPECTOR PANEL (380px)                        */}
        {/* ============================================================ */}
        <aside className="w-[380px] border-l border-slate-200 bg-white flex flex-col shrink-0 z-20 shadow-xs">
          {/* Tabs Header */}
          <Tabs
            value={activeTab}
            onValueChange={(val) => setActiveTab(val as any)}
            className="flex-1 flex flex-col min-h-0"
          >
            <div className="border-b border-slate-200 px-3 pt-2 bg-slate-50/50">
              <TabsList className="grid grid-cols-4 h-8 bg-slate-200/60 p-0.5 rounded-lg text-xs">
                <TabsTrigger value="fields" className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold">
                  Fields ({fields.length})
                </TabsTrigger>
                <TabsTrigger value="checks" className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold">
                  Checks (1)
                </TabsTrigger>
                <TabsTrigger value="authority" className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold">
                  Authority
                </TabsTrigger>
                <TabsTrigger value="history" className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold">
                  History
                </TabsTrigger>
              </TabsList>
            </div>

            {/* TAB 1: EXTRACTED FIELDS LIST & INLINE CORRECTION */}
            <TabsContent value="fields" className="flex-1 flex flex-col min-h-0 m-0 p-0">
              {/* Sub-filter chips & Keyboard guidance */}
              <div className="p-2.5 border-b border-slate-100 flex items-center justify-between text-xs bg-slate-50/30">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFieldFilter('all')}
                    className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                      fieldFilter === 'all'
                        ? 'bg-ink-800 text-white font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    All ({fields.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFieldFilter('needs_attention')}
                    className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                      fieldFilter === 'needs_attention'
                        ? 'bg-amber-600 text-white font-semibold'
                        : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200'
                    }`}
                  >
                    Needs attention ({flaggedFieldsCount})
                  </button>
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  <kbd>J</kbd> / <kbd>K</kbd> to move
                </div>
              </div>

              {/* Scrollable Fields List */}
              <div ref={fieldListRef} className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {filteredFields.map((field) => {
                  const isActive = field.fieldName === activeFieldName;
                  const isEditing = field.fieldName === editingFieldName;
                  const isLowConf = field.confidence < 0.80 || field.isLowConfidence;
                  const isCorrected = field.confidence === 1.0;

                  return (
                    <div
                      key={field.fieldName}
                      id={`field-card-${field.fieldName}`}
                      onClick={() => setActiveFieldName(field.fieldName)}
                      className={`rounded-lg border p-2.5 transition-all text-xs cursor-pointer ${
                        isActive
                          ? isLowConf
                            ? 'border-amber-400 bg-amber-50/40 shadow-xs ring-1 ring-amber-400'
                            : isCorrected
                            ? 'border-indigo-400 bg-indigo-50/40 shadow-xs ring-1 ring-indigo-400'
                            : 'border-lens-500 bg-lens-50/30 shadow-xs ring-1 ring-lens-500'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      {/* Field Header: Name & Confidence Meter (Signature Animation 6) */}
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-slate-700">
                          {field.label || field.fieldName.replace(/_/g, ' ')}
                        </span>

                        <div className="flex items-center gap-2">
                          {/* Confidence Score Pill */}
                          <span
                            className={`font-mono text-[11px] font-semibold px-1.5 py-0.2 rounded ${
                              isLowConf
                                ? 'bg-amber-100 text-amber-800'
                                : isCorrected
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-lens-100 text-lens-800'
                            }`}
                          >
                            {(field.confidence * 100).toFixed(0)}%
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFieldName(field.fieldName);
                              setEditingFieldName(field.fieldName);
                              setCorrectionValue(String(field.value || field.rawValue || ''));
                              setCorrectionReason('');
                            }}
                            className="p-1 rounded text-slate-400 hover:text-ink-900 hover:bg-slate-100"
                            title="Edit this value (E)"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      {/* Extracted Value Display or Inline Editor */}
                      {isEditing ? (
                        /* INLINE FIELD EDITOR (Signature Animation 7: Correct & Commit) */
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="pt-2 border-t border-slate-200 space-y-2 font-sans"
                        >
                          <div className="text-[11px] text-slate-500 font-mono">
                            Original: <span className="text-slate-800 line-through">{String(field.value || field.rawValue)}</span> · confidence {(field.confidence * 100).toFixed(0)}%
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-medium text-slate-600">New value</label>
                            <Input
                              value={correctionValue}
                              onChange={(e) => setCorrectionValue(e.target.value)}
                              className="text-xs h-7.5 font-mono border-slate-300 focus:border-indigo-600"
                              autoFocus
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-medium text-slate-600">
                              Reason for correction (Required)
                            </label>
                            <Input
                              placeholder="e.g. Recomputed from six subject marks..."
                              value={correctionReason}
                              onChange={(e) => setCorrectionReason(e.target.value)}
                              className="text-xs h-7.5 border-slate-300 focus:border-indigo-600"
                            />
                          </div>

                          <div className="flex items-center justify-end gap-1.5 pt-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingFieldName(null)}
                              className="text-xs h-6 px-2 text-slate-500"
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              onClick={handleSaveCorrection}
                              disabled={!correctionReason.trim() || correctFieldMutation.isPending}
                              className="text-xs h-6 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium gap-1"
                            >
                              <Save className="h-3 w-3" />
                              <span>Save correction</span>
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="font-mono text-sm font-semibold text-ink-900 break-words">
                            {String(field.value || field.rawValue || '—')}
                          </div>

                          {/* Confidence Progress Bar with Threshold Tick (Signature Animation 6) */}
                          <div className="mt-1.5 relative w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, field.confidence * 100)}%` }}
                              className={`h-full transition-all duration-300 ${
                                isLowConf
                                  ? 'bg-amber-500'
                                  : isCorrected
                                  ? 'bg-indigo-600'
                                  : 'bg-lens-600'
                              }`}
                            />
                            {/* 0.80 threshold tick */}
                            <div
                              style={{ left: '80%' }}
                              className="absolute top-0 bottom-0 w-0.5 bg-slate-400 z-10"
                              title="0.80 human review threshold"
                            />
                          </div>

                          {/* Warning / Correction Tag */}
                          {isLowConf && (
                            <div className="mt-1 text-[10px] font-sans text-amber-700 flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>Below 0.80 threshold — needs verification</span>
                            </div>
                          )}

                          {isCorrected && (
                            <div className="mt-1 text-[10px] font-sans text-indigo-700 flex items-center gap-1 font-medium">
                              <UserCheck className="h-3 w-3 shrink-0" />
                              <span>Corrected by officer (audited)</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </TabsContent>

            {/* TAB 2: M6 CONSISTENCY LEDGER */}
            <TabsContent value="checks" className="flex-1 overflow-y-auto m-0 p-3">
              <ConsistencyLedger
                documentId={documentId}
                fields={fields}
                onSelectField={(fn) => {
                  setActiveTab('fields');
                  setActiveFieldName(fn);
                }}
              />
            </TabsContent>

            {/* TAB 3: M7 AUTHORITY PANEL */}
            <TabsContent value="authority" className="flex-1 overflow-y-auto m-0 p-3">
              <AuthorityPanel
                documentId={documentId}
              />
            </TabsContent>

            {/* TAB 4: AUDIT HISTORY */}
            <TabsContent value="history" className="flex-1 overflow-y-auto m-0 p-3 space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-200 text-xs font-semibold text-ink-900">
                <Clock className="h-4 w-4 text-slate-500" />
                <span>Document audit trail</span>
              </div>

              {history.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No prior review records on file.</p>
              ) : (
                <div className="space-y-3 font-sans text-xs">
                  {history.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5 shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink-900 capitalize">
                          {rec.decision.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {formatDate(rec.reviewedAt)}
                        </span>
                      </div>

                      {rec.remarks && (
                        <p className="text-slate-600 text-[11px] leading-relaxed">
                          {rec.remarks}
                        </p>
                      )}

                      {rec.returnInstructions && (
                        <div className="p-2 rounded bg-amber-50 text-amber-900 text-[11px]">
                          <strong>Instructions:</strong> {rec.returnInstructions}
                        </div>
                      )}

                      {rec.fieldCorrections && rec.fieldCorrections.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 space-y-1">
                          <span className="text-[10px] uppercase font-mono text-slate-400">
                            Corrections committed:
                          </span>
                          {rec.fieldCorrections.map((c, cIdx) => (
                            <div key={cIdx} className="text-[11px] font-mono text-indigo-700">
                              {c.fieldName}: {String(c.previousValue)} → {String(c.correctedValue)}
                              <span className="text-slate-500 font-sans block text-[10px]">
                                Reason: {c.justification}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </aside>
      </div>

      {/* ============================================================== */}
      {/* DECISION DIALOGS (Blueprint Page 77)                          */}
      {/* ============================================================== */}
      <ReturnForCorrectionDialog
        open={returnDialogOpen}
        onOpenChange={setReturnDialogOpen}
        onSubmit={handleReturn}
        isSubmitting={decisionMutation.isPending}
      />

      <RejectDocumentDialog
        open={rejectDialogOpen}
        onOpenChange={setRejectDialogOpen}
        onSubmit={handleReject}
        isSubmitting={decisionMutation.isPending}
      />

      <ClassificationOverrideDialog
        open={overrideDialogOpen}
        onOpenChange={setOverrideDialogOpen}
        currentCategory={doc.detectedCategory || doc.documentType}
        confidence={classification?.confidence || 0.94}
        onSubmit={handleOverrideClassification}
      />

      <ApproveDecisionDialog
        open={approveDialogOpen}
        onOpenChange={setApproveDialogOpen}
        documentTitle={doc.originalFilename}
        flaggedCount={flaggedFieldsCount}
        correctionsCount={correctionsCount}
        onConfirm={handleApprove}
        isSubmitting={decisionMutation.isPending}
      />
    </div>
  );
}
