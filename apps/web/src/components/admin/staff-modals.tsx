'use client';

import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  KeyRound,
  Mail,
  Copy,
  Check,
  RefreshCw,
  Eye,
  EyeOff,
  Loader2,
  ShieldAlert,
  Send,
  ExternalLink,
  Sliders,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  UserRole,
  type EmailDispatchStatus,
  type StaffMemberSummary,
} from '@certischolar/shared';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { staffService } from '../../services/staff.service';
import { authService } from '../../services/auth.service';
import {
  formatRoleDisplayName,
  generateBrowserStrongPassword,
  scorePasswordStrength,
} from '../../lib/password-generator';

export interface CredentialsReadyPayload {
  mode: 'created' | 'reset';
  name: string;
  email: string;
  role: string;
  department?: string;
  temporaryPassword: string;
  setupLink?: string;
  emailDispatch: EmailDispatchStatus;
}

export interface InviteReadyPayload {
  code: string;
  role: string;
  department: string;
  recipientName?: string;
  email?: string;
  link: string;
  emailDeliveryStatus?: string;
}

const DEFAULT_DEPARTMENTS: Record<string, string> = {
  [UserRole.VERIFICATION_OFFICER]: 'CBSE Examination Records Verification Cell',
  [UserRole.SCHOLARSHIP_OFFICER]: 'State Higher Education Scholarship Board',
  [UserRole.ADMIN]: 'CertiScholar Platform Governance',
};

const ROLE_SUMMARIES: Record<string, string> = {
  [UserRole.VERIFICATION_OFFICER]:
    'Grants access to Document Review Desk (M5), exception verification queues, audit explorer, and operational reports.',
  [UserRole.SCHOLARSHIP_OFFICER]:
    'Grants access to Scholarship Awards Desk (M8–M9), eligibility triage board, candidate records, and reports.',
  [UserRole.ADMIN]:
    'Grants full platform oversight including staff provisioning, rule configuration, adapters, audit logs, and telemetry.',
};

