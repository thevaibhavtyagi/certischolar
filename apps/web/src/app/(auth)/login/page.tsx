'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../../hooks/use-auth';
import { Logo, ScanFrameMark, Wordmark } from '../../../components/brand';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Check query params for session expired or pre-filled role
  useEffect(() => {
    if (searchParams.get('expired') === 'true') {
      setErrorMessage('Your session ended. Sign in to continue.');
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

  // Quick-fill test credentials
  const handleQuickFill = (role: 'student' | 'officer' | 'scholarship' | 'admin') => {
    setErrorMessage(null);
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
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await login({
        email: email.trim().toLowerCase(),
        password,
      });

      // Role-based routing redirect
      const userRole = res.user?.role;
      const redirectUrl = searchParams.get('redirect');
      if (redirectUrl) {
        router.push(redirectUrl);
      } else if (userRole === 'verification_officer') {
        router.push('/dashboard');
      } else if (userRole === 'scholarship_officer') {
        router.push('/dashboard');
      } else if (userRole === 'admin') {
        router.push('/dashboard');
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      // Security rule (Blueprint Page 60): Say what is wrong, never reveal whether the email exists.
      const status = err?.status || err?.statusCode;
      if (status === 429) {
        setErrorMessage('Too many attempts. Try again in 12 minutes.');
      } else {
        setErrorMessage(
          'That email and password don’t match. Check them and try again, or reset your password.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-800 font-sans selection:bg-lens-600 selection:text-white">
      {/* =================================================================== */}
      {/* LEFT PANE: INK-900 BRAND PANEL (Desktop >=1024px, Blueprint Page 60)*/}
      {/* =================================================================== */}
      <div className="hidden lg:flex lg:w-[440px] xl:w-[480px] bg-ink-900 text-white flex-col justify-between p-10 xl:p-14 border-r border-ink-800 shrink-0">
        {/* Top Brand Lockup */}
        <div>
          <div className="flex items-center gap-3">
            <ScanFrameMark size={32} frameColor="#FFFFFF" dotColor="#0E7C86" />
            <Wordmark size="lg" variant="light" />
          </div>

          {/* Serif Promise (Blueprint Page 60) */}
          <div className="mt-20">
            <h1 className="text-3xl xl:text-4xl font-serif font-bold text-white leading-tight tracking-tight">
              Every decision,<br />traceable to the page.
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed font-sans max-w-sm">
              Sign in to review documents, track your application or manage awards with verifiable coordinate evidence.
            </p>
          </div>
        </div>

        {/* Bottom Honesty Disclosure (Blueprint Page 60) */}
        <div className="pt-8 border-t border-ink-800/80">
          <p className="text-xs text-slate-400 leading-relaxed font-sans">
            CertiScholar presents extraction and consistency assessments. Confirmation of authenticity comes only from an authorised issuing source.
          </p>
        </div>
      </div>

      {/* =================================================================== */}
      {/* RIGHT PANE: SIGN-IN FORM (All Screen Sizes)                         */}
      {/* =================================================================== */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-16 overflow-y-auto">
        {/* Mobile / Tablet Header (<1024px) */}
        <div className="lg:hidden flex items-center justify-between pb-6 border-b border-slate-200">
          <Logo size="sm" variant="dark" href="/" />
          <Link href="/" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
            Home
          </Link>
        </div>

        {/* Center Container Card */}
        <div className="max-w-[420px] w-full mx-auto my-auto py-8">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink-900 tracking-tight">
              Sign in
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500 font-sans">
              Use the email address registered with your institution.
            </p>
          </div>

          {/* Plain-Language Inline Error Banner (Blueprint Page 60) */}
          {errorMessage && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm flex items-start gap-3 shadow-xs"
            >
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span>{errorMessage}</span>
              </div>
            </div>
          )}

          {/* The Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email Field */}
            <div className="space-y-1.5">
              <Label htmlFor="login-email" className="text-xs font-semibold text-slate-700">
                Email
              </Label>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav.sharma@example.edu"
                autoComplete="email"
                required
                className="h-11 px-3.5 bg-white border-slate-300 text-slate-900 focus-visible:ring-lens-600 rounded-lg text-sm"
              />
            </div>

            {/* Password Field with Show/Hide Toggle */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password" className="text-xs font-semibold text-slate-700">
                  Password
                </Label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-lens-700 hover:text-lens-800 font-medium hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  required
                  className="h-11 px-3.5 pr-10 bg-white border-slate-300 text-slate-900 focus-visible:ring-lens-600 rounded-lg text-sm font-mono tracking-tight"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Primary Action Button (Blueprint Page 60: Label stays visible) */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 bg-lens-600 hover:bg-lens-700 text-white font-bold rounded-lg shadow-sm text-sm transition-colors flex items-center justify-center gap-2"
            >
              {isLoading && <Loader2 className="w-4 h-4 animate-spin text-white" />}
              <span>Sign in</span>
            </Button>
          </form>

          {/* 1-Click Evaluation Credentials Helper */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <span className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold mb-2.5">
              Quick-Fill Test Credentials
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleQuickFill('student')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-lens-300 bg-white hover:bg-lens-50/50 text-slate-700 text-left transition-colors flex items-center justify-between"
              >
                <span className="font-medium">Student</span>
                <span className="font-mono text-[10px] text-slate-400">VT</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('officer')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-300 bg-white hover:bg-indigo-50/50 text-slate-700 text-left transition-colors flex items-center justify-between"
              >
                <span className="font-medium">Reviewer</span>
                <span className="font-mono text-[10px] text-slate-400">VM</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('scholarship')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-seal-300 bg-white hover:bg-seal-50/50 text-slate-700 text-left transition-colors flex items-center justify-between"
              >
                <span className="font-medium">Awards Off.</span>
                <span className="font-mono text-[10px] text-slate-400">SO</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('admin')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 text-left transition-colors flex items-center justify-between"
              >
                <span className="font-medium">Admin</span>
                <span className="font-mono text-[10px] text-slate-400">AD</span>
              </button>
            </div>
          </div>

          {/* Footer Routing & Guardrails (Blueprint Page 60 & 61) */}
          <div className="mt-8 pt-6 border-t border-slate-200 space-y-3 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span>New student?</span>
              <Link href="/register" className="font-bold text-lens-700 hover:text-lens-800 hover:underline">
                Create an account
              </Link>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
              Officers and administrators: use the invitation link sent by your administrator.
            </p>
          </div>
        </div>

        {/* Institutional Footer */}
        <div className="text-center text-[11px] text-slate-400 font-sans pt-4">
          CertiScholar · Educational credential verification platform · Built to WCAG 2.2 AA
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="w-6 h-6 animate-spin text-lens-600" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
