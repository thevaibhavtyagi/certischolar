'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  FileText,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { ExtractedField, OcrPage } from '@certischolar/shared';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

export function buildRasterPreviewUrl(rawUrl: string | null, page: number): string | null {
  if (!rawUrl) return null;
  try {
    const isAbsolute = /^https?:\/\//i.test(rawUrl);
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const urlObj = new URL(rawUrl, origin);
    urlObj.searchParams.set('renderImage', 'true');
    urlObj.searchParams.set('page', String(page));
    return isAbsolute ? urlObj.toString() : `${urlObj.pathname}${urlObj.search}`;
  } catch {
    let cleaned = rawUrl
      .replace(/([?&])renderImage=[^&]*/g, '')
      .replace(/([?&])page=[^&]*/g, '');
    cleaned = cleaned.replace(/[?&]&+/g, '?').replace(/\?$/, '');
    const sep = cleaned.includes('?') ? '&' : '?';
    return `${cleaned}${sep}renderImage=true&page=${page}`;
  }
}

export function isApproximateOcrProvider(provider?: string | null): boolean {
  return provider === 'tesseract-pdf' || provider === 'node-pdf-text-fallback';
}

export interface DocumentSpatialCanvasProps {
  previewUrl: string | null;
  isPdf: boolean;
  filename: string;
  fields: ExtractedField[];
  ocrPages?: OcrPage[];
  ocrProvider?: string | null;
  currentPage: number;
  zoom?: number;
  rotation?: number;
  activeFieldName: string | null;
  hoveredFieldName?: string | null;
  onSelectField?: (fieldName: string, field: ExtractedField) => void;
  onHoverField?: (fieldName: string | null) => void;
  showHighlights?: boolean;
  showAllOcrBoxes?: boolean;
  isLoadingUrl?: boolean;
  hasUrlError?: boolean;
  onRetryLoad?: () => void;
  onUpgradeSpatial?: () => void;
  isUpgradingSpatial?: boolean;
  theme?: 'light' | 'dark';
  maxBaseHeight?: number;
  viewportClassName?: string;
  imageClassName?: string;
  iframeClassName?: string;
  emptyMessage?: string;
  imageRef?: React.RefObject<HTMLImageElement | null>;
}

/**
 * Shared spatial document preview canvas used across Student Detail Canvas,
 * Extracted Fields Details modal, Verification Review Workspace, and Review Modal.
 *
 * Strategy:
 * 1. Requests a high-resolution PNG page raster (`?renderImage=true&page=N`) for both
 *    images and PDFs so normalized `[0..1]` OCR bounding boxes align pixel-for-pixel.
 * 2. Computes layout-based zoom dimensions from natural aspect ratio inside an
 *    overflow-auto viewport with `m-auto` so panning works in every direction without
 *    clipping top/left edges or distorting badge typography.
 * 3. Falls back cleanly to native `<iframe src={previewUrl}>` for PDFs if rasterization
 *    is unavailable, without drawing misaligned overlays on Chrome's PDF viewer.
 * 4. Suppresses overlays when OCR comes from line-index fallback providers
 *    (`tesseract-pdf` / `node-pdf-text-fallback`) and offers 1-click OCR upgrade when wired.
 */
