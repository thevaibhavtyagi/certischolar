'use client';

import React, { useState } from 'react';
import { Lock, Eye, EyeOff, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../providers/auth-provider';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

interface SessionExpiredModalProps {
  isOpen: boolean;
  onSuccess?: () => void;
}

export function SessionExpiredModal({ isOpen, onSuccess }: SessionExpiredModalProps) {
  const { user, login, logout } = useAuth();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }
    if (!user?.email) {
      setErrorMessage('User session details missing. Please sign in again.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      await login({ email: user.email, password });
      setPassword('');
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      setErrorMessage(
        err?.response?.data?.message ||
        err?.message ||
        'Password does not match. Please verify your password and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDifferentAccount = async () => {
    await logout();
    window.location.href = '/login';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-900/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md bg-paper border border-paper-border rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header decoration */}
        <div className="h-1.5 bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700" />

        <div className="p-6 md:p-8 space-y-6">
          {/* Icon & Heading */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-50 text-amber-600 border border-amber-200 mb-2">
              <Lock className="w-6 h-6" />
            </div>
            <h2
              id="session-expired-title"
              className="text-2xl font-serif font-bold text-ink-900 tracking-tight"
            >
              Your session ended
            </h2>
            <p className="text-sm text-ink-500 leading-relaxed max-w-sm mx-auto">
              For security we sign you out after inactivity. Your work on this page is preserved. Enter your password to resume seamlessly.
            </p>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-burgundy-50 border border-burgundy-200 text-burgundy-800 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-burgundy-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* In-place Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Read-only Pre-filled Email */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-700 tracking-wide">
                Signed in as
              </label>
              <div className="flex items-center gap-2 px-3 py-2 bg-paper-subtle border border-paper-border rounded-lg text-sm font-mono text-ink-700 select-all">
                <ShieldCheck className="w-4 h-4 text-forest-600 shrink-0" />
                <span className="truncate">{user?.email || 'Active User'}</span>
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="session-password"
                className="text-xs font-semibold text-ink-700 tracking-wide"
              >
                Password
              </label>
              <div className="relative">
                <Input
                  id="session-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoFocus
                  required
                  className="pr-10 bg-paper border-paper-border focus:border-amber-600 focus:ring-amber-500 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-ink-700 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Submit CTA */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-ink-900 hover:bg-ink-800 text-paper font-semibold py-2.5 rounded-lg transition-all shadow-sm flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Resuming session...</span>
                </>
              ) : (
                <span>Continue</span>
              )}
            </Button>
          </form>

          {/* Secondary Actions */}
          <div className="pt-2 border-t border-paper-border text-center">
            <button
              type="button"
              onClick={handleDifferentAccount}
              className="text-xs text-ink-500 hover:text-ink-900 underline underline-offset-4 transition-colors font-medium"
            >
              Sign out and use a different account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
