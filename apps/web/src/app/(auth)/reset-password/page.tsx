'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { authService } from '../../../services/auth.service';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const urlToken = searchParams.get('token') || '';
  const isOnboarding = searchParams.get('onboarding') === '1';

  const capturedTokenRef = useRef<string>(urlToken);
  const [token, setToken] = useState(urlToken);
  const [tokenState, setTokenState] = useState<'checking' | 'valid' | 'invalid'>(
    urlToken ? 'checking' : 'invalid'
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // Capture token in memory ref, verify validity, then scrub ?token= from URL bar without resetting state
  useEffect(() => {
    const activeToken = urlToken || capturedTokenRef.current;
    if (!activeToken) {
      setTokenState('invalid');
      return;
    }

    if (urlToken) {
      capturedTokenRef.current = urlToken;
      setToken(urlToken);
    } else {
      // SearchParams re-rendered after history.replaceState scrubbed the query token; keep existing verified state
      return;
    }

    let cancelled = false;
    setTokenState('checking');
    authService
      .verifyResetToken(activeToken)
      .then((res) => {
        if (cancelled) return;
        setTokenState(res?.valid ? 'valid' : 'invalid');
        if (typeof window !== 'undefined') {
          const cleanUrl = isOnboarding ? '/reset-password?onboarding=1' : '/reset-password';
          window.history.replaceState(null, '', cleanUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTokenState('invalid');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [urlToken, isOnboarding]);

  // 4-segment password strength score
  const passwordStrengthScore = (pw: string) => {
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    return Math.max(1, score);
  };

  const score = passwordStrengthScore(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!token || tokenState !== 'valid') {
      setErrorMessage('Reset token is missing, expired, or already used. Please request a new reset link.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setErrorMessage('Password must include uppercase letters, lowercase letters, and at least one number.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify both fields.');
      return;
    }

    setIsLoading(true);
    try {
      await authService.resetPassword(token, password);
      setIsSuccess(true);
    } catch (err: any) {
      const code = err?.code || err?.response?.data?.error?.code;
      if (code === 'INVALID_RESET_TOKEN') {
        setTokenState('invalid');
      }
      setErrorMessage(
        err?.response?.data?.message ||
        err?.message ||
        'Failed to reset password. This link may have expired. Please request a new one.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-enter">
      {/* Title & Subtitle per Blueprint Page 62 */}
      <h1 className="font-serif font-medium text-[30px] leading-[1.15] text-ink-900">
        {isOnboarding ? 'Set your permanent password' : 'Choose a new password'}
      </h1>
      <p className="mt-1.5 text-[14px] text-slate-500">
        {isOnboarding
          ? 'Complete your institutional onboarding. Links are single-use and invalidate temporary passwords.'
          : 'Reset links are single-use and expire after 15 minutes.'}
      </p>

      {/* Token Verification Loading */}
      {tokenState === 'checking' && !isSuccess && (
        <div className="mt-6 p-4 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 text-[13px] flex items-center gap-2.5">
          <Loader2 className="w-4 h-4 animate-spin text-lens-600 shrink-0" />
          <span>Verifying security link...</span>
        </div>
      )}

      {/* Missing / Expired / Used Token Warning */}
      {tokenState === 'invalid' && !isSuccess && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[13px] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
          <div>
            <div className="font-semibold text-crimson-700">This link has expired or has already been used.</div>
            <Link href="/forgot-password" className="mt-1 inline-block underline font-medium hover:text-crimson-800">
              Request a new reset link
            </Link>
          </div>
        </div>
      )}

      {/* Error Message */}
      {errorMessage && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[13px] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
          <div className="text-[12.5px] leading-relaxed">{errorMessage}</div>
        </div>
      )}

      {!isSuccess && tokenState === 'valid' ? (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* New Password */}
          <div>
            <label htmlFor="reset-pw" className="block text-[13px] font-medium text-ink-900 mb-1.5">
              New password
            </label>
            <div className="relative">
              <input
                id="reset-pw"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Choose a strong password"
                className="cs-input w-full h-[40px] pl-3 pr-10 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 font-mono tracking-tight placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="cs-focus absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Strength Bar */}
            <div className="mt-2.5 flex gap-1.5">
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
              At least 8 characters with upper, lower, and numbers.
            </p>
          </div>

          {/* Confirm Password */}
          <div>
            <label htmlFor="reset-confirm-pw" className="block text-[13px] font-medium text-ink-900 mb-1.5">
              Confirm new password
            </label>
            <div className="relative">
              <input
                id="reset-confirm-pw"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="cs-input w-full h-[40px] pl-3 pr-10 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 font-mono tracking-tight placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                className="cs-focus absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                {showConfirmPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || !token}
            className="cs-btn cs-focus w-full h-[40px] rounded-md bg-lens-600 hover:bg-lens-700 disabled:opacity-50 text-white text-[14px] font-medium shadow-cs-1 flex items-center justify-center gap-2 mt-2"
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />}
            <span>Update password</span>
          </button>
        </form>
      ) : isSuccess ? (
        <div className="mt-6 space-y-4">
          <div
            role="status"
            className="p-4 rounded-lg bg-lens-50 border border-lens-300/70 text-lens-700 text-[13px] flex items-start gap-3"
          >
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-lens-600" aria-hidden="true" />
            <div>
              <div className="font-semibold text-lens-700">Password updated successfully</div>
              <div className="text-[12.5px] mt-1 text-slate-600 leading-relaxed">
                Your credentials have been updated. You can now sign in with your new password.
              </div>
            </div>
          </div>

          <Link
            href="/login"
            className="cs-btn cs-focus w-full h-[40px] rounded-md bg-lens-600 hover:bg-lens-700 text-white text-[14px] font-medium shadow-cs-1 flex items-center justify-center gap-2"
          >
            Sign in
          </Link>
        </div>
      ) : null}

      {/* Footer Return Link */}
      <div className="mt-6 pt-5 border-t border-slate-200 text-[13px]">
        <Link
          href="/login"
          className="cs-focus text-slate-600 hover:text-ink-900 font-medium rounded inline-flex items-center gap-1.5"
        >
          ← Back to sign in
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="h-40 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-lens-600" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
