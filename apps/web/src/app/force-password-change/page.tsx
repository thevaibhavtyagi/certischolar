'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { AuthBrandShell } from '../../components/auth/AuthBrandShell';
import { LoadingSpinner } from '../../components/common/loading-spinner';
import { useAuth } from '../../hooks/use-auth';
import { authService } from '../../services/auth.service';

function formatRoleLabel(role?: string): string {
  if (!role) return 'Staff Member';
  return role
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function ForcePasswordChangePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, updateUser, refreshProfile, logout } =
    useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) {
        router.replace('/login?callbackUrl=%2Fforce-password-change');
      } else if (user && !user.mustChangePassword && !isSuccess) {
        router.replace('/dashboard');
      }
    }
  }, [authLoading, isAuthenticated, user, isSuccess, router]);

  const passwordStrengthScore = (pw: string) => {
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    return Math.max(1, score);
  };

  const score = passwordStrengthScore(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!currentPassword) {
      setErrorMessage('Please enter the temporary password provided by your administrator.');
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }

    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setErrorMessage(
        'New password must contain uppercase letters, lowercase letters, and at least one number.'
      );
      return;
    }

    if (currentPassword === newPassword) {
      setErrorMessage('New password cannot be the same as your temporary password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify both entries.');
      return;
    }

    setIsSubmitting(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      updateUser({ mustChangePassword: false });
      await refreshProfile();
      setIsSuccess(true);
      toast.success('Permanent password saved', {
        description: 'Redirecting to your workspace...',
      });
      setTimeout(() => {
        router.push('/dashboard');
      }, 750);
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Unable to update your password. Please verify your temporary password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || !isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-900">
        <LoadingSpinner size="lg" text="Verifying session..." className="text-white" />
      </div>
    );
  }

  return (
    <AuthBrandShell>
      <div className="auth-enter">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-mono font-semibold mb-3">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
          <span>{formatRoleLabel(user.role)} · First-Login Security</span>
        </div>

        <h1 className="font-serif font-medium text-[30px] leading-[1.15] text-ink-900">
          Set your permanent password
        </h1>
        <p className="mt-1.5 text-[14px] text-slate-500">
          Signed in as <span className="font-mono font-medium text-ink-900">{user.email}</span>. Update your temporary password before opening your workspace.
        </p>

        {isSuccess && (
          <div
            role="status"
            className="success-enter mt-5 p-3.5 rounded-lg bg-seal-100/80 border border-seal-500/40 text-seal-700 text-[13px] flex items-start gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-seal-700" aria-hidden="true" />
            <div>
              <div className="font-semibold text-seal-700">Permanent password configured</div>
              <div className="text-[12.5px] mt-0.5 text-seal-700/90">
                Opening your {formatRoleLabel(user.role)} workspace...
              </div>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="err-enter mt-5 p-3.5 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[13px] flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
            <div className="text-[12.5px] leading-relaxed">{errorMessage}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="force-current-pw" className="block text-[13px] font-medium text-ink-900 mb-1">
              Temporary password
            </label>
            <div className="relative">
              <input
                id="force-current-pw"
                type={showCurrentPw ? 'text' : 'password'}
                autoComplete="current-password"
                required
                disabled={isSubmitting || isSuccess}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter temporary password"
                className="cs-input w-full h-[40px] pl-3 pr-10 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 font-mono tracking-tight placeholder:text-slate-400 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw(!showCurrentPw)}
                aria-label={showCurrentPw ? 'Hide password' : 'Show password'}
                className="cs-focus absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="force-new-pw" className="block text-[13px] font-medium text-ink-900 mb-1">
              New permanent password
            </label>
            <div className="relative">
              <input
                id="force-new-pw"
                type={showNewPw ? 'text' : 'password'}
                autoComplete="new-password"
                required
                disabled={isSubmitting || isSuccess}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="cs-input w-full h-[40px] pl-3 pr-10 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 font-mono tracking-tight placeholder:text-slate-400 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowNewPw(!showNewPw)}
                aria-label={showNewPw ? 'Hide password' : 'Show password'}
                className="cs-focus absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="mt-2 flex gap-1.5" aria-label="Password strength score">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className={`h-1 flex-1 rounded-full transition-colors duration-150 ${
                    i <= score ? 'bg-lens-600' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1 text-[11.5px] text-slate-400">
              Combine uppercase, lowercase, and numbers (minimum 8 characters).
            </p>
          </div>

          <div>
            <label htmlFor="force-confirm-pw" className="block text-[13px] font-medium text-ink-900 mb-1">
              Confirm permanent password
            </label>
            <div className="relative">
              <input
                id="force-confirm-pw"
                type={showConfirmPw ? 'text' : 'password'}
                autoComplete="new-password"
                required
                disabled={isSubmitting || isSuccess}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter permanent password"
                className="cs-input w-full h-[40px] pl-3 pr-10 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 font-mono tracking-tight placeholder:text-slate-400 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw(!showConfirmPw)}
                aria-label={showConfirmPw ? 'Hide password' : 'Show password'}
                className="cs-focus absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || isSuccess}
            className={`cs-btn cs-focus w-full h-[40px] rounded-md text-white text-[14px] font-medium shadow-cs-1 flex items-center justify-center gap-2 mt-2 transition-all duration-200 ${
              isSuccess
                ? 'bg-seal-600 hover:bg-seal-600 cursor-default'
                : 'bg-lens-600 hover:bg-lens-700 disabled:opacity-50'
            }`}
          >
            {isSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-white" aria-hidden="true" />
                <span>Password Saved · Redirecting...</span>
              </>
            ) : isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Save permanent password &amp; continue</span>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-[12.5px] text-slate-500">
          <span>Not {user.firstName}?</span>
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center gap-1.5 font-medium text-crimson-700 hover:underline"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </AuthBrandShell>
  );
}
