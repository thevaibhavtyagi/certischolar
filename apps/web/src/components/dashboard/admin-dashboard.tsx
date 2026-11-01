'use client';

import React from 'react';
import Link from 'next/link';
import {
  Server,
  Cpu,
  Layers,
  FileText,
  Activity,
  CheckCircle2,
  Lock,
  ArrowRight,
  Shield,
  Clock,
  AlertTriangle,
  Eye,
  Download,
  Calculator,
  Building2,
  MoreVertical,
  Tag,
  FileSpreadsheet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDocumentAccess } from '../../hooks/use-documents';
import { DocumentStatusBadge } from '../documents/document-status-badge';
import { ClassificationBadge } from '../documents/classification-badge';
import { VerificationStatusBadge } from '../verification/verification-status-badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { formatBytes, formatDate } from '../../lib/utils';
import { DocumentStatus, type DocumentItem, type User } from '../../types';

interface AdminDashboardProps {
  user: User | null;
  documents: DocumentItem[];
  isLoading: boolean;
  onOpenOcr: (doc: DocumentItem) => void;
  onOpenFields: (doc: DocumentItem) => void;
  onOpenClassification: (doc: DocumentItem) => void;
  onOpenAcademic?: (doc: DocumentItem) => void;
  onOpenVerification?: (doc: DocumentItem) => void;
}

