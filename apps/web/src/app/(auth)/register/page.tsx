'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../hooks/use-auth';
import { UserRole } from '../../../types';

function RegisterForm() {
  const router = useRouter();
  const { register: registerAuth } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSuccess(false);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();

    if (!cleanName) {
      setErrorMessage('Please enter your full name as printed on your marksheet.');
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

    // Split fullName into firstName & lastName
    const parts = cleanName.split(/\s+/);
    const firstName = parts[0] || cleanName;
    const lastName = parts.slice(1).join(' ') || firstName;

    setIsLoading(true);
    try {
      // Blueprint Page 61 Guardrail: Open registration is strictly for students
      await registerAuth({
        email: cleanEmail.toLowerCase(),
        password,
        firstName,
        lastName,
        role: UserRole.STUDENT,
      });

      setIsLoading(false);
      setIsSuccess(true);
      toast.success('Account created successfully!', {
        description: 'Welcome to CertiScholar! Setting up your student workspace...',
      });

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
      {/* Title & Subtitle per Blueprint Page 61 & 62 */}
      <h1 className="font-serif font-medium text-[30px] leading-[1.15] text-ink-900">
        Create student account
      </h1>
      <p className="mt-1.5 text-[14px] text-slate-500">
        Open registration is for students. Officers and administrators join by invitation.
      </p>

      {/* Success Banner */}
      {isSuccess && (
        <div
          role="status"
          className="success-enter mt-5 p-3.5 rounded-lg bg-seal-100/80 border border-seal-500/40 text-seal-700 text-[13px] flex items-start gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-seal-700" aria-hidden="true" />
          <div>
            <div className="font-semibold text-seal-700">Account created successfully!</div>
            <div className="text-[12.5px] mt-0.5 text-seal-700/90">
              Welcome to CertiScholar. Preparing your student workspace...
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
            placeholder="Aarav Sharma"
            className="cs-input w-full h-[40px] px-3 rounded-md bg-white border border-slate-300 text-[14px] text-ink-900 placeholder:text-slate-400 disabled:opacity-60"
          />
          <p className="mt-1 text-[11.5px] text-slate-400">
            Enter your name as printed on your marksheet.
          </p>
        </div>

        {/* Institutional Email Field */}
        <div>
          <label htmlFor="reg-email" className="block text-[13px] font-medium text-ink-900 mb-1">
            Institution email
          </label>
          <input
            id="reg-email"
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

          {/* 4-Segment Strength Indicator Bar (Blueprint Page 62) */}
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
              <span>Account Created · Redirecting...</span>
            </>
          ) : isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
              <span>Creating account...</span>
            </>
          ) : (
            <span>Create account</span>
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
