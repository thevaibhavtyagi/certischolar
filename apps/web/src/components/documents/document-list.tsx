'use client';

import React, { useState } from 'react';
import {
  FileText,
  MoreVertical,
  Eye,
  Download,
  Trash2,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Tag,
  FileSpreadsheet,
  RefreshCw,
  UserCheck,
  Calculator,
  Building2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/use-auth';
import {
  useDocuments,
  useDeleteDocument,
  useDocumentAccess,
} from '../../hooks/use-documents';
import { DocumentStatusBadge } from './document-status-badge';
import { ClassificationBadge } from './classification-badge';
import { ClassificationDetailModal } from './classification-detail-modal';
import { ExtractedFieldsViewer } from './extracted-fields-viewer';
import { EmptyState } from './empty-state';
import { OcrTextViewer } from './ocr-text-viewer';
import { DocumentReviewModal } from '../review/document-review-modal';
import { AcademicCalculationModal } from '../academic/academic-calculation-modal';
import { VerificationStatusBadge } from '../verification/verification-status-badge';
import { VerificationDetailModal } from '../verification/verification-detail-modal';
import { formatBytes, formatDate } from '../../lib/utils';
import { DocumentType, DocumentStatus, type DocumentItem } from '../../types';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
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

export function DocumentList() {
  const { user } = useAuth();
  const [page, setPage] = useState<number>(1);
  const [limit] = useState<number>(10);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Deletion modal state
  const [documentToDelete, setDocumentToDelete] = useState<DocumentItem | null>(null);
  // OCR viewer state
  const [selectedOcrDoc, setSelectedOcrDoc] = useState<DocumentItem | null>(null);
  // Classification detail modal state
  const [selectedClassificationDoc, setSelectedClassificationDoc] = useState<DocumentItem | null>(null);
  // Extracted fields viewer modal state
  const [selectedFieldsDoc, setSelectedFieldsDoc] = useState<DocumentItem | null>(null);
  // M5 Human Review modal state
  const [selectedReviewDoc, setSelectedReviewDoc] = useState<DocumentItem | null>(null);
  // M6 Academic Calculation modal state
  const [selectedAcademicDoc, setSelectedAcademicDoc] = useState<DocumentItem | null>(null);
  // M7 Authority Verification modal state
  const [selectedVerificationDoc, setSelectedVerificationDoc] = useState<DocumentItem | null>(null);

  const { data, isLoading, refetch, isFetching } = useDocuments({
    page,
    limit,
    status: statusFilter === 'all' ? undefined : statusFilter,
    type: typeFilter === 'all' ? undefined : typeFilter,
    sortBy,
    sortOrder,
    search: searchTerm || undefined,
  });

  const deleteMutation = useDeleteDocument();
  const accessMutation = useDocumentAccess();

  const documents = data?.documents || [];
  const pagination = data?.pagination || {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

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
          // Open download
          const link = document.createElement('a');
          link.href = targetUrl;
          link.setAttribute('download', doc.originalFilename);
          link.target = '_blank';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          toast.success(`Downloading ${doc.originalFilename}`);
        } else {
          // Open view in new tab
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
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete document');
    }
  };

  // Filter documents in-memory if backend returns full array
  const filteredDocuments = documents.filter((doc) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchName = doc.originalFilename.toLowerCase().includes(term);
      const matchDesc = doc.description?.toLowerCase().includes(term);
      const matchId = doc.id.toLowerCase().includes(term);
      if (!matchName && !matchDesc && !matchId) return false;
    }
    if (statusFilter !== 'all' && doc.status !== statusFilter) {
      return false;
    }
    if (typeFilter !== 'all' && doc.documentType !== typeFilter) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
        {/* Search Input */}
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
          <Input
            placeholder="Search by filename or ID..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="pl-9 h-9 text-xs"
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          {/* Status Filter */}
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-36 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value={DocumentStatus.EXTRACTED}>Extracted (M4)</SelectItem>
              <SelectItem value={DocumentStatus.REVIEW_PENDING}>Review Pending</SelectItem>
              <SelectItem value={DocumentStatus.CLASSIFIED}>Classified (M3)</SelectItem>
              <SelectItem value={DocumentStatus.OCR_COMPLETE}>OCR Complete (M2)</SelectItem>
              <SelectItem value={DocumentStatus.SCAN_CLEAN}>Scan Clean</SelectItem>
              <SelectItem value={DocumentStatus.QUARANTINED}>Quarantined</SelectItem>
              <SelectItem value={DocumentStatus.SCANNING}>Scanning</SelectItem>
              <SelectItem value={DocumentStatus.SCAN_INFECTED}>Infected (Blocked)</SelectItem>
            </SelectContent>
          </Select>

          {/* Type Filter */}
          <Select
            value={typeFilter}
            onValueChange={(val) => {
              setTypeFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-36 text-xs">
              <SelectValue placeholder="Document Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value={DocumentType.MARKSHEET}>Marksheet</SelectItem>
              <SelectItem value={DocumentType.IDENTITY}>Identity</SelectItem>
              <SelectItem value={DocumentType.INCOME_CERTIFICATE}>Income Certificate</SelectItem>
              <SelectItem value={DocumentType.OTHER}>Other</SelectItem>
            </SelectContent>
          </Select>

          {/* Manual Refresh Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="h-9 gap-1.5 text-xs text-slate-600 hover:text-indigo-600 border-slate-200"
            title="Refresh document status"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-indigo-600' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Main Content: Table or Loading or Empty */}
      {isLoading ? (
        <div className="bg-white rounded-xl border border-slate-200/80 p-6 space-y-4">
          <div className="flex justify-between items-center pb-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-20" />
          </div>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center justify-between py-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-8 rounded-md" />
            </div>
          ))}
        </div>
      ) : filteredDocuments.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents found"
          description={
            searchTerm || statusFilter !== 'all' || typeFilter !== 'all'
              ? 'No documents match your active search filters. Try clearing filters.'
              : 'You haven’t uploaded any documents to CertiScholar yet. Get started now!'
          }
          actionHref={
            searchTerm || statusFilter !== 'all' || typeFilter !== 'all'
              ? undefined
              : '/documents/upload'
          }
          actionText={
            searchTerm || statusFilter !== 'all' || typeFilter !== 'all'
              ? undefined
              : 'Upload First Document'
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="cursor-pointer select-none"
                    onClick={() => handleSort('originalFilename')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Document Name</span>
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </div>
                  </TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead
                    className="cursor-pointer select-none"
                    onClick={() => handleSort('fileSizeBytes')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>File Size</span>
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </div>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none"
                    onClick={() => handleSort('createdAt')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Uploaded At</span>
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </div>
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocuments.map((doc) => (
                  <TableRow key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Document Name & ID */}
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 shrink-0">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 text-sm truncate max-w-xs">
                            {doc.originalFilename}
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono truncate">
                            ID: {doc.id}
                          </p>
                          {doc.description && (
                            <p className="text-xs text-slate-500 italic truncate max-w-xs mt-0.5">
                              {doc.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    {/* Type & Classification */}
                    <TableCell>
                      <div className="space-y-1">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 capitalize">
                          {(doc.documentType || 'document').replace('_', ' ')}
                        </span>
                        {doc.detectedCategory && (
                          <div>
                            <ClassificationBadge
                              category={doc.detectedCategory}
                              mismatchDetected={doc.classificationReviewReason === 'type_mismatch'}
                              reviewReason={doc.classificationReviewReason}
                              onClick={() => setSelectedClassificationDoc(doc)}
                            />
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* Status */}
                    <TableCell>
                      <div className="space-y-1">
                        <DocumentStatusBadge status={doc.status} />
                        {doc.verificationStatus && (
                          <div>
                            <VerificationStatusBadge
                              status={doc.verificationStatus}
                              isSimulated={doc.verificationStatus === 'VERIFIED' && doc.status !== 'verified'}
                            />
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* File Size */}
                    <TableCell className="text-xs text-slate-600 font-mono whitespace-nowrap">
                      {formatBytes(doc.fileSizeBytes || 0)}
                    </TableCell>

                    {/* Uploaded At */}
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(doc.createdAt)}
                    </TableCell>

                    {/* Actions Menu */}
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500">
                            <MoreVertical className="h-4 w-4" />
                            <span className="sr-only">Actions</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem
                            onClick={() => handleAccess(doc, 'view')}
                            className="cursor-pointer gap-2"
                          >
                            <Eye className="h-4 w-4 text-slate-500" />
                            <span>View Document</span>
                          </DropdownMenuItem>
                          {(user?.role === 'verification_officer' || user?.role === 'admin' || doc.status === DocumentStatus.REVIEW_PENDING) && (
                            <DropdownMenuItem
                              onClick={() => setSelectedReviewDoc(doc)}
                              className="cursor-pointer gap-2 font-medium text-amber-700 bg-amber-50/60 hover:bg-amber-100/80 focus:bg-amber-100"
                            >
                              <UserCheck className="h-4 w-4 text-amber-600" />
                              <span>Review & Correct (M5)</span>
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => setSelectedOcrDoc(doc)}
                            className="cursor-pointer gap-2"
                          >
                            <FileText className="h-4 w-4 text-indigo-600" />
                            <span>View OCR Text</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setSelectedClassificationDoc(doc)}
                            className="cursor-pointer gap-2"
                          >
                            <Tag className="h-4 w-4 text-purple-600" />
                            <span>View Classification</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setSelectedFieldsDoc(doc)}
                            className="cursor-pointer gap-2"
                          >
                            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                            <span>View Extracted Fields</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setSelectedAcademicDoc(doc)}
                            className="cursor-pointer gap-2 font-medium text-indigo-700"
                          >
                            <Calculator className="h-4 w-4 text-indigo-600" />
                            <span>Academic Consistency (M6)</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setSelectedVerificationDoc(doc)}
                            className="cursor-pointer gap-2 font-medium text-emerald-700 bg-emerald-50/40 hover:bg-emerald-100/60"
                          >
                            <Building2 className="h-4 w-4 text-emerald-600" />
                            <span>Authority Verification (M7)</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleAccess(doc, 'download')}
                            className="cursor-pointer gap-2"
                          >
                            <Download className="h-4 w-4 text-slate-500" />
                            <span>Download</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDocumentToDelete(doc)}
                            className="text-red-600 focus:text-red-600 cursor-pointer gap-2"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Delete</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards View */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredDocuments.map((doc) => (
              <div key={doc.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-800 truncate">
                        {doc.originalFilename}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        ID: {doc.id}
                      </p>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleAccess(doc, 'view')}>
                        <Eye className="h-4 w-4 mr-2" />
                        <span>View</span>
                      </DropdownMenuItem>
                      {(user?.role === 'verification_officer' || user?.role === 'admin' || doc.status === DocumentStatus.REVIEW_PENDING) && (
                        <DropdownMenuItem
                          onClick={() => setSelectedReviewDoc(doc)}
                          className="font-medium text-amber-700 bg-amber-50"
                        >
                          <UserCheck className="h-4 w-4 mr-2 text-amber-600" />
                          <span>Review & Correct (M5)</span>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => setSelectedOcrDoc(doc)}>
                        <FileText className="h-4 w-4 mr-2 text-indigo-600" />
                        <span>View OCR Text</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setSelectedClassificationDoc(doc)}>
                        <Tag className="h-4 w-4 mr-2 text-purple-600" />
                        <span>View Classification</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setSelectedFieldsDoc(doc)}>
                        <FileSpreadsheet className="h-4 w-4 mr-2 text-emerald-600" />
                        <span>View Extracted Fields</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setSelectedAcademicDoc(doc)}
                        className="font-medium text-indigo-700"
                      >
                        <Calculator className="h-4 w-4 mr-2 text-indigo-600" />
                        <span>Academic Consistency (M6)</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleAccess(doc, 'download')}>
                        <Download className="h-4 w-4 mr-2" />
                        <span>Download</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setDocumentToDelete(doc)}
                        className="text-red-600"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        <span>Delete</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <DocumentStatusBadge status={doc.status} />
                  <span>{formatBytes(doc.fileSizeBytes || 0)}</span>
                </div>

                <div className="text-[11px] text-slate-400 flex justify-between">
                  <span className="capitalize">{(doc.documentType || 'document').replace('_', ' ')}</span>
                  <span>{formatDate(doc.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span>
                Showing {filteredDocuments.length} document{filteredDocuments.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-8 gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </Button>
              <span className="px-2 font-medium text-slate-700">
                Page {page} of {pagination.totalPages || 1}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= (pagination.totalPages || 1)}
                className="h-8 gap-1"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!documentToDelete} onOpenChange={() => setDocumentToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              <span>Confirm Document Deletion</span>
            </DialogTitle>
            <DialogDescription className="pt-2">
              Are you sure you want to delete{' '}
              <strong className="text-slate-800">{documentToDelete?.originalFilename}</strong>? This action will permanently remove the quarantined or stored file from the system and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDocumentToDelete(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
              className="gap-1.5"
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete Document'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* OCR Text Viewer Dialog */}
      {selectedOcrDoc && (
        <OcrTextViewer
          documentId={selectedOcrDoc.id}
          documentName={selectedOcrDoc.originalFilename}
          isOpen={Boolean(selectedOcrDoc)}
          onClose={() => setSelectedOcrDoc(null)}
        />
      )}

      {/* Classification Detail Modal */}
      {selectedClassificationDoc && (
        <ClassificationDetailModal
          documentId={selectedClassificationDoc.id}
          documentFilename={selectedClassificationDoc.originalFilename}
          isOpen={Boolean(selectedClassificationDoc)}
          onClose={() => setSelectedClassificationDoc(null)}
        />
      )}

      {/* Extracted Fields Viewer Modal */}
      {selectedFieldsDoc && (
        <ExtractedFieldsViewer
          documentId={selectedFieldsDoc.id}
          documentFilename={selectedFieldsDoc.originalFilename}
          isOpen={Boolean(selectedFieldsDoc)}
          onClose={() => setSelectedFieldsDoc(null)}
        />
      )}

      {/* Human Review & Correction Modal (M5) */}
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

      {/* Academic Calculation & Consistency Modal (M6) */}
      {selectedAcademicDoc && (
        <AcademicCalculationModal
          documentId={selectedAcademicDoc.id}
          documentFilename={selectedAcademicDoc.originalFilename}
          isOpen={Boolean(selectedAcademicDoc)}
          onClose={() => setSelectedAcademicDoc(null)}
        />
      )}

      {/* Authority Verification Detail Modal (M7) */}
      {selectedVerificationDoc && (
        <VerificationDetailModal
          documentId={selectedVerificationDoc.id}
          documentFilename={selectedVerificationDoc.originalFilename}
          isOpen={Boolean(selectedVerificationDoc)}
          onClose={() => {
            setSelectedVerificationDoc(null);
            refetch();
          }}
          userRole={user?.role}
        />
      )}
    </div>
  );
}
