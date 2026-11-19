'use client';

import React, { useState, useEffect } from 'react';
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
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Edit3,
  Download,
  Eye,
  EyeOff,
  Send,
  XCircle,
  Tag,
  Save,
  Clock,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  ExternalLink,
  Loader2,
  Layers,
  ArrowRight,
} from 'lucide-react';
import {
  useReviewDossier,
  useCorrectField,
  useSubmitReviewDecision,
} from '../../hooks/use-review';
import { LoadingSpinner } from '../common/loading-spinner';
import { formatBytes, formatDate } from '../../lib/utils';
import type { ReviewDecisionType, DocumentCategory } from '@certischolar/shared';
import { classificationService } from '../../services/classification.service';
import { toast } from 'sonner';

interface DocumentReviewModalProps {
  documentId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function DocumentReviewModal({
  documentId,
  isOpen,
  onClose,
}: DocumentReviewModalProps) {
  const { data: dossier, isLoading, error, refetch } = useReviewDossier(
    documentId || '',
    isOpen && Boolean(documentId)
  );

  const correctFieldMutation = useCorrectField();
  const decisionMutation = useSubmitReviewDecision();

  // Multi-page, zoom, and highlight controls for real document artifact canvas
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1);
  const [showHighlights, setShowHighlights] = useState<boolean>(true);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [imageError, setImageError] = useState<boolean>(false);

  // Active highlighted bounding box from hovered/selected field
  const [activeHighlightField, setActiveHighlightField] = useState<string | null>(null);

  // Field inline correction state
  const [editingField, setEditingField] = useState<string | null>(null);
  const [correctedValue, setCorrectedValue] = useState<string>('');
  const [correctionJustification, setCorrectionJustification] = useState<string>('');

  // Classification override state
  const [overrideCategory, setOverrideCategory] = useState<string>('');
  const [overrideReason, setOverrideReason] = useState<string>('');
  const [isOverriding, setIsOverriding] = useState<boolean>(false);

  // Decision submission state
  const [selectedDecision, setSelectedDecision] = useState<ReviewDecisionType>('approved');
  const [decisionRemarks, setDecisionRemarks] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState<string>('fraudulent_document');
  const [returnInstructions, setReturnInstructions] = useState<string>('');

  // Reset local state when modal opens with a new document
  useEffect(() => {
    if (isOpen && documentId) {
      setCurrentPage(1);
      setZoom(1);
      setImageLoaded(false);
      setImageError(false);
      setActiveHighlightField(null);
      setEditingField(null);
      setOverrideCategory('');
      setOverrideReason('');
    }
  }, [isOpen, documentId]);

  if (!isOpen || !documentId) return null;

  const doc = dossier?.document;
  const extraction = dossier?.extraction;
  const ocr = dossier?.ocr;
  const classification = dossier?.classification;
  const history = dossier?.reviewHistory || [];

  // Compute total pages from metadata, OCR, or extracted fields
  const totalPages =
    doc?.totalPages ||
    ocr?.total_pages ||
    Math.max(1, ...(extraction?.fields?.map((f) => f.pageNumber || 1) || [1]));

  // Signed access URL for real document preview (rasterized page image)
  const rawStorageUrl = doc?.storageUrl || null;
  const previewImgUrl = rawStorageUrl
    ? (() => {
        try {
          const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
          const urlObj = new URL(rawStorageUrl, origin);
          urlObj.searchParams.set('renderImage', 'true');
          urlObj.searchParams.set('page', String(currentPage));
          return `${urlObj.pathname}${urlObj.search}`;
        } catch {
          let cleaned = rawStorageUrl
            .replace(/([?&])renderImage=[^&]*/g, '')
            .replace(/([?&])page=[^&]*/g, '');
          cleaned = cleaned.replace(/[?&]&+/g, '?').replace(/\?$/, '');
          const sep = cleaned.includes('?') ? '&' : '?';
          const full = `${cleaned}${sep}renderImage=true&page=${currentPage}`;
          return full.includes('/api/v1/') ? full.substring(full.indexOf('/api/v1/')) : full;
        }
      })()
    : null;

