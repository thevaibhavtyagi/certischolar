'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Progress } from '../ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import {
  AlertTriangle,
  Loader2,
  RotateCcw,
  ShieldAlert,
  CheckCircle2,
  FileText,
  MapPin,
  Split,
  Eye,
  EyeOff,
  ZoomIn,
  ZoomOut,
  ExternalLink,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useExtractedFields } from '../../hooks/use-extraction.js';
import { useRetryOcr } from '../../hooks/use-ocr.js';
import { documentService } from '../../services/document.service.js';

interface ExtractedFieldsViewerProps {
  documentId: string;
  documentFilename: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ExtractedFieldsViewer({
  documentId,
  documentFilename,
  isOpen,
  onClose,
}: ExtractedFieldsViewerProps) {
  const [activeField, setActiveField] = useState<string | null>(null);
  const [docPreviewUrl, setDocPreviewUrl] = useState<string | null>(null);
  const [isUrlLoading, setIsUrlLoading] = useState<boolean>(false);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [imageError, setImageError] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [showHighlights, setShowHighlights] = useState<boolean>(true);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [docTotalPages, setDocTotalPages] = useState<number>(1);

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const retryOcrMutation = useRetryOcr();

  const { data: extraction, isLoading, isError, error, refetch } = useExtractedFields(
    documentId,
    isOpen
  );

  // Fetch real document preview URL when modal opens
  const fetchPreviewUrl = () => {
    if (!documentId) return;
    setIsUrlLoading(true);
    setImageLoaded(false);
    setImageError(false);

    documentService
      .requestAccess(documentId, 'view')
      .then((res: any) => {
        const rawUrl = res.url || res.accessUrl || null;
        setDocPreviewUrl(rawUrl);
        if (res.totalPages && res.totalPages > 1) {
          setDocTotalPages(res.totalPages);
        }
      })
      .catch(() => {
        setDocPreviewUrl(null);
        setImageError(true);
      })
      .finally(() => {
        setIsUrlLoading(false);
      });
  };

  useEffect(() => {
    if (isOpen && documentId) {
      setCurrentPage(1);
      setDocTotalPages(1);
      fetchPreviewUrl();
    } else {
      setDocPreviewUrl(null);
      setImageLoaded(false);
      setImageError(false);
      setZoom(1);
      setCurrentPage(1);
      setDocTotalPages(1);
      setActiveField(null);
    }
  }, [isOpen, documentId]);

  // Scroll corresponding field card into view when activeField changes
  useEffect(() => {
    if (activeField && cardRefs.current[activeField]) {
      cardRefs.current[activeField]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeField]);

  const getConfidenceBadge = (confidence: number, threshold: number) => {
    const pct = Math.round(confidence * 100);
    if (confidence < threshold) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">
          <AlertTriangle className="h-3 w-3" />
          {pct}% (Low)
        </span>
      );
    }
    if (confidence >= 0.85) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
          <CheckCircle2 className="h-3 w-3" />
          {pct}%
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
        {pct}%
      </span>
    );
  };

  const formatValue = (value: unknown, dataType: string): string => {
    if (value === null || value === undefined || value === '') {
      return '—';
    }
    if (dataType === 'currency' && typeof value === 'number') {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(value);
    }
    if (dataType === 'percentage' && typeof value === 'number') {
      return `${value}%`;
    }
    return String(value);
  };

  // Total pages from backend document access, OCR, extraction fields or default 1
  const totalPages = Math.max(
    docTotalPages,
    ...(extraction?.fields?.map((f) => f.pageNumber || 1) || [1])
  );

  // Build preview image URL with token preserved and requested page set
  const previewImgUrl = docPreviewUrl
    ? (() => {
        try {
          const isAbsolute = /^https?:\/\//i.test(docPreviewUrl);
          const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
          const urlObj = new URL(docPreviewUrl, origin);
          urlObj.searchParams.set('renderImage', 'true');
          urlObj.searchParams.set('page', String(currentPage));
          return isAbsolute ? urlObj.toString() : `${urlObj.pathname}${urlObj.search}`;
        } catch {
          let cleaned = docPreviewUrl
            .replace(/([?&])renderImage=[^&]*/g, '')
            .replace(/([?&])page=[^&]*/g, '');
          cleaned = cleaned.replace(/[?&]&+/g, '?').replace(/\?$/, '');
          const sep = cleaned.includes('?') ? '&' : '?';
          return `${cleaned}${sep}renderImage=true&page=${currentPage}`;
        }
      })()
    : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-6xl max-h-[94vh] overflow-y-auto p-6">
        <DialogHeader className="border-b pb-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <DialogTitle className="text-xl font-bold flex items-center gap-2 text-slate-900">
                <FileText className="h-5 w-5 text-indigo-600" />
                Extracted Structured Fields
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-1 font-mono">
                {documentFilename} ({documentId})
              </DialogDescription>
            </div>
            {extraction && (
              <div className="flex items-center gap-2">
                {(extraction.fields?.length ?? 0) === 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      retryOcrMutation.mutate(documentId, {
                        onSuccess: () => {
                          refetch();
                          fetchPreviewUrl();
                        },
                      });
                    }}
                    disabled={retryOcrMutation.isPending}
                    className="gap-1.5 text-xs text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                  >
                    {retryOcrMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    <span>Re-run Extraction</span>
                  </Button>
                )}
                <Badge
                  variant={extraction.requiresReview ? 'destructive' : 'default'}
                  className={`uppercase tracking-wider text-[11px] font-semibold px-3 py-1 ${
                    extraction.requiresReview
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  }`}
                >
                  {extraction.requiresReview ? 'Review Pending' : 'Extraction Verified'}
                </Badge>
              </div>
            )}
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-4">
            <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
            <p className="text-sm font-medium text-slate-600">
              Retrieving extracted parameters and spatial bounding coordinates...
            </p>
          </div>
        ) : isError ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-4 text-center max-w-md mx-auto">
            <div className="h-12 w-12 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
              <Sparkles className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Extraction In Progress or Pending
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                {(error as any)?.message || 'This document has not yet completed optical character recognition and structured field extraction.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <Button variant="default" size="sm" onClick={() => refetch()} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Check Status & Refresh</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  retryOcrMutation.mutate(documentId, {
                    onSuccess: () => {
                      refetch();
                      fetchPreviewUrl();
                    },
                  });
                }}
                disabled={retryOcrMutation.isPending}
                className="gap-2 text-indigo-700 border-indigo-200 hover:bg-indigo-50"
              >
                {retryOcrMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                <span>Trigger OCR Analysis</span>
              </Button>
            </div>
          </div>
        ) : extraction ? (
          <div className="space-y-5 pt-2">
            {/* Notice / Authenticity Disclaimer */}
            {extraction.disclaimer && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 flex items-start gap-3 text-xs text-amber-900">
                <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold">Notice on Authenticity:</strong> {extraction.disclaimer}
                </div>
              </div>
            )}

            {/* Metrics Overview Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              <div className="p-3.5 border border-slate-200 rounded-xl bg-white shadow-xs">
                <span className="text-xs font-medium text-slate-500">Overall Confidence</span>
                <div className="text-2xl font-black font-mono mt-1 text-slate-900">
                  {Math.round(extraction.overallConfidence * 100)}%
                </div>
                <Progress
                  value={extraction.overallConfidence * 100}
                  className="h-1.5 mt-2 bg-slate-100"
                />
              </div>

              <div className="p-3.5 border border-slate-200 rounded-xl bg-white shadow-xs">
                <span className="text-xs font-medium text-slate-500">Total Fields</span>
                <div className="text-2xl font-black font-mono mt-1 text-slate-900">
                  {extraction.fields?.length || 0}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block truncate">
                  Profile: {extraction.extractionProfileId || 'default'}
                </span>
              </div>

              <div className="p-3.5 border border-slate-200 rounded-xl bg-white shadow-xs">
                <span className="text-xs font-medium text-slate-500">Low Confidence</span>
                <div
                  className={`text-2xl font-black font-mono mt-1 ${
                    extraction.lowConfidenceCount > 0 ? 'text-amber-600' : 'text-emerald-700'
                  }`}
                >
                  {extraction.lowConfidenceCount}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  {extraction.lowConfidenceCount > 0 ? 'Requires officer check' : 'All above threshold'}
                </span>
              </div>

              <div className="p-3.5 border border-slate-200 rounded-xl bg-white shadow-xs">
                <span className="text-xs font-medium text-slate-500">Missing Required</span>
                <div
                  className={`text-2xl font-black font-mono mt-1 ${
                    extraction.missingRequiredCount > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {extraction.missingRequiredCount}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  {extraction.missingRequiredCount > 0 ? 'Escalated to review' : 'All required present'}
                </span>
              </div>
            </div>

            {/* Tabs: Side-by-Side Review vs Table View vs Spatial Coordinates */}
            <Tabs defaultValue="side-by-side" className="w-full">
              <TabsList className="grid w-full grid-cols-3 bg-slate-100 p-1 rounded-xl">
                <TabsTrigger value="side-by-side" className="text-xs font-semibold gap-1.5 data-[state=active]:bg-white data-[state=active]:text-indigo-700 data-[state=active]:shadow-xs">
                  <Split className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Interactive Real Document Overlay</span>
                </TabsTrigger>
                <TabsTrigger value="table" className="text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-indigo-700 data-[state=active]:shadow-xs">
                  Extracted Values Table
                </TabsTrigger>
                <TabsTrigger value="spatial" className="text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-indigo-700 data-[state=active]:shadow-xs">
                  Spatial & Coordinates
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: Interactive Side-by-Side Bounding Box Canvas with REAL DOCUMENT */}
              <TabsContent value="side-by-side" className="mt-4">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Interactive REAL Document with precision bounding box overlays */}
                  <div className="lg:col-span-7 space-y-2.5">
                    {/* Canvas Controls Header */}
                    <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-2 rounded-t-xl text-xs font-medium">
                      <div className="flex items-center gap-2">
                        <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="font-semibold text-slate-200">
                          Real Document Artifact
                        </span>
                        {totalPages > 1 && (
                          <div className="flex items-center gap-1.5 ml-2 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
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
                            <span className="text-[11px] font-mono text-slate-200 px-0.5">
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
                          onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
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
                          <span>{showHighlights ? 'Highlights On' : 'Hidden'}</span>
                        </Button>

                        {docPreviewUrl && (
                          <a
                            href={docPreviewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 px-2 inline-flex items-center gap-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded text-[11px]"
                            title="Open Raw Original In New Tab"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Real Document Container with Precise Overlays */}
                    <div className="relative w-full min-h-[500px] max-h-[640px] bg-slate-950 rounded-b-xl border-2 border-slate-800 shadow-xl overflow-auto flex items-center justify-center p-3 select-none">
                      {isUrlLoading || (!imageLoaded && !imageError && previewImgUrl) ? (
                        <div className="flex flex-col items-center gap-3 text-slate-400 py-16">
                          <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                          <span className="text-xs">Loading authentic document artifact...</span>
                        </div>
                      ) : null}

                      {imageError && docPreviewUrl && documentFilename.toLowerCase().endsWith('.pdf') ? (
                        <iframe
                          src={docPreviewUrl}
                          title={documentFilename}
                          className="w-full h-[540px] rounded-lg border border-slate-700 bg-white"
                        />
                      ) : imageError ? (
                        <div className="flex flex-col items-center gap-3 text-slate-400 py-16 text-center">
                          <AlertTriangle className="h-8 w-8 text-amber-400" />
                          <span className="text-xs">Unable to display document preview</span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={fetchPreviewUrl}
                            className="text-xs gap-1"
                          >
                            <RotateCcw className="h-3 w-3" /> Retry Loading
                          </Button>
                        </div>
                      ) : null}

                      {previewImgUrl && !imageError ? (
                        <div
                          className={`relative inline-block transition-transform duration-150 ease-out origin-center ${
                            !imageLoaded ? 'hidden' : ''
                          }`}
                          style={{ transform: `scale(${zoom})` }}
                        >
                          {/* REAL IMAGE OF THE DOCUMENT (BOTH FOR IMAGES AND RASTERIZED PDFS) */}
                          <img
                            src={previewImgUrl}
                            alt={documentFilename}
                            loading="eager"
                            decoding="async"
                            onLoad={() => {
                              setImageLoaded(true);
                              setImageError(false);
                            }}
                            onError={() => {
                              // If loading directly from :4000 failed, attempt same-origin Next.js rewrite proxy
                              if (previewImgUrl.startsWith('http://localhost:4000/api/v1/')) {
                                const proxiedUrl = previewImgUrl.replace('http://localhost:4000/api/v1/', '/api/v1/');
                                if (proxiedUrl !== previewImgUrl) {
                                  setDocPreviewUrl(proxiedUrl);
                                  return;
                                }
                              }
                              setImageError(true);
                              setImageLoaded(false);
                            }}
                            className="max-h-[600px] w-auto max-w-full object-contain rounded-lg shadow-2xl block border border-slate-700 pointer-events-none select-none bg-white"
                          />

                          {/* PRECISION BOUNDING BOX OVERLAYS ON TOP OF REAL DOCUMENT */}
                          {imageLoaded &&
                            showHighlights &&
                            extraction.fields
                              ?.filter((f) => (f.pageNumber || 1) === currentPage)
                              ?.map((f) => {
                              if (!f.bbox) return null;
                              const isSelected = activeField === f.fieldName;
                              const isWarning =
                                f.confidence < f.confidenceThreshold || Boolean(f.validationMessage);

                              const leftPct = Math.max(0, Math.min(98, f.bbox.x * 100));
                              const topPct = Math.max(0, Math.min(98, f.bbox.y * 100));
                              const widthPct = Math.max(1, Math.min(100 - leftPct, f.bbox.width * 100));
                              const heightPct = Math.max(1, Math.min(100 - topPct, f.bbox.height * 100));

                              return (
                                <div
                                  key={f.fieldName}
                                  style={{
                                    left: `${leftPct}%`,
                                    top: `${topPct}%`,
                                    width: `${widthPct}%`,
                                    height: `${heightPct}%`,
                                  }}
                                  onClick={() => setActiveField(f.fieldName)}
                                  onMouseEnter={() => setActiveField(f.fieldName)}
                                  className={`absolute transition-all cursor-pointer rounded-xs z-10 group ${
                                    isSelected
                                      ? 'border-2 border-indigo-400 ring-4 ring-indigo-400/80 bg-indigo-500/40 shadow-[0_0_25px_rgba(99,102,241,0.9)] z-30 scale-[1.03]'
                                      : isWarning
                                      ? 'border-2 border-amber-400 ring-2 ring-amber-400/50 bg-amber-500/25 hover:bg-amber-500/35 z-20'
                                      : 'border-2 border-emerald-400 bg-emerald-400/20 hover:border-emerald-300 hover:bg-emerald-400/30 z-10'
                                  }`}
                                >
                                  {/* Floating Pinpoint Tooltip */}
                                  <div
                                    className={`absolute left-0 bottom-full mb-1 transition-all pointer-events-none whitespace-nowrap z-40 ${
                                      isSelected
                                        ? 'opacity-100 scale-100'
                                        : 'opacity-0 group-hover:opacity-100 scale-95'
                                    }`}
                                  >
                                    <div className="bg-slate-900/95 text-white border border-slate-700 backdrop-blur-md px-2.5 py-1 rounded-md shadow-2xl text-[10px] font-mono flex items-center gap-1.5">
                                      <span
                                        className={`w-2 h-2 rounded-full ${
                                          isSelected
                                            ? 'bg-indigo-400'
                                            : isWarning
                                            ? 'bg-amber-400'
                                            : 'bg-emerald-400'
                                        }`}
                                      />
                                      <strong className="text-slate-200">{f.label}:</strong>
                                      <span className="font-semibold text-emerald-300">
                                        {formatValue(f.value, f.dataType)}
                                      </span>
                                      <span className="text-slate-400">
                                        ({Math.round(f.confidence * 100)}%)
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                        Click any box to inspect and focus corresponding field value
                      </span>
                      <span>Calibrated to OCR ground truth pixel coordinate grid</span>
                    </div>
                  </div>

                  {/* Right Column: Synchronized Field Value Cards */}
                  <div className="lg:col-span-5 space-y-3 max-h-[660px] overflow-y-auto pr-1">
                    <div className="flex items-center justify-between border-b pb-2">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Extracted Fields & Values ({extraction.fields?.length || 0})
                      </h4>
                      <span className="text-[11px] text-slate-400">Click field to locate on canvas</span>
                    </div>

                    {extraction.fields?.map((f) => {
                      const isSelected = activeField === f.fieldName;
                      const isWarning =
                        f.confidence < f.confidenceThreshold || Boolean(f.validationMessage);

                      return (
                        <div
                          key={f.fieldName}
                          ref={(el) => {
                            cardRefs.current[f.fieldName] = el;
                          }}
                          onClick={() => {
                            if (f.pageNumber && f.pageNumber !== currentPage) {
                              setCurrentPage(f.pageNumber);
                              setImageLoaded(false);
                            }
                            setActiveField(f.fieldName);
                          }}
                          onMouseEnter={() => {
                            if (f.pageNumber && f.pageNumber !== currentPage) {
                              setCurrentPage(f.pageNumber);
                              setImageLoaded(false);
                            }
                            setActiveField(f.fieldName);
                          }}
                          className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left relative ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-50/80 shadow-md ring-2 ring-indigo-400/50'
                              : isWarning
                              ? 'border-amber-300 bg-amber-50/50 hover:bg-amber-50'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 pb-1.5">
                            <div>
                              <div className="text-xs font-bold text-slate-900">{f.label}</div>
                              <div className="text-[10px] font-mono text-slate-400">{f.fieldName}</div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Badge
                                variant="outline"
                                className="text-[10px] font-mono capitalize px-1.5 py-0 bg-slate-50"
                              >
                                {f.dataType}
                              </Badge>
                              {getConfidenceBadge(f.confidence, f.confidenceThreshold)}
                            </div>
                          </div>

                          <div className="text-sm font-bold text-slate-900 font-mono mt-1">
                            {formatValue(f.value, f.dataType)}
                          </div>

                          {f.rawValue && f.rawValue !== String(f.value) && (
                            <div className="text-[11px] text-slate-500 truncate mt-1">
                              Raw: &quot;{f.rawValue}&quot;
                            </div>
                          )}

                          {f.validationMessage && (
                            <div className="text-[11px] text-red-600 font-semibold flex items-center gap-1 mt-1.5">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>{f.validationMessage}</span>
                            </div>
                          )}

                          {f.bbox && (
                            <div className="text-[10px] font-mono text-slate-500 flex items-center gap-1 mt-2 pt-1 border-t border-slate-100">
                              <MapPin className="h-3 w-3 text-indigo-500 shrink-0" />
                              <span>
                                Box: [{f.bbox.x.toFixed(2)}, {f.bbox.y.toFixed(2)}, {f.bbox.width.toFixed(2)}, {f.bbox.height.toFixed(2)}]
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </TabsContent>

              {/* Tab 2: Extracted Values Table */}
              <TabsContent value="table" className="mt-4">
                <div className="rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="w-1/3 text-xs font-bold">Field Name</TableHead>
                        <TableHead className="text-xs font-bold">Extracted & Normalized Value</TableHead>
                        <TableHead className="w-24 text-center text-xs font-bold">Type</TableHead>
                        <TableHead className="w-28 text-right text-xs font-bold">Confidence</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {extraction.fields?.map((f) => (
                        <TableRow key={f.fieldName} className="hover:bg-slate-50/70">
                          <TableCell>
                            <div className="font-semibold text-xs text-slate-900">{f.label}</div>
                            <div className="text-[11px] font-mono text-slate-400">{f.fieldName}</div>
                            {f.validationMessage && (
                              <div className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                <span>{f.validationMessage}</span>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-bold text-xs text-slate-900 font-mono">
                              {formatValue(f.value, f.dataType)}
                            </div>
                            {f.rawValue && f.rawValue !== String(f.value) && (
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-md">
                                Raw: &quot;{f.rawValue}&quot;
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="text-[10px] font-mono capitalize px-1.5 py-0">
                              {f.dataType}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {getConfidenceBadge(f.confidence, f.confidenceThreshold)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              {/* Tab 3: Spatial Coordinates & Evidence */}
              <TabsContent value="spatial" className="mt-4">
                <div className="rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="w-1/4 text-xs font-bold">Field</TableHead>
                        <TableHead className="w-20 text-center text-xs font-bold">Page</TableHead>
                        <TableHead className="w-52 font-mono text-xs font-bold">Bounding Box (x,y,w,h)</TableHead>
                        <TableHead className="text-xs font-bold">OCR Source Evidence</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {extraction.fields?.map((f) => (
                        <TableRow key={f.fieldName} className="hover:bg-slate-50/70">
                          <TableCell>
                            <span className="font-semibold text-xs text-slate-900">{f.label}</span>
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-slate-600">
                            Page {f.pageNumber}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-600">
                            {f.bbox ? (
                              <span className="flex items-center gap-1 font-semibold text-indigo-700">
                                <MapPin className="h-3 w-3 text-indigo-500 shrink-0" />
                                [{f.bbox.x.toFixed(2)}, {f.bbox.y.toFixed(2)}, {f.bbox.width.toFixed(2)}, {f.bbox.height.toFixed(2)}]
                              </span>
                            ) : (
                              <span className="text-slate-400 italic">None</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {f.sourceEvidence ? (
                              <span className="bg-slate-100 px-2 py-1 rounded font-mono text-[11px] block truncate max-w-sm border border-slate-200">
                                {f.sourceEvidence}
                              </span>
                            ) : (
                              <span className="italic text-slate-400">N/A</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
