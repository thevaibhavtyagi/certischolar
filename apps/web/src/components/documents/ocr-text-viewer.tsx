'use client';

import React, { useState } from 'react';
import {
  FileText,
  Copy,
  Check,
  RefreshCw,
  Layers,
  Code,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog.js';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs.js';
import { Button } from '../ui/button.js';
import { Badge } from '../ui/badge.js';
import { LoadingSpinner } from '../common/loading-spinner.js';
import { useOcrResult, useRetryOcr } from '../../hooks/use-ocr.js';
import { toast } from 'sonner';

interface OcrTextViewerProps {
  documentId: string;
  documentName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function OcrTextViewer({
  documentId,
  documentName,
  isOpen,
  onClose,
}: OcrTextViewerProps) {
  const [copied, setCopied] = useState(false);
  const [selectedPageIndex, setSelectedPageIndex] = useState(0);

  const { data: ocrData, isLoading, error, refetch } = useOcrResult(documentId, isOpen);
  const retryMutation = useRetryOcr();

  const handleCopy = () => {
    if (ocrData?.full_text) {
      navigator.clipboard.writeText(ocrData.full_text);
      setCopied(true);
      toast.success('Text copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRetry = () => {
    retryMutation.mutate(documentId, {
      onSuccess: () => {
        setTimeout(() => refetch(), 1000);
      },
    });
  };

  const formatConfidence = (conf?: number | null) => {
    if (conf === null || conf === undefined) return 'N/A';
    return `${Math.round(conf * 100)}%`;
  };

  const getConfidenceBadgeVariant = (conf?: number | null) => {
    if (conf === null || conf === undefined) return 'secondary';
    if (conf >= 0.9) return 'default'; // High
    if (conf >= 0.7) return 'secondary'; // Medium
    return 'destructive'; // Low
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="border-b pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              <DialogTitle className="text-xl font-bold tracking-tight">
                OCR Text Extraction
              </DialogTitle>
            </div>
            {ocrData && (
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs bg-slate-50 font-mono">
                  {ocrData.provider}
                </Badge>
                {ocrData.average_confidence !== undefined && (
                  <Badge
                    variant={getConfidenceBadgeVariant(ocrData.average_confidence)}
                    className="text-xs flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    Conf: {formatConfidence(ocrData.average_confidence)}
                  </Badge>
                )}
                <Badge variant="outline" className="text-xs text-slate-500">
                  {ocrData.executionTimeMs} ms
                </Badge>
              </div>
            )}
          </div>
          <DialogDescription className="truncate text-xs text-slate-500 mt-1">
            Document: <span className="font-medium text-slate-700">{documentName}</span> (ID: {documentId})
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <LoadingSpinner size="lg" />
            <p className="text-sm text-slate-500">Loading extracted OCR text...</p>
          </div>
        ) : error ? (
          (() => {
            const isPending =
              error.message?.toLowerCase().includes('not yet') ||
              error.message?.toLowerCase().includes('pending') ||
              error.message?.toLowerCase().includes('in progress') ||
              retryMutation.isPending;

            if (isPending) {
              return (
                <div className="py-14 flex flex-col items-center justify-center text-center gap-4">
                  <div className="p-3 bg-blue-50 text-blue-600 rounded-full">
                    <LoadingSpinner size="lg" />
                  </div>
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 mb-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping inline-block" />
                      OCR In Progress
                    </div>
                    <h4 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                      Extracting Text & Spatial Bounding Boxes
                    </h4>
                    <p className="text-sm text-slate-500 mt-1 max-w-md">
                      The OCR microservice is processing this document with deep neural recognition. This window will automatically update as soon as extraction finishes.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRetry}
                    disabled={retryMutation.isPending}
                    className="gap-2"
                  >
                    <RefreshCw className={`w-4 h-4 ${retryMutation.isPending ? 'animate-spin' : ''}`} />
                    Re-queue OCR Extraction
                  </Button>
                </div>
              );
            }

            return (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-4">
                <div className="p-3 bg-red-50 text-red-600 rounded-full">
                  <AlertCircle className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-base font-semibold text-slate-800">
                    OCR Data Unavailable
                  </h4>
                  <p className="text-sm text-slate-500 mt-1 max-w-md">
                    {error.message || 'The OCR text has not been generated or processing encountered an error.'}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRetry}
                  disabled={retryMutation.isPending}
                  className="gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${retryMutation.isPending ? 'animate-spin' : ''}`} />
                  Re-queue OCR Extraction
                </Button>
              </div>
            );
          })()
        ) : ocrData ? (
          <Tabs defaultValue="text" className="flex-1 flex flex-col min-h-0 mt-4">
            <div className="flex items-center justify-between pb-2 border-b">
              <TabsList>
                <TabsTrigger value="text" className="gap-2">
                  <FileText className="w-4 h-4" />
                  Extracted Text
                </TabsTrigger>
                <TabsTrigger value="pages" className="gap-2">
                  <Layers className="w-4 h-4" />
                  Pages & Tokens ({ocrData.total_pages})
                </TabsTrigger>
                <TabsTrigger value="json" className="gap-2">
                  <Code className="w-4 h-4" />
                  Raw Payload
                </TabsTrigger>
              </TabsList>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopy}
                  className="gap-1.5 text-xs h-8"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Text
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* TAB 1: FORMATTED TEXT */}
            <TabsContent value="text" className="flex-1 min-h-0 mt-3 overflow-y-auto">
              <div className="bg-slate-50 rounded-lg p-4 font-mono text-xs text-slate-800 leading-relaxed border whitespace-pre-wrap select-text">
                {ocrData.full_text || 'No text extracted from document.'}
              </div>
            </TabsContent>

            {/* TAB 2: PAGE-BY-PAGE SPATIAL BREAKDOWN */}
            <TabsContent value="pages" className="flex-1 min-h-0 mt-3 overflow-y-auto flex flex-col gap-3">
              {ocrData.pages && ocrData.pages.length > 1 && (
                <div className="flex items-center gap-2 pb-2">
                  <span className="text-xs font-medium text-slate-600">Select Page:</span>
                  {ocrData.pages.map((p, idx) => (
                    <Button
                      key={p.page_number}
                      variant={selectedPageIndex === idx ? 'default' : 'outline'}
                      size="sm"
                      className="h-7 text-xs px-2.5"
                      onClick={() => setSelectedPageIndex(idx)}
                    >
                      Page {p.page_number}
                    </Button>
                  ))}
                </div>
              )}

              {ocrData.pages && ocrData.pages[selectedPageIndex] ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-100 p-2 rounded">
                    <span>
                      Page {ocrData.pages[selectedPageIndex].page_number} ({ocrData.pages[selectedPageIndex].width} x {ocrData.pages[selectedPageIndex].height} px)
                    </span>
                    <span>
                      {ocrData.pages[selectedPageIndex].lines?.length || 0} Lines Identified
                    </span>
                  </div>

                  <div className="space-y-2 mt-1">
                    {ocrData.pages[selectedPageIndex].lines && ocrData.pages[selectedPageIndex].lines.length > 0 ? (
                      ocrData.pages[selectedPageIndex].lines.map((line, lIdx) => (
                        <div
                          key={lIdx}
                          className="p-2.5 bg-white border rounded-md hover:border-indigo-300 transition-colors text-xs flex flex-col gap-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-800">{line.text}</span>
                            <Badge
                              variant={getConfidenceBadgeVariant(line.confidence)}
                              className="text-[10px] h-5"
                            >
                              {formatConfidence(line.confidence)}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                            <span>
                              Box: [x={line.bbox.x}, y={line.bbox.y}, w={line.bbox.width}, h={line.bbox.height}]
                            </span>
                            {line.words && line.words.length > 0 && (
                              <span>• {line.words.length} Tokens</span>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-4 text-center text-xs text-slate-400 bg-slate-50 rounded">
                        No individual line tokens available on this page.
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-slate-400">No page data.</div>
              )}
            </TabsContent>

            {/* TAB 3: RAW JSON */}
            <TabsContent value="json" className="flex-1 min-h-0 mt-3 overflow-y-auto">
              <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg text-[11px] font-mono overflow-x-auto leading-normal">
                {JSON.stringify(ocrData, null, 2)}
              </pre>
            </TabsContent>
          </Tabs>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
