'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  XCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Award,
  Bell,
  Clock,
  Check,
  ArrowRight,
  Database,
  Building2,
  ClipboardList,
  IndianRupee,
  Quote,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { NotificationType, NotificationPriority, type NotificationItem } from '../../types';
import { formatDate } from '../../lib/utils';

interface NotificationDetailModalProps {
  notification: NotificationItem | null;
  isOpen: boolean;
  onClose: () => void;
  onMarkRead?: (id: string) => void;
}

export function NotificationDetailModal({
  notification,
  isOpen,
  onClose,
  onMarkRead,
}: NotificationDetailModalProps) {
  const router = useRouter();

  if (!notification) return null;

  const handleActionClick = () => {
    if (!notification.isRead && onMarkRead) {
      onMarkRead(notification.id);
    }
    onClose();

    if (notification.link) {
      router.push(notification.link);
    } else if (notification.metadata?.documentId) {
      router.push('/documents');
    } else if (notification.metadata?.applicationNumber || notification.metadata?.applicationId) {
      router.push('/applications');
    } else {
      router.push('/dashboard');
    }
  };

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case NotificationType.DOCUMENT_RECEIVED:
        return <FileText className="h-5 w-5 text-blue-500" />;
      case NotificationType.PROCESSING_COMPLETE:
        return <CheckCircle2 className="h-5 w-5 text-indigo-500" />;
      case NotificationType.REVIEW_REQUIRED:
        return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case NotificationType.ADDITIONAL_DOCUMENT_NEEDED:
        return <AlertCircle className="h-5 w-5 text-rose-500" />;
      case NotificationType.DOCUMENT_APPROVED:
        return <CheckCircle2 className="h-5 w-5 text-emerald-500" />;
      case NotificationType.DOCUMENT_REJECTED:
        return <XCircle className="h-5 w-5 text-red-500" />;
      case NotificationType.DOCUMENT_RETURNED:
        return <RotateCcw className="h-5 w-5 text-amber-600" />;
      case NotificationType.VERIFICATION_OUTCOME:
        return <ShieldCheck className="h-5 w-5 text-blue-600" />;
      case NotificationType.RECOMMENDATION_ISSUED:
        return <Sparkles className="h-5 w-5 text-purple-500" />;
      case NotificationType.AWARD_DECISION:
        return <Award className="h-5 w-5 text-emerald-600" />;
      default:
        return <Bell className="h-5 w-5 text-slate-500" />;
    }
  };

  const getPriorityBadge = (priority: NotificationPriority) => {
    switch (priority) {
      case NotificationPriority.URGENT:
        return (
          <Badge className="bg-rose-100 text-rose-800 border-rose-300 font-bold text-xs">
            Urgent Action
          </Badge>
        );
      case NotificationPriority.HIGH:
        return (
          <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-xs">
            High Priority
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-slate-600 border-slate-300 font-medium text-xs">
            Normal
          </Badge>
        );
    }
  };

  const docId = notification.metadata?.documentId as string | undefined;
  const filename = notification.metadata?.filename as string | undefined;
  const adapter = notification.metadata?.adapter as string | undefined;
  const status = notification.metadata?.status as string | undefined;
  const appNumber = (notification.metadata?.applicationNumber || notification.metadata?.applicationId) as string | undefined;
  const scholarshipName = notification.metadata?.scholarshipName as string | undefined;
  const awardedAmount = notification.metadata?.awardedAmount ?? notification.metadata?.grantAmount;
  const remarks = notification.metadata?.remarks || notification.metadata?.reason || notification.metadata?.comments;

  const hasAssociatedDetails = Boolean(
    filename || docId || adapter || status || appNumber || scholarshipName || awardedAmount !== undefined || remarks
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg p-0 overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-2xl">
        {/* Header Ribbon */}
        <div className="p-6 bg-slate-50/90 border-b border-slate-200 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-xs shrink-0 mt-0.5">
            {getNotificationIcon(notification.type)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
                {notification.type.replace(/_/g, ' ')}
              </span>
              {getPriorityBadge(notification.priority)}
            </div>
            <DialogTitle className="text-base font-bold text-slate-900 leading-snug">
              {notification.title}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Detailed inspection of notification event
            </DialogDescription>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500">
              <span className="flex items-center gap-1 font-mono">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {formatDate(notification.createdAt)}
              </span>
              <span>•</span>
              <span className={`font-semibold ${notification.isRead ? 'text-slate-500' : 'text-indigo-600'}`}>
                {notification.isRead ? 'Read' : 'Unread'}
              </span>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4 text-left">
          {/* Main Description Message */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-sm text-slate-700 leading-relaxed font-medium">
              {notification.message}
            </p>
          </div>

          {/* Associated Entity Details */}
          {hasAssociatedDetails && (
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Associated Credential &amp; Application Dossier
              </span>
              <div className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-xs space-y-2.5">
                {appNumber && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <ClipboardList className="w-3.5 h-3.5 text-slate-400" /> Application Number:
                    </span>
                    <span className="font-mono text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                      {appNumber}
                    </span>
                  </div>
                )}
                {scholarshipName && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-slate-400" /> Scholarship Scheme:
                    </span>
                    <span className="font-bold text-slate-900 truncate max-w-[260px]">
                      {scholarshipName}
                    </span>
                  </div>
                )}
                {awardedAmount !== undefined && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <IndianRupee className="w-3.5 h-3.5 text-emerald-600" /> Awarded Grant:
                    </span>
                    <span className="font-mono font-bold text-emerald-700 text-sm bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                      ₹{Number(awardedAmount).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                {filename && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400" /> Filename:
                    </span>
                    <span className="font-bold text-slate-900 truncate max-w-[260px]">
                      {filename}
                    </span>
                  </div>
                )}
                {docId && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-slate-400" /> Document ID:
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      {docId}
                    </span>
                  </div>
                )}
                {adapter && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" /> Authority Provider:
                    </span>
                    <span className="font-semibold text-slate-800">
                      {adapter}
                    </span>
                  </div>
                )}
                {status && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Status Verdict:</span>
                    <Badge variant="outline" className="font-bold text-[10px] bg-emerald-50 text-emerald-700 border-emerald-300">
                      {status}
                    </Badge>
                  </div>
                )}

                {Boolean(remarks) && (
                  <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-950 flex items-start gap-2.5 mt-2">
                    <Quote className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                        Committee Remarks &amp; Notes
                      </span>
                      <p className="text-xs font-medium text-amber-900 italic leading-relaxed">
                        &ldquo;{String(remarks)}&rdquo;
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {!notification.isRead && onMarkRead && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onMarkRead(notification.id);
                  onClose();
                }}
                className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
              >
                <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                Mark as Read
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs font-semibold flex-1 sm:flex-none border-slate-300"
            >
              Close
            </Button>
            <Button
              size="sm"
              onClick={handleActionClick}
              className="text-xs font-bold flex-1 sm:flex-none bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 shadow-sm"
            >
              <span>Go to Relevant Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