  const handleStartEdit = (fieldName: string, currentValue: unknown) => {
    setEditingField(fieldName);
    setCorrectedValue(currentValue !== undefined && currentValue !== null ? String(currentValue) : '');
    setCorrectionJustification('');
  };

  const handleSaveCorrection = async (fieldName: string) => {
    if (!correctionJustification.trim() || correctionJustification.trim().length < 5) {
      toast.error('Justification Required', {
        description: 'Please provide at least 5 characters explaining why this field was corrected.',
      });
      return;
    }

    try {
      await correctFieldMutation.mutateAsync({
        documentId,
        input: {
          fieldName,
          correctedValue: isNaN(Number(correctedValue)) ? correctedValue : Number(correctedValue),
          justification: correctionJustification.trim(),
        },
      });
      setEditingField(null);
      refetch();
    } catch {
      // handled by mutation onError toast
    }
  };

  const handleOverrideClassification = async () => {
    if (!overrideCategory) {
      toast.error('Select Category', { description: 'Please select a document category to override.' });
      return;
    }
    if (!overrideReason.trim() || overrideReason.trim().length < 5) {
      toast.error('Reason Required', {
        description: 'Please enter at least 5 characters explaining the category override.',
      });
      return;
    }

    setIsOverriding(true);
    try {
      await classificationService.overrideClassification(
        documentId,
        overrideCategory as DocumentCategory,
        overrideReason.trim()
      );
      toast.success('Classification Overridden', {
        description: `Category updated to "${overrideCategory}". Extraction pipeline resumed.`,
      });
      setOverrideCategory('');
      setOverrideReason('');
      refetch();
    } catch (err: any) {
      toast.error('Override Failed', {
        description: err.message || 'Could not override classification.',
      });
    } finally {
      setIsOverriding(false);
    }
  };

