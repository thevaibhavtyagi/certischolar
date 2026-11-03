'use client';

import React, { useState } from 'react';
import { useApplications } from '../../hooks/use-applications';
import { ExplainableEligibilityModal } from './explainable-eligibility-modal';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Award,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Calendar,
} from 'lucide-react';
import type {
  ScholarshipApplicationItem,
  ApplicationStatus,
} from '@certischolar/shared';

export function StudentApplicationTracker() {
  const { data, isLoading } = useApplications();
  const [selectedApp, setSelectedApp] = useState<ScholarshipApplicationItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleInspect = (app: ScholarshipApplicationItem) => {
    setSelectedApp(app);
    setIsModalOpen(true);
  };

  const getStatusBadge = (status: ApplicationStatus) => {
    switch (status) {
      case 'AWARDED':
        return (
          <Badge className="bg-emerald-600 text-white hover:bg-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Awarded
          </Badge>
        );
      case 'ELIGIBLE':
        return (
          <Badge className="bg-blue-600 text-white hover:bg-blue-700">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Verified Eligible
          </Badge>
        );
      case 'INELIGIBLE':
        return (
          <Badge className="bg-rose-600 text-white hover:bg-rose-700">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Ineligible
          </Badge>
        );
      case 'REJECTED':
        return (
          <Badge className="bg-slate-700 text-white hover:bg-slate-800">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Rejected
          </Badge>
        );
      case 'UNDER_REVIEW':
        return (
          <Badge className="bg-amber-600 text-white hover:bg-amber-700">
            <Clock className="w-3.5 h-3.5 mr-1" /> Under Review
          </Badge>
        );
      case 'SUBMITTED':
      default:
        return (
          <Badge variant="outline" className="text-slate-600 border-slate-300">
            <Clock className="w-3.5 h-3.5 mr-1" /> Submitted
          </Badge>
        );
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-slate-400">Loading your applications...</div>;
  }

  if (!data?.applications || data.applications.length === 0) {
    return (
      <Card className="border-slate-200 text-center py-12">
        <CardContent>
          <Award className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No Applications Submitted Yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            Explore available scholarships in the catalog, verify your eligibility, and submit your
            application with a single click.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.applications.map((app: any) => (
          <Card key={app.id || app._id} className="border-slate-200 hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                  {app.applicationNumber}
                </span>
                {getStatusBadge(app.status)}
              </div>
              <CardTitle className="text-base font-bold text-slate-900 mt-2">
                {app.scholarshipName || app.scholarshipId?.name || 'Scholarship'}
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                <Calendar className="w-3 h-3" /> Submitted on {new Date(app.submittedAt).toLocaleDateString()}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded border border-slate-100">
                <span className="text-slate-500">Grant Value:</span>
                <strong className="text-sm font-bold text-emerald-700">
                  ₹{(app.grantAmount || app.scholarshipId?.grantAmount || 0).toLocaleString('en-IN')}
                </strong>
              </div>

              {app.officerRemarks && (
                <div className="bg-amber-50/70 border border-amber-200/60 p-2 rounded text-slate-700">
                  <strong className="text-[11px] block text-amber-900 mb-0.5">Officer Remarks:</strong>
                  {app.officerRemarks}
                </div>
              )}

              {app.rejectionReason && (
                <div className="bg-rose-50 border border-rose-200 p-2 rounded text-rose-800">
                  <strong className="text-[11px] block text-rose-900 mb-0.5">Reason for Non-selection:</strong>
                  {app.rejectionReason}
                </div>
              )}

              <Button
                size="sm"
                variant="outline"
                onClick={() => handleInspect(app)}
                className="w-full text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50 mt-1"
              >
                <Eye className="w-3.5 h-3.5 mr-1.5" /> View Explainable Breakdown
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedApp && (
        <ExplainableEligibilityModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          scholarshipName={selectedApp.scholarshipName || 'Scholarship'}
          evaluation={selectedApp.evaluationResult as any}
        />
      )}
    </div>
  );
}
