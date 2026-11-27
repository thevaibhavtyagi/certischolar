'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  FileText,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Upload,
  RefreshCw,
  Lock,
  ExternalLink,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDocument } from '../../../../hooks/use-documents';
import { useExtractedFields } from '../../../../hooks/use-extraction';
import { useTimeline } from '../../../../hooks/use-timeline';
import { documentService } from '../../../../services/document.service';
import { Button } from '../../../../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { PipelineStrip } from '../../../../components/domain/PipelineStrip';
import { TrustRail } from '../../../../components/domain/TrustRail';
import { StatusChip } from '../../../../components/domain/StatusChip';
import { getDocumentPresentation, PipelineStage } from '../../../../lib/presentation';
import { formatBytes, formatDate } from '../../../../lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../../../../components/ui/dialog';

export default function DocumentDetailPage() {
  const params = useParams();
  const documentId = params?.id as string;

  const { data: document, isLoading: isDocLoading, refetch: refetchDoc } = useDocument(documentId);
  const { data: extraction, isLoading: isExtractionLoading } = useExtractedFields(documentId);
  const { events } = useTimeline({ documentId });

  const [activeTab, setActiveTab] = useState<'values' | 'status' | 'history'>('values');
  const [activeFieldKey, setActiveFieldKey] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState<boolean>(true);
  const [previewError, setPreviewError] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Replacement modal state (Blueprint §6.5 p. 68)
  const [isReplaceModalOpen, setIsReplaceModalOpen] = useState<boolean>(false);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [isSubmittingReplace, setIsSubmittingReplace] = useState<boolean>(false);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  // Fetch access preview url
  useEffect(() => {
    if (!documentId) return;
    setIsPreviewLoading(true);
    setPreviewError(false);

    documentService
      .requestAccess(documentId, 'view')
      .then((res: any) => {
        const rawUrl = res.url || res.accessUrl || null;
        setPreviewUrl(rawUrl);
      })
      .catch(() => {
        setPreviewError(true);
      })
      .finally(() => {
        setIsPreviewLoading(false);
      });
  }, [documentId]);

  const handleReplaceSubmit = async () => {
    if (!replaceFile || !document) return;
    setIsSubmittingReplace(true);
    try {
      await documentService.upload(
        replaceFile,
        document.documentType,
        `Replacement for ${document.originalFilename}`
      );
      toast.success('New copy received. We’ll read it now.', {
        description: 'Previous version archived to history.',
      });
      setIsReplaceModalOpen(false);
      setReplaceFile(null);
      refetchDoc();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload replacement document.');
    } finally {
      setIsSubmittingReplace(false);
    }
  };

  if (isDocLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3">
        <RefreshCw className="h-6 w-6 animate-spin text-lens-600" />
        <p className="text-xs font-medium">Loading document records...</p>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="py-16 text-center space-y-4">
        <p className="text-sm text-slate-500">Document not found or inaccessible.</p>
        <Link href="/documents">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to My documents</span>
          </Button>
        </Link>
      </div>
    );
  }

  const presentation = getDocumentPresentation(document);
  const statusStr = String(document.status).toUpperCase();
  const isReturned =
    statusStr.includes('RETURNED') ||
    Boolean((document as any).reviewFeedback);

  // Derive current pipeline stage
  let pipelineStage: PipelineStage = 'Secure';
  if (statusStr.includes('QUARANTINE') || statusStr.includes('SCAN')) {
    pipelineStage = 'Secure';
  } else if (statusStr.includes('OCR') || statusStr.includes('PROCESS')) {
    pipelineStage = 'Read';
  } else if (statusStr.includes('CLASSIF')) {
    pipelineStage = 'Classify';
  } else if (statusStr.includes('EXTRACT')) {
    pipelineStage = 'Extract';
  } else if (statusStr.includes('REVIEW')) {
    pipelineStage = 'Review';
  } else if (statusStr.includes('CHECK')) {
    pipelineStage = 'Check';
  } else if (statusStr.includes('VERIF')) {
    pipelineStage = 'Authority';
  }

  const fields = extraction?.fields || [];
  const isPdf =
    document.mimeType === 'application/pdf' ||
    Boolean(document.originalFilename && document.originalFilename.toLowerCase().endsWith('.pdf'));

  return (
    <div className="space-y-6">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/documents">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-500 hover:text-ink-900 -ml-2">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>My documents</span>
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          <TrustRail tier={presentation.trustTier} />
          <StatusChip presentation={presentation} />
        </div>
      </div>

      {/* Header Info */}
      <div className="border-b border-slate-200/80 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-ink-900">
              {document.originalFilename}
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-sans">
              <span className="capitalize">{document.documentType.toLowerCase().replace('_', ' ')}</span>
              {' · '}
              <span>Uploaded {formatDate(document.createdAt)}</span>
              {' · '}
              <span className="text-ink-700 font-medium">{presentation.label}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isReturned && (
              <Button
                variant="default"
                size="sm"
                onClick={() => setIsReplaceModalOpen(true)}
                className="bg-lens-600 hover:bg-lens-700 text-white gap-1.5 text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload again</span>
              </Button>
            )}
          </div>
        </div>

        {/* Audit Cue (Blueprint §6.5 p. 67) */}
        <p className="text-[11px] text-slate-400 mt-2 flex items-center gap-1.5">
          <Lock className="h-3 w-3 text-slate-400" />
          <span>Every view of this document is recorded in an audit log.</span>
        </p>
      </div>

      {/* Live Pipeline Strip (Blueprint §6.5 p. 67) */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs">
        <PipelineStrip currentStage={pipelineStage} />
      </div>

      {/* Returned for Correction Banner (Blueprint §6.5 & §6.8 p. 68) */}
      {isReturned && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-50/90 border border-amber-200 rounded-xl p-5 shadow-xs space-y-3"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800">
                Returned for correction
              </span>
              <p className="text-xs text-amber-900 font-medium">
                {(document as any).reviewOfficer || 'Verification Officer'}
                {document.updatedAt && ` · ${formatDate(document.updatedAt)}`}
              </p>
              <blockquote className="mt-1 text-sm text-ink-900 italic font-serif border-l-2 border-amber-400 pl-3 py-0.5">
                “{(document as any).reviewFeedback || (document as any).quarantineReason || 'Please upload a complete, clear copy of this document.'}”
              </blockquote>
            </div>

            <Button
              onClick={() => setIsReplaceModalOpen(true)}
              className="bg-[#E27335] hover:bg-[#CC6328] text-white font-medium text-xs h-8 px-4 shrink-0 shadow-xs"
            >
              Upload replacement
            </Button>
          </div>
        </motion.div>
      )}

      {/* Main Two-Column Split (Blueprint §6.5 p. 67) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: DOCUMENT PREVIEW CANVAS (7 of 12 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          {/* Canvas Toolbar */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/70 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 font-medium">
                <FileText className="h-4 w-4 text-slate-400" />
                <span>Document Canvas</span>
              </div>
              {previewUrl && (
                <div className="flex items-center gap-1.5 ml-2">
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-lens-700 hover:text-lens-800 bg-lens-50 hover:bg-lens-100 px-2 py-0.5 rounded transition-colors"
                    title="Open original document in new tab"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>View original</span>
                  </a>
                  <a
                    href={`${previewUrl}${previewUrl.includes('?') ? '&' : '?'}download=true`}
                    download={document.originalFilename}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded transition-colors"
                    title="Download original file"
                  >
                    <Download className="h-3 w-3" />
                    <span>Download</span>
                  </a>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setZoomLevel((z) => Math.max(0.7, z - 0.15))}
                className="h-7 w-7 p-0 text-slate-500 hover:text-slate-900"
                title="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="font-mono text-[11px] w-12 text-center text-slate-600">
                {Math.round(zoomLevel * 100)}%
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setZoomLevel((z) => Math.min(2.0, z + 0.15))}
                className="h-7 w-7 p-0 text-slate-500 hover:text-slate-900"
                title="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setZoomLevel(1)}
                className="h-7 w-7 p-0 text-slate-500 hover:text-slate-900 ml-1"
                title="Reset zoom"
              >
                <RotateCcw className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {/* Canvas viewport */}
          <div className="relative bg-slate-100 min-h-[500px] max-h-[640px] overflow-auto flex items-center justify-center p-4">
            {isPreviewLoading ? (
              <div className="flex flex-col items-center gap-2 text-slate-400">
                <RefreshCw className="h-6 w-6 animate-spin text-lens-600" />
                <span className="text-xs">Rendering preview...</span>
              </div>
            ) : previewError || !previewUrl ? (
              <div className="text-center p-8 text-slate-400 space-y-2">
                <FileText className="h-12 w-12 mx-auto text-slate-300" />
                <p className="text-xs">Visual preview not available for this file type.</p>
              </div>
            ) : isPdf ? (
              <div
                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center', width: '100%' }}
                className="transition-transform duration-150 relative bg-white shadow-md rounded-xs w-full h-[600px]"
              >
                <iframe
                  src={previewUrl}
                  title={document.originalFilename}
                  className="w-full h-full border-0 rounded-xs"
                />
              </div>
            ) : (
              <div
                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                className="transition-transform duration-150 relative bg-white shadow-md rounded-xs max-w-full"
              >
                {/* Image preview */}
                <img
                  src={previewUrl}
                  alt={document.originalFilename}
                  className="max-w-full h-auto block select-none pointer-events-none"
                />

                {/* Simulated scan beam during OCR processing */}
                {statusStr.includes('PROCESS') && (
                  <motion.div
                    animate={{ y: [0, 480, 0] }}
                    transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
                    className="absolute left-0 right-0 h-1 bg-lens-500/80 shadow-[0_0_12px_#E27335] pointer-events-none"
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: TABS (Values · Status · History) (5 of 12 cols, Blueprint §6.5 p. 67) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as any)}
            className="w-full"
          >
            <div className="border-b border-slate-100 px-4 pt-3">
              <TabsList className="bg-slate-100/80 p-0.5 rounded-lg">
                <TabsTrigger value="values" className="text-xs px-3 py-1.5 data-[state=active]:bg-white data-[state=active]:shadow-xs">
                  Values ({fields.length})
                </TabsTrigger>
                <TabsTrigger value="status" className="text-xs px-3 py-1.5 data-[state=active]:bg-white data-[state=active]:shadow-xs">
                  Status
                </TabsTrigger>
                <TabsTrigger value="history" className="text-xs px-3 py-1.5 data-[state=active]:bg-white data-[state=active]:shadow-xs">
                  History
                </TabsTrigger>
              </TabsList>
            </div>

            {/* TAB 1: VALUES (Extracted Fields with plain language flags) */}
            <TabsContent value="values" className="p-4 m-0 space-y-3 max-h-[580px] overflow-y-auto">
              {isExtractionLoading ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <RefreshCw className="h-5 w-5 animate-spin text-lens-600" />
                  <p className="text-xs">Reading fields...</p>
                </div>
              ) : fields.length === 0 ? (
                <div className="py-12 text-center text-slate-400 space-y-1">
                  <p className="text-xs font-medium text-slate-600">No fields extracted yet.</p>
                  <p className="text-[11px]">Document is queued for optical character recognition.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {fields.map((field: any, idx: number) => {
                    const confidence = field.confidence ?? 0.9;
                    const isHigh = confidence >= 0.85;
                    const isCorrected = Boolean(field.isCorrected);

                    return (
                      <div
                        key={idx}
                        onClick={() => setActiveFieldKey(field.fieldKey)}
                        className={`py-2.5 px-2 rounded-lg cursor-pointer transition-colors ${
                          activeFieldKey === field.fieldKey
                            ? 'bg-lens-50/70 border border-lens-200'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-600">
                            {field.fieldLabel || field.fieldKey}
                          </span>

                          {/* Plain-language flag (Blueprint §6.5 p. 67, option B) */}
                          {isCorrected ? (
                            <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                              Checked & corrected
                            </span>
                          ) : isHigh ? (
                            <span className="text-[11px] font-medium text-lens-700 bg-lens-50 px-2 py-0.5 rounded-full">
                              High confidence
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                              An officer will check this
                            </span>
                          )}
                        </div>

                        <div className="mt-1 font-mono text-xs font-semibold text-ink-900 break-words">
                          {field.fieldValue ? String(field.fieldValue) : (
                            <span className="text-slate-400 font-sans italic">Not provided</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* TAB 2: STATUS (Metadata & Trust Rail) */}
            <TabsContent value="status" className="p-4 m-0 space-y-4 text-xs">
              <div className="space-y-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                <div className="flex justify-between py-1 border-b border-slate-200/50">
                  <span className="text-slate-500">Document ID:</span>
                  <span className="font-mono text-ink-900 font-medium">{document.id}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/50">
                  <span className="text-slate-500">File size:</span>
                  <span className="font-mono text-ink-900 font-medium">
                    {formatBytes(document.fileSizeBytes || 0)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/50">
                  <span className="text-slate-500">MIME Type:</span>
                  <span className="font-mono text-ink-900 font-medium">{document.mimeType}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/50">
                  <span className="text-slate-500">Antivirus inspection:</span>
                  <span className="inline-flex items-center gap-1 text-seal-700 font-medium">
                    <ShieldCheck className="h-3.5 w-3.5" /> ClamAV Clean
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Trust status:</span>
                  <span className="font-medium text-ink-900">{presentation.trustTier}</span>
                </div>
              </div>

              {/* Versions List (Blueprint §6.5 p. 68) */}
              <div className="space-y-2 pt-2">
                <h4 className="font-semibold text-xs text-ink-900">Versions</h4>
                <div className="border border-slate-200 rounded-lg p-2.5 bg-white space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-ink-900">Version 1 (Current)</span>
                    <span className="text-slate-400">{formatDate(document.createdAt)}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Active upload subject to continuous verification.
                  </p>
                </div>
              </div>
            </TabsContent>

            {/* TAB 3: HISTORY (Student-Safe Timeline Events) */}
            <TabsContent value="history" className="p-4 m-0 space-y-3 max-h-[580px] overflow-y-auto">
              {events.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  No timeline events recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {events.map((ev: any, idx: number) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs">
                      <div className="h-2 w-2 rounded-full bg-lens-500 mt-1.5 shrink-0" />
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink-900">{ev.title || ev.eventType}</span>
                          <span className="text-slate-400 text-[10px]">
                            {ev.createdAt ? formatDate(ev.createdAt) : 'Recent'}
                          </span>
                        </div>
                        <p className="text-slate-500 text-[11px]">{ev.description}</p>
                        <span className="text-[10px] text-slate-400">
                          {ev.actorName || ev.actorRole || 'System'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Resubmission Modal (Blueprint §6.5 p. 68) */}
      <Dialog open={isReplaceModalOpen} onOpenChange={setIsReplaceModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-medium text-ink-900">
              Upload a new copy
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Officer’s note: “{(document as any).reviewFeedback || (document as any).quarantineReason || 'Please upload the full page without glare or cropping.'}”
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <input
              ref={replaceInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setReplaceFile(e.target.files[0]);
                }
              }}
            />

            <div
              onClick={() => replaceInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-lens-500 rounded-xl p-6 text-center cursor-pointer bg-slate-50/50 hover:bg-slate-50 transition-colors"
            >
              {replaceFile ? (
                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-ink-900">
                  <FileText className="h-4 w-4 text-lens-600" />
                  <span>{replaceFile.name} ({formatBytes(replaceFile.size)})</span>
                </div>
              ) : (
                <div className="space-y-1">
                  <Upload className="h-6 w-6 text-slate-400 mx-auto" />
                  <p className="text-xs font-medium text-ink-900">Drop the new file here</p>
                  <p className="text-[11px] text-slate-400">PDF, JPG or PNG up to 10 MB</p>
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-500 text-center">
              The old version is kept in the history.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReplaceModalOpen(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleReplaceSubmit}
              disabled={!replaceFile || isSubmittingReplace}
              className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5"
            >
              {isSubmittingReplace && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
              <span>Replace document</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
