'use client';

import React, { useState } from 'react';
import { Lock, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../providers/auth-provider';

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
    setErrorMessage(null);

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }
    if (!user?.email) {
      setErrorMessage('User session details missing. Please sign in again.');
      return;
    }

    setIsLoading(true);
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
        'That password doesn’t match. Check it and try again.'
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
      aria-labelledby="session-ended-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-900/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="w-full max-w-[400px] rounded-2xl border border-slate-200 shadow-cs-3 bg-white p-6 sm:p-7 animate-in zoom-in-95 duration-150 auth-enter">
        {/* Title & Subtitle (Blueprint Page 62 A3: Session expired / re-authenticate) */}
        <div className="flex items-center gap-2 mb-1">
          <div className="w-7 h-7 rounded-full bg-lens-100 text-lens-700 flex items-center justify-center shrink-0">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
          <h2
            id="session-ended-title"
            className="font-serif font-medium text-[26px] leading-[1.15] text-ink-900"
          >
            Your session ended
          </h2>
        </div>
        <p className="mt-1.5 text-[13.5px] text-slate-500 leading-relaxed">
          For security we sign you out after inactivity. Your work is saved.
        </p>

        {/* User Identity Chip */}
        {user?.email && (
          <div className="mt-4 px-3 py-2 rounded-md bg-slate-50 border border-slate-200 text-[12px] flex items-center justify-between">
            <span className="text-slate-500">Signing back in as:</span>
            <span className="font-mono font-medium text-ink-900 truncate max-w-[200px]">
              {user.email}
            </span>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="err-enter mt-4 p-3 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[12.5px] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
            <div>{errorMessage}</div>
          </div>
        )}

        {/* Password Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="modal-exp-pw" className="block text-[13px] font-medium text-ink-900 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="modal-exp-pw"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="cs-btn cs-focus w-full h-[40px] rounded-md bg-lens-600 hover:bg-lens-700 disabled:opacity-50 text-white text-[14px] font-medium shadow-cs-1 flex items-center justify-center gap-2"
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />}
            <span>Continue</span>
          </button>
        </form>

        {/* Secondary Account Action */}
        <div className="mt-4 text-center text-[12.5px]">
          <button
            type="button"
            onClick={handleDifferentAccount}
            className="text-slate-500 hover:text-ink-900 underline"
          >
            Sign in with a different account
          </button>
        </div>
      </div>
    </div>
  );
}