function EmailStatusBanner({ dispatch }: { dispatch: EmailDispatchStatus }) {
  if (dispatch.delivered) {
    return (
      <div className="p-3 rounded-lg bg-seal-50 border border-seal-200 text-seal-700 text-xs flex items-start gap-2">
        <Send className="w-4 h-4 shrink-0 mt-0.5 text-seal-600" />
        <div>
          <div className="font-semibold">Onboarding email sent automatically</div>
          <p className="text-[11.5px] text-seal-700/90 mt-0.5">
            Delivered via {dispatch.provider === 'google_relay' ? 'Google Mail Relay' : dispatch.provider}. You can still copy backup credentials below.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
      <Mail className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
      <div>
        <div className="font-semibold">
          {dispatch.reason === 'SKIPPED_BY_ADMIN'
            ? 'Manual credential delivery selected'
            : 'Automatic email delivery not completed'}
        </div>
        <p className="text-[11.5px] text-amber-800/90 mt-0.5">
          Share the temporary password or one-click setup link securely using the copy buttons below.
          {dispatch.reason && dispatch.reason !== 'SKIPPED_BY_ADMIN' ? ` (${dispatch.reason})` : ''}
        </p>
      </div>
    </div>
  );
}

export function ProvisionOfficerModal({
  open,
  onOpenChange,
  onProvisioned,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onProvisioned: (result: CredentialsReadyPayload) => void;
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<
    UserRole.VERIFICATION_OFFICER | UserRole.SCHOLARSHIP_OFFICER | UserRole.ADMIN
  >(UserRole.VERIFICATION_OFFICER);
  const [department, setDepartment] = useState(
    DEFAULT_DEPARTMENTS[UserRole.VERIFICATION_OFFICER]!
  );
  const [deptTouched, setDeptTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [requirePasswordChange, setRequirePasswordChange] = useState(true);
  const [sendOnboardingEmail, setSendOnboardingEmail] = useState(true);
  const [copiedPw, setCopiedPw] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setFirstName('');
      setLastName('');
      setEmail('');
      setRole(UserRole.VERIFICATION_OFFICER);
      setDepartment(DEFAULT_DEPARTMENTS[UserRole.VERIFICATION_OFFICER]!);
      setDeptTouched(false);
      setPassword(generateBrowserStrongPassword(20));
      setShowPassword(true);
      setRequirePasswordChange(true);
      setSendOnboardingEmail(true);
      setCopiedPw(false);
    }
  }, [open]);

  const strength = scorePasswordStrength(password);

  const handleRoleChange = (nextRole: string) => {
    const typed = nextRole as
      | UserRole.VERIFICATION_OFFICER
      | UserRole.SCHOLARSHIP_OFFICER
      | UserRole.ADMIN;
    setRole(typed);
    if (!deptTouched) {
      setDepartment(DEFAULT_DEPARTMENTS[typed] || 'CertiScholar Institutional Unit');
    }
  };

  const handleCopyPassword = () => {
    navigator.clipboard.writeText(password);
    setCopiedPw(true);
    toast.success('Temporary password copied');
    setTimeout(() => setCopiedPw(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !department.trim()) {
      toast.error('Please fill all required officer fields.');
      return;
    }
    if (password.trim().length < 10) {
      toast.error('Temporary password must be at least 10 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await staffService.provisionStaff({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        role,
        department: department.trim(),
        password: password.trim(),
        autoGeneratePassword: false,
        requirePasswordChange,
        sendOnboardingEmail,
      });

      toast.success(`${formatRoleDisplayName(res.user.role)} account created`);
      onOpenChange(false);
      onProvisioned({
        mode: 'created',
        name: `${res.user.firstName} ${res.user.lastName}`.trim(),
        email: res.user.email,
        role: res.user.role,
        department: res.user.department,
        temporaryPassword: res.temporaryPassword,
        setupLink: res.onboardingSetupLink,
        emailDispatch: res.emailDispatch,
      });
    } catch (err: any) {
      toast.error('Failed to provision staff account', {
        description: err?.message || 'Check details and try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full max-w-lg max-h-[92vh] overflow-y-auto overflow-x-hidden p-5 sm:p-6">
        <DialogHeader className="min-w-0">
          <DialogTitle className="text-base font-semibold text-ink-900 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-lens-600" />
            <span>Create Officer Account</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Directly provision an institutional account with a cryptographically random temporary password.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="min-w-0 w-full space-y-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="staff-first-name" className="text-xs font-medium text-ink-900">
                First Name *
              </Label>
              <Input
                id="staff-first-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Vikram"
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staff-last-name" className="text-xs font-medium text-ink-900">
                Last Name *
              </Label>
              <Input
                id="staff-last-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Mehta"
                required
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staff-email" className="text-xs font-medium text-ink-900">
              Institutional Email *
            </Label>
            <Input
              id="staff-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@institution.edu"
              required
              className="h-9 text-xs font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-ink-900">Assigned Role *</Label>
            <Select value={role} onValueChange={handleRoleChange}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UserRole.VERIFICATION_OFFICER}>
                  Verification Officer (Document Review · M5)
                </SelectItem>
                <SelectItem value={UserRole.SCHOLARSHIP_OFFICER}>
                  Scholarship Officer (Awards Desk · M8–M9)
                </SelectItem>
                <SelectItem value={UserRole.ADMIN}>
                  System Administrator (Full Governance)
                </SelectItem>
              </SelectContent>
            </Select>
            <div
              className={`p-2.5 rounded-md border text-[11.5px] leading-relaxed ${
                role === UserRole.ADMIN
                  ? 'bg-amber-50 border-amber-200 text-amber-900 flex items-start gap-2'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              {role === UserRole.ADMIN && (
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{ROLE_SUMMARIES[role]}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staff-department" className="text-xs font-medium text-ink-900">
              Department / Authority Board *
            </Label>
            <Input
              id="staff-department"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setDeptTouched(true);
              }}
              placeholder="e.g. CBSE Verification Cell"
              required
              className="h-9 text-xs"
            />
          </div>

          {/* CSPRNG Auto-Generated Temporary Password */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="staff-temp-password" className="text-xs font-semibold text-ink-900">
                Auto-Generated Temporary Password
              </Label>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPassword(generateBrowserStrongPassword(20))}
                  className="h-6 px-2 text-[11px] text-slate-600 hover:text-ink-900 gap-1"
                  title="Regenerate Password"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Regenerate</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyPassword}
                  className="h-6 px-2 text-[11px] text-slate-600 hover:text-ink-900 gap-1"
                  title="Copy Password"
                >
                  {copiedPw ? <Check className="w-3 h-3 text-seal-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedPw ? 'Copied' : 'Copy'}</span>
                </Button>
              </div>
            </div>

            <div className="relative">
              <Input
                id="staff-temp-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={10}
                className="h-9 pr-9 font-mono text-xs bg-white border-slate-300"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink-900"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex gap-1.5" aria-label="Password strength">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className={`h-1 flex-1 rounded-full ${
                    i <= strength ? 'bg-lens-600' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Generated locally via Web Crypto CSPRNG and stored hashed with bcrypt on submission.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <label className="flex items-start gap-2.5 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={requirePasswordChange}
                onChange={(e) => setRequirePasswordChange(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-lens-600 focus:ring-lens-600"
              />
              <span>Require officer to set a permanent password on first sign-in (Recommended)</span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={sendOnboardingEmail}
                onChange={(e) => setSendOnboardingEmail(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-lens-600 focus:ring-lens-600"
              />
              <span>Send branded welcome &amp; password setup email automatically</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-9 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9 text-xs bg-lens-600 hover:bg-lens-700 text-white font-medium gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Provisioning...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Officer Account</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CredentialsDispatchModal({
  payload,
  onClose,
}: {
  payload: CredentialsReadyPayload | null;
  onClose: () => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (value: string, key: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    toast.success(`${label} copied`);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  if (!payload) return null;

  const signInUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/login` : '/login';
  const roleLabel = formatRoleDisplayName(payload.role);
  const fullOnboardingMessage = [
    `Hello ${payload.name},`,
    '',
    `Your CertiScholar ${roleLabel} account${payload.department ? ` (${payload.department})` : ''} is ready.`,
    '',
    `Sign In URL: ${signInUrl}`,
    `Email: ${payload.email}`,
    `Temporary Password: ${payload.temporaryPassword}`,
    ...(payload.setupLink ? [`One-Click Password Setup Link (valid 72h): ${payload.setupLink}`] : []),
    '',
    'For security, please set your permanent password immediately on first login.',
  ].join('\n');

  const mailtoHref = `mailto:${encodeURIComponent(payload.email)}?subject=${encodeURIComponent(
    `CertiScholar ${roleLabel} Access Credentials`
  )}&body=${encodeURIComponent(fullOnboardingMessage)}`;

  return (
    <Dialog open={Boolean(payload)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full max-w-lg max-h-[92vh] overflow-y-auto overflow-x-hidden p-5 sm:p-6">
        <DialogHeader className="min-w-0">
          <div className="w-9 h-9 rounded-full bg-seal-50 border border-seal-200 text-seal-700 flex items-center justify-center mb-1">
            <Check className="w-4 h-4" />
          </div>
          <DialogTitle className="text-base font-semibold text-ink-900">
            {payload.mode === 'created'
              ? 'Officer Account Provisioned'
              : 'Temporary Credentials Issued'}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Save or share these credentials now. The temporary password is only displayed once and is never retrievable again.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 w-full space-y-3.5 mt-2 text-xs">
          <EmailStatusBanner dispatch={payload.emailDispatch} />

          <div className="min-w-0 w-full p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <span className="text-slate-500 font-medium">Account</span>
              <span className="font-semibold text-ink-900 text-right break-words">
                {payload.name} · {roleLabel}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-slate-500">Sign-In Email</div>
                <div className="font-mono font-semibold text-ink-900 break-all">{payload.email}</div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyText(payload.email, 'email', 'Email')}
                className="h-7 px-2.5 text-[11px] gap-1 shrink-0"
              >
                {copiedKey === 'email' ? <Check className="w-3 h-3 text-seal-600" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </Button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-slate-500">One-Time Temporary Password</div>
                <div className="font-mono font-bold text-ink-900 break-all">
                  {payload.temporaryPassword}
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyText(payload.temporaryPassword, 'pw', 'Temporary password')}
                className="h-7 px-2.5 text-[11px] gap-1 shrink-0"
              >
                {copiedKey === 'pw' ? <Check className="w-3 h-3 text-seal-600" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </Button>
            </div>

            {payload.setupLink && (
              <div className="flex items-start justify-between gap-2 pt-2 border-t border-slate-200/80 min-w-0">
                <div className="min-w-0 flex-1 overflow-hidden">
                  <div className="text-[11px] text-slate-500">One-Click Password Setup Link (72h)</div>
                  <div className="font-mono text-[11px] leading-snug text-slate-600 break-all mt-0.5">
                    {payload.setupLink}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText(payload.setupLink!, 'setup', 'Setup link')}
                  className="h-7 px-2.5 text-[11px] gap-1 shrink-0"
                >
                  {copiedKey === 'setup' ? <Check className="w-3 h-3 text-seal-600" /> : <Copy className="w-3 h-3" />}
                  <span>Copy</span>
                </Button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyText(fullOnboardingMessage, 'msg', 'Onboarding message')}
                className="h-8 text-xs gap-1.5"
              >
                {copiedKey === 'msg' ? <Check className="w-3.5 h-3.5 text-seal-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy Full Message</span>
              </Button>
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-ink-900"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mail App</span>
              </a>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={onClose}
              className="h-8 px-4 text-xs bg-ink-900 hover:bg-ink-800 text-white"
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function IssueInviteModal({
  open,
  onOpenChange,
  onIssued,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIssued: (payload: InviteReadyPayload) => void;
}) {
  const [role, setRole] = useState<UserRole.VERIFICATION_OFFICER | UserRole.SCHOLARSHIP_OFFICER>(
    UserRole.VERIFICATION_OFFICER
  );
  const [recipientName, setRecipientName] = useState('');
  const [email, setEmail] = useState('');
  const [allowUnbound, setAllowUnbound] = useState(false);
  const [department, setDepartment] = useState(
    DEFAULT_DEPARTMENTS[UserRole.VERIFICATION_OFFICER]!
  );
  const [expiresInDays, setExpiresInDays] = useState('7');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setRole(UserRole.VERIFICATION_OFFICER);
      setRecipientName('');
      setEmail('');
      setAllowUnbound(false);
      setDepartment(DEFAULT_DEPARTMENTS[UserRole.VERIFICATION_OFFICER]!);
      setExpiresInDays('7');
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!department.trim()) {
      toast.error('Department is required');
      return;
    }
    if (!allowUnbound && !email.trim()) {
      toast.error('Recipient institutional email is required for single-use staff invites');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.createInvitation({
        role,
        department: department.trim(),
        recipientName: recipientName.trim() || undefined,
        email: allowUnbound ? undefined : email.trim().toLowerCase(),
        expiresInDays: Number(expiresInDays) || 7,
      });

      const onboardingLink = `${window.location.origin}/register?invite=${res.code}`;
      toast.success('Institutional invitation issued');
      onOpenChange(false);
      onIssued({
        code: res.code,
        role: res.role,
        department: res.department,
        recipientName: res.recipientName,
        email: res.email,
        link: onboardingLink,
        emailDeliveryStatus: res.emailDeliveryStatus,
      });
    } catch (err: any) {
      toast.error('Failed to issue invitation', {
        description: err?.message || 'Server error occurred.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full max-w-md max-h-[92vh] overflow-y-auto overflow-x-hidden p-5 sm:p-6">
        <DialogHeader className="min-w-0">
          <DialogTitle className="text-base font-semibold text-ink-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-lens-600" />
            <span>Issue Staff Invitation Link</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Send a single-use onboarding link so an officer sets up their own password securely.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="min-w-0 w-full space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-ink-900">Staff Role *</Label>
            <Select
              value={role}
              onValueChange={(val) => {
                const typed = val as UserRole.VERIFICATION_OFFICER | UserRole.SCHOLARSHIP_OFFICER;
                setRole(typed);
                setDepartment(DEFAULT_DEPARTMENTS[typed]!);
              }}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UserRole.VERIFICATION_OFFICER}>
                  Verification Officer (Document Review · M5)
                </SelectItem>
                <SelectItem value={UserRole.SCHOLARSHIP_OFFICER}>
                  Scholarship Officer (Awards Desk · M8–M9)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-recipient-name" className="text-xs font-medium text-ink-900">
              Recipient Full Name (Optional, pre-fills form)
            </Label>
            <Input
              id="invite-recipient-name"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Kavita Rao"
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-email" className="text-xs font-medium text-ink-900">
              Recipient Institutional Email {!allowUnbound ? '*' : '(Disabled)'}
            </Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              disabled={allowUnbound}
              required={!allowUnbound}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@institution.edu"
              className="h-9 text-xs font-mono disabled:opacity-50"
            />
            <label className="flex items-center gap-2 text-[11px] text-slate-500 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={allowUnbound}
                onChange={(e) => setAllowUnbound(e.target.checked)}
                className="rounded border-slate-300 text-lens-600 focus:ring-lens-600"
              />
              <span>Create unbound shareable link instead (does not restrict email or auto-email)</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-dept" className="text-xs font-medium text-ink-900">
              Institutional Department / Authority *
            </Label>
            <Input
              id="invite-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              required
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-ink-900">Validity Duration</Label>
            <Select value={expiresInDays} onValueChange={setExpiresInDays}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">3 Days</SelectItem>
                <SelectItem value="7">7 Days (Standard)</SelectItem>
                <SelectItem value="14">14 Days</SelectItem>
                <SelectItem value="30">30 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-9 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9 text-xs bg-ink-900 hover:bg-ink-800 text-white font-medium gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Issuing...</span>
                </>
              ) : (
                <span>Generate Invite Link</span>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InviteDispatchModal({
  invite,
  onClose,
}: {
  invite: InviteReadyPayload | null;
  onClose: () => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!invite) return null;

  const copyText = (value: string, key: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    toast.success(`${label} copied`);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const roleLabel = formatRoleDisplayName(invite.role);
  const message = [
    `Hello${invite.recipientName ? ` ${invite.recipientName}` : ''},`,
    '',
    `You have been invited to join CertiScholar as a ${roleLabel} (${invite.department}).`,
    `Activation Link: ${invite.link}`,
    `Invitation Code: ${invite.code}`,
  ].join('\n');

  const mailtoHref = `mailto:${encodeURIComponent(invite.email || '')}?subject=${encodeURIComponent(
    `CertiScholar Invitation: ${roleLabel}`
  )}&body=${encodeURIComponent(message)}`;

  return (
    <Dialog open={Boolean(invite)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full max-w-lg max-h-[92vh] overflow-y-auto overflow-x-hidden p-5 sm:p-6">
        <DialogHeader className="min-w-0">
          <div className="w-9 h-9 rounded-full bg-seal-50 border border-seal-200 text-seal-700 flex items-center justify-center mb-1">
            <Check className="w-4 h-4" />
          </div>
          <DialogTitle className="text-base font-semibold text-ink-900">
            Institutional Invitation Ready
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Single-use invitation token registered for {roleLabel} ({invite.department}).
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 w-full space-y-3.5 mt-2 text-xs">
          {invite.emailDeliveryStatus === 'sent' ? (
            <div className="p-3 rounded-lg bg-seal-50 border border-seal-200 text-seal-700 flex items-center gap-2 min-w-0">
              <Send className="w-4 h-4 shrink-0" />
              <span className="min-w-0 break-words">
                Invitation email dispatched automatically to <strong className="font-mono break-all">{invite.email}</strong>.
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 flex items-center gap-2 min-w-0">
              <Mail className="w-4 h-4 shrink-0 text-slate-400" />
              <span>Copy the activation link or code below to share with the officer.</span>
            </div>
          )}

          <div className="min-w-0 w-full p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5 overflow-hidden">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-slate-500">Invitation Code</div>
                <div className="font-mono text-sm font-bold text-ink-900 break-all">{invite.code}</div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyText(invite.code, 'code', 'Invite code')}
                className="h-7 px-2.5 text-[11px] gap-1 shrink-0"
              >
                {copiedKey === 'code' ? <Check className="w-3 h-3 text-seal-600" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </Button>
            </div>

            <div className="flex items-start justify-between gap-2 pt-2 border-t border-slate-200 min-w-0">
              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="text-[11px] text-slate-500">Direct Activation Link</div>
                <div className="font-mono text-[11px] leading-snug text-slate-600 break-all mt-0.5">{invite.link}</div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyText(invite.link, 'link', 'Activation link')}
                className="h-7 px-2.5 text-[11px] gap-1 shrink-0"
              >
                {copiedKey === 'link' ? <Check className="w-3 h-3 text-seal-600" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyText(message, 'msg', 'Invitation message')}
                className="h-8 text-xs gap-1.5"
              >
                {copiedKey === 'msg' ? <Check className="w-3.5 h-3.5 text-seal-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy Invite Message</span>
              </Button>
              {invite.email && (
                <a
                  href={mailtoHref}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-ink-900"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Mail App</span>
                </a>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              onClick={onClose}
              className="h-8 px-4 text-xs bg-ink-900 hover:bg-ink-800 text-white"
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function EditStaffRoleModal({
  member,
  onClose,
  onSaved,
}: {
  member: StaffMemberSummary | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [role, setRole] = useState<
    UserRole.VERIFICATION_OFFICER | UserRole.SCHOLARSHIP_OFFICER | UserRole.ADMIN
  >(UserRole.VERIFICATION_OFFICER);
  const [department, setDepartment] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (member) {
      setRole(
        member.role as
          | UserRole.VERIFICATION_OFFICER
          | UserRole.SCHOLARSHIP_OFFICER
          | UserRole.ADMIN
      );
      setDepartment(member.department || '');
    }
  }, [member]);

  if (!member) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await staffService.updateRole(member.id, {
        role,
        department: department.trim() || undefined,
      });
      toast.success(`Updated role for ${member.firstName} ${member.lastName}`);
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error('Unable to update role', {
        description: err?.message || 'Try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(member)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full max-w-md max-h-[92vh] overflow-y-auto overflow-x-hidden p-5 sm:p-6">
        <DialogHeader className="min-w-0">
          <DialogTitle className="text-base font-semibold text-ink-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-lens-600" />
            <span>Update Staff Role &amp; Department</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 break-words">
            Modify permissions for <strong className="text-ink-900">{member.firstName} {member.lastName}</strong> ({member.email}).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="min-w-0 w-full space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-ink-900">Institutional Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as typeof role)}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UserRole.VERIFICATION_OFFICER}>Verification Officer</SelectItem>
                <SelectItem value={UserRole.SCHOLARSHIP_OFFICER}>Scholarship Officer</SelectItem>
                <SelectItem value={UserRole.ADMIN}>System Administrator</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-staff-dept" className="text-xs font-medium text-ink-900">
              Department / Board
            </Label>
            <Input
              id="edit-staff-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. CBSE Examination Verification Cell"
              className="h-9 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="h-9 text-xs bg-lens-600 hover:bg-lens-700 text-white"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
