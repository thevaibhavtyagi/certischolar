'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, Loader2, GraduationCap } from 'lucide-react';
import { useAuth } from '../../../hooks/use-auth';
import { Logo, ScanFrameMark, Wordmark } from '../../../components/brand';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { UserRole } from '../../../types';

function RegisterForm() {
  const router = useRouter();
  const { register: registerAuth } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Dynamic Password Strength Meter criteria
  const hasMinLength = password.length >= 8;
  const hasMixedCase = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);
  const strengthScore = [hasMinLength, hasMixedCase, hasNumber, hasSpecial].filter(Boolean).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMessage('Please provide your full first and last name.');
      return;
    }

    if (!email.trim()) {
      setErrorMessage('Please enter an academic or institutional email address.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('The passwords entered do not match. Please re-enter them.');
      return;
    }

    if (strengthScore < 3) {
      setErrorMessage('Password must meet at least 3 strength criteria (8+ chars, mixed case, number, symbol).');
      return;
    }

    if (!agreeTerms) {
      setErrorMessage('You must acknowledge the verification and privacy terms to register.');
      return;
    }

    setIsLoading(true);
    try {
      // Blueprint Page 61 Guardrail: Student-only; role is strictly UserRole.STUDENT
      await registerAuth({
        email: email.trim().toLowerCase(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        role: UserRole.STUDENT,
      });

      router.push('/dashboard');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Registration failed. Please check your information and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-800 font-sans selection:bg-lens-600 selection:text-white">
      {/* =================================================================== */}
      {/* LEFT PANE: INK-900 BRAND PANEL (Desktop >=1024px, Blueprint Page 61)*/}
      {/* =================================================================== */}
      <div className="hidden lg:flex lg:w-[440px] xl:w-[480px] bg-ink-900 text-white flex-col justify-between p-10 xl:p-14 border-r border-ink-800 shrink-0">
        <div>
          <div className="flex items-center gap-3">
            <ScanFrameMark size={32} frameColor="#FFFFFF" dotColor="#0E7C86" />
            <Wordmark size="lg" variant="light" />
          </div>

          <div className="mt-20">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lens-900/60 border border-lens-700/60 text-lens-300 text-xs font-semibold mb-4">
              <GraduationCap className="w-3.5 h-3.5 text-lens-400" />
              <span>Student Registration Desk</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-serif font-bold text-white leading-tight tracking-tight">
              Begin your<br />scholarship journey.
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed font-sans max-w-sm">
              Submit your academic credentials, receive instant mathematical feedback, and track your scholarship eligibility in real time.
            </p>
          </div>
        </div>

        <div className="pt-8 border-t border-ink-800/80">
          <p className="text-xs text-slate-400 leading-relaxed font-sans">
            Guardrail: Public registration is restricted to students. Officers and administrators must be invited by an institutional administrator.
          </p>
        </div>
      </div>

      {/* =================================================================== */}
      {/* RIGHT PANE: REGISTRATION FORM                                       */}
      {/* =================================================================== */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-16 overflow-y-auto">
        {/* Mobile / Tablet Header (<1024px) */}
        <div className="lg:hidden flex items-center justify-between pb-6 border-b border-slate-200">
          <Logo size="sm" variant="dark" href="/" />
          <Link href="/login" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
            Sign in
          </Link>
        </div>

        {/* Center Container Card */}
        <div className="max-w-[480px] w-full mx-auto my-auto py-8">
          <div className="mb-6">
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink-900 tracking-tight">
              Create student account
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500 font-sans">
              Enter your academic details to start submitting and verifying credentials.
            </p>
          </div>

          {/* Inline Error Banner */}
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

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name Fields Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="reg-first-name" className="text-xs font-semibold text-slate-700">
                  First name
                </Label>
                <Input
                  id="reg-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Aarav"
                  required
                  className="h-10 px-3 bg-white border-slate-300 text-slate-900 focus-visible:ring-lens-600 rounded-lg text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-last-name" className="text-xs font-semibold text-slate-700">
                  Last name
                </Label>
                <Input
                  id="reg-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Sharma"
                  required
                  className="h-10 px-3 bg-white border-slate-300 text-slate-900 focus-visible:ring-lens-600 rounded-lg text-sm"
                />
              </div>
            </div>

            {/* Email Field */}
            <div className="space-y-1.5">
              <Label htmlFor="reg-email" className="text-xs font-semibold text-slate-700">
                Institutional email
              </Label>
              <Input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav.sharma@example.edu"
                autoComplete="email"
                required
                className="h-10 px-3 bg-white border-slate-300 text-slate-900 focus-visible:ring-lens-600 rounded-lg text-sm"
              />
            </div>

            {/* Mobile Number Field (Indian context: +91) */}
            <div className="space-y-1.5">
              <Label htmlFor="reg-phone" className="text-xs font-semibold text-slate-700">
                Mobile number <span className="text-slate-400 font-normal">(for OTP notifications)</span>
              </Label>
              <div className="flex rounded-lg border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-lens-600">
                <span className="px-3 py-2 bg-slate-100 text-slate-500 text-xs font-mono border-r border-slate-300 flex items-center">
                  +91
                </span>
                <input
                  id="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  maxLength={10}
                  className="w-full px-3 py-2 text-sm text-slate-900 outline-none font-mono"
                />
              </div>
            </div>

            {/* Password Field with Strength Meter */}
            <div className="space-y-1.5 pt-1">
              <Label htmlFor="reg-password" className="text-xs font-semibold text-slate-700">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="new-password"
                  required
                  className="h-10 px-3 pr-10 bg-white border-slate-300 text-slate-900 focus-visible:ring-lens-600 rounded-lg text-sm font-mono"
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

              {/* Password Strength Indicator Bars */}
              {password && (
                <div className="pt-1.5 space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5 h-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`rounded-full transition-colors ${
                          strengthScore >= step
                            ? strengthScore >= 4
                              ? 'bg-seal-500'
                              : strengthScore >= 3
                              ? 'bg-lens-500'
                              : 'bg-amber-400'
                            : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Criteria Checklist */}
                  <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-500 font-sans pt-0.5">
                    <span className={hasMinLength ? 'text-seal-700 font-medium' : ''}>
                      {hasMinLength ? '✓' : '○'} 8+ characters
                    </span>
                    <span className={hasMixedCase ? 'text-seal-700 font-medium' : ''}>
                      {hasMixedCase ? '✓' : '○'} Upper &amp; lowercase
                    </span>
                    <span className={hasNumber ? 'text-seal-700 font-medium' : ''}>
                      {hasNumber ? '✓' : '○'} Numbers (0-9)
                    </span>
                    <span className={hasSpecial ? 'text-seal-700 font-medium' : ''}>
                      {hasSpecial ? '✓' : '○'} Special symbol (!@#$)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password Field */}
            <div className="space-y-1.5">
              <Label htmlFor="reg-confirm-password" className="text-xs font-semibold text-slate-700">
                Confirm password
              </Label>
              <div className="relative">
                <Input
                  id="reg-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="new-password"
                  required
                  className="h-10 px-3 pr-10 bg-white border-slate-300 text-slate-900 focus-visible:ring-lens-600 rounded-lg text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Terms and Privacy Checkbox */}
            <div className="pt-2">
              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-lens-600 focus:ring-lens-600"
                />
                <span className="leading-snug">
                  I consent to the processing of academic credentials under MeitY data residency and the DPDP Act 2023.
                </span>
              </label>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 bg-lens-600 hover:bg-lens-700 text-white font-bold rounded-lg shadow-sm text-sm transition-colors flex items-center justify-center gap-2"
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                <span>Create student account</span>
              </Button>
            </div>
          </form>

          {/* Footer Routing */}
          <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-center text-slate-600">
            <span>Already have an account? </span>
            <Link href="/login" className="font-bold text-lens-700 hover:text-lens-800 hover:underline">
              Sign in
            </Link>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center text-[11px] text-slate-400 font-sans pt-4">
          CertiScholar · Educational credential verification platform · Built to WCAG 2.2 AA
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="w-6 h-6 animate-spin text-lens-600" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
