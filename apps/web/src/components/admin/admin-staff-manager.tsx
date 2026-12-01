'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Link2,
  RefreshCw,
  Search,
  Users,
  ShieldCheck,
  Award,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Ban,
  CheckCircle2,
  Copy,
  Check,
  Trash2,
  Mail,
  Clock,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  UserRole,
  type StaffDirectorySummary,
  type StaffMemberSummary,
} from '@certischolar/shared';
import { useAuth } from '../../hooks/use-auth';
import { staffService } from '../../services/staff.service';
import { authService } from '../../services/auth.service';
import { formatRoleDisplayName } from '../../lib/password-generator';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Skeleton } from '../ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  CredentialsDispatchModal,
  EditStaffRoleModal,
  InviteDispatchModal,
  IssueInviteModal,
  ProvisionOfficerModal,
  type CredentialsReadyPayload,
  type InviteReadyPayload,
} from './staff-modals';

interface InvitationRecord {
  _id?: string;
  id?: string;
  code: string;
  role: string;
  recipientName?: string;
  email?: string;
  department: string;
  isUsed?: boolean;
  useCount?: number;
  maxUses?: number;
  expiresAt: string;
  createdAt: string;
  emailDeliveryStatus?: 'sent' | 'failed' | 'not_configured' | 'skipped' | string;
}

type ManagerTab = 'directory' | 'invitations';

