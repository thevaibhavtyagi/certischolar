'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  Lock,
  KeyRound,
  ChevronRight,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../hooks/use-auth';
import { authService } from '../../../services/auth.service';
import { UserRole } from '../../../types';

interface VerifiedInviteDetails {
  valid: boolean;
  code: string;
  role?: string;
  department?: string;
  email?: string;
  recipientName?: string;
  createdByName?: string;
  message?: string;
}

function formatRoleLabel(role?: string): string {
  if (!role) return 'Institutional Officer';
  return role
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register: registerAuth } = useAuth();
  const urlInviteCode = (searchParams.get('invite') || '').trim();

  const capturedInviteRef = useRef<string>(urlInviteCode);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);

  // Invitation state
  const [showInviteBox, setShowInviteBox] = useState<boolean>(Boolean(urlInviteCode));
  const [inviteCodeInput, setInviteCodeInput] = useState<string>(urlInviteCode.toUpperCase());
  const [isVerifyingInvite, setIsVerifyingInvite] = useState<boolean>(Boolean(urlInviteCode));
  const [verifiedInvite, setVerifiedInvite] = useState<VerifiedInviteDetails | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const applyVerifiedResult = (codeNormalized: string, res: Awaited<ReturnType<typeof authService.verifyInvite>>) => {
    const details: VerifiedInviteDetails = {
      valid: Boolean(res.valid),
      code: codeNormalized,
      role: res.role,
      department: res.department,
      email: res.email,
      recipientName: res.recipientName,
      createdByName: res.createdByName,
      message: res.message,
    };
    setVerifiedInvite(details);

    if (res.valid) {
      if (res.email) {
        setEmail(res.email.toLowerCase());
      }
      if (res.recipientName) {
        setFullName((prev) => (prev.trim() ? prev : res.recipientName || ''));
      }
    }
  };

  useEffect(() => {
    const activeUrlCode = urlInviteCode;
    if (!activeUrlCode) {
      return;
    }

    const codeUpper = activeUrlCode.toUpperCase();
    capturedInviteRef.current = codeUpper;
    setInviteCodeInput(codeUpper);
    setShowInviteBox(true);
    setIsVerifyingInvite(true);

    let cancelled = false;
    authService
      .verifyInvite(codeUpper)
      .then((res) => {
        if (cancelled) return;
        applyVerifiedResult(codeUpper, res);
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', '/register');
        }
      })
      .catch((err: any) => {
        if (cancelled) return;
        setVerifiedInvite({
          valid: false,
          code: codeUpper,
          message: err?.message || 'Unable to verify invitation code.',
        });
      })
      .finally(() => {
        if (!cancelled) {
          setIsVerifyingInvite(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [urlInviteCode]);

  const handleManualVerifyInvite = async () => {
    setErrorMessage(null);
    const trimmed = inviteCodeInput.trim().toUpperCase();
    if (!trimmed) {
      setVerifiedInvite(null);
      return;
    }

    setIsVerifyingInvite(true);
    try {
      const res = await authService.verifyInvite(trimmed);
      applyVerifiedResult(trimmed, res);
      if (res.valid && res.role) {
        toast.success('Invitation verified', {
          description: `Authorized for ${formatRoleLabel(res.role)} (${res.department})`,
        });
      } else {
        toast.error('Invalid invitation code', {
          description: res.message || 'This invitation is invalid or expired.',
        });
      }
    } catch (err: any) {
      setVerifiedInvite({
        valid: false,
        code: trimmed,
        message: err?.message || 'Invitation code is invalid, expired, or revoked.',
      });
    } finally {
      setIsVerifyingInvite(false);
    }
  };

  const handleClearInvite = () => {
    capturedInviteRef.current = '';
    setInviteCodeInput('');
    setVerifiedInvite(null);
    setShowInviteBox(false);
    setErrorMessage(null);
    if (verifiedInvite?.email) {
      setEmail('');
    }
  };

  // 4-point password strength evaluation (Blueprint Page 62)
  const passwordStrengthScore = (pw: string) => {
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 10) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9!@#$%^&*]/.test(pw)) score++;
    return Math.max(1, score);
  };

  const score = passwordStrengthScore(password);
  const isEmailLockedByInvite = Boolean(verifiedInvite?.valid && verifiedInvite?.email);
  const isOfficerMode = Boolean(verifiedInvite?.valid && verifiedInvite?.role);
  const officerRoleLabel = formatRoleLabel(verifiedInvite?.role);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSuccess(false);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();

    if (!cleanName) {
      setErrorMessage(
        isOfficerMode
          ? 'Please enter your full institutional name.'
          : 'Please enter your full name as printed on your marksheet.'
      );
      return;
    }

    if (!cleanEmail) {
      setErrorMessage('Please enter your institutional email address.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify both entries.');
      return;
    }

    if (!agreeTerms) {
      setErrorMessage('You must acknowledge credential processing under the DPDP Act 2023.');
      return;
    }

    const pendingTypedCode = inviteCodeInput.trim().toUpperCase();
    if (showInviteBox && pendingTypedCode && !verifiedInvite?.valid) {
      setErrorMessage(
        'Please verify a valid institutional invitation code first, or clear the code to register as a student.'
      );
      return;
    }

    // Split fullName into firstName & lastName cleanly
    const parts = cleanName.split(/\s+/);
    const firstName = parts[0] || cleanName;
    const lastName = parts.slice(1).join(' ') || firstName;

    const assignedRole =
      isOfficerMode && verifiedInvite?.role
        ? (verifiedInvite.role as UserRole)
        : UserRole.STUDENT;

    setIsLoading(true);
    try {
      await registerAuth({
        email: cleanEmail.toLowerCase(),
        password,
        firstName,
        lastName,
        role: assignedRole,
        inviteCode: isOfficerMode ? verifiedInvite?.code : undefined,
      });

      setIsLoading(false);
      setIsSuccess(true);
      toast.success(
        isOfficerMode ? `${officerRoleLabel} account activated!` : 'Account created successfully!',
        {
          description: isOfficerMode
            ? `Welcome to CertiScholar. Opening your ${officerRoleLabel} workspace...`
            : 'Welcome to CertiScholar! Setting up your student workspace...',
        }
      );

      setTimeout(() => {
        router.push('/dashboard');
      }, 850);
    } catch (err: any) {
      setIsLoading(false);
      setErrorMessage(
        err?.message || 'Registration failed. Please check your information and try again.'
      );
    }
  };

  return (
    <div className="auth-enter">
      {/* Title & Subtitle */}
      <h1 className="font-serif font-medium text-[30px] leading-[1.15] text-ink-900">
        {isOfficerMode ? `Activate ${officerRoleLabel.toLowerCase()} account` : 'Create student account'}
      </h1>
      <p className="mt-1.5 text-[14px] text-slate-500">
        {isOfficerMode
          ? `Institutional invitation verified for ${verifiedInvite?.department || 'Authorized Staff'}.`
          : 'Open registration is for students. Officers and administrators join by invitation.'}
      </p>

      {/* Verifying Invite Link Loading State */}
      {isVerifyingInvite && (
        <div
          role="status"
          className="mt-5 p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 text-[13px] flex items-center gap-2.5"
        >
          <Loader2 className="w-4 h-4 animate-spin text-lens-600 shrink-0" />
          <span>Verifying institutional invitation code...</span>
        </div>
      )}

      {/* Verified Institutional Invitation Banner */}
      {!isVerifyingInvite && verifiedInvite?.valid && (
        <div
          role="status"
          className="mt-5 p-3.5 rounded-lg bg-lens-50/80 border border-lens-300/80 text-ink-900 text-[12.5px] space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-lens-700">
              <ShieldCheck className="w-4 h-4 text-lens-600 shrink-0" />
              <span>{officerRoleLabel} Invitation Verified</span>
            </span>
            <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-white border border-lens-200 text-lens-700">
              {verifiedInvite.code}
            </span>
          </div>
          <div className="text-slate-600 leading-relaxed">
            Department: <strong className="text-ink-900">{verifiedInvite.department}</strong>
            {verifiedInvite.createdByName ? ` · Invited by ${verifiedInvite.createdByName}` : ''}
          </div>
          {verifiedInvite.email && (
            <div className="text-[11.5px] font-mono text-slate-500">
              Bound exclusively to {verifiedInvite.email}
            </div>
          )}
        </div>
      )}

      {/* Invalid / Expired / Revoked Invite Banner */}
      {!isVerifyingInvite && verifiedInvite && !verifiedInvite.valid && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[13px] space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
            <div className="text-[12.5px] leading-relaxed">
              <div className="font-semibold text-crimson-700">Invitation code invalid or expired</div>
              <p className="mt-0.5">
                {verifiedInvite.message ||
                  'Please ask your administrator for a fresh institutional invitation link.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClearInvite}
            className="text-[12px] font-medium underline text-crimson-800 hover:text-crimson-900 ml-6"
          >
            Continue as student applicant instead
          </button>
        </div>
      )}

      {/* Success Banner */}
      {isSuccess && (
        <div
          role="status"
          className="success-enter mt-5 p-3.5 rounded-lg bg-seal-100/80 border border-seal-500/40 text-seal-700 text-[13px] flex items-start gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-seal-700" aria-hidden="true" />
          <div>
            <div className="font-semibold text-seal-700">
              {isOfficerMode ? `${officerRoleLabel} account activated!` : 'Account created successfully!'}
            </div>
            <div className="text-[12.5px] mt-0.5 text-seal-700/90">
              Welcome to CertiScholar. Preparing your workspace...
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[13px] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
          <div className="text-[12.5px] leading-relaxed">{errorMessage}</div>
        </div>
      )}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {/* Full Name Field */}
        <div>
          <label htmlFor="reg-name" className="block text-[13px] font-medium text-ink-900 mb-1">
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            disabled={isLoading || isSuccess}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setIsSuccess(false);
            }}
            placeholder={isOfficerMode ? 'Vikram Mehta' : 'Aarav Sharma'}
            className="cs-input w-full h-[40px] px-3 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 placeholder:text-slate-400 disabled:opacity-60"
          />
          <p className="mt-1 text-[11.5px] text-slate-400">
            {isOfficerMode
              ? 'Used on institutional audit trails and review records.'
              : 'Enter your name as printed on your marksheet.'}
          </p>
        </div>

        {/* Institutional Email Field */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="reg-email" className="block text-[13px] font-medium text-ink-900">
              Institution email
            </label>
            {isEmailLockedByInvite && (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-mono font-medium text-lens-700 bg-lens-50 border border-lens-200 px-1.5 py-0.5 rounded">
                <Lock className="w-2.5 h-2.5" />
                Locked to invitation
              </span>
            )}
          </div>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            required
            readOnly={isEmailLockedByInvite}
            disabled={isLoading || isSuccess}
            value={email}
            onChange={(e) => {
              if (!isEmailLockedByInvite) {
                setEmail(e.target.value);
                setIsSuccess(false);
              }
            }}
            placeholder={isOfficerMode ? 'officer@institution.edu' : 'aarav.sharma@example.edu'}
            className={`cs-input w-full h-[40px] px-3 rounded-md border border-slate-300 text-[14px] placeholder:text-slate-400 disabled:opacity-60 ${
              isEmailLockedByInvite
                ? 'bg-slate-50 text-slate-600 cursor-not-allowed font-mono'
                : 'bg-white text-ink-900'
            }`}
          />
        </div>

        {/* Create Password Field with Strength Bar */}
        <div>
          <label htmlFor="reg-password" className="block text-[13px] font-medium text-ink-900 mb-1">
            Create password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isLoading || isSuccess}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setIsSuccess(false);
              }}
              placeholder="At least 8 characters"
              className="cs-input w-full h-[40px] pl-3 pr-10 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 font-mono tracking-tight placeholder:text-slate-400 disabled:opacity-60"
            />
            <button
              type="button"
              disabled={isLoading || isSuccess}
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="cs-focus absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded disabled:opacity-40"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* 4-Segment Strength Indicator Bar */}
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
            Combine letters, numbers, and symbols for high security.
          </p>
        </div>

        {/* Confirm Password Field */}
        <div>
          <label htmlFor="reg-confirm-password" className="block text-[13px] font-medium text-ink-900 mb-1">
            Confirm password
          </label>
          <div className="relative">
            <input
              id="reg-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isLoading || isSuccess}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setIsSuccess(false);
              }}
              placeholder="Re-enter password"
              className="cs-input w-full h-[40px] pl-3 pr-10 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 font-mono tracking-tight placeholder:text-slate-400 disabled:opacity-60"
            />
            <button
              type="button"
              disabled={isLoading || isSuccess}
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              className="cs-focus absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded disabled:opacity-40"
            >
              {showConfirmPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Staff Invitation Code Drawer */}
        <div className="pt-0.5">
          {!showInviteBox ? (
            <button
              type="button"
              onClick={() => setShowInviteBox(true)}
              className="text-[12.5px] font-medium text-slate-600 hover:text-lens-700 inline-flex items-center gap-1.5 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-lens-600" />
              <span>Have an institutional staff invite code?</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/80 space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="invite-code-field" className="text-[11.5px] font-semibold text-ink-900">
                  Staff invitation code
                </label>
                <button
                  type="button"
                  onClick={handleClearInvite}
                  className="text-[11px] text-slate-500 hover:text-ink-900 inline-flex items-center gap-0.5"
                >
                  <X className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  id="invite-code-field"
                  type="text"
                  value={inviteCodeInput}
                  onChange={(e) => {
                    setInviteCodeInput(e.target.value.toUpperCase());
                    if (verifiedInvite) setVerifiedInvite(null);
                  }}
                  placeholder="INV-VO-XXXX-XXXX-XXXX"
                  className="cs-input flex-1 h-[36px] px-2.5 rounded-md bg-white border border-slate-300 text-[12.5px] font-mono uppercase text-ink-900 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={handleManualVerifyInvite}
                  disabled={isVerifyingInvite || !inviteCodeInput.trim()}
                  className="h-[36px] px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-[12.5px] font-medium text-ink-900 disabled:opacity-50 shrink-0"
                >
                  {isVerifyingInvite ? 'Checking...' : 'Verify'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Terms Checkbox */}
        <div className="pt-1">
          <label className="flex items-start gap-2.5 text-[12px] text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              disabled={isLoading || isSuccess}
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-lens-600 focus:ring-lens-600 disabled:opacity-60"
            />
            <span className="leading-snug">
              I consent to the processing of academic credentials under MeitY data residency and the DPDP Act 2023.
            </span>
          </label>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading || isSuccess || isVerifyingInvite}
          className={`cs-btn cs-focus w-full h-[40px] rounded-md text-white text-[14px] font-medium shadow-cs-1 flex items-center justify-center gap-2 mt-2 transition-all duration-200 ${
            isSuccess
              ? 'bg-seal-600 hover:bg-seal-600 cursor-default'
              : 'bg-lens-600 hover:bg-lens-700 disabled:opacity-50'
          }`}
        >
          {isSuccess ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-white" aria-hidden="true" />
              <span>{isOfficerMode ? 'Activated · Redirecting...' : 'Account Created · Redirecting...'}</span>
            </>
          ) : isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
              <span>{isOfficerMode ? 'Activating account...' : 'Creating account...'}</span>
            </>
          ) : (
            <span>{isOfficerMode ? `Activate ${officerRoleLabel} account` : 'Create account'}</span>
          )}
        </button>
      </form>

      {/* Footer Routing */}
      <div className="mt-6 pt-5 border-t border-slate-200 text-[13px] text-slate-500">
        Already have an account?{' '}
        <Link href="/login" className="cs-focus font-semibold text-lens-700 hover:underline rounded">
          Sign in
        </Link>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="h-40 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-lens-600" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
