'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { ScanFrameMark } from '../../../components/brand';
import { authService } from '../../../services/auth.service';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // 4-point password criteria
  const hasMinLength = password.length >= 8;
  const hasMixedCase = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const criteriaCount = [hasMinLength, hasMixedCase, hasNumber, hasSpecial].filter(Boolean).length;
  const isPasswordStrong = criteriaCount >= 3;
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setErrorMessage('Reset token is missing or invalid. Please request a new reset link.');
      return;
    }
    if (!isPasswordStrong) {
      setErrorMessage('Please create a stronger password meeting at least 3 security criteria.');
      return;
    }
    if (!passwordsMatch) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      await authService.resetPassword(token, password);
      setIsSuccess(true);
    } catch (err: any) {
      setErrorMessage(
        err?.response?.data?.message ||
        err?.message ||
        'Failed to reset password. The link may have expired. Please request a new one.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-paper border border-paper-border rounded-2xl p-8 shadow-xl space-y-6">
      {/* Brand Mark */}
      <div className="flex items-center gap-2.5">
        <ScanFrameMark size={28} className="text-ink-900" />
        <span className="font-serif text-lg font-bold text-ink-900 tracking-tight">CertiScholar</span>
      </div>

      {!isSuccess ? (
        <>
          <div className="space-y-2">
            <h1 className="text-2xl font-serif font-bold text-ink-900 tracking-tight">
              Choose a new password
            </h1>
            <p className="text-sm text-ink-500 leading-relaxed">
              Your new password must be at least 8 characters long and combine letters, numbers, and symbols.
            </p>
          </div>

          {!token && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                No reset token was found in the URL. Please verify your link or request a new one below.
              </span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-burgundy-50 border border-burgundy-200 text-burgundy-800 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-burgundy-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* New Password */}
            <div className="space-y-1.5">
              <label htmlFor="new-password" className="text-xs font-semibold text-ink-700">
                New password
              </label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  autoFocus
                  required
                  className="pr-10 bg-paper border-paper-border text-sm focus:border-forest-600 focus:ring-forest-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-ink-700 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Strength Meter */}
              {password.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="flex gap-1.5 h-1.5 w-full">
                    {[1, 2, 3, 4].map((step) => {
                      const active = criteriaCount >= step;
                      return (
                        <div
                          key={step}
                          className={`flex-1 rounded-full transition-colors duration-200 ${
                            active
                              ? criteriaCount === 4
                                ? 'bg-forest-600'
                                : criteriaCount >= 3
                                ? 'bg-forest-500'
                                : 'bg-amber-500'
                              : 'bg-paper-border'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-ink-500 pt-1">
                    <span className={hasMinLength ? 'text-forest-700 font-medium' : ''}>
                      {hasMinLength ? '✓' : '·'} 8+ characters
                    </span>
                    <span className={hasMixedCase ? 'text-forest-700 font-medium' : ''}>
                      {hasMixedCase ? '✓' : '·'} Upper & lower case
                    </span>
                    <span className={hasNumber ? 'text-forest-700 font-medium' : ''}>
                      {hasNumber ? '✓' : '·'} At least 1 number
                    </span>
                    <span className={hasSpecial ? 'text-forest-700 font-medium' : ''}>
                      {hasSpecial ? '✓' : '·'} Special character
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="space-y-1.5">
              <label htmlFor="confirm-password" className="text-xs font-semibold text-ink-700">
                Confirm new password
              </label>
              <Input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                required
                className={`bg-paper border-paper-border text-sm focus:ring-forest-500 ${
                  confirmPassword && !passwordsMatch ? 'border-burgundy-400' : ''
                }`}
              />
              {confirmPassword && !passwordsMatch && (
                <p className="text-[11px] text-burgundy-700">Passwords do not match.</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isLoading || !token || !isPasswordStrong || !passwordsMatch}
              className="w-full bg-ink-900 hover:bg-ink-800 text-paper font-semibold py-2.5 rounded-lg transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating password...</span>
                </>
              ) : (
                <span>Update password</span>
              )}
            </Button>
          </form>

          <div className="pt-2 text-center">
            <Link
              href="/forgot-password"
              className="text-xs text-ink-500 hover:text-ink-900 transition-colors"
            >
              Need a new reset token? Request here
            </Link>
          </div>
        </>
      ) : (
        <div className="space-y-5 text-center py-4 animate-in fade-in duration-200">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-forest-50 text-forest-700 border border-forest-200 mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-serif font-bold text-ink-900">
              Password updated successfully
            </h2>
            <p className="text-xs text-ink-500 leading-relaxed max-w-xs mx-auto">
              Your security credentials have been updated. You can now sign in with your new password.
            </p>
          </div>

          <Link
            href="/login"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-ink-900 text-paper text-sm font-semibold hover:bg-ink-800 transition-colors shadow-sm"
          >
            <span>Sign in to your account</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-paper flex flex-col justify-between p-6 md:p-12">
      {/* Top Header */}
      <header className="max-w-md mx-auto w-full">
        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-xs font-semibold text-ink-500 hover:text-ink-900 transition-colors"
        >
          <span>← Back to sign in</span>
        </Link>
      </header>

      {/* Main Card */}
      <main className="max-w-md mx-auto w-full my-auto py-8">
        <Suspense
          fallback={
            <div className="p-12 text-center text-ink-500 flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Loading security token...</span>
            </div>
          }
        >
          <ResetPasswordContent />
        </Suspense>
      </main>

      {/* Footer */}
      <footer className="max-w-md mx-auto w-full text-center text-xs text-ink-400">
        CertiScholar Institutional Authentication · §17 Honesty Covenant
      </footer>
    </div>
  );
}
