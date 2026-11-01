'use client';

import React, { useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  AlertCircle,
  FileText,
  CheckCircle2,
  X,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import { DocumentType, type DocumentItem } from '../../types';
import { useUpload } from '../../hooks/use-upload';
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
import { Card, CardContent } from '../ui/card';

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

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

  const [documentType, setDocumentType] = useState<string>(DocumentType.MARKSHEET);
  const [description, setDescription] = useState<string>('');
  const [isDragActive, setIsDragActive] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (selectedFile: File): boolean => {
    setValidationError(null);

    // Validate mime type
    if (!ALLOWED_MIME_TYPES.includes(selectedFile.type)) {
      const errorMsg = 'Unsupported file format. Please upload a PDF, JPEG, or PNG document.';
      setValidationError(errorMsg);
      toast.error(errorMsg);
      return false;
    }

    // Validate size
    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      const errorMsg = `File exceeds 10MB limit (Selected file: ${formatBytes(selectedFile.size)}).`;
      setValidationError(errorMsg);
      toast.error(errorMsg);
      return false;
    }

    return true;
  };

  const handleFileSelection = useCallback(
    (selectedFile: File) => {
      if (validateFile(selectedFile)) {
        setFile(selectedFile);
      }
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

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelection(e.target.files[0]);
    }
  };

  const handleUploadSubmit = async () => {
    if (!file) return;

    const uploadedDoc = await upload(documentType, description);
    if (uploadedDoc) {
      toast.success('Document uploaded successfully!', {
        description: 'Document has been quarantined for ClamAV antivirus inspection.',
      });
    }
  };

  const handleReset = () => {
    reset();
    setDescription('');
    setValidationError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      <Card className="border border-slate-200/90 shadow-sm overflow-hidden bg-white">
        <CardContent className="p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {/* SUCCESS STATE */}
            {result ? (() => {
              const docItem = ((result as any)?.document ?? result) as DocumentItem | undefined;
              const displayType = (docItem?.documentType || documentType || 'marksheet').replace('_', ' ');
              const filename = docItem?.originalFilename || file?.name || 'Document';
              const docId = docItem?.id || (docItem as any)?.publicId || 'Submitted';
              const size = docItem?.fileSizeBytes || file?.size || 0;

              return (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="text-center py-6 space-y-5"
                >
                  <div className="h-16 w-16 mx-auto rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-bold text-slate-900">
                      Document Submitted Successfully!
                    </h3>
                    <p className="text-sm text-slate-500 max-w-md mx-auto">
                      Your document <strong className="text-slate-800">{filename}</strong> has been transferred into quarantine for security inspection.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-left text-xs space-y-2 max-w-md mx-auto">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Document ID:</span>
                      <span className="font-mono font-medium text-slate-800">{docId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Document Type:</span>
                      <span className="font-medium text-slate-800 capitalize">
                        {displayType}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Size:</span>
                      <span className="font-medium text-slate-800">
                        {formatBytes(size)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Intake Pipeline:</span>
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5" /> ClamAV Scanning & Pipeline Active
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                    <Link href="/documents">
                      <Button variant="default" className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 gap-2">
                        <span>View in Documents List</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button
                      variant="outline"
                      onClick={handleReset}
                      className="w-full sm:w-auto gap-2"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Upload Another</span>
                    </Button>
                  </div>
                </motion.div>
              );
            })() : (
              /* UPLOAD FORM STATE */
              <motion.div
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                {/* Drag and drop area */}
                <div
                  onDragEnter={handleDragEnter}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => !file && fileInputRef.current?.click()}
                  className={`relative rounded-xl border-2 border-dashed transition-all p-8 text-center flex flex-col items-center justify-center min-h-[220px] cursor-pointer ${
                    isDragActive
                      ? 'border-indigo-500 bg-indigo-50/70 scale-[1.01]'
                      : file
                      ? 'border-indigo-300 bg-indigo-50/20 cursor-default'
                      : 'border-slate-300 hover:border-indigo-400 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept={ALLOWED_EXTENSIONS.join(',')}
                    onChange={handleInputChange}
                    disabled={isUploading}
                  />

                  {file ? (
                    /* Selected File View */
                    <div className="w-full flex items-center justify-between p-4 bg-white rounded-lg border border-slate-200 shadow-xs">
                      <div className="flex items-center gap-3.5 truncate">
                        <div className="p-2.5 rounded-lg bg-indigo-100 text-indigo-700">
                          <FileText className="h-6 w-6" />
                        </div>
                        <div className="text-left truncate">
                          <p className="font-semibold text-sm text-slate-800 truncate">
                            {file.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatBytes(file.size)} • {file.type || 'Unknown'}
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
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-slate-100 transition-colors"
                          aria-label="Remove selected file"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    /* Default Drag-and-drop prompt */
                    <div className="space-y-3">
                      <div className="h-14 w-14 mx-auto rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-xs">
                        <UploadCloud className="h-7 w-7" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800 text-base">
                          Click to browse or drag & drop document
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Supported formats: PDF, JPEG, PNG (Up to 10MB)
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="mt-2 text-xs"
                      >
                        Select Document
                      </Button>
                    </div>
                  )}
                </div>

                {/* Validation / API Error Banner */}
                {(validationError || error) && (
                  <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{validationError || error}</span>
                  </div>
                )}

                {/* Metadata Form: Type & Description */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="documentType" className="text-xs font-semibold text-slate-700">
                      Document Type <span className="text-red-500">*</span>
                    </Label>
                    <Select
                      value={documentType}
                      onValueChange={setDocumentType}
                      disabled={isUploading}
                    >
                      <SelectTrigger id="documentType" className="h-10">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={DocumentType.MARKSHEET}>Marksheet</SelectItem>
                        <SelectItem value={DocumentType.IDENTITY}>Identity Proof</SelectItem>
                        <SelectItem value={DocumentType.INCOME_CERTIFICATE}>
                          Income Certificate
                        </SelectItem>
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
                      placeholder="e.g. Grade 12 Marksheet - CBSE Board"
                      rows={2}
                      className="resize-none text-xs"
                      disabled={isUploading}
                    />
                  </div>
                </div>

                {/* Upload Progress Bar */}
                {isUploading && (
                  <div className="space-y-2 pt-2">
                    <div className="flex justify-between text-xs text-slate-600 font-medium">
                      <span>Encrypting & Uploading payload...</span>
                      <span>{progress}%</span>
                    </div>
                    <Progress value={progress} className="h-2.5 bg-slate-100" />
                  </div>
                )}

                {/* Submit Button */}
                <div className="pt-2">
                  <Button
                    type="button"
                    onClick={handleUploadSubmit}
                    disabled={!file || isUploading}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium h-10 shadow-sm flex items-center justify-center gap-2"
                  >
                    {isUploading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Uploading ({progress}%)...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-4 w-4" />
                        <span>Upload & Quarantine Scan</span>
                      </>
                    )}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>

      {/* Security notice footer */}
      <div className="p-4 rounded-xl bg-slate-100/70 border border-slate-200/80 flex items-start gap-3 text-xs text-slate-600">
        <Info className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Security Guarantee:</strong> All incoming files are cryptographically verified, streamed to an isolated quarantine sandbox, and examined with ClamAV prior to OCR recognition. Files that fail antivirus screening will be blocked immediately.
        </p>
      </div>
    </div>
  );
}
