'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  ShieldCheck,
  Clock,
  UploadCloud,
  AlertTriangle,
  ArrowRight,
  GraduationCap,
  Sparkles,
  Eye,
  Download,
  RotateCcw,
  Upload,
  Building2,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDocumentAccess } from '../../hooks/use-documents';
import { useResubmitDocument } from '../../hooks/use-review';
import { DocumentStatusBadge } from '../documents/document-status-badge';
import { ClassificationBadge } from '../documents/classification-badge';
import { VerificationStatusBadge } from '../verification/verification-status-badge';
import { EmptyState } from '../documents/empty-state';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { formatBytes, formatDate } from '../../lib/utils';
import { DocumentStatus, type DocumentItem, type User } from '../../types';

interface StudentDashboardProps {
  user: User | null;
  documents: DocumentItem[];
  isLoading: boolean;
  onOpenOcr: (doc: DocumentItem) => void;
  onOpenFields: (doc: DocumentItem) => void;
  onOpenClassification: (doc: DocumentItem) => void;
  onOpenAcademic?: (doc: DocumentItem) => void;
  onOpenVerification?: (doc: DocumentItem) => void;
}

export function StudentDashboard({
  user,
  documents,
  isLoading,
  onOpenFields,
  onOpenVerification,
}: StudentDashboardProps) {
  const accessMutation = useDocumentAccess();
  const resubmitMutation = useResubmitDocument();

  const [resubmittingDoc, setResubmittingDoc] = useState<DocumentItem | null>(null);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);

  const returnedDocuments = documents.filter(
    (d) => d.status === DocumentStatus.RETURNED_FOR_CORRECTION || (d as any).status === 'returned_for_correction'
  );

  const handleConfirmResubmit = async () => {
    if (!resubmittingDoc || !replacementFile) return;
    try {
      await resubmitMutation.mutateAsync({
        documentId: resubmittingDoc.id,
        file: replacementFile,
      });
      setResubmittingDoc(null);
      setReplacementFile(null);
    } catch {
      // handled in hook
    }
  };

  const handleAccess = async (doc: DocumentItem, type: 'view' | 'download') => {
    try {
      const res = await accessMutation.mutateAsync({
        documentId: doc.id,
        accessType: type,
      });
      const targetUrl = res?.accessUrl || (res as any)?.url;
      if (targetUrl) {
        if (type === 'download') {
          const link = document.createElement('a');
          link.href = targetUrl;
          link.setAttribute('download', doc.originalFilename);
          link.target = '_blank';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          toast.success(`Downloading ${doc.originalFilename}`);
        } else {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
      } else {
        toast.error('Unable to retrieve access URL');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Access request failed');
    }
  };

  const totalCount = documents.length;

  const cleanCount = documents.filter(
    (d) =>
      d.status === DocumentStatus.STORED ||
      d.status === DocumentStatus.SCAN_CLEAN ||
      d.status === DocumentStatus.READY_FOR_OCR ||
      d.status === DocumentStatus.OCR_COMPLETE ||
      d.status === DocumentStatus.CLASSIFIED ||
      d.status === DocumentStatus.EXTRACTED ||
      d.status === DocumentStatus.PROCESSING_COMPLETE
  ).length;

  const inQuarantineCount = documents.filter(
    (d) =>
      d.status === DocumentStatus.QUARANTINED ||
      d.status === DocumentStatus.SCANNING ||
      d.status === DocumentStatus.UPLOADED ||
      d.status === DocumentStatus.OCR_PROCESSING ||
      d.status === DocumentStatus.CLASSIFYING ||
      d.status === DocumentStatus.EXTRACTING
  ).length;

  const reviewOrFlaggedCount = documents.filter(
    (d) =>
      d.status === DocumentStatus.REVIEW_PENDING ||
      d.status === DocumentStatus.SCAN_INFECTED ||
      d.status === DocumentStatus.SCAN_FAILED ||
      d.status === DocumentStatus.REJECTED
  ).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Student Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 py-0.5 gap-1">
              <GraduationCap className="h-3.5 w-3.5" />
              Student Portal
            </Badge>
            <span className="text-xs text-slate-500 font-mono">{user?.email}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.firstName || 'Scholar'}!
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Submit, track, and verify your scholarship credentials through our explainable OCR intake pipeline.
          </p>
        </div>

        <Link href="/documents/upload">
          <Button className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-sm shrink-0">
            <UploadCloud className="h-4 w-4" />
            <span>Upload Document</span>
          </Button>
        </Link>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200/80 shadow-xs hover:border-indigo-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              My Submissions
            </CardTitle>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <FileText className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{totalCount}</div>
            <p className="text-xs text-slate-500 mt-1">Total documents uploaded</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs hover:border-emerald-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Verified Clean
            </CardTitle>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{cleanCount}</div>
            <p className="text-xs text-slate-500 mt-1">Passed ClamAV antivirus</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs hover:border-blue-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              In Processing
            </CardTitle>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{inQuarantineCount}</div>
            <p className="text-xs text-slate-500 mt-1">OCR, classification & extraction</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs hover:border-amber-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Under Review
            </CardTitle>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{reviewOrFlaggedCount}</div>
            <p className="text-xs text-slate-500 mt-1">Pending officer validation</p>
          </CardContent>
        </Card>
      </div>

      {/* Scholarship Checklist Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 relative overflow-hidden shadow-md">
        <div className="absolute right-0 top-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Scholarship Preparation Checklist</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight">
              Standard Documents Required for Evaluation
            </h2>
            <p className="text-slate-300 text-xs leading-relaxed">
              Upload your academic marksheet (Class XII / Degree), income certificate (issued by Tahsildar/SDM), and government identity proof (Aadhaar/Voter ID) to enable automated eligibility checking.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <Link href="/recommendations">
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs gap-1.5 shadow-sm font-semibold">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>AI Recommendations (M9)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
              <Link href="/scholarships">
                <Button
                  size="sm"
                  variant="default"
                  className="bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/50 text-xs gap-1.5 shadow-sm font-semibold"
                >
                  <Award className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="text-white font-medium">Scholarship Rules (M8)</span>
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
            <div className="p-3 bg-white/10 rounded-xl backdrop-blur-xs border border-white/10 text-center">
              <span className="text-xs font-semibold text-indigo-200 block">1. Marksheet</span>
              <span className="text-[11px] text-slate-300">Marks & Percentage</span>
            </div>
            <div className="p-3 bg-white/10 rounded-xl backdrop-blur-xs border border-white/10 text-center">
              <span className="text-xs font-semibold text-indigo-200 block">2. Income Cert</span>
              <span className="text-[11px] text-slate-300">Annual Family Income</span>
            </div>
            <div className="p-3 bg-white/10 rounded-xl backdrop-blur-xs border border-white/10 text-center">
              <span className="text-xs font-semibold text-indigo-200 block">3. Identity</span>
              <span className="text-[11px] text-slate-300">Aadhaar / Photo ID</span>
            </div>
          </div>
        </div>
      </div>

      {/* Returned for Correction Action Required Alert */}
      {returnedDocuments.length > 0 && (
        <div className="p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm sm:text-base">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
            <span>Action Required: {returnedDocuments.length} Document(s) Returned for Correction</span>
          </div>
          <p className="text-xs text-amber-800">
            A verification officer reviewed your submission and requested a replacement. Please inspect the feedback instructions below and upload a clear document.
          </p>
          <div className="space-y-2">
            {returnedDocuments.map((doc) => (
              <div
                key={doc.id}
                className="p-3 bg-white rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-slate-900">{doc.originalFilename}</span>
                    <Badge variant="destructive" className="text-[10px]">Action Required</Badge>
                  </div>
                  {(doc as any).returnInstructions && (
                    <p className="text-xs text-slate-600 bg-amber-50/70 p-2 rounded border border-amber-100">
                      <strong>Officer Instructions:</strong> {(doc as any).returnInstructions}
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  onClick={() => setResubmittingDoc(doc)}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs gap-1.5 shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Resubmit Document</span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Documents Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">My Uploaded Documents</h2>
            <p className="text-xs text-slate-500">Live processing status and extracted results</p>
          </div>
          <Link
            href="/documents"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
          >
            <span>View All Documents</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading documents...</div>
          ) : documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents uploaded yet"
              description="Upload your academic marksheet, income certificate, or identity proof to get started."
              actionHref="/documents/upload"
              actionText="Upload Document"
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.slice(0, 8).map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors border-b last:border-b-0 border-slate-100"
                >
                  {/* Left: Document Info */}
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 shrink-0 mt-0.5 sm:mt-0">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <p className="font-bold text-sm text-slate-900 truncate">
                          {doc.originalFilename}
                        </p>
                        {doc.detectedCategory && (
                          <ClassificationBadge category={doc.detectedCategory} />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
                        <span className="capitalize text-slate-700 bg-slate-100 px-2 py-0.5 rounded font-mono text-[11px]">
                          {(doc.documentType || 'document').replace('_', ' ')}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span>{formatBytes(doc.fileSizeBytes || 0)}</span>
                        <span className="text-slate-300">•</span>
                        <span className="whitespace-nowrap">{formatDate(doc.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Center: Status & Verification Badges */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <DocumentStatusBadge status={doc.status} />
                    {doc.verificationStatus && (
                      <VerificationStatusBadge
                        status={doc.verificationStatus}
                        isSimulated={doc.verificationStatus === 'VERIFIED' && doc.status !== 'verified'}
                      />
                    )}
                  </div>

                  {/* Right: Clean, Uncluttered Student Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAccess(doc, 'view')}
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/50 gap-1"
                      title="Preview Original Document"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Preview</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAccess(doc, 'download')}
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/50 gap-1"
                      title="Download Original Document"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Download</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenFields(doc)}
                      className="h-8 px-3 text-xs text-indigo-700 border-indigo-200 hover:bg-indigo-50 font-medium rounded-lg"
                      title="View Extracted Application Details"
                    >
                      <span>View Details</span>
                    </Button>

                    {(doc.status === DocumentStatus.RETURNED_FOR_CORRECTION || (doc as any).status === 'returned_for_correction') && (
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => setResubmittingDoc(doc)}
                        className="h-8 px-3 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-1.5 rounded-lg shadow-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Resubmit</span>
                      </Button>
                    )}

                    {onOpenVerification && doc.verificationStatus && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onOpenVerification(doc)}
                        className="h-8 px-2 text-xs text-emerald-700 hover:bg-emerald-50 rounded-lg"
                        title="View Official Verification Certificate"
                      >
                        <Building2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Resubmission Modal */}
      {resubmittingDoc && (
        <Dialog open={Boolean(resubmittingDoc)} onOpenChange={(open) => !open && setResubmittingDoc(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-amber-600" />
                <span>Resubmit Replacement Document</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Uploading a replacement will update <strong>{resubmittingDoc.originalFilename}</strong>, reset its review status, and re-enqueue ClamAV security scan.
              </DialogDescription>
            </DialogHeader>

            {(resubmittingDoc as any).returnInstructions && (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900">
                <strong className="block mb-1">Officer Instructions:</strong>
                <p className="text-slate-700">{(resubmittingDoc as any).returnInstructions}</p>
              </div>
            )}

            <div className="space-y-3 py-2">
              <label className="block text-xs font-semibold text-slate-700">
                Select Replacement File (PDF, PNG, JPG - max 10MB)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setReplacementFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer border border-slate-200 rounded-lg p-2"
              />
              {replacementFile && (
                <p className="text-xs text-slate-500">
                  Selected: <strong>{replacementFile.name}</strong> ({formatBytes(replacementFile.size)})
                </p>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setResubmittingDoc(null);
                  setReplacementFile(null);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!replacementFile || resubmitMutation.isPending}
                onClick={handleConfirmResubmit}
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
              >
                <Upload className="h-4 w-4" />
                <span>{resubmitMutation.isPending ? 'Uploading...' : 'Upload & Resubmit'}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
