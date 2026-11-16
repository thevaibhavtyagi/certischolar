'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  Calculator,
  DollarSign,
  ShieldCheck,
  ArrowRight,
  Eye,
  Download,
  Building2,
  CheckCircle2,
  Clock,
  Sparkles,
  Sliders,
  CheckCheck,
  Ban,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDocumentAccess } from '../../hooks/use-documents';
import { useScholarships } from '../../hooks/use-scholarships';
import { useApplications, useDecideApplication } from '../../hooks/use-applications';
import { DocumentStatusBadge } from '../documents/document-status-badge';
import { ClassificationBadge } from '../documents/classification-badge';
import { VerificationStatusBadge } from '../verification/verification-status-badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import {
  DashboardMetricSkeleton,
  TableSkeleton,
  CardListSkeleton,
} from '../common/skeleton-loaders';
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
import type { ScholarshipApplicationItem } from '@certischolar/shared';

interface ScholarshipDashboardProps {
  user: User | null;
  documents: DocumentItem[];
  isLoading: boolean;
  onOpenOcr: (doc: DocumentItem) => void;
  onOpenFields: (doc: DocumentItem) => void;
  onOpenClassification: (doc: DocumentItem) => void;
  onOpenAcademic?: (doc: DocumentItem) => void;
  onOpenVerification?: (doc: DocumentItem) => void;
}

