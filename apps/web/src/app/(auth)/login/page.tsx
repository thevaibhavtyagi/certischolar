'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, Clock, Info, Loader2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../hooks/use-auth';
import { isRouteAllowedForRole } from '../../../lib/rbac';

// Visible by default for presentations; set NEXT_PUBLIC_ENABLE_DEMO_QUICKFILL=false to hide again later.
const SHOW_QUICK_FILL_CREDENTIALS = process.env.NEXT_PUBLIC_ENABLE_DEMO_QUICKFILL !== 'false';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorType, setErrorType] = useState<'auth' | 'rate_limit' | 'expired' | 'generic' | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);

  // Check URL query parameters for session expired, role pre-fill, or redirect
  useEffect(() => {
    if (searchParams.get('expired') === 'true') {
      setErrorType('expired');
    }

    if (!SHOW_QUICK_FILL_CREDENTIALS) {
      return;
    }

    const qRole = searchParams.get('role');
    if (qRole === 'student') {
      setEmail('student@certischolar.com');
      setPassword('Password123!');
    } else if (qRole === 'officer') {
      setEmail('officer@certischolar.com');
      setPassword('Password123!');
    } else if (qRole === 'scholarship') {
      setEmail('scholarship@certischolar.com');
      setPassword('Password123!');
    } else if (qRole === 'admin') {
      setEmail('admin@certischolar.com');
      setPassword('Password123!');
    }
  }, [searchParams]);

  // Fast Quick-Fill for test and academic evaluation
  const handleQuickFill = (role: 'student' | 'officer' | 'scholarship' | 'admin') => {
    setErrorType(null);
    setCustomError(null);
    setIsSuccess(false);
    switch (role) {
      case 'student':
        setEmail('student@certischolar.com');
        setPassword('Password123!');
        break;
      case 'officer':
        setEmail('officer@certischolar.com');
        setPassword('Password123!');
        break;
      case 'scholarship':
        setEmail('scholarship@certischolar.com');
        setPassword('Password123!');
        break;
      case 'admin':
        setEmail('admin@certischolar.com');
        setPassword('Password123!');
        break;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorType(null);
    setCustomError(null);
    setIsSuccess(false);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorType('generic');
      setCustomError('Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await login({
        email: cleanEmail.toLowerCase(),
        password,
      });

      setIsLoading(false);
      setIsSuccess(true);
      toast.success('Signed in successfully!', {
        description: 'Redirecting to your dashboard...',
      });

      const targetUrl = searchParams.get('redirect') || searchParams.get('callbackUrl');
      const userRole = res?.user?.role;
      const destination = res?.user?.mustChangePassword
        ? '/force-password-change'
        : targetUrl && isRouteAllowedForRole(targetUrl, userRole)
          ? targetUrl
          : '/dashboard';

      setTimeout(() => {
        router.push(destination);
      }, 750);
    } catch (err: any) {
      setIsLoading(false);
      const status = err?.status || err?.statusCode || err?.response?.status;
      if (status === 429) {
        setErrorType('rate_limit');
      } else if (err?.message && !err?.message.includes('credential')) {
        setErrorType('auth');
      } else {
        // Blueprint §7.1 / Page 60 Security Rule:
        // Plain-language error: "That email and password don't match. Check them and try again, or reset your password."
        setErrorType('auth');
      }
    }
  };

  return (
    <div className="auth-enter">
      {/* Title & Subtitle per Blueprint Page 60 */}
      <h1 className="font-serif font-medium text-[30px] leading-[1.15] text-ink-900">
        Sign in
      </h1>
      <p className="mt-1.5 text-[14px] text-slate-500">
        Use the email address registered with your institution.
      </p>

      {/* State Banners (Blueprint Page 60 States) */}
      {isSuccess && (
        <div
          role="status"
          className="success-enter mt-5 p-3.5 rounded-lg bg-seal-100/80 border border-seal-500/40 text-seal-700 text-[13px] flex items-start gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-seal-700" aria-hidden="true" />
          <div>
            <div className="font-semibold text-seal-700">Signed in successfully!</div>
            <div className="text-[12.5px] mt-0.5 text-seal-700/90">Redirecting to your dashboard...</div>
          </div>
        </div>
      )}

      {errorType === 'auth' && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[13px] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
          <div>
            <div className="font-semibold text-crimson-700">
              That email and password don’t match.
            </div>
            <div className="text-[12.5px] mt-0.5">
              Check them and try again, or{' '}
              <Link href="/forgot-password" className="underline font-medium hover:text-crimson-800">
                reset your password
              </Link>.
            </div>
          </div>
        </div>
      )}

      {errorType === 'rate_limit' && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-amber-100/80 border border-amber-500/40 text-amber-700 text-[13px] flex items-start gap-2.5"
        >
          <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
          <div>
            <div className="font-semibold text-amber-700">Too many attempts.</div>
            <div className="text-[12.5px] mt-0.5">Try again in 12 minutes.</div>
          </div>
        </div>
      )}

      {errorType === 'expired' && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-lens-50 border border-lens-300/70 text-lens-700 text-[13px] flex items-start gap-2.5"
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-lens-600" aria-hidden="true" />
          <div>
            <div className="font-semibold text-lens-700">Your session ended.</div>
            <div className="text-[12.5px] mt-0.5">Sign in to continue where you left off.</div>
          </div>
        </div>
      )}

      {errorType === 'generic' && customError && (
        <div
          role="alert"
          className="err-enter mt-5 p-3.5 rounded-lg bg-crimson-100/80 border border-crimson-500/35 text-crimson-700 text-[13px] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-600" aria-hidden="true" />
          <div className="text-[12.5px]">{customError}</div>
        </div>
      )}

      {/* Sign-in Form */}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {/* Email Field */}
        <div>
          <label htmlFor="login-email" className="block text-[13px] font-medium text-ink-900 mb-1.5">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            disabled={isLoading || isSuccess}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setIsSuccess(false);
            }}
            placeholder="aarav.sharma@example.edu"
            className="cs-input w-full h-[40px] px-3 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 placeholder:text-slate-400 disabled:opacity-60"
          />
        </div>

        {/* Password Field with Eye Toggle & Forgot Link */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-[13px] font-medium text-ink-900">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="cs-focus text-[12.5px] font-medium text-lens-700 hover:underline rounded"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              disabled={isLoading || isSuccess}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setIsSuccess(false);
              }}
              placeholder="••••••••••"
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
        </div>

        {/* Primary Action Button (Blueprint Page 60: Label stays visible while loading, transitions smoothly on success) */}
        <button
          type="submit"
          disabled={isLoading || isSuccess}
          className={`cs-btn cs-focus w-full h-[40px] rounded-md text-white text-[14px] font-medium shadow-cs-1 flex items-center justify-center gap-2 mt-2 transition-all duration-200 ${
            isSuccess
              ? 'bg-seal-600 hover:bg-seal-600 cursor-default'
              : 'bg-lens-600 hover:bg-lens-700 disabled:opacity-50'
          }`}
        >
          {isSuccess ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-white" aria-hidden="true" />
              <span>Signed in · Redirecting...</span>
            </>
          ) : isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </button>
      </form>

      {/* Fast 1-Click Role Fill Pills (Enabled for presentation; set NEXT_PUBLIC_ENABLE_DEMO_QUICKFILL=false to hide) */}
      {SHOW_QUICK_FILL_CREDENTIALS && (
        <div className="mt-6 pt-5 border-t border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold">
              Quick-Fill Test Credentials
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <button
              type="button"
              onClick={() => handleQuickFill('student')}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 hover:border-lens-300 bg-white hover:bg-lens-50/60 text-slate-700 text-left transition-colors flex items-center justify-between"
            >
              <span className="font-medium">Student</span>
              <span className="font-mono text-[10px] text-slate-400">aarav</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('officer')}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 hover:border-indigo-300 bg-white hover:bg-indigo-50/60 text-slate-700 text-left transition-colors flex items-center justify-between"
            >
              <span className="font-medium">Reviewer</span>
              <span className="font-mono text-[10px] text-slate-400">officer</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('scholarship')}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 hover:border-seal-300 bg-white hover:bg-seal-50/60 text-slate-700 text-left transition-colors flex items-center justify-between"
            >
              <span className="font-medium">Awards Off.</span>
              <span className="font-mono text-[10px] text-slate-400">awards</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('admin')}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 text-left transition-colors flex items-center justify-between"
            >
              <span className="font-medium">Admin</span>
              <span className="font-mono text-[10px] text-slate-400">root</span>
            </button>
          </div>
        </div>
      )}

      {/* Footnote & Routing Guardrails (Blueprint Page 60 & 61) */}
      <div className="mt-6 pt-5 border-t border-slate-200 text-[13px] text-slate-500">
        <div>
          New student?{' '}
          <Link href="/register" className="cs-focus font-semibold text-lens-700 hover:underline rounded">
            Create an account
          </Link>
        </div>
        <p className="mt-3 text-[12px] text-slate-400 leading-relaxed">
          Officers and administrators: use the invitation link sent by your administrator.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="h-40 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-lens-600" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
