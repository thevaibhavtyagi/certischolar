'use client';

import React, { useState } from 'react';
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
} from 'lucide-react';
import { useExtractedFields } from '../../hooks/use-extraction.js';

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
  const { data: extraction, isLoading, isError, error, refetch } = useExtractedFields(
    documentId,
    isOpen
  );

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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <DialogTitle className="text-xl">Extracted Structured Fields</DialogTitle>
            </div>
            {extraction && (
              <Badge
                variant={extraction.requiresReview ? 'destructive' : 'default'}
                className="font-mono text-xs"
              >
                {extraction.requiresReview ? 'REVIEW PENDING' : 'EXTRACTED'}
              </Badge>
            )}
          </div>
          <DialogDescription className="font-mono text-xs truncate max-w-lg">
            {documentFilename} ({documentId})
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading extracted document fields...</p>
          </div>
        ) : isError ? (
          (() => {
            const isPending =
              error?.message?.toLowerCase().includes('not yet reached') ||
              error?.message?.toLowerCase().includes('pending') ||
              error?.message?.toLowerCase().includes('in progress');

            if (isPending) {
              return (
                <div className="py-14 flex flex-col items-center justify-center gap-4 text-center">
                  <div className="p-3 bg-blue-100 dark:bg-blue-950/40 rounded-full text-blue-600 dark:text-blue-400">
                    <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
                  </div>
                  <div className="max-w-md space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 mb-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping inline-block" />
                      Pipeline In Progress
                    </div>
                    <h4 className="font-semibold text-foreground text-base">Processing Document Fields</h4>
                    <p className="text-sm text-muted-foreground">
                      Document is passing through OCR and classification stages. This view will update automatically once fields are extracted.
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-2">
                    <RotateCcw className="h-4 w-4" />
                    Refresh Now
                  </Button>
                </div>
              );
            }

            return (
              <div className="py-12 flex flex-col items-center justify-center gap-4 text-center">
                <div className="p-3 bg-red-100 dark:bg-red-950/40 rounded-full text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div className="max-w-md">
                  <h4 className="font-semibold text-foreground">Extracted Fields Unavailable</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    {error?.message || 'Field extraction is either pending or encountered an issue.'}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-2">
                  <RotateCcw className="h-4 w-4" />
                  Retry
                </Button>
              </div>
            );
          })()
        ) : extraction ? (
          <div className="space-y-6">
            {/* Authenticity Disclaimer Banner */}
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <span className="font-semibold">Notice on Authenticity:</span>{' '}
                {extraction.disclaimer}
              </div>
            </div>

            {/* Validation Discrepancy Warnings */}
            {extraction.validationWarnings && extraction.validationWarnings.length > 0 && (
              <div className="p-3.5 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-red-800 dark:text-red-300">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Consistency Check Discrepancies Detected</span>
                </div>
                {extraction.validationWarnings.map((w, idx) => (
                  <p key={idx} className="text-xs text-red-700 dark:text-red-300 pl-6">
                    • <span className="font-semibold">{w.fieldName}:</span> {w.message}
                  </p>
                ))}
              </div>
            )}

            {/* Summary Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 border rounded-lg bg-card">
                <span className="text-xs text-muted-foreground">Overall Confidence</span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-bold font-mono">
                    {Math.round(extraction.overallConfidence * 100)}%
                  </span>
                </div>
                <Progress value={extraction.overallConfidence * 100} className="h-1.5 mt-2" />
              </div>

              <div className="p-3 border rounded-lg bg-card">
                <span className="text-xs text-muted-foreground">Total Fields</span>
                <div className="text-2xl font-bold font-mono mt-1">
                  {extraction.fields?.length || 0}
                </div>
                <span className="text-xs text-muted-foreground mt-1 block">
                  Profile: {extraction.extractionProfileId}
                </span>
              </div>

              <div className="p-3 border rounded-lg bg-card">
                <span className="text-xs text-muted-foreground">Low Confidence</span>
                <div
                  className={`text-2xl font-bold font-mono mt-1 ${
                    extraction.lowConfidenceCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-foreground'
                  }`}
                >
                  {extraction.lowConfidenceCount}
                </div>
                <span className="text-xs text-muted-foreground mt-1 block">
                  {extraction.lowConfidenceCount > 0 ? 'Requires officer check' : 'All above threshold'}
                </span>
              </div>

              <div className="p-3 border rounded-lg bg-card">
                <span className="text-xs text-muted-foreground">Missing Required</span>
                <div
                  className={`text-2xl font-bold font-mono mt-1 ${
                    extraction.missingRequiredCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-foreground'
                  }`}
                >
                  {extraction.missingRequiredCount}
                </div>
                <span className="text-xs text-muted-foreground mt-1 block">
                  {extraction.missingRequiredCount > 0 ? 'Escalated to review' : 'All required present'}
                </span>
              </div>
            </div>

            {/* Tabs: Side-by-Side Review vs Table View vs Spatial Coordinates */}
            <Tabs defaultValue="side-by-side" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="side-by-side" className="gap-1.5">
                  <Split className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Side-by-Side Bounding Boxes</span>
                </TabsTrigger>
                <TabsTrigger value="table">Extracted Values Table</TabsTrigger>
                <TabsTrigger value="spatial">Spatial & Coordinates</TabsTrigger>
              </TabsList>

              {/* Tab 1: Interactive Side-by-Side Bounding Box Canvas */}
              <TabsContent value="side-by-side" className="mt-4">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Interactive Document Canvas with Bounding Box Overlay */}
                  <div className="lg:col-span-6 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold flex items-center gap-1.5 text-slate-700">
                        <Eye className="h-3.5 w-3.5 text-indigo-600" />
                        Document Page 1 (Source Canvas)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Hover or click any box to highlight
                      </span>
                    </div>

                    {/* Simulated Document Canvas (A4 Sheet Aspect Ratio) */}
                    <div className="relative w-full aspect-[1/1.32] bg-white rounded-xl border-2 border-slate-300 shadow-md p-4 overflow-hidden select-none">
                      {/* Document Sheet Watermark / Background Texture */}
                      <div className="absolute inset-0 pointer-events-none opacity-5 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:16px_16px]" />
                      <div className="absolute top-3 left-4 text-[9px] uppercase tracking-wider text-slate-400 font-mono">
                        CertiScholar Intake Viewer • Page 1
                      </div>

                      {/* Document Header representation */}
                      <div className="h-6 w-3/4 mx-auto border-b border-slate-200 mt-2 mb-4 text-center">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                          {extraction.detectedCategory?.replace('_', ' ') || 'Academic Document'}
                        </span>
                      </div>

                      {/* Render Bounding Boxes */}
                      {extraction.fields?.map((f) => {
                        if (!f.bbox) return null;
                        const isSelected = activeField === f.fieldName;
                        const isWarning = f.confidence < f.confidenceThreshold || Boolean(f.validationMessage);

                        const leftPct = Math.max(2, Math.min(90, f.bbox.x * 100));
                        const topPct = Math.max(8, Math.min(88, f.bbox.y * 100));
                        const widthPct = Math.max(8, Math.min(94 - leftPct, f.bbox.width * 100));
                        const heightPct = Math.max(3.5, Math.min(20, f.bbox.height * 100));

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
                            className={`absolute rounded transition-all cursor-pointer flex items-center justify-between px-1 text-[10px] font-mono ${
                              isSelected
                                ? 'border-2 border-indigo-600 bg-indigo-500/30 ring-4 ring-indigo-400/40 z-30 shadow-md'
                                : isWarning
                                ? 'border-2 border-amber-500 bg-amber-500/20 hover:bg-amber-500/30 z-10'
                                : 'border border-emerald-500 bg-emerald-500/15 hover:bg-emerald-500/25 z-10'
                            }`}
                            title={`${f.label}: ${f.value} (${Math.round(f.confidence * 100)}%)`}
                          >
                            <span
                              className={`truncate font-semibold px-1 py-0.5 rounded text-[9px] ${
                                isSelected
                                  ? 'bg-indigo-700 text-white'
                                  : isWarning
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-emerald-700 text-white'
                              }`}
                            >
                              {f.label.slice(0, 14)}
                            </span>
                          </div>
                        );
                      })}

                      {/* Selected Field Quick Inspector Overlay at bottom of canvas */}
                      {activeField && (() => {
                        const sel = extraction.fields?.find((f) => f.fieldName === activeField);
                        if (!sel) return null;
                        return (
                          <div className="absolute bottom-2 inset-x-2 p-2 bg-slate-900/95 text-white rounded-lg text-xs shadow-lg flex items-center justify-between z-40 backdrop-blur-xs">
                            <div className="min-w-0 pr-2">
                              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                                {sel.label}
                              </span>
                              <span className="font-semibold text-white truncate block text-xs">
                                {formatValue(sel.value, sel.dataType)}
                              </span>
                            </div>
                            <Badge
                              className={
                                sel.confidence >= sel.confidenceThreshold
                                  ? 'bg-emerald-600 text-white text-[10px]'
                                  : 'bg-amber-600 text-white text-[10px]'
                              }
                            >
                              {Math.round(sel.confidence * 100)}% Conf
                            </Badge>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Right Column: Interactive Field Inspector Cards */}
                  <div className="lg:col-span-6 space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                    <div className="text-xs font-semibold text-slate-700 flex items-center justify-between pb-1 border-b border-slate-200">
                      <span>Extracted Fields & Values ({extraction.fields?.length || 0})</span>
                      <span className="text-[11px] text-slate-400">Click field to locate on canvas</span>
                    </div>

                    {extraction.fields?.map((f) => {
                      const isSelected = activeField === f.fieldName;
                      const isWarning = f.confidence < f.confidenceThreshold || Boolean(f.validationMessage);

                      return (
                        <div
                          key={f.fieldName}
                          onClick={() => setActiveField(f.fieldName)}
                          onMouseEnter={() => setActiveField(f.fieldName)}
                          className={`p-3 rounded-xl border transition-all cursor-pointer space-y-1 ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-50/60 shadow-xs ring-1 ring-indigo-400'
                              : isWarning
                              ? 'border-amber-200 bg-amber-50/40 hover:bg-amber-50/80'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-xs text-slate-900">
                              {f.label}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Badge variant="outline" className="text-[10px] font-mono capitalize">
                                {f.dataType}
                              </Badge>
                              {getConfidenceBadge(f.confidence, f.confidenceThreshold)}
                            </div>
                          </div>

                          <div className="text-sm font-bold text-slate-900 font-mono">
                            {formatValue(f.value, f.dataType)}
                          </div>

                          {f.rawValue && f.rawValue !== String(f.value) && (
                            <div className="text-[11px] text-slate-500 truncate">
                              Raw: &quot;{f.rawValue}&quot;
                            </div>
                          )}

                          {f.validationMessage && (
                            <div className="text-[11px] text-red-600 font-semibold flex items-center gap-1 pt-1">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>{f.validationMessage}</span>
                            </div>
                          )}

                          {f.bbox && (
                            <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1 pt-0.5">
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
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-1/3">Field Name</TableHead>
                        <TableHead>Extracted & Normalized Value</TableHead>
                        <TableHead className="w-24 text-center">Type</TableHead>
                        <TableHead className="w-28 text-right">Confidence</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {extraction.fields?.map((f) => (
                        <TableRow key={f.fieldName}>
                          <TableCell>
                            <div className="font-medium text-sm text-foreground">{f.label}</div>
                            <div className="text-xs font-mono text-muted-foreground">
                              {f.fieldName}
                            </div>
                            {f.validationMessage && (
                              <div className="text-xs text-red-600 dark:text-red-400 mt-1 flex items-center gap-1">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                <span>{f.validationMessage}</span>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-semibold text-sm text-foreground">
                              {formatValue(f.value, f.dataType)}
                            </div>
                            {f.rawValue && f.rawValue !== String(f.value) && (
                              <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-md">
                                Raw: &quot;{f.rawValue}&quot;
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="text-[10px] font-mono capitalize">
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

              {/* Tab 2: Spatial Coordinates & Evidence */}
              <TabsContent value="spatial" className="mt-4">
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-1/4">Field</TableHead>
                        <TableHead className="w-20 text-center">Page</TableHead>
                        <TableHead className="w-48 font-mono text-xs">Bounding Box (x,y,w,h)</TableHead>
                        <TableHead>OCR Source Evidence</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {extraction.fields?.map((f) => (
                        <TableRow key={f.fieldName}>
                          <TableCell>
                            <span className="font-medium text-xs">{f.label}</span>
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs">
                            Page {f.pageNumber}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {f.bbox ? (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-primary shrink-0" />
                                [{f.bbox.x.toFixed(2)}, {f.bbox.y.toFixed(2)}, {f.bbox.width.toFixed(2)}, {f.bbox.height.toFixed(2)}]
                              </span>
                            ) : (
                              <span className="text-muted-foreground italic">None</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {f.sourceEvidence ? (
                              <span className="bg-muted px-2 py-1 rounded font-mono text-[11px] block truncate max-w-sm">
                                {f.sourceEvidence}
                              </span>
                            ) : (
                              <span className="italic">N/A</span>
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
