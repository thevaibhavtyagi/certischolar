'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Shield,
  KeyRound,
  GraduationCap,
  Sparkles,
  Building2,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/use-auth';
import { authService } from '../../services/auth.service';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { UserRole } from '../../types';

interface AuthContainerProps {
  initialMode?: 'login' | 'register' | 'forgot';
}

export function AuthContainer({ initialMode = 'login' }: AuthContainerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, register: registerAuth } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(
    searchParams.get('mode') === 'register' ? 'register' : initialMode
  );

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState<UserRole>(UserRole.STUDENT);

  // Forgot password states
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [issuedResetToken, setIssuedResetToken] = useState<string | null>(null);

  // UI states
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const qMode = searchParams.get('mode');
    if (qMode === 'register' || qMode === 'login' || qMode === 'forgot') {
      setMode(qMode);
    }
  }, [searchParams]);

  const clearErrors = () => setErrorMessage(null);

  // Quick Demo Account autofill
  const handleDemoFill = (selectedRole: 'student' | 'officer' | 'scholarship' | 'admin') => {
    clearErrors();
    setMode('login');
    switch (selectedRole) {
      case 'student':
        setEmail('student@certischolar.com');
        setPassword('Student@123');
        break;
      case 'officer':
        setEmail('officer@certischolar.com');
        setPassword('Officer@123');
        break;
      case 'scholarship':
        setEmail('scholarship@certischolar.com');
        setPassword('Scholarship@123');
        break;
      case 'admin':
        setEmail('admin@certischolar.com');
        setPassword('Admin@123');
        break;
    }
  };

  // Submit Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!email || !password) {
      setErrorMessage('Please provide both institutional email and password.');
      return;
    }

    setIsLoading(true);
    try {
      await login({ email: email.trim(), password });
      toast.success('Authentication successful', {
        description: 'Welcome to CertiScholar Console',
      });
      router.push('/dashboard');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Invalid credentials. Please verify your email and password.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Submit Register
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMessage('First and last name are required.');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid institutional email address.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters in length.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await registerAuth({
        email: email.trim().toLowerCase(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        role,
      } as any);

      toast.success('Account Created Successfully!', {
        description: 'Your academic workspace is ready. Redirecting...',
      });
      router.push('/dashboard');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Registration failed. This institutional email may already be in use.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Submit Forgot Password Token Request
  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      if (res.resetToken) {
        setIssuedResetToken(res.resetToken);
        setResetToken(res.resetToken);
      }
      setForgotStep('reset');
      toast.success('Recovery Token Generated', {
        description: res.message,
      });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to process password reset request.');
    } finally {
      setIsLoading(false);
    }
  };

  // Submit New Password Reset
  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!resetToken.trim()) {
      setErrorMessage('Reset token is required.');
      return;
    }

    if (!newPassword || newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.resetPassword(resetToken.trim(), newPassword);
      toast.success('Password Updated Successfully', {
        description: res.message,
      });
      setMode('login');
      setPassword(newPassword);
      setForgotStep('request');
      setIssuedResetToken(null);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Password reset failed. Token may be invalid or expired.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-slate-50 selection:bg-emerald-500 selection:text-white">
      {/* LEFT SIDE: Organic Curved Welcome Banner (Exact Aesthetic from Reference Image) */}
      <div className="relative w-full lg:w-1/2 min-h-[340px] lg:min-h-screen bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white flex flex-col justify-between p-8 sm:p-12 lg:p-16 lg:rounded-r-[240px] shadow-2xl overflow-hidden shrink-0">
        {/* Soft background radial glows */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 right-12 w-96 h-96 bg-teal-300/20 rounded-full blur-3xl pointer-events-none" />

        {/* Top Logo & Link */}
        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-xl border border-white/20 shadow-md group-hover:bg-white/20 transition-all">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <span className="text-2xl font-black tracking-tight text-white drop-shadow-sm">
              Certi<span className="text-emerald-200">Scholar</span>
            </span>
          </Link>
        </div>

        {/* Center Content: Welcome Hero */}
        <div className="relative z-10 my-auto py-10 lg:py-0 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-emerald-100 text-xs font-semibold mb-6">
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
            <span>GovTech Academic Verification Engine</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Welcome
          </h1>

          <p className="mt-4 text-base sm:text-lg text-emerald-100/90 leading-relaxed font-normal">
            Automated credential intake, multi-tier antivirus inspection, high-fidelity spatial OCR,
            and authoritative issuing repository verification.
          </p>

          {/* Value Prop Badges */}
          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-3 text-sm text-emerald-50">
              <div className="p-1 rounded-full bg-emerald-500/30 text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <span>DigiLocker & CBSE Central Board Verification</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-emerald-50">
              <div className="p-1 rounded-full bg-emerald-500/30 text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <span>Tier-1 ClamAV Antivirus Quarantine Protocol</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-emerald-50">
              <div className="p-1 rounded-full bg-emerald-500/30 text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <span>Immutable SHA-256 Tamper Audit Trail</span>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="relative z-10 text-xs text-emerald-200/70 pt-6">
          © 2026 CertiScholar Platform · Academic Intake Infrastructure
        </div>
      </div>

      {/* RIGHT SIDE: Floating Clean Card */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/90 p-8 sm:p-10 relative">
          {/* Form Header */}
          <div className="mb-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {mode === 'login' && 'Sign in to account'}
              {mode === 'register' && 'Create academic account'}
              {mode === 'forgot' && 'Reset your password'}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
              {mode === 'login' && 'Enter your institutional credentials to continue'}
              {mode === 'register' && 'Register your details to submit and track documents'}
              {mode === 'forgot' && 'Recover access to your CertiScholar account'}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 mb-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                clearErrors();
              }}
              className={`flex-1 py-2 text-center rounded-lg transition-all ${
                mode === 'login'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                clearErrors();
              }}
              className={`flex-1 py-2 text-center rounded-lg transition-all ${
                mode === 'register'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                clearErrors();
              }}
              className={`flex-1 py-2 text-center rounded-lg transition-all ${
                mode === 'forgot'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Recovery
            </button>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-700 animate-in fade-in duration-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ============================================================== */}
          {/* MODE: SIGN IN                                                  */}
          {/* ============================================================== */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email" className="text-xs text-slate-600 font-medium">
                  Username / Institutional Email
                </Label>
                <div className="relative">
                  <Mail className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                  <Input
                    id="login-email"
                    type="email"
                    required
                    placeholder="student@institution.edu"
                    className="pl-10 h-11 bg-slate-50/70 border-slate-200 rounded-xl text-xs focus:bg-white"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password" className="text-xs text-slate-600 font-medium">
                    Password
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      clearErrors();
                    }}
                    className="text-xs text-emerald-600 hover:text-emerald-700 font-medium"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••"
                    className="pl-10 pr-10 h-11 bg-slate-50/70 border-slate-200 rounded-xl text-xs focus:bg-white"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm shadow-md shadow-emerald-600/20 gap-2 transition-all"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>

              <div className="text-center pt-2">
                <span className="text-xs text-slate-500">
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      clearErrors();
                    }}
                    className="text-emerald-600 hover:text-emerald-700 font-semibold"
                  >
                    Sign up here
                  </button>
                </span>
              </div>
            </form>
          )}

          {/* ============================================================== */}
          {/* MODE: REGISTER / SIGN UP                                       */}
          {/* ============================================================== */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="first-name" className="text-xs text-slate-600 font-medium">
                    First Name
                  </Label>
                  <Input
                    id="first-name"
                    required
                    placeholder="Aarav"
                    className="h-10 bg-slate-50/70 border-slate-200 rounded-xl text-xs"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="last-name" className="text-xs text-slate-600 font-medium">
                    Last Name
                  </Label>
                  <Input
                    id="last-name"
                    required
                    placeholder="Sharma"
                    className="h-10 bg-slate-50/70 border-slate-200 rounded-xl text-xs"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="reg-email" className="text-xs text-slate-600 font-medium">
                  Institutional Email
                </Label>
                <div className="relative">
                  <Mail className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
                  <Input
                    id="reg-email"
                    type="email"
                    required
                    placeholder="aarav.sharma@institution.edu"
                    className="pl-9 h-10 bg-slate-50/70 border-slate-200 rounded-xl text-xs"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="reg-role" className="text-xs text-slate-600 font-medium">
                  Account Role
                </Label>
                <select
                  id="reg-role"
                  className="w-full h-10 px-3 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:bg-white"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  disabled={isLoading}
                >
                  <option value={UserRole.STUDENT}>Student Applicant</option>
                  <option value={UserRole.VERIFICATION_OFFICER}>Verification Officer</option>
                  <option value={UserRole.SCHOLARSHIP_OFFICER}>Scholarship Committee Officer</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="reg-password" className="text-xs text-slate-600 font-medium">
                    Password
                  </Label>
                  <Input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Min 8 chars"
                    className="h-10 bg-slate-50/70 border-slate-200 rounded-xl text-xs"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="reg-confirm" className="text-xs text-slate-600 font-medium">
                    Confirm Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="reg-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      placeholder="Retype password"
                      className="pr-8 h-10 bg-slate-50/70 border-slate-200 rounded-xl text-xs"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showConfirmPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm shadow-md shadow-emerald-600/20 gap-2 transition-all mt-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <span>Create Account</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>

              <div className="text-center pt-1">
                <span className="text-xs text-slate-500">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      clearErrors();
                    }}
                    className="text-emerald-600 hover:text-emerald-700 font-semibold"
                  >
                    Sign in here
                  </button>
                </span>
              </div>
            </form>
          )}

          {/* ============================================================== */}
          {/* MODE: FORGOT / RESET PASSWORD                                  */}
          {/* ============================================================== */}
          {mode === 'forgot' && (
            <div className="space-y-4">
              {forgotStep === 'request' ? (
                <form onSubmit={handleForgotRequest} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="forgot-email" className="text-xs text-slate-600 font-medium">
                      Enter Registered Institutional Email
                    </Label>
                    <div className="relative">
                      <Mail className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                      <Input
                        id="forgot-email"
                        type="email"
                        required
                        placeholder="your.email@institution.edu"
                        className="pl-10 h-11 bg-slate-50/70 border-slate-200 rounded-xl text-xs"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm gap-2"
                  >
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                    <span>Generate Reset Token</span>
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  {issuedResetToken && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs space-y-1">
                      <p className="font-semibold text-emerald-800">
                        Demo Mode: Token Issued Instantly
                      </p>
                      <p className="font-mono text-[11px] text-emerald-700 break-all select-all">
                        {issuedResetToken}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-token" className="text-xs text-slate-600 font-medium">
                      Reset Token
                    </Label>
                    <Input
                      id="reset-token"
                      required
                      placeholder="Paste your reset token"
                      className="h-11 bg-slate-50/70 border-slate-200 rounded-xl font-mono text-xs"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-new-pw" className="text-xs text-slate-600 font-medium">
                      New Password (min 8 characters)
                    </Label>
                    <Input
                      id="reset-new-pw"
                      type="password"
                      required
                      placeholder="••••••••"
                      className="h-11 bg-slate-50/70 border-slate-200 rounded-xl text-xs"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm gap-2"
                  >
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    <span>Confirm & Update Password</span>
                  </Button>
                </form>
              )}

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    clearErrors();
                  }}
                  className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold"
                >
                  ← Back to Sign In
                </button>
              </div>
            </div>
          )}

          {/* Quick Demo Credentials Bar */}
          <div className="mt-8 pt-6 border-t border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2.5 text-center">
              Quick 1-Click Demo Profiles
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDemoFill('student')}
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-left transition-colors flex items-center gap-2 group"
              >
                <div className="p-1 rounded-md bg-emerald-100 text-emerald-700 shrink-0">
                  <GraduationCap className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate group-hover:text-emerald-800">
                    Student
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono truncate">student@...</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDemoFill('officer')}
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 text-left transition-colors flex items-center gap-2 group"
              >
                <div className="p-1 rounded-md bg-amber-100 text-amber-700 shrink-0">
                  <Building2 className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate group-hover:text-amber-800">
                    Officer
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono truncate">officer@...</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDemoFill('scholarship')}
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left transition-colors flex items-center gap-2 group"
              >
                <div className="p-1 rounded-md bg-blue-100 text-blue-700 shrink-0">
                  <Award className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate group-hover:text-blue-800">
                    Scholarship
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono truncate">scholarship@...</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDemoFill('admin')}
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-purple-50 hover:border-purple-300 text-left transition-colors flex items-center gap-2 group"
              >
                <div className="p-1 rounded-md bg-purple-100 text-purple-700 shrink-0">
                  <Shield className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate group-hover:text-purple-800">
                    Admin
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono truncate">admin@...</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