function getRoleBadgeClasses(role: string): string {
  switch (role) {
    case UserRole.VERIFICATION_OFFICER:
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case UserRole.SCHOLARSHIP_OFFICER:
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case UserRole.ADMIN:
      return 'bg-slate-900 text-white border-slate-900';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function getStatusBadge(member: StaffMemberSummary) {
  if (!member.isActive) {
    return (
      <Badge className="bg-crimson-50 text-crimson-700 border border-crimson-200 hover:bg-crimson-50 font-medium text-[11px]">
        Suspended
      </Badge>
    );
  }
  if (member.mustChangePassword) {
    return (
      <Badge className="bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-50 font-medium text-[11px]">
        Password Rotation Pending
      </Badge>
    );
  }
  return (
    <Badge className="bg-seal-50 text-seal-700 border border-seal-200 hover:bg-seal-50 font-medium text-[11px]">
      Active
    </Badge>
  );
}

function formatDateShort(dateValue?: string): string {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(firstName: string, lastName: string): string {
  const f = firstName?.trim()?.charAt(0) || '';
  const l = lastName?.trim()?.charAt(0) || '';
  return (f + l).toUpperCase() || 'CS';
}

export function AdminStaffManager({ embedded = false }: { embedded?: boolean }) {
  const { user: currentUser } = useAuth();

  const [activeTab, setActiveTab] = useState<ManagerTab>('directory');
  const [staff, setStaff] = useState<StaffMemberSummary[]>([]);
  const [summary, setSummary] = useState<StaffDirectorySummary | null>(null);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 25, totalPages: 1 });
  const [invitations, setInvitations] = useState<InvitationRecord[]>([]);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  // Loading states
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [loadingInvites, setLoadingInvites] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modals
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [credentialsPayload, setCredentialsPayload] = useState<CredentialsReadyPayload | null>(null);
  const [inviteReadyPayload, setInviteReadyPayload] = useState<InviteReadyPayload | null>(null);
  const [editingMember, setEditingMember] = useState<StaffMemberSummary | null>(null);

  // Confirmation dialogs
  const [resetTarget, setResetTarget] = useState<StaffMemberSummary | null>(null);
  const [resetRequireChange, setResetRequireChange] = useState(true);
  const [resetSendEmail, setResetSendEmail] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const [statusTarget, setStatusTarget] = useState<StaffMemberSummary | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<InvitationRecord | null>(null);
  const [revokeSubmitting, setRevokeSubmitting] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    try {
      const res = await staffService.listDirectory({
        search: debouncedSearch || undefined,
        role: roleFilter,
        status: statusFilter,
        page,
        limit: 25,
      });
      setStaff(res.staff);
      setSummary(res.summary);
      setPagination(res.pagination);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load institutional staff directory.');
    } finally {
      setLoadingDirectory(false);
    }
  }, [debouncedSearch, roleFilter, statusFilter, page]);

  const loadInvitations = useCallback(async () => {
    setLoadingInvites(true);
    try {
      const res = await authService.listInvitations();
      setInvitations(Array.isArray(res) ? res : []);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load staff invitations.');
    } finally {
      setLoadingInvites(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadDirectory(), loadInvitations()]);
      toast.success('Staff directory synchronized');
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyText = async (value: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      toast.error('Clipboard copy unavailable.');
    }
  };

  const handleConfirmResetCredentials = async () => {
    if (!resetTarget) return;
    setResetSubmitting(true);
    try {
      const res = await staffService.resetCredentials(resetTarget.id, {
        requirePasswordChange: resetRequireChange,
        sendResetEmail: resetSendEmail,
      });
      const payload: CredentialsReadyPayload = {
        mode: 'reset',
        name: `${resetTarget.firstName} ${resetTarget.lastName}`.trim(),
        email: res.email,
        role: resetTarget.role,
        department: resetTarget.department,
        temporaryPassword: res.temporaryPassword,
        setupLink: res.onboardingSetupLink,
        emailDispatch: res.emailDispatch,
      };
      setResetTarget(null);
      setCredentialsPayload(payload);
      await loadDirectory();
      toast.success('Temporary credentials regenerated');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to regenerate temporary credentials.');
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    const nextIsActive = !statusTarget.isActive;
    setStatusSubmitting(true);
    try {
      await staffService.updateStatus(statusTarget.id, {
        isActive: nextIsActive,
        reason: statusReason.trim() || undefined,
      });
      toast.success(
        nextIsActive
          ? `${statusTarget.firstName} ${statusTarget.lastName} reactivated.`
          : `${statusTarget.firstName} ${statusTarget.lastName} suspended and sessions revoked.`
      );
      setStatusTarget(null);
      setStatusReason('');
      await loadDirectory();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update account status.');
    } finally {
      setStatusSubmitting(false);
    }
  };

  const handleConfirmRevokeInvite = async () => {
    if (!revokeTarget) return;
    const inviteId = revokeTarget._id || revokeTarget.id;
    if (!inviteId) return;
    setRevokeSubmitting(true);
    try {
      await authService.revokeInvitation(inviteId);
      toast.success(`Invitation ${revokeTarget.code} revoked`);
      setRevokeTarget(null);
      await Promise.all([loadInvitations(), loadDirectory()]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to revoke invitation.');
    } finally {
      setRevokeSubmitting(false);
    }
  };

  const activeInviteCount = useMemo(() => {
    if (typeof summary?.activeInvitations === 'number') return summary.activeInvitations;
    const now = Date.now();
    return invitations.filter(
      (inv) =>
        !inv.isUsed &&
        (inv.useCount ?? 0) < (inv.maxUses ?? 1) &&
        new Date(inv.expiresAt).getTime() > now
    ).length;
  }, [invitations, summary]);

  const pendingSetupPlusInvites =
    (summary?.pendingPasswordChange ?? 0) + activeInviteCount;

  return (
    <div className={embedded ? 'space-y-5' : 'space-y-6'}>
      {/* Header Bar */}
      <div
        className={
          embedded
            ? 'flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4'
            : 'flex flex-col md:flex-row md:items-center justify-between gap-4'
        }
      >
        <div>
          <h2 className={embedded ? 'text-base font-semibold text-ink-900' : 'text-2xl font-bold tracking-tight text-ink-900'}>
            {embedded ? 'Institutional team and access' : 'Staff & Officer Governance'}
          </h2>
          <p className={embedded ? 'text-xs text-slate-500 mt-0.5' : 'text-sm text-slate-500 mt-1'}>
            Provision Verification &amp; Scholarship Officers, issue single-use onboarding links, and manage credential lifecycles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleRefreshAll()}
            disabled={refreshing}
            className="h-9 gap-1.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setInviteOpen(true)}
            className="h-9 gap-1.5 text-xs border-slate-300"
          >
            <Link2 className="w-3.5 h-3.5 text-amber-600" />
            <span>Issue Invite Link</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setProvisionOpen(true)}
            className="h-9 gap-1.5 text-xs bg-lens-600 hover:bg-lens-700 text-white shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Officer Account</span>
          </Button>
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Staff</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-ink-900 tabular-nums">
            {summary ? summary.totalStaff : loadingDirectory ? '—' : 0}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary ? `${summary.activeStaff} active · ${summary.suspendedStaff} suspended` : 'Loading overview'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Verification Officers</span>
            <ShieldCheck className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-ink-900 tabular-nums">
            {summary ? summary.verificationOfficers : loadingDirectory ? '—' : 0}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Review &amp; authenticity desk</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Scholarship Officers</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-ink-900 tabular-nums">
            {summary ? summary.scholarshipOfficers : loadingDirectory ? '—' : 0}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Eligibility &amp; awards desk</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Pending Setup &amp; Invites</span>
            <KeyRound className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-ink-900 tabular-nums">
            {summary ? pendingSetupPlusInvites : loadingDirectory ? '—' : 0}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary?.pendingPasswordChange ?? 0} password setups · {activeInviteCount} active invites
          </p>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex items-center gap-1" role="tablist" aria-label="Staff governance views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'directory'}
            onClick={() => setActiveTab('directory')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'directory'
                ? 'border-lens-600 text-ink-900'
                : 'border-transparent text-slate-500 hover:text-ink-900'
            }`}
          >
            Staff Directory
            <span className="ml-2 px-1.5 py-0.5 text-[11px] font-mono rounded bg-slate-100 text-slate-700">
              {pagination.total}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'invitations'}
            onClick={() => setActiveTab('invitations')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'invitations'
                ? 'border-lens-600 text-ink-900'
                : 'border-transparent text-slate-500 hover:text-ink-900'
            }`}
          >
            Invitations
            <span className="ml-2 px-1.5 py-0.5 text-[11px] font-mono rounded bg-amber-50 text-amber-800 border border-amber-200">
              {activeInviteCount} active
            </span>
          </button>
        </div>
      </div>

      {/* Directory Tab */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by officer name, email, or department..."
                className="pl-9 h-10 bg-white"
                aria-label="Search staff directory"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
              <Select
                value={roleFilter}
                onValueChange={(val) => {
                  setRoleFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[190px] h-10 bg-white" aria-label="Filter by role">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value={UserRole.VERIFICATION_OFFICER}>Verification Officer</SelectItem>
                  <SelectItem value={UserRole.SCHOLARSHIP_OFFICER}>Scholarship Officer</SelectItem>
                  <SelectItem value={UserRole.ADMIN}>Administrator</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[185px] h-10 bg-white" aria-label="Filter by status">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active Only</SelectItem>
                  <SelectItem value="suspended">Suspended Only</SelectItem>
                  <SelectItem value="pending_password">Pending Password</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Desktop Directory Table */}
          <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            {loadingDirectory ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((row) => (
                  <Skeleton key={row} className="h-14 w-full rounded-lg" />
                ))}
              </div>
            ) : staff.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Users className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-semibold text-ink-900">No matching staff members found</div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Adjust your search or filters, or provision a new officer account directly.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Staff Member</th>
                      <th className="py-3 px-4">Role &amp; Department</th>
                      <th className="py-3 px-4">Account Status</th>
                      <th className="py-3 px-4">Activity</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {staff.map((member) => {
                      const isSelf = currentUser?.id === member.id;
                      const fullName = `${member.firstName} ${member.lastName}`.trim();
                      return (
                        <tr
                          key={member.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                                {getInitials(member.firstName, member.lastName)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-ink-900 flex items-center gap-1.5 truncate">
                                  <span className="truncate">{fullName}</span>
                                  {isSelf && (
                                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                      You
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-500 font-mono truncate">
                                  {member.email}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="space-y-1">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium ${getRoleBadgeClasses(
                                  member.role
                                )}`}
                              >
                                {formatRoleDisplayName(member.role)}
                              </span>
                              <div className="text-xs text-slate-500 max-w-[260px] truncate">
                                {member.department || member.institution || 'Unassigned department'}
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            {getStatusBadge(member)}
                          </td>

                          <td className="py-3.5 px-4 text-xs text-slate-500 space-y-0.5">
                            <div>
                              Last login:{' '}
                              <span className="text-ink-900 font-medium">
                                {member.lastLogin ? formatDateShort(member.lastLogin) : 'Never signed in'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Added {formatDateShort(member.createdAt)}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-slate-600 hover:text-ink-900"
                                  aria-label={`Manage ${fullName}`}
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-52">
                                <DropdownMenuItem onClick={() => setEditingMember(member)}>
                                  <Pencil className="w-3.5 h-3.5 mr-2 text-slate-500" />
                                  Edit Role / Dept
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setResetRequireChange(true);
                                    setResetSendEmail(false);
                                    setResetTarget(member);
                                  }}
                                >
                                  <KeyRound className="w-3.5 h-3.5 mr-2 text-amber-600" />
                                  Reset Temporary Password
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  disabled={isSelf}
                                  onClick={() => {
                                    setStatusReason('');
                                    setStatusTarget(member);
                                  }}
                                  className={
                                    member.isActive
                                      ? 'text-crimson-700 focus:text-crimson-700 focus:bg-crimson-50'
                                      : 'text-seal-700 focus:text-seal-700 focus:bg-seal-50'
                                  }
                                >
                                  {member.isActive ? (
                                    <>
                                      <Ban className="w-3.5 h-3.5 mr-2" />
                                      Suspend Account
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5 mr-2" />
                                      Reactivate Account
                                    </>
                                  )}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Mobile Card Layout */}
          <div className="md:hidden space-y-3">
            {loadingDirectory ? (
              [1, 2].map((i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)
            ) : staff.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No matching staff members found.
              </div>
            ) : (
              staff.map((member) => {
                const isSelf = currentUser?.id === member.id;
                const fullName = `${member.firstName} ${member.lastName}`.trim();
                return (
                  <div
                    key={member.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                          {getInitials(member.firstName, member.lastName)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-ink-900 truncate">
                            {fullName} {isSelf ? '(You)' : ''}
                          </div>
                          <div className="text-xs font-mono text-slate-500 truncate">
                            {member.email}
                          </div>
                        </div>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 w-8 p-0 shrink-0"
                            aria-label={`Manage ${fullName}`}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuItem onClick={() => setEditingMember(member)}>
                            <Pencil className="w-3.5 h-3.5 mr-2 text-slate-500" />
                            Edit Role / Dept
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setResetRequireChange(true);
                              setResetSendEmail(false);
                              setResetTarget(member);
                            }}
                          >
                            <KeyRound className="w-3.5 h-3.5 mr-2 text-amber-600" />
                            Reset Temporary Password
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            disabled={isSelf}
                            onClick={() => {
                              setStatusReason('');
                              setStatusTarget(member);
                            }}
                            className={member.isActive ? 'text-crimson-700' : 'text-seal-700'}
                          >
                            {member.isActive ? (
                              <>
                                <Ban className="w-3.5 h-3.5 mr-2" />
                                Suspend Account
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 mr-2" />
                                Reactivate Account
                              </>
                            )}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium ${getRoleBadgeClasses(
                          member.role
                        )}`}
                      >
                        {formatRoleDisplayName(member.role)}
                      </span>
                      {getStatusBadge(member)}
                    </div>

                    <div className="text-xs text-slate-500 pt-1 border-t border-slate-100 flex flex-wrap justify-between gap-2">
                      <span className="truncate max-w-full">
                        {member.department || member.institution || 'Unassigned department'}
                      </span>
                      <span className="text-[11px]">
                        Login: {member.lastLogin ? formatDateShort(member.lastLogin) : 'Never'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} staff accounts)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="h-8 px-2.5"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Invitations Tab */}
      {activeTab === 'invitations' && (
        <div className="space-y-3">
          {loadingInvites ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full rounded-xl" />
              ))}
            </div>
          ) : invitations.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
              <Link2 className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-ink-900">No active or historical invitations</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Issue a single-use institutional onboarding link so an officer can self-activate with their credentials.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => setInviteOpen(true)}
                className="bg-lens-600 hover:bg-lens-700 text-white"
              >
                <Link2 className="w-3.5 h-3.5 mr-1.5" />
                Issue Invite Link
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {invitations.map((inv) => {
                const invId = inv._id || inv.id || inv.code;
                const isExpired = new Date(inv.expiresAt).getTime() <= Date.now();
                const isExhausted = Boolean(inv.isUsed) || (inv.useCount ?? 0) >= (inv.maxUses ?? 1);
                const isActive = !isExpired && !isExhausted;
                const inviteLink =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/register?invite=${encodeURIComponent(inv.code)}`
                    : `/register?invite=${inv.code}`;

                return (
                  <div
                    key={invId}
                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-ink-900 tracking-wide">
                          {inv.code}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium ${getRoleBadgeClasses(
                            inv.role
                          )}`}
                        >
                          {formatRoleDisplayName(inv.role)}
                        </span>
                        {isExhausted ? (
                          <Badge className="bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-100 text-[11px]">
                            Used
                          </Badge>
                        ) : isExpired ? (
                          <Badge className="bg-crimson-50 text-crimson-700 border border-crimson-200 hover:bg-crimson-50 text-[11px]">
                            Expired
                          </Badge>
                        ) : (
                          <Badge className="bg-seal-50 text-seal-700 border border-seal-200 hover:bg-seal-50 text-[11px]">
                            Active
                          </Badge>
                        )}
                        {inv.email && inv.emailDeliveryStatus === 'sent' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px]">
                            <Mail className="w-3 h-3" /> Email Sent
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium text-ink-900">{inv.department}</span>
                        {(inv.recipientName || inv.email) && (
                          <span className="text-slate-500">
                            Recipient:{' '}
                            <span className="text-ink-900">
                              {inv.recipientName || inv.email}
                              {inv.recipientName && inv.email ? ` (${inv.email})` : ''}
                            </span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Clock className="w-3 h-3" />
                          Expires {formatDateShort(inv.expiresAt)}
                        </span>
                        <span className="text-slate-400">
                          Uses: {inv.useCount ?? 0}/{inv.maxUses ?? 1}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isActive && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void handleCopyText(inviteLink, `link-${invId}`, 'Invite URL')
                            }
                            className="h-8 text-xs gap-1.5"
                          >
                            {copiedId === `link-${invId}` ? (
                              <Check className="w-3.5 h-3.5 text-seal-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Copy Link</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void handleCopyText(inv.code, `code-${invId}`, 'Invite Code')
                            }
                            className="h-8 text-xs gap-1.5 font-mono"
                          >
                            {copiedId === `code-${invId}` ? (
                              <Check className="w-3.5 h-3.5 text-seal-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Copy Code</span>
                          </Button>
                        </>
                      )}

                      {!isExhausted && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setRevokeTarget(inv)}
                          className="h-8 text-xs text-crimson-700 border-crimson-200 hover:bg-crimson-50 gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Revoke</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Provision Officer Modal */}
      <ProvisionOfficerModal
        open={provisionOpen}
        onOpenChange={setProvisionOpen}
        onProvisioned={(payload) => {
          setCredentialsPayload(payload);
          void loadDirectory();
        }}
      />

      {/* One-Time Credentials Dispatch Modal */}
      <CredentialsDispatchModal
        payload={credentialsPayload}
        onClose={() => setCredentialsPayload(null)}
      />

      {/* Issue Invite Modal */}
      <IssueInviteModal
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onIssued={(payload) => {
          setInviteReadyPayload(payload);
          void Promise.all([loadInvitations(), loadDirectory()]);
        }}
      />

      {/* Invite Dispatch Result Modal */}
      <InviteDispatchModal
        invite={inviteReadyPayload}
        onClose={() => setInviteReadyPayload(null)}
      />

      {/* Edit Staff Role & Department Modal */}
      <EditStaffRoleModal
        member={editingMember}
        onClose={() => setEditingMember(null)}
        onSaved={() => {
          void loadDirectory();
        }}
      />

      {/* Confirm Reset Temporary Password Dialog */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && !resetSubmitting && setResetTarget(null)}>
        <DialogContent className="sm:max-w-[460px] bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-ink-900">
              <KeyRound className="w-5 h-5 text-amber-600" />
              <span>Reset Temporary Password</span>
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-xs">
              Generate a fresh cryptographically random temporary password and revoke all existing active sessions for{' '}
              <span className="font-semibold text-ink-900">
                {resetTarget ? `${resetTarget.firstName} ${resetTarget.lastName}` : ''}
              </span>
              .
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1">
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={resetRequireChange}
                onChange={(e) => setResetRequireChange(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-amber-600"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong className="block text-ink-900">Require password change on next login</strong>
                Account will enter the forced password rotation screen upon signing in.
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={resetSendEmail}
                onChange={(e) => setResetSendEmail(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-amber-600"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <strong className="block text-ink-900">Dispatch new credentials via email</strong>
                Automatically email the newly issued credentials to{' '}
                <span className="font-mono">{resetTarget?.email}</span>.
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={resetSubmitting}
              onClick={() => setResetTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={resetSubmitting}
              onClick={() => void handleConfirmResetCredentials()}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {resetSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  Generating...
                </>
              ) : (
                'Regenerate Credentials'
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Suspend / Reactivate Dialog */}
      <Dialog open={Boolean(statusTarget)} onOpenChange={(o) => !o && !statusSubmitting && setStatusTarget(null)}>
        <DialogContent className="sm:max-w-[460px] bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-ink-900">
              {statusTarget?.isActive ? (
                <AlertTriangle className="w-5 h-5 text-crimson-600" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-seal-600" />
              )}
              <span>
                {statusTarget?.isActive ? 'Suspend Staff Account' : 'Reactivate Staff Account'}
              </span>
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-xs">
              {statusTarget?.isActive
                ? `Suspending ${statusTarget.firstName} ${statusTarget.lastName} immediately blocks sign-in and revokes active access sessions.`
                : `Reactivating ${statusTarget?.firstName} ${statusTarget?.lastName} restores sign-in access with their assigned role.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-1">
            <Label htmlFor="status-reason" className="text-xs font-medium text-ink-900">
              Audit Note (Optional)
            </Label>
            <Input
              id="status-reason"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder={
                statusTarget?.isActive
                  ? 'e.g. Temporary leave / role transfer'
                  : 'e.g. Access restored after review'
              }
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={statusSubmitting}
              onClick={() => setStatusTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={statusSubmitting}
              onClick={() => void handleConfirmStatusChange()}
              className={
                statusTarget?.isActive
                  ? 'bg-crimson-600 hover:bg-crimson-700 text-white'
                  : 'bg-seal-600 hover:bg-seal-700 text-white'
              }
            >
              {statusSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  Updating...
                </>
              ) : statusTarget?.isActive ? (
                'Suspend Account'
              ) : (
                'Reactivate Account'
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Revoke Invitation Dialog */}
      <Dialog open={Boolean(revokeTarget)} onOpenChange={(o) => !o && !revokeSubmitting && setRevokeTarget(null)}>
        <DialogContent className="sm:max-w-[430px] bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-ink-900">
              <Trash2 className="w-5 h-5 text-crimson-600" />
              <span>Revoke Institutional Invitation</span>
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-xs">
              Revoking invitation <span className="font-mono font-semibold text-ink-900">{revokeTarget?.code}</span> immediately invalidates its onboarding link.
            </DialogDescription>
          </DialogHeader>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={revokeSubmitting}
              onClick={() => setRevokeTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={revokeSubmitting}
              onClick={() => void handleConfirmRevokeInvite()}
              className="bg-crimson-600 hover:bg-crimson-700 text-white"
            >
              {revokeSubmitting ? 'Revoking...' : 'Revoke Invitation'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
