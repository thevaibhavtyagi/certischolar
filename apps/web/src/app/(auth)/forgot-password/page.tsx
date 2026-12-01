'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { authService } from '../../../services/auth.service';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [resetTokenDebug, setResetTokenDebug] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.forgotPassword(cleanEmail.toLowerCase());
      if (res?.resetToken) {
        setResetTokenDebug(res.resetToken);
      }
      setIsSubmitted(true);
    } catch (err: any) {
      const status = err?.status || err?.statusCode || err?.response?.status;
      if (status === 429) {
        setErrorMessage('Too many reset requests. Please wait 15 minutes before trying again.');
      } else {
        // OWASP User Enumeration Prevention: behave identically regardless of whether account exists
        setIsSubmitted(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-enter">
      {/* Title & Subtitle per Blueprint Page 62 */}
      <h1 className="font-serif font-medium text-[30px] leading-[1.15] text-ink-900">
        Reset your password
      </h1>
      <p className="mt-1.5 text-[14px] text-slate-500">
        We’ll email you a single-use reset link valid for 15 minutes if the address is registered.
      </p>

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

      {!isSubmitted ? (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="forgot-email" className="block text-[13px] font-medium text-ink-900 mb-1.5">
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav.sharma@example.edu"
              className="cs-input w-full h-[40px] px-3 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 placeholder:text-slate-400"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="cs-btn cs-focus w-full h-[40px] rounded-md bg-lens-600 hover:bg-lens-700 disabled:opacity-50 text-white text-[14px] font-medium shadow-cs-1 flex items-center justify-center gap-2"
          >
            {isLoading && <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />}
            <span>Send reset link</span>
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
              <div className="font-semibold text-lens-700">Check your inbox</div>
              <div className="text-[12.5px] mt-1 text-slate-600 leading-relaxed">
                If an account exists for <span className="font-mono font-medium text-ink-900">{email}</span>, a single-use reset link expiring in 15 minutes has been sent. Check your spam or junk folder if you do not see it within a minute.
              </div>
            </div>
          </div>

          {/* Development helper token if returned in local dev */}
          {resetTokenDebug && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-left text-[12px] space-y-1">
              <span className="font-medium text-slate-500 uppercase text-[10px] tracking-wider block">
                Development Quick Link
              </span>
              <Link
                href={`/reset-password?token=${resetTokenDebug}`}
                className="font-mono text-lens-700 underline break-all block hover:text-lens-800 text-[11.5px]"
              >
                /reset-password?token={resetTokenDebug}
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setIsSubmitted(false);
              setResetTokenDebug(null);
            }}
            className="text-[13px] text-slate-500 hover:text-ink-900 underline block"
          >
            Didn’t receive an email? Try another address
          </button>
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
