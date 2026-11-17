'use client';

import React, { useState } from 'react';
import {
  Bell,
  CheckCheck,
  FileText,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  XCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Award,
  ExternalLink,
  Inbox,
  Clock,
  Check,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import {
  useNotifications,
  useUnreadNotificationCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '../../hooks/use-notifications';
import { NotificationDetailModal } from './notification-detail-modal';
import { NotificationType, NotificationPriority, type NotificationItem } from '../../types';

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case NotificationType.DOCUMENT_RECEIVED:
      return <FileText className="h-4 w-4 text-blue-500" />;
    case NotificationType.PROCESSING_COMPLETE:
      return <CheckCircle2 className="h-4 w-4 text-indigo-500" />;
    case NotificationType.REVIEW_REQUIRED:
      return <AlertTriangle className="h-4 w-4 text-amber-500" />;
    case NotificationType.ADDITIONAL_DOCUMENT_NEEDED:
      return <AlertCircle className="h-4 w-4 text-rose-500" />;
    case NotificationType.DOCUMENT_APPROVED:
      return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
    case NotificationType.DOCUMENT_REJECTED:
      return <XCircle className="h-4 w-4 text-red-500" />;
    case NotificationType.DOCUMENT_RETURNED:
      return <RotateCcw className="h-4 w-4 text-amber-600" />;
    case NotificationType.VERIFICATION_OUTCOME:
      return <ShieldCheck className="h-4 w-4 text-blue-600" />;
    case NotificationType.RECOMMENDATION_ISSUED:
      return <Sparkles className="h-4 w-4 text-purple-500" />;
    case NotificationType.AWARD_DECISION:
      return <Award className="h-4 w-4 text-emerald-600" />;
    case NotificationType.SYSTEM_ALERT:
      return <AlertTriangle className="h-4 w-4 text-slate-600" />;
    default:
      return <Bell className="h-4 w-4 text-slate-500" />;
  }
}

function getPriorityBadge(priority: NotificationPriority): React.ReactNode {
  switch (priority) {
    case NotificationPriority.URGENT:
      return (
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
          Urgent
        </span>
      );
    case NotificationPriority.HIGH:
      return (
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
          High
        </span>
      );
    case NotificationPriority.MEDIUM:
    case NotificationPriority.LOW:
    default:
      return null;
  }
}

export function NotificationBell() {
  const [filterUnread, setFilterUnread] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);

  const { data: unreadCountData } = useUnreadNotificationCount();
  const unreadCount = typeof unreadCountData === 'number' ? unreadCountData : 0;

  const { data: notifData, isLoading } = useNotifications({
    unreadOnly: filterUnread,
    limit: 20,
  });

  const markReadMutation = useMarkNotificationRead();
  const markAllMutation = useMarkAllNotificationsRead();

  const handleOpenDetailModal = (item: NotificationItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedNotification(item);
    setIsOpen(false);
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
  };

  const handleMarkSingleRead = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    markReadMutation.mutate(id);
  };

  const handleMarkAll = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await markAllMutation.mutateAsync();
  };

  const notifications = notifData?.notifications ?? [];

  return (
    <>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <button
            className="relative p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500"
            title="Notifications & Alerts"
            aria-label="Open notifications"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white shadow-xs animate-in zoom-in-75 duration-200">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-84 sm:w-96 p-0 shadow-xl border border-slate-200 rounded-2xl overflow-hidden bg-white z-50 animate-in fade-in-50 zoom-in-95 duration-150"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 text-sm">Notifications</span>
              {unreadCount > 0 && (
                <Badge variant="secondary" className="text-xs bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold">
                  {unreadCount} unread
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAll}
                disabled={markAllMutation.isPending}
                className="text-xs h-7 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 px-2 flex items-center gap-1 font-semibold"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark all read</span>
              </Button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex border-b border-slate-200 bg-white text-xs">
            <button
              onClick={() => setFilterUnread(false)}
              className={`flex-1 py-2 font-semibold text-center border-b-2 transition-colors ${
                !filterUnread
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              All Activity
            </button>
            <button
              onClick={() => setFilterUnread(true)}
              className={`flex-1 py-2 font-semibold text-center border-b-2 transition-colors ${
                filterUnread
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Unread Only {unreadCount > 0 && `(${unreadCount})`}
            </button>
          </div>

          {/* Notification List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {isLoading ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                <Clock className="h-5 w-5 animate-spin mx-auto mb-1 text-indigo-500" />
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <Inbox className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-700">All caught up!</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {filterUnread
                    ? 'No unread notifications right now.'
                    : 'You have no notifications yet.'}
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={(e) => handleOpenDetailModal(item, e)}
                  className={`p-3.5 flex gap-3 cursor-pointer transition-colors text-left hover:bg-slate-50 group relative ${
                    !item.isRead ? 'bg-indigo-50/40' : 'bg-white'
                  }`}
                >
                  <div className="shrink-0 mt-0.5 p-2 rounded-xl bg-slate-100 flex items-center justify-center h-8 w-8 group-hover:bg-indigo-50 transition-colors">
                    {getNotificationIcon(item.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <p className={`text-xs truncate ${!item.isRead ? 'text-slate-900 font-bold' : 'text-slate-700 font-semibold'}`}>
                        {item.title}
                      </p>
                      {getPriorityBadge(item.priority)}
                    </div>

                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>

                    <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-100/80 text-[10px]">
                      <span className="text-slate-400 font-medium">{formatTimeAgo(item.createdAt)}</span>

                      <div className="flex items-center gap-1.5">
                        {!item.isRead && (
                          <button
                            type="button"
                            onClick={(e) => handleMarkSingleRead(item.id, e)}
                            title="Mark as read"
                            className="p-1 text-slate-400 hover:text-emerald-600 rounded transition-colors"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleOpenDetailModal(item, e)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded-md transition-colors border border-indigo-200/80 shadow-2xs"
                        >
                          <span>Check Details</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {!item.isRead && (
                    <div className="shrink-0 self-center">
                      <span className="h-2 w-2 rounded-full bg-indigo-600 block shadow-xs" />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-center text-[11px] text-slate-500 font-medium">
            <span>Official EduRev Notifications &amp; Pipeline Dispatch</span>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Notification Detail Dossier Modal */}
      {selectedNotification && (
        <NotificationDetailModal
          notification={selectedNotification}
          isOpen={Boolean(selectedNotification)}
          onClose={() => setSelectedNotification(null)}
          onMarkRead={(id) => markReadMutation.mutate(id)}
        />
      )}
    </>
  );
}