  const handleSubmitDecision = async () => {
    if (selectedDecision === 'rejected' && (!rejectionReason || !decisionRemarks.trim())) {
      toast.error('Rejection Reason Required', {
        description: 'Please select a rejection reason and enter explanatory remarks.',
      });
      return;
    }

    if (selectedDecision === 'returned_for_correction' && (!returnInstructions || returnInstructions.trim().length < 5)) {
      toast.error('Return Instructions Required', {
        description: 'Please enter instructions for the student explaining what needs to be re-uploaded.',
      });
      return;
    }

    try {
      await decisionMutation.mutateAsync({
        documentId,
        input: {
          decision: selectedDecision,
          remarks: decisionRemarks.trim() || undefined,
          rejectionReason: selectedDecision === 'rejected' ? rejectionReason : undefined,
          returnInstructions: selectedDecision === 'returned_for_correction' ? returnInstructions.trim() : undefined,
        },
      });
      onClose();
    } catch {
      // handled by mutation
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-7xl w-[96vw] h-[92vh] flex flex-col p-0 overflow-hidden bg-white">
        {/* Modal Top Header */}
        <DialogHeader className="px-6 py-3.5 border-b border-slate-200 bg-slate-50/80 flex flex-row items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Badge className="bg-amber-600 hover:bg-amber-700 text-white text-[11px] gap-1 px-2 py-0.5">
                <UserCheck className="h-3 w-3" />
                Officer Review Workspace
              </Badge>
              <span className="font-mono text-xs text-slate-500">ID: {doc?.publicId || documentId}</span>
              {doc?.status && (
                <Badge variant="outline" className="text-xs uppercase font-semibold">
                  {doc.status.replace('_', ' ')}
                </Badge>
              )}
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900 mt-0.5">
              {doc?.originalFilename || 'Document Review & Verification Dossier'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Candidate: <span className="font-medium text-slate-700">{doc?.ownerEmail}</span> •{' '}
              {formatBytes(doc?.fileSizeBytes || 0)} • Uploaded {formatDate(doc?.createdAt || '')}
            </DialogDescription>
          </div>

          <div className="flex items-center gap-2">
            {doc?.storageUrl && (
              <>
                <a href={doc.storageUrl} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 text-slate-700">
                    <Eye className="h-3.5 w-3.5" />
                    <span>Open Original</span>
                  </Button>
                </a>
                <a
                  href={`${doc.storageUrl}${doc.storageUrl.includes('?') ? '&' : '?'}download=true`}
                  download={doc.originalFilename}
                >
                  <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 text-slate-700">
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </Button>
                </a>
              </>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              className="h-8 w-8 p-0 text-slate-500 hover:text-slate-800"
              title="Refresh dossier"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </DialogHeader>

        {/* Modal Content Body */}
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-3">
            <LoadingSpinner size="lg" />
            <p className="text-xs text-slate-500 font-medium">Assembling multi-module review dossier...</p>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-3">
            <AlertTriangle className="h-10 w-10 text-rose-500" />
            <p className="text-sm font-semibold text-slate-800">Failed to load review dossier</p>
            <p className="text-xs text-slate-500 max-w-md">{error.message}</p>
            <Button size="sm" onClick={() => refetch()} className="text-xs">
              Retry
            </Button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* LEFT PANE: Side-by-Side Original Document Viewer with BBoxes & Multi-Page Pagination */}
            <div className="w-full lg:w-1/2 flex flex-col bg-slate-950 overflow-hidden border-r border-slate-800">
              {/* Document Header Controls Toolbar */}
              <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs font-medium text-slate-200">
                <div className="flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-semibold text-slate-100">
                    Real Document Artifact
                  </span>
                  {totalPages > 1 && (
                    <div className="flex items-center gap-1.5 ml-2 bg-slate-800/90 px-2 py-0.5 rounded border border-slate-700">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={currentPage <= 1}
                        onClick={() => {
                          setCurrentPage((p) => Math.max(1, p - 1));
                          setImageLoaded(false);
                        }}
                        className="h-5 w-5 p-0 text-slate-300 hover:text-white disabled:opacity-30"
                        title="Previous Page"
                      >
                        <ChevronLeft className="h-3 w-3" />
                      </Button>
                      <span className="text-[11px] font-mono text-slate-300 px-0.5">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={currentPage >= totalPages}
                        onClick={() => {
                          setCurrentPage((p) => Math.min(totalPages, p + 1));
                          setImageLoaded(false);
                        }}
                        className="h-5 w-5 p-0 text-slate-300 hover:text-white disabled:opacity-30"
                        title="Next Page"
                      >
                        <ChevronRight className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-slate-300 hover:text-white hover:bg-slate-800"
                    onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                    title="Zoom Out"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <span className="font-mono text-[11px] text-slate-300 px-1">
                    {Math.round(zoom * 100)}%
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-slate-300 hover:text-white hover:bg-slate-800"
                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                    title="Zoom In"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-slate-300 hover:text-white hover:bg-slate-800"
                    onClick={() => setZoom(1)}
                    title="Reset Zoom"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>

                  <div className="h-4 w-px bg-slate-700 mx-1" />

                  <Button
                    variant="ghost"
                    size="sm"
                    className={`h-7 px-2 gap-1 text-[11px] ${
                      showHighlights
                        ? 'text-emerald-400 hover:bg-slate-800'
                        : 'text-slate-400 hover:bg-slate-800'
                    }`}
                    onClick={() => setShowHighlights(!showHighlights)}
                    title="Toggle Highlight Overlays"
                  >
                    {showHighlights ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    <span>{showHighlights ? 'Boxes On' : 'Hidden'}</span>
                  </Button>

                  {doc?.storageUrl && (
                    <a
                      href={doc.storageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-7 px-2 inline-flex items-center gap-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded text-[11px]"
                      title="Open Original Document in New Tab"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Document Image & Precision Bounding Box Overlay Canvas */}
              <div className="flex-1 overflow-auto p-4 flex items-center justify-center select-none bg-slate-950">
                {!imageLoaded && !imageError && previewImgUrl && (
                  <div className="flex flex-col items-center gap-3 text-slate-400 py-16">
                    <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                    <span className="text-xs">
                      Loading authentic document artifact (Page {currentPage} of {totalPages})...
                    </span>
                  </div>
                )}

                {imageError ? (
                  <div className="flex flex-col items-center gap-3 text-slate-400 py-16 text-center">
                    <AlertTriangle className="h-8 w-8 text-amber-400" />
                    <span className="text-xs">Unable to load document raster preview</span>
                    {doc?.storageUrl && (
                      <a
                        href={doc.storageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-indigo-400 underline"
                      >
                        Open Raw Document In Browser
                      </a>
                    )}
                  </div>
                ) : null}

                {previewImgUrl && !imageError ? (
                  <div
                    className={`relative inline-block transition-transform duration-150 ease-out origin-center ${
                      !imageLoaded ? 'hidden' : ''
                    }`}
                    style={{ transform: `scale(${zoom})` }}
                  >
                    {/* REAL IMAGE OF THE DOCUMENT */}
                    <img
                      src={previewImgUrl}
                      alt={doc?.originalFilename || 'Document'}
                      loading="eager"
                      decoding="async"
                      onLoad={() => {
                        setImageLoaded(true);
                        setImageError(false);
                      }}
                      onError={() => {
                        setImageError(true);
                        setImageLoaded(false);
                      }}
                      className="max-h-[680px] w-auto max-w-full object-contain rounded-md shadow-2xl block border border-slate-700 pointer-events-none select-none bg-white"
                    />

                    {/* PRECISION BOUNDING BOX OVERLAYS ON REAL DOCUMENT */}
                    {imageLoaded &&
                      showHighlights &&
                      extraction?.fields
                        ?.filter((f) => (f.pageNumber || 1) === currentPage)
                        ?.map((f) => {
                          if (!f.bbox) return null;
                          const isHovered = activeHighlightField === f.fieldName;
                          const isInvalid = f.validationStatus === 'invalid';
                          const isWarning = f.validationStatus === 'warning';

                          const leftPct = Math.max(0, Math.min(98, f.bbox.x * 100));
                          const topPct = Math.max(0, Math.min(98, f.bbox.y * 100));
                          const widthPct = Math.max(1, Math.min(100 - leftPct, f.bbox.width * 100));
                          const heightPct = Math.max(1, Math.min(100 - topPct, f.bbox.height * 100));

                          return (
                            <div
                              key={f.fieldName}
                              onMouseEnter={() => setActiveHighlightField(f.fieldName)}
                              onMouseLeave={() => setActiveHighlightField(null)}
                              onClick={() => handleStartEdit(f.fieldName, f.value)}
                              className={`absolute border-2 rounded-xs cursor-pointer transition-all flex items-start p-0.5 text-[8px] leading-tight select-none ${
                                isHovered
                                  ? 'border-indigo-400 bg-indigo-500/35 ring-2 ring-indigo-400/80 shadow-lg z-30 scale-[1.02]'
                                  : isInvalid
                                  ? 'border-rose-500 bg-rose-500/20 ring-1 ring-rose-400 z-20 animate-pulse'
                                  : isWarning
                                  ? 'border-amber-400 bg-amber-400/20 z-10'
                                  : 'border-emerald-400/90 bg-emerald-400/15 hover:bg-emerald-400/30'
                              }`}
                              style={{
                                left: `${leftPct}%`,
                                top: `${topPct}%`,
                                width: `${widthPct}%`,
                                height: `${heightPct}%`,
                              }}
                              title={`${f.label}: ${f.value} (${Math.round(f.confidence * 100)}% conf) - Click to correct`}
                            >
                              <span
                                className={`text-[7px] font-bold px-1 py-0.2 rounded-xs shadow-xs truncate max-w-full block ${
                                  isHovered
                                    ? 'bg-indigo-700 text-white'
                                    : isInvalid
                                    ? 'bg-rose-700 text-white'
                                    : isWarning
                                    ? 'bg-amber-700 text-white'
                                    : 'bg-emerald-800 text-white'
                                }`}
                              >
                                {f.label}
                              </span>
                            </div>
                          );
                        })}
                  </div>
                ) : null}
              </div>

              {/* Bottom footer bar on left pane: Page jump bar if multi-page */}
              {totalPages > 1 && (
                <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span className="text-[11px]">
                    Showing Page {currentPage} of {totalPages} ({extraction?.fields?.filter((f) => (f.pageNumber || 1) === currentPage)?.length || 0} fields on this page)
                  </span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(totalPages, 12) }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        onClick={() => {
                          setCurrentPage(p);
                          setImageLoaded(false);
                        }}
                        className={`h-5 min-w-[20px] px-1 text-[10px] font-mono rounded ${
                          currentPage === p
                            ? 'bg-indigo-600 text-white font-bold'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                    {totalPages > 12 && <span className="text-[10px] text-slate-500">...</span>}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT PANE: Tabs for Fields & Inline Correction, OCR, Classification, and Decision */}
            <div className="w-full lg:w-1/2 flex flex-col bg-white overflow-hidden">
              <Tabs defaultValue="fields" className="flex-1 flex flex-col overflow-hidden">
                <TabsList className="grid grid-cols-4 px-4 pt-2 border-b border-slate-200 bg-slate-50/50 rounded-none shrink-0">
                  <TabsTrigger value="fields" className="text-xs">
                    Fields & Correction
                  </TabsTrigger>
                  <TabsTrigger value="ocr" className="text-xs">
                    Raw OCR
                  </TabsTrigger>
                  <TabsTrigger value="classification" className="text-xs">
                    Classification
                  </TabsTrigger>
                  <TabsTrigger value="decision" className="text-xs text-amber-700 font-semibold">
                    Submit Decision
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: Fields & Inline Correction */}
                <TabsContent value="fields" className="flex-1 overflow-y-auto p-4 space-y-4 m-0">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Extracted Structured Fields</h3>
                      <p className="text-xs text-slate-500">
                        Select any field to correct values with mandatory justification.
                      </p>
                    </div>
                    {extraction && (
                      <Badge variant="outline" className="text-xs font-mono">
                        Avg Conf: {Math.round(extraction.overallConfidence * 100)}%
                      </Badge>
                    )}
                  </div>

                  {/* If extraction is not yet performed because document was paused for classification review */}
                  {!extraction && (
                    <div className="p-5 text-center space-y-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                      <AlertTriangle className="h-8 w-8 text-amber-600 mx-auto" />
                      <h4 className="text-sm font-bold text-amber-900">
                        Field Extraction Paused: Classification Review Required
                      </h4>
                      <p className="text-xs text-amber-700 max-w-sm mx-auto">
                        This document was flagged for review during classification ({classification?.reviewReason || 'type mismatch'}).
                        Please verify or override the document category in the Classification tab to resume field extraction.
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const classTab = document.querySelector('[data-value="classification"]') as HTMLButtonElement | null;
                          if (classTab) classTab.click();
                        }}
                        className="text-xs text-indigo-700 border-indigo-300 hover:bg-indigo-50 font-medium"
                      >
                        Go to Classification Review
                      </Button>
                    </div>
                  )}

                  {/* Validation Discrepancy Warnings */}
                  {extraction?.validationWarnings && extraction.validationWarnings.length > 0 && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                        <AlertTriangle className="h-4 w-4 text-rose-600" />
                        <span>Arithmetic Discrepancies & Validation Errors</span>
                      </div>
                      {extraction.validationWarnings.map((w, idx) => (
                        <p key={idx} className="text-xs text-rose-700 pl-5">
                          • <strong>{w.fieldName}:</strong> {w.message}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Fields List */}
                  {extraction && (
                    <div className="space-y-3">
                      {extraction.fields.map((f) => {
                        const isHovered = activeHighlightField === f.fieldName;
                        const isEditing = editingField === f.fieldName;
                        const isInvalid = f.validationStatus === 'invalid';
                        const confPct = Math.round(f.confidence * 100);

                        // Check if field was previously corrected
                        const correction = extraction.corrections?.find((c) => c.fieldName === f.fieldName);

                        return (
                          <Card
                            key={f.fieldName}
                            onMouseEnter={() => {
                              setActiveHighlightField(f.fieldName);
                              if (f.pageNumber && f.pageNumber !== currentPage) {
                                setCurrentPage(f.pageNumber);
                                setImageLoaded(false);
                              }
                            }}
                            onMouseLeave={() => setActiveHighlightField(null)}
                            className={`transition-all border ${
                              isEditing
                                ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                                : isHovered
                                ? 'border-indigo-400 bg-indigo-50/20'
                                : isInvalid
                                ? 'border-rose-300 bg-rose-50/20'
                                : 'border-slate-200'
                            }`}
                          >
                            <CardContent className="p-3.5 space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-xs text-slate-800">{f.label}</span>
                                  <Badge variant="secondary" className="text-[10px] font-mono px-1.5 py-0">
                                    {f.dataType}
                                  </Badge>
                                  {totalPages > 1 && f.pageNumber && (
                                    <Badge
                                      variant="outline"
                                      className={`text-[9px] font-mono px-1 py-0 cursor-pointer ${
                                        f.pageNumber === currentPage ? 'border-indigo-400 text-indigo-700' : 'text-slate-400'
                                      }`}
                                      onClick={() => {
                                        setCurrentPage(f.pageNumber);
                                        setImageLoaded(false);
                                      }}
                                    >
                                      P.{f.pageNumber}
                                    </Badge>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge
                                    className={`text-[10px] ${
                                      confPct >= 85
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {confPct}% conf
                                  </Badge>
                                  {!isEditing && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleStartEdit(f.fieldName, f.value)}
                                      className="h-6 px-2 text-[11px] gap-1 text-indigo-600 hover:bg-indigo-50"
                                    >
                                      <Edit3 className="h-3 w-3" />
                                      <span>Correct</span>
                                    </Button>
                                  )}
                                </div>
                              </div>

                              {/* Current Value Display vs Editing Mode */}
                              {isEditing ? (
                                <div className="p-3 bg-slate-50 border border-indigo-200 rounded-md space-y-3">
                                  <div>
                                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                                      Corrected Value:
                                    </label>
                                    <input
                                      type="text"
                                      value={correctedValue}
                                      onChange={(e) => setCorrectedValue(e.target.value)}
                                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                                      Justification / Audited Reason (Mandatory):
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={correctionJustification}
                                      onChange={(e) => setCorrectionJustification(e.target.value)}
                                      placeholder="Explain why this field is being corrected against the original document..."
                                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                    />
                                  </div>
                                  <div className="flex items-center justify-end gap-2 pt-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setEditingField(null)}
                                      className="h-7 text-xs"
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      size="sm"
                                      onClick={() => handleSaveCorrection(f.fieldName)}
                                      disabled={correctFieldMutation.isPending}
                                      className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1"
                                    >
                                      <Save className="h-3 w-3" />
                                      <span>Save Correction</span>
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between text-xs">
                                  <div>
                                    <span className="text-slate-500 text-[11px]">Extracted: </span>
                                    <span className="font-semibold text-slate-900 font-mono">
                                      {String(f.value ?? 'null')}
                                    </span>
                                    {f.rawValue && f.rawValue !== String(f.value) && (
                                      <span className="text-[10px] text-slate-400 ml-1.5">
                                        (raw: {f.rawValue})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Correction Badge / Callout */}
                              {correction && (
                                <div className="p-2 bg-emerald-50 border border-emerald-200 rounded text-[11px] text-emerald-800">
                                  <strong>Corrected: </strong>
                                  <span>
                                    {String(correction.previousValue)} → {String(correction.correctedValue)}
                                  </span>
                                  <p className="text-[10px] text-emerald-700 mt-0.5">
                                    Reason: {correction.justification}
                                  </p>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </TabsContent>

                {/* TAB 2: Raw OCR Inspector */}
                <TabsContent value="ocr" className="flex-1 overflow-y-auto p-4 space-y-3 m-0">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Extracted Raw OCR Text</h3>
                    <Badge variant="outline" className="text-xs font-mono">
                      {ocr?.total_pages || 1} Pages • {ocr?.full_text?.length || 0} Chars
                    </Badge>
                  </div>
                  <pre className="p-4 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono whitespace-pre-wrap leading-relaxed max-h-[500px] overflow-y-auto">
                    {ocr?.full_text || 'No raw OCR text recorded.'}
                  </pre>
                </TabsContent>

                {/* TAB 3: Classification Evidence & Override */}
                <TabsContent value="classification" className="flex-1 overflow-y-auto p-4 space-y-4 m-0">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Document Classification Signals</h3>
                      <p className="text-xs text-slate-500">Heuristic keyword matches and taxonomy prediction</p>
                    </div>
                    {classification?.detectedCategory && (
                      <Badge className="bg-purple-600 text-white text-xs capitalize">
                        {classification.detectedCategory.replace('_', ' ')}
                      </Badge>
                    )}
                  </div>

                  {/* Declared vs Detected Comparison */}
                  <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-500 text-[11px] block">Declared by Student:</span>
                      <strong className="text-slate-900 capitalize font-semibold">{doc?.documentType || 'Unknown'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[11px] block">Detected by Classifier:</span>
                      <strong className="text-purple-700 capitalize font-semibold">
                        {classification?.detectedCategory?.replace('_', ' ') || 'Unclassified'}
                      </strong>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-700">Matched Evidence Keywords:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {classification?.matchedSignals && classification.matchedSignals.length > 0 ? (
                        classification.matchedSignals.map((s, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs font-mono bg-purple-50 text-purple-700">
                            {s.term} (w: {s.weight})
                          </Badge>
                        ))
                      ) : (
                        <p className="text-xs text-slate-400">No keyword signals recorded.</p>
                      )}
                    </div>
                  </div>

                  {classification?.manualOverride && (
                    <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg text-xs text-purple-800 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold">
                        <Tag className="h-4 w-4" />
                        <span>Manual Category Override Recorded</span>
                      </div>
                      <p>
                        Category overridden from <strong>{classification.manualOverride.previousCategory}</strong> to{' '}
                        <strong>{classification.manualOverride.newCategory}</strong>
                      </p>
                      <p className="text-[11px] text-purple-700">Reason: {classification.manualOverride.reason}</p>
                    </div>
                  )}

                  {/* Officer Classification Override Action Card */}
                  <div className="p-4 bg-slate-50 border border-indigo-200 rounded-xl space-y-3">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-indigo-600" />
                      <h4 className="text-xs font-bold text-slate-900">
                        Override or Confirm Category & Run Extraction
                      </h4>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      As an authorized Verification Officer, you can re-classify this document to route it to the correct extraction profile.
                    </p>

                    <div className="space-y-2">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                          Select Verified Document Category:
                        </label>
                        <select
                          value={overrideCategory}
                          onChange={(e) => setOverrideCategory(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        >
                          <option value="">-- Choose Category --</option>
                          <option value="academic_marksheet">Academic Marksheet (10th / 12th / University)</option>
                          <option value="income_certificate">Income Certificate (Tehsildar / Competent Authority)</option>
                          <option value="caste_certificate">Caste / Category Certificate (SC/ST/OBC/EWS)</option>
                          <option value="identity_document">Identity Document (Aadhaar / Voter ID / Passport)</option>
                          <option value="admission_letter">Admission / Fee Receipt</option>
                          <option value="other">Other Uncategorized Document</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                          Reason for Classification Override (Mandatory):
                        </label>
                        <textarea
                          rows={2}
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                          placeholder="e.g. Verified official CBSE mark sheet layout; overriding student declared type 'other'..."
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>

                      <Button
                        size="sm"
                        onClick={handleOverrideClassification}
                        disabled={isOverriding || !overrideCategory}
                        className="w-full text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold gap-1.5"
                      >
                        {isOverriding ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5" />
                        )}
                        <span>Apply Category Override & Re-trigger Extraction</span>
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                {/* TAB 4: Submit Decision */}
                <TabsContent value="decision" className="flex-1 overflow-y-auto p-4 space-y-4 m-0">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Final Verification Decision</h3>
                    <p className="text-xs text-slate-500">
                      Submit an audited determination for this candidate document.
                    </p>
                  </div>

                  {/* Decision Selection Cards */}
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedDecision('approved')}
                      className={`p-3.5 rounded-lg border text-left transition-all ${
                        selectedDecision === 'approved'
                          ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 mb-1" />
                      <p className="text-xs font-bold text-slate-900">Approve Document</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Verified & accepted</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedDecision('returned_for_correction')}
                      className={`p-3.5 rounded-lg border text-left transition-all ${
                        selectedDecision === 'returned_for_correction'
                          ? 'border-amber-600 bg-amber-50/50 ring-2 ring-amber-500/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <RotateCcw className="h-5 w-5 text-amber-600 mb-1" />
                      <p className="text-xs font-bold text-slate-900">Return for Correction</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Allow student to re-upload</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedDecision('rejected')}
                      className={`p-3.5 rounded-lg border text-left transition-all ${
                        selectedDecision === 'rejected'
                          ? 'border-rose-600 bg-rose-50/50 ring-2 ring-rose-500/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <XCircle className="h-5 w-5 text-rose-600 mb-1" />
                      <p className="text-xs font-bold text-slate-900">Reject Document</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Mark fraudulent or invalid</p>
                    </button>
                  </div>

                  {/* Return for Correction instructions textarea */}
                  {selectedDecision === 'returned_for_correction' && (
                    <div className="space-y-1.5 p-3.5 bg-amber-50/60 border border-amber-200 rounded-lg">
                      <label className="text-xs font-bold text-amber-900 block">
                        Instructions for Student (Mandatory):
                      </label>
                      <p className="text-[11px] text-amber-700">
                        Explain clearly why this document was returned and what the student needs to fix or re-upload.
                      </p>
                      <textarea
                        rows={3}
                        value={returnInstructions}
                        onChange={(e) => setReturnInstructions(e.target.value)}
                        placeholder="e.g. Please re-upload the original marksheet with clear stamp and signature..."
                        className="w-full px-3 py-2 text-xs border border-amber-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  )}

                  {/* Rejection reason taxonomy selector */}
                  {selectedDecision === 'rejected' && (
                    <div className="space-y-3 p-3.5 bg-rose-50/60 border border-rose-200 rounded-lg">
                      <div>
                        <label className="text-xs font-bold text-rose-900 block mb-1">
                          Rejection Category Reason:
                        </label>
                        <select
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-rose-300 rounded bg-white font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
                        >
                          <option value="fraudulent_document">Suspected Fraudulent Document / Tampered Marks</option>
                          <option value="unsupported_format">Illegible / Damaged Document</option>
                          <option value="expired_certificate">Expired Validity Date</option>
                          <option value="other">Other Unacceptable Discrepancy</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* General Review Remarks */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 block">
                      Internal Officer Remarks:
                    </label>
                    <textarea
                      rows={2}
                      value={decisionRemarks}
                      onChange={(e) => setDecisionRemarks(e.target.value)}
                      placeholder="Add any audit notes regarding CBSE verification or cross-checks..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <Button
                      onClick={handleSubmitDecision}
                      disabled={decisionMutation.isPending}
                      className={`w-full text-white font-semibold gap-2 ${
                        selectedDecision === 'approved'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : selectedDecision === 'returned_for_correction'
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-rose-600 hover:bg-rose-700'
                      }`}
                    >
                      <Send className="h-4 w-4" />
                      <span>
                        Confirm & Record Decision (
                        {selectedDecision === 'approved'
                          ? 'Approve'
                          : selectedDecision === 'returned_for_correction'
                          ? 'Return for Correction'
                          : 'Reject'}
                        )
                      </span>
                    </Button>
                  </div>

                  {/* Review History Trail */}
                  {history.length > 0 && (
                    <div className="pt-4 border-t border-slate-200 space-y-2">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-500" />
                        <span>Previous Review Decisions for this Document:</span>
                      </span>
                      <div className="space-y-2">
                        {history.map((h) => (
                          <div key={h.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <Badge variant="outline" className="text-[10px] uppercase font-bold">
                                {h.decision ? h.decision.replace('_', ' ') : 'DECISION'}
                              </Badge>
                              <span className="text-[10px] text-slate-400">{formatDate(h.reviewedAt)}</span>
                            </div>
                            {h.remarks && <p className="text-slate-700">Remarks: {h.remarks}</p>}
                            {h.returnInstructions && (
                              <p className="text-amber-800">Instructions: {h.returnInstructions}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
