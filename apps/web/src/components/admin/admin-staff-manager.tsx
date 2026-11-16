'use client';

import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  UserPlus,
  Mail,
  Copy,
  Check,
  Trash2,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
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
import { formatDate } from '../../lib/utils';

export function AdminStaffManager() {
  const [invitations, setInvitations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Form states
  const [role, setRole] = useState<'verification_officer' | 'scholarship_officer'>('verification_officer');
  const [department, setDepartment] = useState('CBSE Examination Records Verification Cell');
  const [email, setEmail] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('7');

  // Generated invitation modal
  const [generatedInvite, setGeneratedInvite] = useState<{
    code: string;
    role: string;
    department: string;
    email?: string;
    link: string;
  } | null>(null);

  const fetchInvitations = async () => {
    setIsLoading(true);
    try {
      const data = await authService.listInvitations();
      setInvitations(data || []);
    } catch (err: any) {
      toast.error('Could not load invitations', {
        description: err.message || 'Please check your admin credentials.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInvitations();
  }, []);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!department.trim()) {
      toast.error('Department is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.createInvitation({
        role,
        department: department.trim(),
        email: email.trim().toLowerCase() || undefined,
        expiresInDays: Number(expiresInDays) || 7,
      });

      toast.success('Invitation Issued Successfully');
      setIsCreateOpen(false);

      const onboardingLink = `${window.location.origin}/register?invite=${res.code}`;
      setGeneratedInvite({
        code: res.code,
        role: res.role,
        department: res.department,
        email: res.email,
        link: onboardingLink,
      });

      // Reset form
      setEmail('');
      fetchInvitations();
    } catch (err: any) {
      toast.error('Failed to create invitation', {
        description: err.message || 'Server error occurred.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevoke = async (id: string, code: string) => {
    if (!confirm(`Are you sure you want to revoke invitation "${code}"?`)) return;

    try {
      await authService.revokeInvitation(id);
      toast.success(`Invitation ${code} revoked`);
      fetchInvitations();
    } catch (err: any) {
      toast.error('Could not revoke invitation', {
        description: err.message,
      });
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <span>Staff &amp; Officer Role Governance</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Administer institutional invitations for Verification Officers and Scholarship Committee members. Public self-registration is strictly restricted to Students.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchInvitations}
            disabled={isLoading}
            className="h-8 text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>

          <Button
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 gap-1.5 font-medium shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Issue Staff Invitation</span>
          </Button>
        </div>
      </div>

      {/* Invitations Table */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <CardHeader className="py-3.5 px-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Active &amp; Historical Institutional Invitations
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-[11px] font-mono">
            {invitations.length} Total Codes
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-purple-600" />
              <span>Loading institutional invitations...</span>
            </div>
          ) : invitations.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No staff invitations found. Click &quot;Issue Staff Invitation&quot; to onboard an officer.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {invitations.map((inv) => {
                const isExpired = new Date(inv.expiresAt) < new Date();
                const isRedeemed = inv.useCount >= inv.maxUses;
                const isActive = !isExpired && !isRedeemed;

                return (
                  <div
                    key={inv._id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                          {inv.code}
                        </span>
                        
                        <Badge
                          className={`text-[10px] font-medium ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : isRedeemed
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {isActive ? 'Active' : isRedeemed ? 'Redeemed' : 'Expired'}
                        </Badge>

                        <Badge variant="outline" className="text-[10px] uppercase font-semibold">
                          {inv.role?.replace('_', ' ')}
                        </Badge>
                      </div>

                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                        <span>Dept: <strong className="text-slate-700 dark:text-slate-300">{inv.department}</strong></span>
                        {inv.email && (
                          <>
                            <span>•</span>
                            <span>Email: <strong className="text-slate-700 dark:text-slate-300">{inv.email}</strong></span>
                          </>
                        )}
                        <span>•</span>
                        <span>Uses: {inv.useCount} / {inv.maxUses}</span>
                        <span>•</span>
                        <span>Expires: {formatDate(inv.expiresAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(inv.code, inv._id)}
                        className="h-7 px-2 text-[11px] text-slate-600 dark:text-slate-300 gap-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Copy Code"
                      >
                        {copiedCode === inv._id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedCode === inv._id ? 'Copied' : 'Copy Code'}</span>
                      </Button>

                      {isActive && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRevoke(inv._id, inv.code)}
                          className="h-7 px-2 text-[11px] text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 gap-1"
                          title="Revoke Invitation"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Revoke</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal 1: Create Invitation */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-purple-600" />
              <span>Issue Staff Invitation Code</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Generate an authoritative invitation code to provision a Verification Officer or Scholarship Committee member.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateInvite} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Staff Role
              </Label>
              <Select
                value={role}
                onValueChange={(val: any) => {
                  setRole(val);
                  if (val === 'verification_officer') {
                    setDepartment('CBSE Examination Records Verification Cell');
                  } else {
                    setDepartment('State Higher Education Scholarship Board');
                  }
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="verification_officer">
                    Verification Officer (Module M5 / Document Intake)
                  </SelectItem>
                  <SelectItem value="scholarship_officer">
                    Scholarship Officer (Module M8-M9 / Award Desk)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Institutional Department / Affiliation
              </Label>
              <Input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. CBSE Examination Authority"
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Recipient Email (Optional, restricts redemption to this email)
              </Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="officer@institution.edu"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Validity Duration
              </Label>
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

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreateOpen(false)}
                className="h-9 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-9 text-xs bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 font-medium"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Generating...
                  </span>
                ) : (
                  'Generate Code'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Invitation Issued & Dispatch Preview */}
      <Dialog open={Boolean(generatedInvite)} onOpenChange={(open) => !open && setGeneratedInvite(null)}>
        <DialogContent className="max-w-lg p-6">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-1">
              <Check className="w-5 h-5" />
            </div>
            <DialogTitle className="text-base font-semibold text-slate-900 dark:text-white">
              Institutional Invitation Ready
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              The staff invitation token has been registered in the database and is ready for dispatch.
            </DialogDescription>
          </DialogHeader>

          {generatedInvite && (
            <div className="space-y-4 my-2 text-xs">
              {/* Token Display Box */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <span className="text-[11px] font-medium text-slate-500">Invitation Code</span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-bold text-slate-900 dark:text-white tracking-wide">
                    {generatedInvite.code}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyToClipboard(generatedInvite.code, 'gen-code')}
                    className="h-7 px-2.5 text-xs gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy Code</span>
                  </Button>
                </div>
              </div>

              {/* Direct Onboarding Link */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <span className="text-[11px] font-medium text-slate-500">Direct Activation Link</span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-300 truncate">
                    {generatedInvite.link}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyToClipboard(generatedInvite.link, 'gen-link')}
                    className="h-7 px-2.5 text-xs gap-1 shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy Link</span>
                  </Button>
                </div>
              </div>

              {/* Simulated Email Preview */}
              <div className="p-3.5 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-indigo-900 dark:text-indigo-200 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  <Mail className="w-3.5 h-3.5" />
                  <span>Simulated Institutional Email Dispatch Preview</span>
                </div>
                <div className="text-[11px] leading-relaxed text-indigo-800 dark:text-indigo-300/90 font-mono bg-white/70 dark:bg-slate-900/70 p-2.5 rounded border border-indigo-100 dark:border-indigo-800">
                  <p><strong>To:</strong> {generatedInvite.email || 'officer@institution.edu'}</p>
                  <p><strong>Subject:</strong> Institutional Activation: {generatedInvite.role.replace('_', ' ').toUpperCase()}</p>
                  <p className="mt-1">
                    You have been provisioned by the Administrator to join CertiScholar as a <strong>{generatedInvite.role.replace('_', ' ')}</strong> for <strong>{generatedInvite.department}</strong>.
                  </p>
                  <p className="mt-1">
                    Click the link below or enter code <strong>{generatedInvite.code}</strong> during registration to activate your account.
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  size="sm"
                  onClick={() => setGeneratedInvite(null)}
                  className="h-8 px-4 text-xs bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900"
                >
                  Done
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
