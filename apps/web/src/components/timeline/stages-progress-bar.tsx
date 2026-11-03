import React from 'react';
import {
  UploadCloud,
  FileSearch,
  UserCheck,
  Building2,
  Award,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Badge } from '../ui/badge';

interface StagesSummary {
  documentsUploaded: number;
  documentsReviewed: number;
  documentsVerified: number;
  applicationSubmitted: boolean;
  currentApplicationStatus?: string;
}

interface StagesProgressBarProps {
  summary: StagesSummary | null;
}

export function StagesProgressBar({ summary }: StagesProgressBarProps) {
  if (!summary) return null;

  const {
    documentsUploaded,
    documentsReviewed,
    documentsVerified,
    applicationSubmitted,
    currentApplicationStatus,
  } = summary;

  // Derive stage statuses
  const stage1Done = documentsUploaded > 0;
  const stage2Done = stage1Done && documentsReviewed > 0;
  const stage3Done = stage2Done && documentsVerified > 0;
  const stage4Done = applicationSubmitted;
  const stage5Done = currentApplicationStatus === 'AWARDED';

  const stages = [
    {
      id: 1,
      title: 'Intake & Upload',
      description: `${documentsUploaded} Document${documentsUploaded === 1 ? '' : 's'} Ingested`,
      isComplete: stage1Done,
      isActive: !stage1Done,
      icon: UploadCloud,
    },
    {
      id: 2,
      title: 'OCR & Review',
      description: stage2Done
        ? `${documentsReviewed} Reviewed`
        : 'Awaiting desk review',
      isComplete: stage2Done,
      isActive: stage1Done && !stage2Done,
      icon: FileSearch,
    },
    {
      id: 3,
      title: 'Registry Verification',
      description: stage3Done
        ? `${documentsVerified} Confirmed`
        : 'Depository checks',
      isComplete: stage3Done,
      isActive: stage2Done && !stage3Done,
      icon: Building2,
    },
    {
      id: 4,
      title: 'Application Queued',
      description: stage4Done ? 'Submitted for Board Review' : 'Draft stage',
      isComplete: stage4Done,
      isActive: stage3Done && !stage4Done,
      icon: UserCheck,
    },
    {
      id: 5,
      title: 'Scholarship Decision',
      description: currentApplicationStatus
        ? `Status: ${currentApplicationStatus}`
        : 'Awaiting Decision',
      isComplete: stage5Done,
      isActive: stage4Done && !stage5Done,
      icon: Award,
    },
  ];

  const getStatusBadge = () => {
    switch (currentApplicationStatus) {
      case 'AWARDED':
        return <Badge className="bg-emerald-600 text-white font-semibold">Grant Awarded</Badge>;
      case 'REJECTED':
        return <Badge className="bg-rose-600 text-white font-semibold">Application Closed</Badge>;
      case 'UNDER_REVIEW':
        return <Badge className="bg-blue-600 text-white font-semibold">Under Evaluation</Badge>;
      case 'SUBMITTED':
        return <Badge className="bg-indigo-600 text-white font-semibold">Submitted</Badge>;
      default:
        return <Badge variant="outline" className="text-slate-600">In Progress</Badge>;
    }
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs mb-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Application Lifecycle Progress
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Transparent, multi-stage governance pipeline tracking from intake to disbursement.
          </p>
        </div>
        <div>{getStatusBadge()}</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {stages.map((stage, idx) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.id}
              className={`relative p-3.5 rounded-lg border transition-all ${
                stage.isComplete
                  ? 'bg-emerald-50/60 border-emerald-200/70 text-slate-800'
                  : stage.isActive
                  ? 'bg-blue-50/70 border-blue-300 text-slate-800 shadow-xs'
                  : 'bg-slate-50/60 border-slate-200/50 text-slate-400'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <div
                  className={`p-1.5 rounded-md ${
                    stage.isComplete
                      ? 'bg-emerald-600 text-white'
                      : stage.isActive
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  Step 0{idx + 1}
                </span>
                {stage.isComplete && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 ml-auto" />
                )}
                {stage.isActive && (
                  <Clock className="h-3.5 w-3.5 text-blue-600 ml-auto animate-pulse" />
                )}
              </div>
              <h3 className="text-xs font-bold text-slate-900 mb-0.5 leading-snug">
                {stage.title}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {stage.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
