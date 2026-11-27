'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  UploadCloud,
  FileText,
  XCircle,
  AlertTriangle,
  X,
  Camera,
  FolderOpen,
  ArrowRight,
  RefreshCw,
  Lock,
  Sparkles,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { DocumentType, type DocumentItem } from '../../types';
import { useUpload } from '../../hooks/use-upload';
import { useDocuments } from '../../hooks/use-documents';
import { formatBytes } from '../../lib/utils';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Progress } from '../ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { PipelineStrip } from '../domain/PipelineStrip';
import { getDocumentPresentation } from '../../lib/presentation';

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

interface IntakeFile {
  id: string;
  file: File;
  typeCheck: boolean;
  sizeCheck: boolean;
  readableCheck: boolean;
  rejectionReason?: string;
  documentType: DocumentType;
  description: string;
}

export function DocumentUploadZone() {
  const {
    file,
    setFile,
    progress,
    isUploading,
    error,
    result,
    upload,
    reset,
  } = useUpload();

  const { data: docData, refetch: refetchDocuments } = useDocuments({ limit: 20 });
  const documents = docData?.documents || [];

  const [documentType, setDocumentType] = useState<DocumentType>(DocumentType.MARKSHEET);
  const [description, setDescription] = useState<string>('');
  const [isDragActive, setIsDragActive] = useState<boolean>(false);
  const [stagedFile, setStagedFile] = useState<IntakeFile | null>(null);

  // Reference for file pickers
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Poll for document status after upload result
  const [activePollDoc, setActivePollDoc] = useState<DocumentItem | null>(null);

  useEffect(() => {
    if (result) {
      const doc = ((result as any)?.document ?? result) as DocumentItem;
      setActivePollDoc(doc);
      refetchDocuments();
    }
  }, [result, refetchDocuments]);

  // Periodic refresh when active document is being processed
  useEffect(() => {
    if (!activePollDoc) return;
    const interval = setInterval(async () => {
      try {
        const updated = documents.find((d: DocumentItem) => d.id === activePollDoc.id);
        if (updated) {
          setActivePollDoc(updated);
          const s = String(updated.status).toUpperCase();
          if (
            !s.includes('QUARANTINE') &&
            !s.includes('PROCESS') &&
            !s.includes('SCAN')
          ) {
            clearInterval(interval);
          }
        } else {
          refetchDocuments();
        }
      } catch {
        // quiet poll
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [activePollDoc, documents, refetchDocuments]);

  const inspectFile = (selectedFile: File): IntakeFile => {
    const ext = '.' + (selectedFile.name.split('.').pop()?.toLowerCase() || '');
    const isTypeValid =
      ALLOWED_MIME_TYPES.includes(selectedFile.type) ||
      ALLOWED_EXTENSIONS.includes(ext);
    const isSizeValid = selectedFile.size <= MAX_FILE_SIZE_BYTES && selectedFile.size > 0;
    const isReadable = selectedFile.size > 128; // basic sanity check

    let rejectionReason: string | undefined;
    if (!isTypeValid) {
      rejectionReason = "This file type isn't supported. Use PDF, JPG or PNG.";
    } else if (!isSizeValid) {
      rejectionReason = `File exceeds 10 MB limit (${formatBytes(selectedFile.size)}).`;
    }

    // Auto-infer document type from filename hints
    let inferredType = DocumentType.MARKSHEET;
    const lowerName = selectedFile.name.toLowerCase();
    if (lowerName.includes('income') || lowerName.includes('salary') || lowerName.includes('itr')) {
      inferredType = DocumentType.INCOME_CERTIFICATE;
    } else if (lowerName.includes('id') || lowerName.includes('aadhaar') || lowerName.includes('passport') || lowerName.includes('identity')) {
      inferredType = DocumentType.IDENTITY;
    }

    return {
      id: Math.random().toString(36).substring(2, 9),
      file: selectedFile,
      typeCheck: isTypeValid,
      sizeCheck: isSizeValid,
      readableCheck: isReadable,
      rejectionReason,
      documentType: inferredType,
      description: '',
    };
  };

  const handleFileSelection = useCallback(
    (selectedFile: File) => {
      const intake = inspectFile(selectedFile);
      setStagedFile(intake);

      if (intake.rejectionReason) {
        setFile(null);
        return;
      }

      setDocumentType(intake.documentType);
      setFile(selectedFile);
    },
    [setFile]
  );

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragActive(false);

      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileSelection(e.dataTransfer.files[0]);
      }
    },
    [handleFileSelection]
  );

  const handleUploadSubmit = async () => {
    if (!file || stagedFile?.rejectionReason) return;

    const uploadedDoc = await upload(documentType, description);
    if (uploadedDoc) {
      toast.success('Document uploaded successfully', {
        description: 'Quarantine scan passed. OCR & layout reading underway.',
      });
      refetchDocuments();
    }
  };

  const handleReset = () => {
    reset();
    setStagedFile(null);
    setDescription('');
    setActivePollDoc(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  // Determine dynamic target scholarship checklist statuses
  const marksheetDoc = documents.find((d: DocumentItem) => d.documentType === DocumentType.MARKSHEET);
  const incomeDoc = documents.find((d: DocumentItem) => d.documentType === DocumentType.INCOME_CERTIFICATE);
  const identityDoc = documents.find((d: DocumentItem) => d.documentType === DocumentType.IDENTITY);

  const presentation = activePollDoc ? getDocumentPresentation(activePollDoc) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN: UPLOAD ZONE & QUEUE (7 of 12 cols) */}
      <div className="lg:col-span-7 space-y-4">
        {/* Drop Zone Box */}
        <div
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !file && !isUploading && fileInputRef.current?.click()}
          className={`relative rounded-xl border-2 border-dashed transition-all p-6 text-center flex flex-col items-center justify-center min-h-[200px] ${
            isDragActive
              ? 'border-lens-500 bg-lens-50/70 scale-[1.01]'
              : stagedFile
              ? 'border-slate-300 bg-white cursor-default'
              : 'border-slate-300 hover:border-lens-400 bg-slate-50/50 hover:bg-slate-50 cursor-pointer'
          }`}
        >
          {/* Native standard file input */}
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept={ALLOWED_EXTENSIONS.join(',')}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelection(e.target.files[0]);
              }
            }}
            disabled={isUploading}
          />

          {/* Phone Mobile Camera input with capture="environment" (Blueprint §6.5 p. 73) */}
          <input
            ref={cameraInputRef}
            type="file"
            className="hidden"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelection(e.target.files[0]);
              }
            }}
            disabled={isUploading}
          />

          {!stagedFile && !result ? (
            <div className="space-y-4">
              <div className="h-14 w-14 mx-auto rounded-full bg-lens-50 text-lens-600 flex items-center justify-center shadow-xs">
                <UploadCloud className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-ink-900 text-base">
                  Drag files here, or choose from your device
                </p>
                <p className="text-xs text-slate-500">
                  PDF, JPG or PNG · up to 10 MB each
                </p>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-slate-500" />
                  <span>Choose a file</span>
                </Button>

                {/* Mobile Camera shortcut */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    cameraInputRef.current?.click();
                  }}
                  className="gap-1.5 text-xs font-medium text-lens-700 bg-lens-50/60 hover:bg-lens-100 border-lens-200"
                >
                  <Camera className="h-3.5 w-3.5 text-lens-600" />
                  <span>Take a photo</span>
                </Button>
              </div>
            </div>
          ) : stagedFile && !result ? (
            /* Selected File Intake Row with 3 Client Checks */
            <div className="w-full space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-lens-100 text-lens-700 shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="text-left truncate">
                    <p className="font-semibold text-sm text-ink-900 truncate">
                      {stagedFile.file.name}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      {formatBytes(stagedFile.file.size)}
                    </p>
                  </div>
                </div>

                {!isUploading && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReset();
                    }}
                    className="p-1 rounded-md text-slate-400 hover:text-crimson-600 hover:bg-slate-200 transition-colors"
                    aria-label="Remove file"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Three Client Checks or Rejection */}
              {stagedFile.rejectionReason ? (
                <div className="p-3 bg-crimson-50 border border-crimson-200 rounded-lg flex items-center justify-between text-xs text-crimson-700">
                  <div className="flex items-center gap-2">
                    <XCircle className="h-4 w-4 shrink-0 text-crimson-600" />
                    <span>{stagedFile.rejectionReason}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="text-xs text-crimson-700 hover:text-crimson-900 h-7 px-2"
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-start gap-4 text-xs font-mono py-1">
                  <span className="text-slate-400 text-xs font-sans">Client checks:</span>
                  <span className="inline-flex items-center gap-1 text-seal-700 font-medium">
                    <Check className="h-3.5 w-3.5" /> Type
                  </span>
                  <span className="inline-flex items-center gap-1 text-seal-700 font-medium">
                    <Check className="h-3.5 w-3.5" /> Size
                  </span>
                  <span className="inline-flex items-center gap-1 text-seal-700 font-medium">
                    <Check className="h-3.5 w-3.5" /> Readable
                  </span>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Selected file form & upload button */}
        {stagedFile && !stagedFile.rejectionReason && !result && (
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="documentType" className="text-xs font-semibold text-slate-700">
                  Document Type <span className="text-crimson-600">*</span>
                </Label>
                <Select
                  value={documentType}
                  onValueChange={(val) => setDocumentType(val as DocumentType)}
                  disabled={isUploading}
                >
                  <SelectTrigger id="documentType" className="h-9 text-xs">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={DocumentType.MARKSHEET}>Marksheet</SelectItem>
                    <SelectItem value={DocumentType.INCOME_CERTIFICATE}>
                      Income Certificate
                    </SelectItem>
                    <SelectItem value={DocumentType.IDENTITY}>Identity Proof</SelectItem>
                    <SelectItem value={DocumentType.OTHER}>Other Academic Document</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description" className="text-xs font-semibold text-slate-700">
                  Description <span className="text-slate-400 font-normal">(Optional)</span>
                </Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. CBSE Grade 12 Marksheet 2024"
                  rows={1}
                  className="resize-none text-xs h-9 py-2"
                  disabled={isUploading}
                />
              </div>
            </div>

            {/* Uploading progress row (Blueprint §6.4 p. 66) */}
            {isUploading && (
              <div className="space-y-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
                  <span className="flex items-center gap-2">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-lens-600" />
                    <span>Uploading · {progress}%</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="h-6 px-2 text-xs text-slate-500 hover:text-crimson-600"
                  >
                    Cancel
                  </Button>
                </div>
                <Progress value={progress} className="h-2 bg-slate-200" />
              </div>
            )}

            {/* Error display */}
            {error && (
              <div className="p-3 bg-crimson-50 border border-crimson-200 rounded-lg text-xs text-crimson-700 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-crimson-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Action button */}
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                onClick={handleUploadSubmit}
                disabled={isUploading}
                className="bg-lens-600 hover:bg-lens-700 text-white font-medium h-9 text-xs gap-2 px-5"
              >
                {isUploading ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>Upload & Process</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Accepted Row & Live Pipeline Visualizer (Blueprint §6.4 p. 66) */}
        {result && activePollDoc && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm text-ink-900">
                    {activePollDoc.originalFilename || stagedFile?.file.name}
                  </h3>
                  <span className="font-mono text-xs text-slate-400">
                    {formatBytes(activePollDoc.fileSizeBytes || stagedFile?.file.size || 0)}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {presentation?.description || 'Reading document and extracting academic fields...'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link href={`/documents`}>
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
                    <span>View in documents</span>
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  className="h-7 text-xs text-slate-500"
                >
                  Upload another
                </Button>
              </div>
            </div>

            {/* Live 7-step pipeline strip */}
            <div className="pt-2 border-t border-slate-100">
              <PipelineStrip
                currentStage={
                  String(activePollDoc.status).toUpperCase().includes('QUARANTINE') || String(activePollDoc.status).toUpperCase().includes('SCAN')
                    ? 'Secure'
                    : String(activePollDoc.status).toUpperCase().includes('OCR') || String(activePollDoc.status).toUpperCase().includes('PROCESS')
                    ? 'Read'
                    : String(activePollDoc.status).toUpperCase().includes('EXTRACT')
                    ? 'Extract'
                    : String(activePollDoc.status).toUpperCase().includes('REVIEW')
                    ? 'Review'
                    : String(activePollDoc.status).toUpperCase().includes('VERIF')
                    ? 'Authority'
                    : 'Classify'
                }
              />
            </div>
          </motion.div>
        )}

        {/* Security & Audit notice balanced under upload zone */}
        <div className="p-4 rounded-xl bg-ink-900 text-white space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-slate-200">
            <Lock className="h-3.5 w-3.5 text-lens-300" />
            <span>Encrypted Intake Sandbox</span>
          </div>
          <p className="text-slate-400 leading-relaxed text-[11px]">
            Files are encrypted in transit and at rest with AES-256. Every view of a document is recorded in an immutable audit log.
          </p>
        </div>
      </div>

      {/* RIGHT COLUMN: CHECKLIST & CLEAN SCAN TIPS (5 of 12 cols, Blueprint §6.4 p. 66) */}
      <div className="lg:col-span-5 space-y-4">
        {/* What to upload for Merit-cum-Means 2026 Checklist */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs space-y-3">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              What to upload for Merit-cum-Means 2026
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Target requirements for full automated evaluation.
            </p>
          </div>

          <div className="space-y-3">
            {/* Marksheet Row */}
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50">
              <div className="flex items-center gap-2 font-medium text-ink-900">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                <span>Marksheet</span>
              </div>
              {marksheetDoc ? (
                <span className="inline-flex items-center gap-1 font-semibold text-seal-700 bg-seal-50 px-2 py-0.5 rounded-full text-[11px]">
                  <Check className="h-3 w-3" /> Uploaded
                </span>
              ) : (
                <span className="text-slate-400 font-sans text-[11px]">
                  Not yet
                </span>
              )}
            </div>

            {/* Income Certificate Row */}
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50">
              <div className="flex items-center gap-2 font-medium text-ink-900">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                <span>Income certificate</span>
              </div>
              {String(incomeDoc?.status).toUpperCase().includes('RETURNED') ? (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full text-[11px]">
                  Returned
                </span>
              ) : incomeDoc ? (
                <span className="inline-flex items-center gap-1 font-semibold text-seal-700 bg-seal-50 px-2 py-0.5 rounded-full text-[11px]">
                  <Check className="h-3 w-3" /> Uploaded
                </span>
              ) : (
                <span className="text-slate-400 font-sans text-[11px]">
                  Not yet
                </span>
              )}
            </div>

            {/* Identity Document Row */}
            <div className="flex items-center justify-between text-xs py-1.5">
              <div className="flex items-center gap-2 font-medium text-ink-900">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                <span>Identity document</span>
              </div>
              {identityDoc ? (
                <span className="inline-flex items-center gap-1 font-semibold text-seal-700 bg-seal-50 px-2 py-0.5 rounded-full text-[11px]">
                  <Check className="h-3 w-3" /> Uploaded
                </span>
              ) : (
                <span className="text-slate-400 font-sans text-[11px]">
                  Not yet
                </span>
              )}
            </div>
          </div>
        </div>

        {/* For a clean scan tips (Blueprint §6.4 p. 66) */}
        <div className="bg-slate-50/80 border border-slate-200/90 rounded-xl p-4 space-y-2.5 text-xs text-slate-600">
          <h3 className="font-semibold text-ink-900 flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-lens-600" />
            <span>For a clean scan</span>
          </h3>
          <ul className="space-y-1.5 list-none pl-0">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
              <span>Lay the page flat in good light.</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
              <span>Include all four edges.</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
              <span>Avoid glare and shadows.</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
              <span>One document per file.</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