export function DocumentSpatialCanvas({
  previewUrl,
  isPdf,
  filename,
  fields,
  ocrPages,
  ocrProvider,
  currentPage,
  zoom = 1,
  rotation = 0,
  activeFieldName,
  hoveredFieldName = null,
  onSelectField,
  onHoverField,
  showHighlights = true,
  showAllOcrBoxes = false,
  isLoadingUrl = false,
  hasUrlError = false,
  onRetryLoad,
  onUpgradeSpatial,
  isUpgradingSpatial = false,
  theme = 'light',
  maxBaseHeight = 580,
  viewportClassName,
  imageClassName,
  iframeClassName,
  emptyMessage = 'Visual preview not available for this file.',
  imageRef,
}: DocumentSpatialCanvasProps) {
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [rasterFailed, setRasterFailed] = useState<boolean>(false);
  const [retrySeed, setRetrySeed] = useState<number>(0);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(680);

  const viewportRef = useRef<HTMLDivElement>(null);
  const boxRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const baseRasterUrl = buildRasterPreviewUrl(previewUrl, currentPage);
  const rasterUrl =
    baseRasterUrl && retrySeed > 0
      ? `${baseRasterUrl}${baseRasterUrl.includes('?') ? '&' : '?'}r=${retrySeed}`
      : baseRasterUrl;

  const isApproximateOcr = isApproximateOcrProvider(ocrProvider);
  const pageFields = (fields || []).filter(
    (f) => f.bbox && (f.pageNumber || 1) === currentPage
  );
  const activePageOcrLines =
    ocrPages?.find((p) => p.page_number === currentPage)?.lines ||
    ocrPages?.[currentPage - 1]?.lines ||
    [];

  // Track viewport width dynamically so zoom=1 fits cleanly inside container
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setViewportWidth(el.clientWidth);
      }
    };
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Reset image load state when source or page changes
  useEffect(() => {
    setImageLoaded(false);
    setRasterFailed(false);
    setNaturalSize(null);
  }, [previewUrl, currentPage, retrySeed]);

  // Ensure focused bounding box scrolls into the visible canvas region
  useEffect(() => {
    if (!activeFieldName || !imageLoaded || rasterFailed || !showHighlights || isApproximateOcr) {
      return;
    }
    const targetBox = boxRefs.current[activeFieldName];
    if (targetBox) {
      targetBox.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [activeFieldName, currentPage, imageLoaded, rasterFailed, showHighlights, isApproximateOcr]);

  const handleRetryRaster = () => {
    setRasterFailed(false);
    setImageLoaded(false);
    setNaturalSize(null);
    setRetrySeed((s) => s + 1);
    onRetryLoad?.();
  };

  // Compute pixel-exact scaled dimensions from natural aspect ratio
  const scaledDims = React.useMemo(() => {
    if (!naturalSize) return null;
    const aspect = naturalSize.w / Math.max(1, naturalSize.h);
    const maxAvailW = Math.max(260, viewportWidth - 40);
    const baseH = Math.min(maxBaseHeight, maxAvailW / aspect);
    const baseW = baseH * aspect;
    return {
      width: Math.round(baseW * zoom),
      height: Math.round(baseH * zoom),
    };
  }, [naturalSize, viewportWidth, maxBaseHeight, zoom]);

  const isDark = theme === 'dark';

  return (
    <div
      ref={viewportRef}
      className={cn(
        'relative w-full overflow-auto flex flex-col select-none',
        isDark ? 'bg-zinc-950 text-zinc-300' : 'bg-slate-200/75 text-slate-600',
        viewportClassName
      )}
    >
      {/* Top status bar for fallback or approximate OCR notice */}
      {!isLoadingUrl && !hasUrlError && previewUrl && (
        <>
          {rasterFailed && isPdf && (
            <div className="sticky top-2.5 z-30 h-0 overflow-visible w-full flex justify-center shrink-0 pointer-events-none">
              <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900/90 text-white text-[11px] shadow-md backdrop-blur-xs border border-zinc-700/80 whitespace-nowrap self-start">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>PDF viewer fallback — spatial boxes require raster preview</span>
                <button
                  type="button"
                  onClick={handleRetryRaster}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              </div>
            </div>
          )}

          {!rasterFailed && imageLoaded && showHighlights && isApproximateOcr && pageFields.length > 0 && (
            <div className="sticky top-2.5 z-30 h-0 overflow-visible w-full flex justify-center shrink-0 pointer-events-none">
              <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-950/90 text-amber-100 text-[11px] shadow-md backdrop-blur-xs border border-amber-700/70 whitespace-nowrap self-start">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>Legacy PDF coordinates are approximate — highlights paused</span>
                {onUpgradeSpatial && (
                  <button
                    type="button"
                    disabled={isUpgradingSpatial}
                    onClick={onUpgradeSpatial}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E27335] hover:bg-[#CC6328] disabled:opacity-60 text-white font-semibold transition-colors"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{isUpgradingSpatial ? 'Refreshing...' : 'Upgrade highlights'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {isLoadingUrl ? (
        <div className="m-auto flex flex-col items-center gap-2.5 py-16">
          <Loader2 className="h-7 w-7 animate-spin text-[#E27335]" />
          <span className="text-xs font-medium opacity-80">
            Loading document preview (Page {currentPage})...
          </span>
        </div>
      ) : hasUrlError || !previewUrl ? (
        <div className="m-auto flex flex-col items-center gap-2.5 p-8 text-center">
          <FileText className="h-10 w-10 opacity-40" />
          <p className="text-xs max-w-xs opacity-80">{emptyMessage}</p>
          {onRetryLoad && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleRetryRaster}
              className="text-xs gap-1.5 mt-1"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry loading</span>
            </Button>
          )}
        </div>
      ) : rasterFailed && isPdf ? (
        <div className="m-auto w-full p-3 flex items-center justify-center">
          <iframe
            src={previewUrl}
            title={filename}
            className={cn(
              'w-full h-[580px] rounded-md border bg-white shadow-lg',
              isDark ? 'border-zinc-700' : 'border-slate-300',
              iframeClassName
            )}
          />
        </div>
      ) : rasterFailed ? (
        <div className="m-auto flex flex-col items-center gap-2.5 p-8 text-center">
          <AlertTriangle className="h-8 w-8 text-amber-400" />
          <p className="text-xs opacity-80">Unable to display document raster preview</p>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRetryRaster}
            className="text-xs gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Retry raster preview</span>
          </Button>
        </div>
      ) : (
        <div className="m-auto p-4 sm:p-5 flex items-center justify-center">
          {!imageLoaded && (
            <div className="flex flex-col items-center gap-2.5 py-16">
              <Loader2 className="h-7 w-7 animate-spin text-[#E27335]" />
              <span className="text-xs font-medium opacity-80">
                Rendering document canvas (Page {currentPage})...
              </span>
            </div>
          )}

          {/* Tight inline-block wrapper without inner borders/padding so inset-0 maps 1:1 to image pixels */}
          <div
            className={cn(
              'relative inline-block leading-none transition-transform duration-150 ease-out origin-center shadow-xl rounded-sm ring-1 shrink-0',
              isDark ? 'ring-zinc-700 bg-white' : 'ring-slate-300 bg-white',
              !imageLoaded && 'sr-only'
            )}
            style={{
              width: scaledDims ? `${scaledDims.width}px` : undefined,
              height: scaledDims ? `${scaledDims.height}px` : undefined,
              transform: rotation !== 0 ? `rotate(${rotation}deg)` : undefined,
            }}
          >
            <img
              ref={imageRef as React.RefObject<HTMLImageElement>}
              src={rasterUrl || previewUrl}
              alt={`${filename} - Page ${currentPage}`}
              loading="eager"
              decoding="async"
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                }
                setImageLoaded(true);
                setRasterFailed(false);
              }}
              onError={() => {
                setRasterFailed(true);
                setImageLoaded(false);
              }}
              className={cn(
                'block w-full h-full object-contain rounded-sm pointer-events-none select-none',
                !scaledDims && 'max-h-[580px] w-auto max-w-full h-auto',
                imageClassName
              )}
            />

            {/* Precision Spatial Overlays Layer */}
            {imageLoaded && (
              <div className="absolute inset-0 pointer-events-none overflow-visible">
                {/* Optional full-page raw OCR text boxes */}
                {showAllOcrBoxes &&
                  !isApproximateOcr &&
                  activePageOcrLines.map((line, lIdx) => {
                    if (!line.bbox) return null;
                    return (
                      <div
                        key={`ocr-line-${lIdx}`}
                        title={line.text}
                        style={{
                          left: `${Math.max(0, Math.min(99, line.bbox.x * 100))}%`,
                          top: `${Math.max(0, Math.min(99, line.bbox.y * 100))}%`,
                          width: `${Math.max(0.8, Math.min(100, line.bbox.width * 100))}%`,
                          height: `${Math.max(0.8, Math.min(100, line.bbox.height * 100))}%`,
                        }}
                        className="absolute border border-sky-500/75 bg-sky-400/15 rounded-[2px] pointer-events-auto z-[5]"
                      />
                    );
                  })}

                {/* Extracted Field Bounding Boxes */}
                {showHighlights &&
                  !isApproximateOcr &&
                  pageFields.map((f) => {
                    const bbox = f.bbox!;
                    const isActive = activeFieldName === f.fieldName;
                    const isHovered = hoveredFieldName === f.fieldName;
                    const isHighlighted = isActive || isHovered;
                    const isInvalid = f.validationStatus === 'invalid';
                    const isWarning =
                      f.validationStatus === 'warning' ||
                      f.confidence < (f.confidenceThreshold ?? 0.8) ||
                      f.isLowConfidence;
                    const isCorrected =
                      Boolean((f as any).isCorrected) ||
                      Boolean(f.validationMessage?.startsWith('Corrected by'));

                    const leftPct = Math.max(0, Math.min(98.5, bbox.x * 100));
                    const topPct = Math.max(0, Math.min(98.5, bbox.y * 100));
                    const widthPct = Math.max(1.2, Math.min(100 - leftPct, bbox.width * 100));
                    const heightPct = Math.max(1.2, Math.min(100 - topPct, bbox.height * 100));
                    const confPct = Math.round((f.confidence ?? 0) * 100);
                    const placeTagBelow = topPct < 6;

                    return (
                      <div
                        key={f.fieldName}
                        id={`bbox-${f.fieldName}`}
                        ref={(el) => {
                          boxRefs.current[f.fieldName] = el;
                        }}
                        onClick={() => onSelectField?.(f.fieldName, f)}
                        onMouseEnter={() => onHoverField?.(f.fieldName)}
                        onMouseLeave={() => onHoverField?.(null)}
                        title={`${f.label || f.fieldName}: ${f.value ?? 'Not provided'} (${confPct}% conf)`}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          width: `${widthPct}%`,
                          height: `${heightPct}%`,
                        }}
                        className={cn(
                          'pointer-events-auto absolute rounded-[3px] cursor-pointer transition-all duration-150',
                          isActive
                            ? 'border-2 border-[#E27335] bg-[#E27335]/20 ring-2 ring-[#E27335]/55 shadow-md z-30'
                            : isHovered
                            ? 'border-2 border-[#E27335] bg-[#E27335]/15 ring-1 ring-[#E27335]/40 z-25'
                            : isInvalid
                            ? 'border-2 border-rose-500/85 bg-rose-500/15 hover:bg-rose-500/25 z-20'
                            : isWarning
                            ? 'border border-dashed border-amber-500/85 bg-amber-400/15 hover:bg-amber-400/25 z-15'
                            : isCorrected
                            ? 'border border-indigo-500/75 bg-indigo-500/12 hover:bg-indigo-500/22 z-15'
                            : 'border border-teal-600/60 bg-teal-500/10 hover:border-[#E27335] hover:bg-[#E27335]/15 z-10'
                        )}
                      >
                        {isHighlighted && (
                          <div
                            className={cn(
                              'absolute left-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold whitespace-nowrap shadow-sm pointer-events-none',
                              placeTagBelow ? 'top-full mt-1' : '-top-6',
                              isActive || isHovered
                                ? 'bg-[#18181B] text-white border border-[#E27335]/70'
                                : isInvalid
                                ? 'bg-rose-700 text-white'
                                : isWarning
                                ? 'bg-amber-700 text-white'
                                : 'bg-teal-800 text-white'
                            )}
                          >
                            {f.label || f.fieldName.replace(/_/g, ' ')} · {confPct}%
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