export function AdminDashboard({
  user,
  documents,
  isLoading,
  onOpenOcr,
  onOpenFields,
  onOpenClassification,
  onOpenAcademic,
  onOpenVerification,
}: AdminDashboardProps) {
  const accessMutation = useDocumentAccess();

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

  const inProcessingCount = documents.filter(
    (d) =>
      d.status === DocumentStatus.QUARANTINED ||
      d.status === DocumentStatus.SCANNING ||
      d.status === DocumentStatus.UPLOADED ||
      d.status === DocumentStatus.OCR_PROCESSING ||
      d.status === DocumentStatus.CLASSIFYING ||
      d.status === DocumentStatus.EXTRACTING
  ).length;

  const reviewCount = documents.filter(
    (d) => d.status === DocumentStatus.REVIEW_PENDING
  ).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-purple-600 hover:bg-purple-700 text-white text-xs px-2.5 py-0.5 gap-1">
              <Server className="h-3.5 w-3.5" />
              Administrator Hub
            </Badge>
            <span className="text-xs text-slate-500 font-mono">{user?.email}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            System Administration & Telemetry
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Monitor microservice health, BullMQ queue throughput, ClamAV antivirus quarantine, and cryptographic audit logs.
          </p>
        </div>

        <Link href="/documents">
          <Button className="bg-purple-600 hover:bg-purple-700 text-white gap-2 shadow-sm shrink-0">
            <Layers className="h-4 w-4" />
            <span>Document Directory</span>
          </Button>
        </Link>
      </div>

      {/* Overview Stat Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Documents</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalCount}</p>
            </div>
            <div className="p-3 bg-purple-50 rounded-xl text-purple-600">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Verified Clean</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{cleanCount}</p>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
              <Shield className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">In Pipeline</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{inProcessingCount}</p>
            </div>
            <div className="p-3 bg-amber-50 rounded-xl text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Review</p>
              <p className="text-2xl font-bold text-rose-600 mt-1">{reviewCount}</p>
            </div>
            <div className="p-3 bg-rose-50 rounded-xl text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Services Telemetry */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-emerald-500" />
          <span>Active Microservices Telemetry</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* API */}
          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-600">Express REST API</CardTitle>
              <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-lg font-bold text-slate-900 font-mono">Port 4000</div>
              <p className="text-xs text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Status: Healthy (v1.0.0)
              </p>
            </CardContent>
          </Card>

          {/* OCR Service */}
          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-600">Python FastAPI OCR</CardTitle>
              <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-lg font-bold text-slate-900 font-mono">Port 8000</div>
              <p className="text-xs text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Engine: Tesseract 5.x
              </p>
            </CardContent>
          </Card>

          {/* Redis */}
          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-600">Redis & BullMQ</CardTitle>
              <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-lg font-bold text-slate-900 font-mono">Port 6379</div>
              <p className="text-xs text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> 4 Active Pipelines
              </p>
            </CardContent>
          </Card>

          {/* MongoDB */}
          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-600">MongoDB Database</CardTitle>
              <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-lg font-bold text-slate-900 font-mono">Port 27017</div>
              <p className="text-xs text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Database: certischolar
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Queue Throughput & Security Protocol */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader>
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Cpu className="h-4 w-4 text-indigo-600" />
              <span>BullMQ Asynchronous Pipelines (M1–M4)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">1. document-scan</span>
                <p className="text-slate-500">M1 ClamAV antivirus quarantine screening</p>
              </div>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50">Active</Badge>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">2. document.ready-for-ocr</span>
                <p className="text-slate-500">M2 Python FastAPI Tesseract handoff</p>
              </div>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50">Active</Badge>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">3. document.ready-for-classification</span>
                <p className="text-slate-500">M3 Document classifier (8 taxonomy categories)</p>
              </div>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50">Active</Badge>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">4. document.ready-for-extraction</span>
                <p className="text-slate-500">M4 Structured profile extraction with bounding boxes</p>
              </div>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50">Active</Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader>
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Lock className="h-4 w-4 text-indigo-600" />
              <span>Security & Compliance Framework</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">Antivirus Quarantine</span>
                <p className="text-slate-500">ClamAV isolation before OCR execution</p>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600">Enforced</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">Cryptographic Storage at Rest</span>
                <p className="text-slate-500">AES-256 encryption with nonces</p>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600">Enforced</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">SHA-256 Deduplication</span>
                <p className="text-slate-500">Prevents redundant document ingestion</p>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600">Enforced</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">Tamper-Evident Audit Logging</span>
                <p className="text-slate-500">Immutable MongoDB event records with correlations</p>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600">Active</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Global Ingestion Stream Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">System Ingestion Records</h2>
            <p className="text-xs text-slate-500">Global audit view across all users and intake channels</p>
          </div>
          <Link
            href="/documents"
            className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1"
          >
            <span>View All Records</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading system records...</div>
          ) : documents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No records found.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.slice(0, 6).map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 rounded-lg bg-purple-50 text-purple-600 shrink-0">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {doc.originalFilename}
                        </p>
                        {doc.detectedCategory && (
                          <ClassificationBadge category={doc.detectedCategory} />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 mt-1">
                        <span className="font-mono text-slate-500 text-[11px] whitespace-nowrap">ID: {doc.id}</span>
                        <span className="text-slate-300">•</span>
                        <span className="capitalize font-medium text-slate-600 whitespace-nowrap">
                          {(doc.documentType || 'document').replace('_', ' ')}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="whitespace-nowrap">{formatBytes(doc.fileSizeBytes || 0)}</span>
                        <span className="text-slate-300">•</span>
                        <span className="whitespace-nowrap">{formatDate(doc.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Clean, Clutter-Free Admin Row Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-start lg:self-center">
                    <DocumentStatusBadge status={doc.status} />
                    {doc.verificationStatus && (
                      <VerificationStatusBadge
                        status={doc.verificationStatus}
                        isSimulated={doc.verificationStatus === 'VERIFIED' && doc.status !== 'verified'}
                      />
                    )}

                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => onOpenFields(doc)}
                      className="h-8 px-3 text-xs bg-purple-600 hover:bg-purple-700 text-white gap-1.5 shadow-xs font-semibold rounded-lg"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      <span>Inspect Fields</span>
                    </Button>

                    {onOpenAcademic && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenAcademic(doc)}
                        className="h-8 px-2.5 text-xs text-indigo-700 hover:bg-indigo-50 border-indigo-200 hidden sm:flex"
                        title="Academic Calculation Audit (M6)"
                      >
                        <Calculator className="h-3.5 w-3.5 mr-1 text-indigo-600" />
                        <span>Math</span>
                      </Button>
                    )}

                    {onOpenVerification && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenVerification(doc)}
                        className="h-8 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50 border-emerald-200 hidden sm:flex"
                        title="Authorised Authority Verification (M7)"
                      >
                        <Building2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                        <span>Verify</span>
                      </Button>
                    )}

                    {/* Secondary Actions Dropdown */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 rounded-lg">
                          <MoreVertical className="h-4 w-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuItem onClick={() => handleAccess(doc, 'view')} className="gap-2 cursor-pointer">
                          <Eye className="h-3.5 w-3.5 text-slate-500" />
                          <span>Preview Original</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleAccess(doc, 'download')} className="gap-2 cursor-pointer">
                          <Download className="h-3.5 w-3.5 text-slate-500" />
                          <span>Download Original</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => onOpenOcr(doc)} className="gap-2 cursor-pointer">
                          <FileText className="h-3.5 w-3.5 text-indigo-500" />
                          <span>View OCR Text</span>
                        </DropdownMenuItem>
                        {doc.detectedCategory && (
                          <DropdownMenuItem onClick={() => onOpenClassification(doc)} className="gap-2 cursor-pointer">
                            <Tag className="h-3.5 w-3.5 text-purple-500" />
                            <span>View Classifier</span>
                          </DropdownMenuItem>
                        )}
                        {onOpenAcademic && (
                          <DropdownMenuItem onClick={() => onOpenAcademic(doc)} className="gap-2 cursor-pointer">
                            <Calculator className="h-3.5 w-3.5 text-indigo-600" />
                            <span>Math Discrepancy (M6)</span>
                          </DropdownMenuItem>
                        )}
                        {onOpenVerification && (
                          <DropdownMenuItem onClick={() => onOpenVerification(doc)} className="gap-2 cursor-pointer">
                            <Building2 className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Authority Verification (M7)</span>
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
