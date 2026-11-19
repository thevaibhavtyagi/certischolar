'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, CheckCircle2, Loader2, KeyRound } from 'lucide-react';
import { ScanFrameMark } from '../../../components/brand';
import { authService } from '../../../services/auth.service';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [resetTokenDebug, setResetTokenDebug] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setIsLoading(true);

    try {
      // In development mode, the backend returns resetToken in the response body for local testing
      const res = await authService.forgotPassword(email);
      if (res?.resetToken) {
        setResetTokenDebug(res.resetToken);
      }
    } catch {
      // Per Blueprint Page 62 Security Rule:
      // Silently proceed so we never reveal whether an account exists
    } finally {
      setIsLoading(false);
      setIsSubmitted(true);
    }
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col justify-between p-6 md:p-12">
      {/* Top Header */}
      <header className="max-w-md mx-auto w-full">
        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-xs font-semibold text-ink-500 hover:text-ink-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to sign in</span>
        </Link>
      </header>

      {/* Main Card */}
      <main className="max-w-md mx-auto w-full my-auto py-8">
        <div className="bg-paper border border-paper-border rounded-2xl p-8 shadow-xl space-y-6">
          {/* Brand Mark */}
          <div className="flex items-center gap-2.5">
            <ScanFrameMark size={28} className="text-ink-900" />
            <span className="font-serif text-lg font-bold text-ink-900 tracking-tight">CertiScholar</span>
          </div>

          {!isSubmitted ? (
            <>
              <div className="space-y-2">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-forest-50 text-forest-700 border border-forest-200 mb-1">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h1 className="text-2xl font-serif font-bold text-ink-900 tracking-tight">
                  Reset your password
                </h1>
                <p className="text-sm text-ink-500 leading-relaxed">
                  Enter the email associated with your account. If the address is registered, we’ll send you instructions to set a new password.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reset-email" className="text-xs font-semibold text-ink-700">
                    Account email
                  </label>
                  <div className="relative">
                    <Input
                      id="reset-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@certischolar.com"
                      autoFocus
                      required
                      className="pl-9 bg-paper border-paper-border text-sm focus:border-forest-600 focus:ring-forest-500"
                    />
                    <Mail className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-ink-900 hover:bg-ink-800 text-paper font-semibold py-2.5 rounded-lg transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending instructions...</span>
                    </>
                  ) : (
                    <span>Send reset link</span>
                  )}
                </Button>
              </form>
            </>
          ) : (
            <div className="space-y-5 text-center py-2 animate-in fade-in duration-200">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-forest-50 text-forest-700 border border-forest-200 mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div className="space-y-2">
                <h2 className="text-xl font-serif font-bold text-ink-900">
                  Check your inbox
                </h2>
                <p className="text-xs text-ink-500 leading-relaxed max-w-xs mx-auto">
                  If an account exists for <span className="font-mono font-medium text-ink-800">{email}</span>, you’ll receive password reset instructions within a few minutes.
                </p>
              </div>

              {/* Dev helper pill if reset token was returned in dev */}
              {resetTokenDebug && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-left text-[11px] space-y-1">
                  <span className="font-semibold text-amber-900 block">Development Quick Link:</span>
                  <Link
                    href={`/reset-password?token=${resetTokenDebug}`}
                    className="font-mono text-amber-700 underline break-all block hover:text-amber-900"
                  >
                    /reset-password?token={resetTokenDebug}
                  </Link>
                </div>
              )}

              <div className="pt-2 flex flex-col gap-2">
                <Link
                  href="/login"
                  className="w-full inline-flex items-center justify-center px-4 py-2 rounded-lg bg-ink-900 text-paper text-xs font-semibold hover:bg-ink-800 transition-colors"
                >
                  Return to sign in
                </Link>
                <button
                  type="button"
                  onClick={() => setIsSubmitted(false)}
                  className="text-xs text-ink-500 hover:text-ink-800 underline underline-offset-4 transition-colors"
                >
                  Didn’t receive an email? Try another address
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-md mx-auto w-full text-center text-xs text-ink-400">
        CertiScholar Institutional Authentication · §17 Honesty Covenant
      </footer>
    </div>
  );
}
