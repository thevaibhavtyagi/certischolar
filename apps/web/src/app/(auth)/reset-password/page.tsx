'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { authService } from '../../../services/auth.service';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // 4-segment password strength score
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!token) {
      setErrorMessage('Reset token is missing or expired. Request a new reset link.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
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
        Choose a new password
      </h1>
      <p className="mt-1.5 text-[14px] text-slate-500">
        Reset links are single-use and expire after 1 hour.
      </p>

      {/* Missing Token Warning */}
      {!token && !isSuccess && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[13px] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
          <div>
            <div className="font-semibold text-crimson-700">This link has expired or is invalid.</div>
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

      {!isSuccess ? (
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
      ) : (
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
      )}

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
