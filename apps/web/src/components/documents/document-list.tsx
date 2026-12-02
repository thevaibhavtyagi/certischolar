'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  FileText,
  MoreVertical,
  Eye,
  Download,
  Trash2,
  Search,
  Tag,
  FileSpreadsheet,
  RefreshCw,
  UserCheck,
  Calculator,
  Building2,
  Upload,
  RotateCcw,
  UploadCloud,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/use-auth';
import {
  useDocuments,
  useDeleteDocument,
  useDocumentAccess,
} from '../../hooks/use-documents';
import { useResubmitDocument } from '../../hooks/use-review';
import { StatusChip } from '../domain/StatusChip';
import { TrustRail } from '../domain/TrustRail';
import { getDocumentPresentation } from '../../lib/presentation';
import { formatIndianDate } from '../../lib/format';
import { ClassificationDetailModal } from './classification-detail-modal';
import { ExtractedFieldsViewer } from './extracted-fields-viewer';
import { EmptyState } from './empty-state';
import { OcrTextViewer } from './ocr-text-viewer';
import { DocumentReviewModal } from '../review/document-review-modal';
import { AcademicCalculationModal } from '../academic/academic-calculation-modal';
import { VerificationDetailModal } from '../verification/verification-detail-modal';
import { formatBytes } from '../../lib/utils';
import { DocumentStatus, type DocumentItem } from '../../types';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Skeleton } from '../ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';

type SegmentFilter = 'all' | 'needs_action' | 'in_progress' | 'done';