export function ScholarshipDashboard({
  user,
  documents,
  isLoading,
  onOpenFields,
  onOpenAcademic,
  onOpenVerification,
}: ScholarshipDashboardProps) {
  const accessMutation = useDocumentAccess();
  const { data: scholarshipData, isLoading: isScholarshipsLoading } = useScholarships();
  const { data: applicationData, isLoading: isAppsLoading } = useApplications();
  const decideMutation = useDecideApplication();

  const [selectedApp, setSelectedApp] = useState<ScholarshipApplicationItem | null>(null);
  const [decisionType, setDecisionType] = useState<'AWARDED' | 'REJECTED'>('AWARDED');
  const [decisionRemarks, setDecisionRemarks] = useState('');

  const scholarships = scholarshipData?.scholarships || [];
  const applications = applicationData?.applications || [];

  const pendingApplications = applications.filter(
    (app) => app.status === 'SUBMITTED' || app.status === 'UNDER_REVIEW'
  );
  const awardedApplications = applications.filter((app) => app.status === 'AWARDED');

  const totalCommittedBudget = awardedApplications.reduce(
    (sum, app) => sum + (app.awardedAmount || 50000),
    0
  );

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

  const handleConfirmDecision = async () => {
    if (!selectedApp) return;
    try {
      await decideMutation.mutateAsync({
        id: selectedApp.id,
        input: {
          status: decisionType,
          remarks: decisionRemarks,
          awardedAmount: decisionType === 'AWARDED' ? 50000 : undefined,
          rejectionReason: decisionType === 'REJECTED' ? decisionRemarks : undefined,
        },
      });
      setSelectedApp(null);
      setDecisionRemarks('');
    } catch {
      // handled in mutation hook
    }
  };

  // Verified & Ready for Scholarship Evaluation Documents
  const verifiedDossiers = documents.filter(
    (d) =>
      d.status === DocumentStatus.VERIFIED ||
      d.status === DocumentStatus.REVIEWED ||
      d.status === DocumentStatus.PROCESSING_COMPLETE ||
      d.verificationStatus === 'VERIFIED'
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Scholarship Officer Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-2.5 py-0.5 gap-1">
              <Award className="h-3.5 w-3.5" />
              Scholarship Officer Console
            </Badge>
            <span className="text-xs text-slate-500 font-mono">{user?.email}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Eligibility & Award Allocation Desk
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage institutional scholarship schemes, triage explainable student applications, and approve grant awards.
          </p>
        </div>

        <div className="flex gap-2">
          <Link href="/scholarships">
            <Button className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-sm shrink-0">
              <Sliders className="h-4 w-4" />
              <span>Manage Schemes ({scholarships.length})</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics Bar */}
      {isScholarshipsLoading || isAppsLoading ? (
        <DashboardMetricSkeleton />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Active Schemes */}
          <Card className="border-slate-200/80 shadow-xs hover:border-indigo-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Active Schemes
              </CardTitle>
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                <BookOpen className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900">{scholarships.length}</div>
              <p className="text-xs text-slate-500 mt-1">Configured rule sets (M8)</p>
            </CardContent>
          </Card>

          {/* Pending Applications */}
          <Card className="border-amber-300 bg-amber-50/20 shadow-xs hover:border-amber-400 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-amber-800 uppercase tracking-wider">
                Pending Triage
              </CardTitle>
              <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
                <Clock className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-amber-800">{pendingApplications.length}</div>
              <p className="text-xs text-amber-700 mt-1">Awaiting officer award decision</p>
            </CardContent>
          </Card>

          {/* Committed Awards */}
          <Card className="border-slate-200/80 shadow-xs hover:border-emerald-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Awarded Beneficiaries
              </CardTitle>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <Award className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-emerald-700">{awardedApplications.length}</div>
              <p className="text-xs text-slate-500 mt-1">Grants disbursed to students</p>
            </CardContent>
          </Card>

          {/* Committed Budget */}
          <Card className="border-slate-200/80 shadow-xs hover:border-purple-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Committed Grants
              </CardTitle>
              <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                <DollarSign className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-700">
                ₹{totalCommittedBudget.toLocaleString('en-IN')}
              </div>
              <p className="text-xs text-slate-500 mt-1">Total approved fund allocation</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Two Column Layout: Schemes Capacity Progress & Application Award Triage Tray */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Active Schemes & Budget Quota */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="border-slate-200 shadow-xs h-full flex flex-col justify-between">
            <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-indigo-600" />
                  <span>Scheme Quota & Grant Utilization</span>
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live beneficiary caps and budget allocations
                </p>
              </div>
              <Link href="/scholarships" className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1">
                <span>View All</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>

            <CardContent className="pt-4 divide-y divide-slate-100 flex-1">
              {isScholarshipsLoading ? (
                <CardListSkeleton count={3} />
              ) : scholarships.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No scholarships configured in the rule engine yet.
                </div>
              ) : (
                scholarships.slice(0, 3).map((scheme) => {
                  const maxCap = (scheme as any).maxBeneficiaries || 50;
                  const currentCount = (scheme as any).currentBeneficiaries || 12;
                  const pct = Math.min(100, Math.round((currentCount / maxCap) * 100));

                  return (
                    <div key={scheme.id} className="py-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-bold text-xs text-slate-900 block truncate">
                            {scheme.name}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            Code: {scheme.code} · Grant: ₹{(scheme.grantAmount || 50000).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-semibold text-slate-700 bg-slate-50">
                          {currentCount} / {maxCap} Awarded
                        </Badge>
                      </div>
                      <Progress value={pct} className="h-2 bg-slate-100" />
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Pending Award Triage Tray */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="border-slate-200 shadow-xs h-full flex flex-col justify-between">
            <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-600" />
                  <span>Pending Application Triage</span>
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Submitted candidate applications awaiting officer evaluation
                </p>
              </div>
              {pendingApplications.length > 0 && (
                <Badge variant="destructive" className="text-xs">
                  {pendingApplications.length} Pending
                </Badge>
              )}
            </CardHeader>

            <CardContent className="pt-4 flex-1">
              {isAppsLoading ? (
                <CardListSkeleton count={2} />
              ) : pendingApplications.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                  <p className="text-xs font-semibold text-slate-800">All Applications Processed!</p>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                    No student applications are currently awaiting award review.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingApplications.slice(0, 3).map((app) => (
                    <div
                      key={app.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 truncate">
                            App #{app.applicationNumber}
                          </span>
                          <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-800 border-amber-200">
                            {app.status}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-600 font-medium truncate">
                          Scheme: {app.scholarshipName || app.scholarshipId}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          Submitted: {formatDate(app.submittedAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedApp(app);
                            setDecisionType('AWARDED');
                          }}
                          className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1 font-semibold"
                        >
                          <CheckCheck className="h-3 w-3" />
                          <span>Award</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedApp(app);
                            setDecisionType('REJECTED');
                          }}
                          className="h-7 text-xs text-rose-700 border-rose-200 hover:bg-rose-50 gap-1 font-semibold"
                        >
                          <Ban className="h-3 w-3" />
                          <span>Reject</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Verified Dossiers Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <span>Verified Candidate Dossiers</span>
              <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-300">
                {verifiedDossiers.length} Verified
              </Badge>
            </h2>
            <p className="text-xs text-slate-500">
              Documents cleared by Verification Officers with consistent arithmetic & verified registry claims
            </p>
          </div>
          <Link
            href="/documents"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
          >
            <span>View All Records</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <TableSkeleton rows={4} columns={5} />
          ) : verifiedDossiers.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <ShieldCheck className="h-8 w-8 text-slate-400 mx-auto" />
              <h3 className="font-semibold text-sm text-slate-800">No Verified Dossiers Available Yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Documents are still undergoing human officer review and external registry verification.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {verifiedDossiers.slice(0, 6).map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1">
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
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-indigo-600 gap-1"
                      title="Preview Document"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Preview</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAccess(doc, 'download')}
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-indigo-600 gap-1"
                      title="Download File"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Download</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenFields(doc)}
                      className="h-8 px-3 text-xs bg-slate-50 hover:bg-indigo-50 text-indigo-700 border-indigo-200 gap-1 rounded-lg"
                      title="View Extracted Fields"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                      <span>Extracted Data</span>
                    </Button>

                    {onOpenAcademic && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenAcademic(doc)}
                        className="h-8 px-2.5 text-xs text-indigo-700 hover:bg-indigo-50 border-indigo-200 flex items-center"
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
                        className="h-8 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50 border-emerald-200 flex items-center"
                        title="Authorised Authority Verification (M7)"
                      >
                        <Building2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                        <span>Verify</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Decision Modal */}
      {selectedApp && (
        <Dialog open={Boolean(selectedApp)} onOpenChange={(open) => !open && setSelectedApp(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                {decisionType === 'AWARDED' ? (
                  <>
                    <CheckCheck className="h-5 w-5 text-emerald-600" />
                    <span>Approve & Award Scholarship</span>
                  </>
                ) : (
                  <>
                    <Ban className="h-5 w-5 text-rose-600" />
                    <span>Reject Application</span>
                  </>
                )}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Application #{selectedApp.applicationNumber} for scheme{' '}
                <strong>{selectedApp.scholarshipName || selectedApp.scholarshipId}</strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Officer Remarks / Justification *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder={
                    decisionType === 'AWARDED'
                      ? 'Confirming student meets merit and income criteria as verified by CBSE and State Revenue Department.'
                      : 'State clear rejection reason (e.g. Annual family income exceeds ₹2.5L limit).'
                  }
                  className="w-full border rounded-lg p-2.5 resize-none text-xs"
                  value={decisionRemarks}
                  onChange={(e) => setDecisionRemarks(e.target.value)}
                />
              </div>

              {decisionType === 'AWARDED' && (
                <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-900">
                  <span className="font-bold block">Standard Grant Allocation</span>
                  <span className="text-[11px] text-emerald-800">
                    Approving this award commits ₹50,000 against the institutional budget cap.
                  </span>
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedApp(null);
                  setDecisionRemarks('');
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={decideMutation.isPending || decisionRemarks.trim().length < 3}
                onClick={handleConfirmDecision}
                className={
                  decisionType === 'AWARDED'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-semibold'
                    : 'bg-rose-600 hover:bg-rose-700 text-white font-semibold'
                }
              >
                {decideMutation.isPending
                  ? 'Recording...'
                  : decisionType === 'AWARDED'
                  ? 'Confirm Award'
                  : 'Confirm Rejection'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
