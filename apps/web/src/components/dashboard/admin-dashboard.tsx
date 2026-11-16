'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Server,
  Cpu,
  Layers,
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
  Sliders,
  History,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDocumentAccess } from '../../hooks/use-documents';
import { useAudit } from '../../hooks/use-audit';
import { DocumentStatusBadge } from '../documents/document-status-badge';
import { ClassificationBadge } from '../documents/classification-badge';
import { VerificationStatusBadge } from '../verification/verification-status-badge';
import { AdminStaffManager } from '../admin/admin-staff-manager';
import { AdminAdapterManager } from '../admin/admin-adapter-manager';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  DashboardMetricSkeleton,
  TableSkeleton,
  CardListSkeleton,
} from '../common/skeleton-loaders';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
  const [adminTab, setAdminTab] = useState<'telemetry' | 'staff' | 'adapters'>('telemetry');
  const accessMutation = useDocumentAccess();
  const { entries: recentAuditEntries, isLoading: isAuditLoading } = useAudit({ limit: 4 });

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
      d.status === DocumentStatus.PROCESSING_COMPLETE ||
      d.status === DocumentStatus.REVIEWED ||
      d.status === DocumentStatus.VERIFIED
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

        <div className="flex gap-2">
          <Link href="/admin/scholarships">
            <Button className="bg-purple-600 hover:bg-purple-700 text-white gap-2 shadow-sm shrink-0">
              <Sliders className="h-4 w-4" />
              <span>Scholarship Rules (M8)</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Admin Module Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl w-fit border border-slate-200/80 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setAdminTab('telemetry')}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
            adminTab === 'telemetry'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Activity className="w-3.5 h-3.5 text-purple-600" />
          <span>Telemetry &amp; Documents</span>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('staff')}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
            adminTab === 'staff'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 text-purple-600" />
          <span>Staff &amp; Officer Onboarding</span>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('adapters')}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
            adminTab === 'adapters'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Building2 className="w-3.5 h-3.5 text-purple-600" />
          <span>Authority Adapters &amp; Fallback (M7)</span>
        </button>
      </div>

      {adminTab === 'staff' && <AdminStaffManager />}
      {adminTab === 'adapters' && <AdminAdapterManager />}

      {adminTab === 'telemetry' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Overview Stat Counters */}
      {isLoading ? (
        <DashboardMetricSkeleton />
      ) : (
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
      )}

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

      {/* Two Column Layout: Extraction Profiles & Recent Cryptographic Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Extraction Profiles & Confidence Thresholds */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="border-slate-200 shadow-xs h-full flex flex-col justify-between">
            <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-purple-600" />
                  <span>Extraction Profiles & Confidence Routing (M4)</span>
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Fields below threshold route to human review; nothing is silently guessed
                </p>
              </div>
            </CardHeader>

            <CardContent className="pt-4 divide-y divide-slate-100 flex-1">
              <div className="py-3 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-xs text-slate-900 block">
                    CBSE / Higher Secondary Marksheet Profile
                  </span>
                  <span className="text-[11px] text-slate-500 block font-mono">
                    ID: profile_marksheet_standard_v1 · 6 Fields
                  </span>
                </div>
                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">
                  Threshold: 85%
                </Badge>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-xs text-slate-900 block">
                    State Revenue Income Certificate Profile
                  </span>
                  <span className="text-[11px] text-slate-500 block font-mono">
                    ID: profile_income_standard_v1 · 4 Fields
                  </span>
                </div>
                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">
                  Threshold: 80%
                </Badge>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-xs text-slate-900 block">
                    Government Identity Credential Profile
                  </span>
                  <span className="text-[11px] text-slate-500 block font-mono">
                    ID: profile_identity_aadhaar_v1 · 5 Fields
                  </span>
                </div>
                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">
                  Threshold: 90%
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Cryptographic Audit Trail Stream (M10) */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="border-slate-200 shadow-xs h-full flex flex-col justify-between">
            <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <History className="h-4 w-4 text-indigo-600" />
                  <span>Recent Cryptographic Audit Trail (M10)</span>
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  SHA-256 chained actor activity and pipeline state transitions
                </p>
              </div>
              <Link href="/admin/audit" className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1">
                <span>Full Audit Explorer</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>

            <CardContent className="pt-4 flex-1">
              {isAuditLoading ? (
                <CardListSkeleton count={3} />
              ) : recentAuditEntries.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No audit events recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {recentAuditEntries.slice(0, 4).map((entry) => (
                    <div
                      key={entry.id}
                      className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 capitalize">
                            {(entry.action || 'system_event').replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            [{entry.resourceType}]
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          Actor: {entry.actorRole || 'System'} ({entry.actor ? entry.actor.slice(0, 8) : 'system'}...)
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {formatDate(entry.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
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
                <span className="font-semibold text-slate-800">Encryption at Rest</span>
                <p className="text-slate-500">AES-256 encrypted documents outside web root</p>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600">Active</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">Signed Access Tokens</span>
                <p className="text-slate-500">Time-limited HMAC URLs (60-minute expiry)</p>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600">Enabled</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-800">Production Guardrails</span>
                <p className="text-slate-500">Simulated adapters blocked in production</p>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-600">Strict</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Global Document Directory */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">System Document Repository</h2>
            <p className="text-xs text-slate-500">Global audit view of all ingested student files</p>
          </div>
          <Link
            href="/documents"
            className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1"
          >
            <span>Open Advanced Filter View</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <TableSkeleton rows={5} columns={5} />
          ) : documents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No documents currently in database.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.slice(0, 10).map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">
                        {doc.originalFilename}
                      </span>
                      <DocumentStatusBadge status={doc.status} />
                      {doc.verificationStatus && (
                        <VerificationStatusBadge
                          status={doc.verificationStatus}
                          isSimulated={doc.verificationStatus === 'VERIFIED' && doc.status !== 'verified'}
                        />
                      )}
                      {doc.detectedCategory && (
                        <ClassificationBadge category={doc.detectedCategory} />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-slate-500 font-mono">ID: {doc.id}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-slate-500">Type: {doc.documentType}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-slate-500">{formatBytes(doc.fileSizeBytes || 0)}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-slate-500">{formatDate(doc.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start lg:self-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAccess(doc, 'view')}
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-purple-600 gap-1"
                      title="Preview Document"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Preview</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAccess(doc, 'download')}
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-purple-600 gap-1"
                      title="Download File"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Download</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenFields(doc)}
                      className="h-8 px-3 text-xs bg-slate-50 hover:bg-purple-50 text-purple-700 border-purple-200 gap-1 rounded-lg"
                      title="View Extracted Fields"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                      <span>Extracted Data</span>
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

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 rounded-lg">
                          <MoreVertical className="h-4 w-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => onOpenOcr(doc)} className="gap-2 cursor-pointer">
                          <FileSpreadsheet className="h-4 w-4 text-slate-500" />
                          <span>View OCR Raw Text</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onOpenClassification(doc)} className="gap-2 cursor-pointer">
                          <Tag className="h-4 w-4 text-slate-500" />
                          <span>Edit Taxonomy</span>
                        </DropdownMenuItem>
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
  )}
</div>
);
}