export function DocumentList() {
  const { user } = useAuth();
  const [segment, setSegment] = useState<SegmentFilter>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Deletion modal state
  const [documentToDelete, setDocumentToDelete] = useState<DocumentItem | null>(null);
  // Resubmission state for returned documents
  const [resubmittingDoc, setResubmittingDoc] = useState<DocumentItem | null>(null);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);

  // Inspection modals
  const [selectedOcrDoc, setSelectedOcrDoc] = useState<DocumentItem | null>(null);
  const [selectedClassificationDoc, setSelectedClassificationDoc] = useState<DocumentItem | null>(null);
  const [selectedFieldsDoc, setSelectedFieldsDoc] = useState<DocumentItem | null>(null);
  const [selectedReviewDoc, setSelectedReviewDoc] = useState<DocumentItem | null>(null);
  const [selectedAcademicDoc, setSelectedAcademicDoc] = useState<DocumentItem | null>(null);
  const [selectedVerificationDoc, setSelectedVerificationDoc] = useState<DocumentItem | null>(null);

  const { data, isLoading, refetch, isFetching } = useDocuments({
    limit: 50,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const deleteMutation = useDeleteDocument();
  const accessMutation = useDocumentAccess();
  const resubmitMutation = useResubmitDocument();

  const documents = data?.documents || [];
  const normalizedRole = user?.role?.toLowerCase();
  const canUploadOrDelete = normalizedRole === 'student' || normalizedRole === 'admin';
  const canReview = normalizedRole === 'verification_officer' || normalizedRole === 'admin';

  // Categorize counts for Blueprint §6.3 segmented filter
  const { needsActionCount, inProgressCount, doneCount } = useMemo(() => {
    let needsAction = 0;
    let inProgress = 0;
    let done = 0;

    documents.forEach((d) => {
      const s = d.status;
      if (
        s === DocumentStatus.RETURNED_FOR_CORRECTION ||
        (d as any).status === 'returned_for_correction' ||
        s === DocumentStatus.SCAN_INFECTED ||
        s === DocumentStatus.SCAN_FAILED ||
        s === DocumentStatus.OCR_FAILED ||
        d.classificationReviewReason === 'type_mismatch'
      ) {
        needsAction++;
      } else if (
        s === DocumentStatus.QUARANTINED ||
        s === DocumentStatus.SCANNING ||
        s === DocumentStatus.SCAN_CLEAN ||
        s === DocumentStatus.STORED ||
        s === DocumentStatus.READY_FOR_OCR ||
        s === DocumentStatus.OCR_PROCESSING ||
        s === DocumentStatus.CLASSIFYING ||
        s === DocumentStatus.CLASSIFIED ||
        s === DocumentStatus.EXTRACTING ||
        s === DocumentStatus.REVIEW_PENDING
      ) {
        inProgress++;
      } else {
        done++;
      }
    });

    return {
      needsActionCount: needsAction,
      inProgressCount: inProgress,
      doneCount: done,
    };
  }, [documents]);

  // Filter documents by segmented filter and search term
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      // 1. Search term
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchName = doc.originalFilename.toLowerCase().includes(term);
        const matchDesc = doc.description?.toLowerCase().includes(term);
        const matchId = (doc.id || (doc as any).publicId || '').toLowerCase().includes(term);
        if (!matchName && !matchDesc && !matchId) return false;
      }

      // 2. Segment filter
      const s = doc.status;
      if (segment === 'needs_action') {
        return (
          s === DocumentStatus.RETURNED_FOR_CORRECTION ||
          (doc as any).status === 'returned_for_correction' ||
          s === DocumentStatus.SCAN_INFECTED ||
          s === DocumentStatus.SCAN_FAILED ||
          s === DocumentStatus.OCR_FAILED ||
          doc.classificationReviewReason === 'type_mismatch'
        );
      }
      if (segment === 'in_progress') {
        return (
          s === DocumentStatus.QUARANTINED ||
          s === DocumentStatus.SCANNING ||
          s === DocumentStatus.SCAN_CLEAN ||
          s === DocumentStatus.STORED ||
          s === DocumentStatus.READY_FOR_OCR ||
          s === DocumentStatus.OCR_PROCESSING ||
          s === DocumentStatus.CLASSIFYING ||
          s === DocumentStatus.CLASSIFIED ||
          s === DocumentStatus.EXTRACTING ||
          s === DocumentStatus.REVIEW_PENDING
        );
      }
      if (segment === 'done') {
        return (
          s === DocumentStatus.EXTRACTED ||
          s === DocumentStatus.PROCESSING_COMPLETE ||
          s === DocumentStatus.REVIEWED ||
          s === DocumentStatus.VERIFIED
        );
      }
      return true;
    });
  }, [documents, segment, searchTerm]);

  const handleAccess = async (doc: DocumentItem, type: 'view' | 'download') => {
    if (doc.status === DocumentStatus.SCAN_INFECTED) {
      toast.error('Access Denied', {
        description: 'Document has been flagged as infected with malware and quarantined.',
      });
      return;
    }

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
        toast.error('Unable to retrieve access URL for this document.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to request document access');
    }
  };

  const confirmDelete = async () => {
    if (!documentToDelete) return;
    try {
      await deleteMutation.mutateAsync(documentToDelete.id);
      toast.success('Document deleted successfully');
      setDocumentToDelete(null);
      refetch();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete document');
    }
  };

  const handleConfirmResubmit = async () => {
    if (!resubmittingDoc || !replacementFile) return;
    try {
      await resubmitMutation.mutateAsync({
        documentId: resubmittingDoc.id,
        file: replacementFile,
      });
      setResubmittingDoc(null);
      setReplacementFile(null);
      toast.success('Document resubmitted successfully. Re-queued for security scanning.');
      refetch();
    } catch {
      // Handled in hook
    }
  };

  return (
    <div className="space-y-4">
      {/* Blueprint §6.3 (p. 65): Segmented Filter Bar + Search */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white p-3 sm:p-4 rounded-xl border border-slate-200/90 shadow-cs-1">
        {/* Segmented Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSegment('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              segment === 'all'
                ? 'bg-ink-900 text-white shadow-cs-1'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
            }`}
          >
            <span>All</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${segment === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {documents.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSegment('needs_action')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              segment === 'needs_action'
                ? 'bg-[#E27335] text-white shadow-cs-1'
                : 'bg-amber-50/60 text-amber-800 hover:bg-amber-100/80 border border-amber-200/60'
            }`}
          >
            <span>Needs action</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${segment === 'needs_action' ? 'bg-white/20 text-white' : 'bg-amber-200 text-amber-900'}`}>
              {needsActionCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSegment('in_progress')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              segment === 'in_progress'
                ? 'bg-lens-600 text-white shadow-cs-1'
                : 'bg-lens-50/60 text-lens-800 hover:bg-lens-100/80 border border-lens-200/60'
            }`}
          >
            <span>In progress</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${segment === 'in_progress' ? 'bg-white/20 text-white' : 'bg-lens-200 text-lens-900'}`}>
              {inProgressCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSegment('done')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              segment === 'done'
                ? 'bg-slate-800 text-white shadow-cs-1'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
            }`}
          >
            <span>Done</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${segment === 'done' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {doneCount}
            </span>
          </button>
        </div>

        {/* Search Input & Manual Refresh */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-slate-400" />
            <Input
              placeholder="Search documents..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-8 text-xs bg-slate-50 border-slate-200 focus:bg-white"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="h-8 gap-1.5 text-xs text-slate-600 hover:text-lens-700 border-slate-200 shrink-0"
            title="Refresh document status"
          >
            <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin text-lens-600' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Main Content Table (Blueprint §6.3 p. 65) */}
      {isLoading ? (
        <div className="bg-white rounded-xl border border-slate-200/80 p-6 space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between py-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-lg" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20 rounded-md" />
            </div>
          ))}
        </div>
      ) : filteredDocuments.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={canUploadOrDelete ? 'No documents yet' : 'No candidate documents found'}
          description={
            searchTerm || segment !== 'all'
              ? 'No documents match your active filter. Try resetting filters.'
              : canUploadOrDelete
              ? 'Upload your academic marksheet or income certificate to get started.'
              : 'Submitted student documents will appear here once uploaded and processed.'
          }
          actionHref={
            searchTerm || segment !== 'all' || !canUploadOrDelete
              ? undefined
              : '/documents/upload'
          }
          actionText={
            searchTerm || segment !== 'all' || !canUploadOrDelete
              ? undefined
              : 'Upload document'
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-cs-1 overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/80">
              <TableRow className="border-b border-slate-200/80">
                <TableHead className="font-semibold text-ink-900 text-xs py-3">Document</TableHead>
                <TableHead className="font-semibold text-ink-900 text-xs py-3 whitespace-nowrap">Type</TableHead>
                <TableHead className="font-semibold text-ink-900 text-xs py-3 whitespace-nowrap">Status</TableHead>
                <TableHead className="font-semibold text-ink-900 text-xs py-3 whitespace-nowrap">Trust Level</TableHead>
                <TableHead className="hidden xl:table-cell font-semibold text-ink-900 text-xs py-3 whitespace-nowrap">Uploaded</TableHead>
                <TableHead className="font-semibold text-ink-900 text-xs py-3 text-right whitespace-nowrap">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {filteredDocuments.map((doc) => {
                const presentation = getDocumentPresentation(doc);
                const isReturned =
                  doc.status === DocumentStatus.RETURNED_FOR_CORRECTION ||
                  (doc as any).status === 'returned_for_correction';

                return (
                  <TableRow
                    key={doc.id || (doc as any).publicId}
                    className={`transition-colors ${
                      isReturned
                        ? 'bg-amber-50/40 hover:bg-amber-50/70'
                        : 'hover:bg-slate-50/60'
                    }`}
                  >
                    {/* Document Name & ID */}
                    <TableCell className="py-3.5 max-w-[240px] xl:max-w-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`p-2 rounded-lg shrink-0 ${
                            isReturned
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <Link
                            href={`/documents/${doc.id || (doc as any).publicId}`}
                            className="font-semibold text-ink-900 text-sm truncate hover:text-lens-600 hover:underline block"
                          >
                            {doc.originalFilename}
                          </Link>
                          <p className="text-[11px] text-slate-400 font-mono truncate">
                            ID: {doc.id || (doc as any).publicId} · {formatBytes(doc.fileSizeBytes || (doc as any).fileSize || 0)}
                          </p>
                          {doc.description && (
                            <p className="text-xs text-slate-500 italic truncate">
                              {doc.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    {/* Type */}
                    <TableCell className="py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 capitalize">
                        {(doc.documentType || 'document').replace('_', ' ')}
                      </span>
                    </TableCell>

                    {/* Status Chip (from presentation engine) */}
                    <TableCell className="py-3.5 whitespace-nowrap">
                      <StatusChip presentation={presentation} size="sm" />
                    </TableCell>

                    {/* Trust Rail */}
                    <TableCell className="py-3.5 whitespace-nowrap">
                      <TrustRail tier={presentation.trustTier} size="sm" showLabels={false} />
                    </TableCell>

                    {/* Uploaded */}
                    <TableCell className="hidden xl:table-cell text-xs text-slate-500 font-mono whitespace-nowrap py-3.5">
                      {formatIndianDate(doc.createdAt)}
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        {isReturned && canUploadOrDelete ? (
                          <Button
                            size="sm"
                            onClick={() => setResubmittingDoc(doc)}
                            className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5 shadow-cs-1 h-8 px-2.5"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload again</span>
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedFieldsDoc(doc)}
                            className="text-xs text-slate-700 border-slate-300 hover:bg-white h-8 px-2.5"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1 text-slate-500" />
                            <span>Details</span>
                          </Button>
                        )}

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52 text-xs">
                            <DropdownMenuItem asChild className="cursor-pointer gap-2">
                              <Link href={`/documents/${doc.id || (doc as any).publicId}`} className="flex items-center gap-2 w-full">
                                <ExternalLink className="h-3.5 w-3.5 text-lens-600" />
                                <span>Open detail & canvas</span>
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleAccess(doc, 'view')}
                              className="cursor-pointer gap-2"
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-500" />
                              <span>View Raw File</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setSelectedFieldsDoc(doc)}
                              className="cursor-pointer gap-2"
                            >
                              <FileSpreadsheet className="h-3.5 w-3.5 text-lens-600" />
                              <span>Extracted Fields</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setSelectedOcrDoc(doc)}
                              className="cursor-pointer gap-2"
                            >
                              <FileText className="h-3.5 w-3.5 text-indigo-600" />
                              <span>OCR Text</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setSelectedClassificationDoc(doc)}
                              className="cursor-pointer gap-2"
                            >
                              <Tag className="h-3.5 w-3.5 text-purple-600" />
                              <span>Taxonomy &amp; Classification</span>
                            </DropdownMenuItem>
                            {canReview && (
                              <DropdownMenuItem asChild className="cursor-pointer gap-2 font-medium text-lens-700 bg-lens-50/60">
                                <Link href={`/documents/${doc.id || (doc as any).publicId}/review`} className="flex items-center gap-2 w-full">
                                  <UserCheck className="h-3.5 w-3.5 text-lens-600" />
                                  <span>Review Workspace</span>
                                </Link>
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={() => setSelectedAcademicDoc(doc)}
                              className="cursor-pointer gap-2"
                            >
                              <Calculator className="h-3.5 w-3.5 text-indigo-600" />
                              <span>Academic Calculation</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setSelectedVerificationDoc(doc)}
                              className="cursor-pointer gap-2"
                            >
                              <Building2 className="h-3.5 w-3.5 text-seal-600" />
                              <span>Authority Verification</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleAccess(doc, 'download')}
                              className="cursor-pointer gap-2"
                            >
                              <Download className="h-3.5 w-3.5 text-slate-500" />
                              <span>Download Original</span>
                            </DropdownMenuItem>
                            {canUploadOrDelete && (
                              <DropdownMenuItem
                                onClick={() => setDocumentToDelete(doc)}
                                className="text-crimson-600 focus:text-crimson-600 cursor-pointer gap-2"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Resubmit Dialog for Returned Document */}
      {resubmittingDoc && (
        <Dialog open={Boolean(resubmittingDoc)} onOpenChange={() => setResubmittingDoc(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-ink-900 flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-lens-600" />
                <span>Upload Replacement Document</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Target: {resubmittingDoc.originalFilename}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900">
                <span className="font-bold block mb-1">Return Reason:</span>
                {(resubmittingDoc as any).reviewFeedback?.instructions ||
                  (resubmittingDoc as any).reviewFeedback?.reason ||
                  'Please provide a complete, clear scan with all edges legible.'}
              </div>

              <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center space-y-2 hover:border-lens-500 transition-colors bg-slate-50/50">
                <input
                  type="file"
                  id="list-resubmit-file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setReplacementFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <label htmlFor="list-resubmit-file" className="cursor-pointer block space-y-1.5">
                  <UploadCloud className="h-7 w-7 text-lens-600 mx-auto" />
                  <span className="font-semibold text-ink-900 block">
                    {replacementFile ? replacementFile.name : 'Choose replacement file'}
                  </span>
                  <span className="text-[11px] text-slate-400 block font-mono">
                    PDF, JPG, or PNG up to 10MB
                  </span>
                </label>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setResubmittingDoc(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!replacementFile || resubmitMutation.isPending}
                onClick={handleConfirmResubmit}
                className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5"
              >
                {resubmitMutation.isPending ? 'Uploading...' : 'Submit replacement'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation Modal */}
      {documentToDelete && (
        <Dialog open={Boolean(documentToDelete)} onOpenChange={() => setDocumentToDelete(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-ink-900 flex items-center gap-2">
                <Trash2 className="h-4 w-4 text-crimson-600" />
                <span>Delete Document</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Are you sure you want to permanently delete &ldquo;{documentToDelete.originalFilename}&rdquo;?
              </DialogDescription>
            </DialogHeader>
            <p className="text-xs text-slate-600 py-2">
              This action cannot be undone. Any active scholarship evaluations relying on this credential will be invalidated.
            </p>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDocumentToDelete(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={deleteMutation.isPending}
                onClick={confirmDelete}
                className="text-xs"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete Permanently'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Extracted Fields Modal */}
      {selectedFieldsDoc && (
        <ExtractedFieldsViewer
          documentId={selectedFieldsDoc.id}
          documentFilename={selectedFieldsDoc.originalFilename}
          isOpen={Boolean(selectedFieldsDoc)}
          onClose={() => setSelectedFieldsDoc(null)}
        />
      )}

      {/* OCR Text Viewer Modal */}
      {selectedOcrDoc && (
        <OcrTextViewer
          documentId={selectedOcrDoc.id}
          documentName={selectedOcrDoc.originalFilename}
          isOpen={Boolean(selectedOcrDoc)}
          onClose={() => setSelectedOcrDoc(null)}
        />
      )}

      {/* Taxonomy & Classification Modal */}
      {selectedClassificationDoc && (
        <ClassificationDetailModal
          documentId={selectedClassificationDoc.id}
          documentFilename={selectedClassificationDoc.originalFilename}
          isOpen={Boolean(selectedClassificationDoc)}
          onClose={() => setSelectedClassificationDoc(null)}
        />
      )}

      {/* Review Desk Modal (M5) */}
      {selectedReviewDoc && (
        <DocumentReviewModal
          documentId={selectedReviewDoc.id}
          isOpen={Boolean(selectedReviewDoc)}
          onClose={() => {
            setSelectedReviewDoc(null);
            refetch();
          }}
        />
      )}

      {/* Academic Calculation Modal (M6) */}
      {selectedAcademicDoc && (
        <AcademicCalculationModal
          documentId={selectedAcademicDoc.id}
          documentFilename={selectedAcademicDoc.originalFilename}
          isOpen={Boolean(selectedAcademicDoc)}
          onClose={() => setSelectedAcademicDoc(null)}
        />
      )}

      {/* Authority Verification Modal (M7) */}
      {selectedVerificationDoc && (
        <VerificationDetailModal
          documentId={selectedVerificationDoc.id}
          documentFilename={selectedVerificationDoc.originalFilename}
          isOpen={Boolean(selectedVerificationDoc)}
          onClose={() => setSelectedVerificationDoc(null)}
        />
      )}
    </div>
  );
}
