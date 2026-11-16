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
  AlertCircle,
  Loader2,
  Check,
  ChevronRight,
  UserCheck,
  Sparkles,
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

  // Invitation handling
  const [inviteCode, setInviteCode] = useState(searchParams.get('invite') || '');
  const [showInviteInput, setShowInviteInput] = useState(Boolean(searchParams.get('invite')));
  const [inviteVerification, setInviteVerification] = useState<{
    valid: boolean;
    role?: string;
    department?: string;
    message?: string;
  } | null>(null);
  const [isVerifyingInvite, setIsVerifyingInvite] = useState(false);

  // Forgot password states
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [issuedResetToken, setIssuedResetToken] = useState<string | null>(null);

  // UI interaction states
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync mode and invite query params
  useEffect(() => {
    const qMode = searchParams.get('mode');
    if (qMode === 'register' || qMode === 'login' || qMode === 'forgot') {
      setMode(qMode);
    }
    const qInvite = searchParams.get('invite');
    if (qInvite) {
      setInviteCode(qInvite);
      setShowInviteInput(true);
      verifyCode(qInvite);
    }
  }, [searchParams]);

  const clearErrors = () => setErrorMessage(null);

  // Instant 1-Click Login for academic evaluation and live testing
  const handleInstantLogin = async (selectedRole: 'student' | 'officer' | 'scholarship' | 'admin') => {
    clearErrors();
    setMode('login');

    let targetEmail = '';
    let primaryPw = 'Password123!';
    let fallbackPw = 'Student@123';

    switch (selectedRole) {
      case 'student':
        targetEmail = 'student@certischolar.com';
        primaryPw = 'Password123!';
        fallbackPw = 'Student@123';
        break;
      case 'officer':
        targetEmail = 'officer@certischolar.com';
        primaryPw = 'Password123!';
        fallbackPw = 'Officer@123';
        break;
      case 'scholarship':
        targetEmail = 'scholarship@certischolar.com';
        primaryPw = 'Password123!';
        fallbackPw = 'Scholarship@123';
        break;
      case 'admin':
        targetEmail = 'admin@certischolar.com';
        primaryPw = 'Password123!';
        fallbackPw = 'Admin@123';
        break;
    }

    setEmail(targetEmail);
    setPassword(primaryPw);
    setIsLoading(true);

    try {
      await login({ email: targetEmail, password: primaryPw });
      toast.success(`Signed in as ${selectedRole.replace('_', ' ')}`);
      router.push('/dashboard');
    } catch {
      // Fallback try with account-specific password
      try {
        setPassword(fallbackPw);
        await login({ email: targetEmail, password: fallbackPw });
        toast.success(`Signed in as ${selectedRole.replace('_', ' ')}`);
        router.push('/dashboard');
      } catch (fallbackErr: any) {
        setErrorMessage(
          fallbackErr?.message || 'Login failed. Please check your credentials.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Verify invitation code against backend API
  const verifyCode = async (codeToVerify: string) => {
    const trimmed = codeToVerify.trim();
    if (!trimmed) {
      setInviteVerification(null);
      return;
    }

    setIsVerifyingInvite(true);
    setErrorMessage(null);

    try {
      const res = await authService.verifyInvite(trimmed);
      setInviteVerification(res);
      if (res.valid && res.role) {
        setRole(res.role as UserRole);
        toast.success('Invitation Verified', {
          description: `Authorized for role: ${res.role.replace('_', ' ')} (${res.department})`,
        });
      } else {
        toast.error('Invalid Invitation Code', {
          description: res.message || 'The code entered is invalid or expired.',
        });
      }
    } catch (err: any) {
      setInviteVerification({
        valid: false,
        message: err.message || 'Invalid or expired institutional invitation code.',
      });
      setErrorMessage(err.message || 'Invalid invitation code.');
    } finally {
      setIsVerifyingInvite(false);
    }
  };

  // Submit standard manual login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!email.trim() || !password) {
      setErrorMessage('Please enter your email and password.');
      return;
    }

    setIsLoading(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      toast.success('Signed in successfully');
      router.push('/dashboard');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Invalid email or password. Please verify your credentials.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Submit Registration
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      setErrorMessage('All required fields must be completed.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    // Role Security Check
    if (showInviteInput && inviteCode.trim()) {
      if (!inviteVerification?.valid) {
        setErrorMessage('Please verify your institutional invitation code before submitting.');
        return;
      }
    }

    setIsLoading(true);
    try {
      await registerAuth({
        email: email.trim().toLowerCase(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        role: inviteVerification?.valid && inviteVerification.role ? role : UserRole.STUDENT,
        inviteCode: inviteVerification?.valid ? inviteCode.trim() : undefined,
      });

      toast.success('Account created successfully');
      router.push('/dashboard');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Registration failed. Please check your details and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot Password: Step 1 (Request Token)
  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim().toLowerCase());
      if (res.resetToken) {
        setIssuedResetToken(res.resetToken);
        setResetToken(res.resetToken);
        setForgotStep('reset');
        toast.success('Reset token generated');
      } else {
        setForgotStep('reset');
        toast.info('If an account exists, a reset token has been dispatched.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to request password reset.');
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot Password: Step 2 (Reset Password)
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!resetToken.trim() || !newPassword) {
      setErrorMessage('Please enter the reset token and your new password.');
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      await authService.resetPassword(resetToken.trim(), newPassword);
      toast.success('Password updated successfully', {
        description: 'You can now sign in with your new password.',
      });
      setMode('login');
      setForgotStep('request');
      setIssuedResetToken(null);
      setPassword('');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to reset password. Token may be invalid or expired.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-slate-950 font-sans selection:bg-indigo-500/10 text-slate-900 dark:text-slate-100">
      {/* Top Header / Clean Minimalist Branding */}
      <header className="w-full px-6 py-5 flex items-center justify-between max-w-5xl mx-auto">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white flex items-center justify-center text-white dark:text-slate-950 shadow-sm transition-transform group-hover:scale-105">
            <ShieldCheck className="w-5 h-5 text-emerald-400 dark:text-emerald-600" />
          </div>
          <div>
            <span className="font-semibold text-base tracking-tight text-slate-900 dark:text-white">
              CertiScholar
            </span>
            <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400 -mt-0.5">
              Autonomous Verification &amp; Scholarship Platform
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="hidden sm:inline">Academic Defense Dual-Stack</span>
          <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            Track J (Node.js + Python)
          </span>
        </div>
      </header>

      {/* Main Centered Minimalist Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-[430px] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-[0_4px_24px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.25)] p-7 transition-all">
          
          {/* Top Segmented Tab Switcher */}
          {mode !== 'forgot' && (
            <div className="flex p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  clearErrors();
                }}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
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
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {/* Card Header Title */}
          <div className="mb-5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {mode === 'login' && 'Sign In to CertiScholar'}
              {mode === 'register' && 'Student Desk Registration'}
              {mode === 'forgot' && 'Reset your password'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {mode === 'login' && 'Access your role dashboard, documents, or scholarship decisions.'}
              {mode === 'register' && 'Open student intake. Officer roles require an institutional invite.'}
              {mode === 'forgot' && 'Enter your registered email to receive recovery instructions.'}
            </p>
          </div>

          {/* Global Alert Notification */}
          {errorMessage && (
            <div className="mb-5 flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <div className="flex-1 leading-relaxed">{errorMessage}</div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODE: LOGIN                                                               */}
          {/* ========================================================================= */}
          {mode === 'login' && (
            <div className="space-y-4">
              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Institutional Email
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    <Input
                      id="login-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@certischolar.com"
                      required
                      className="h-10 pl-9 pr-3 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-100"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Password
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        clearErrors();
                      }}
                      className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="h-10 pl-9 pr-9 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-10 mt-1 rounded-lg bg-slate-900 hover:bg-black text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-950 font-medium text-xs transition-all shadow-sm"
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Signing in...
                    </span>
                  ) : (
                    'Sign In'
                  )}
                </Button>
              </form>

              {/* 1-Click Demo Logins for Evaluator Convenience */}
              <div className="pt-2">
                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                  <span className="flex-shrink mx-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-indigo-500" /> 1-Click Quick Demo Sign In
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                </div>

                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleInstantLogin('student')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all hover:border-slate-300 active:scale-[0.98]"
                  >
                    <span>🎓</span>
                    <span>Student Desk</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleInstantLogin('officer')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all hover:border-slate-300 active:scale-[0.98]"
                  >
                    <span>🛡️</span>
                    <span>Verification Officer</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleInstantLogin('scholarship')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all hover:border-slate-300 active:scale-[0.98]"
                  >
                    <span>📜</span>
                    <span>Scholarship Officer</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleInstantLogin('admin')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all hover:border-slate-300 active:scale-[0.98]"
                  >
                    <span>⚙️</span>
                    <span>Administrator</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODE: REGISTER                                                            */}
          {/* ========================================================================= */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-first-name" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    First Name
                  </Label>
                  <Input
                    id="reg-first-name"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Aarav"
                    required
                    className="h-9 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-last-name" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Last Name
                  </Label>
                  <Input
                    id="reg-last-name"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Sharma"
                    required
                    className="h-9 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-email" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@student.edu"
                    required
                    className="h-9 pl-9 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-password" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    required
                    className="h-9 pl-9 pr-9 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-confirm-password" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Confirm Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-type password"
                    required
                    className="h-9 pl-9 pr-9 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Minimalist Officer Invitation Disclosure */}
              <div className="pt-1">
                {!showInviteInput ? (
                  <button
                    type="button"
                    onClick={() => setShowInviteInput(true)}
                    className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Institutional Staff? Enter Invitation Code</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                ) : (
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="invite-code-input" className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        Officer Invitation Code
                      </Label>
                      {inviteVerification?.valid && (
                        <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Verified
                        </span>
                      )}
                    </div>
                    
                    <div className="flex gap-2">
                      <Input
                        id="invite-code-input"
                        value={inviteCode}
                        onChange={(e) => {
                          setInviteCode(e.target.value.toUpperCase());
                          setInviteVerification(null);
                        }}
                        placeholder="INV-VO-CBSE2026"
                        className="h-8 text-xs font-mono uppercase bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => verifyCode(inviteCode)}
                        disabled={isVerifyingInvite || !inviteCode.trim()}
                        className="h-8 px-2.5 text-xs text-slate-700 dark:text-slate-300"
                      >
                        {isVerifyingInvite ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Verify'}
                      </Button>
                    </div>

                    {inviteVerification?.valid && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        Authorized for role: <strong className="font-semibold">{inviteVerification.role?.replace('_', ' ')}</strong> ({inviteVerification.department})
                      </p>
                    )}
                  </div>
                )}
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-10 mt-1 rounded-lg bg-slate-900 hover:bg-black text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-950 font-medium text-xs transition-all shadow-sm"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Creating account...
                  </span>
                ) : (
                  'Create Account'
                )}
              </Button>
            </form>
          )}

          {/* ========================================================================= */}
          {/* MODE: FORGOT PASSWORD                                                     */}
          {/* ========================================================================= */}
          {mode === 'forgot' && (
            <div>
              {forgotStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="forgot-email" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Registered Email
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      <Input
                        id="forgot-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@institution.edu"
                        required
                        className="h-10 pl-9 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-100"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-10 rounded-lg bg-slate-900 hover:bg-black text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-950 font-medium text-xs transition-all shadow-sm"
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Generating token...
                      </span>
                    ) : (
                      'Send Recovery Instructions'
                    )}
                  </Button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        clearErrors();
                      }}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  {issuedResetToken && (
                    <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                      <span className="text-[10px] uppercase font-semibold text-slate-500">
                        Demo Environment Token
                      </span>
                      <div className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 break-all select-all">
                        {issuedResetToken}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-token-input" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Reset Token
                    </Label>
                    <Input
                      id="reset-token-input"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste recovery token"
                      required
                      className="h-10 font-mono text-xs rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-new-password" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      New Password
                    </Label>
                    <Input
                      id="reset-new-password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      required
                      className="h-10 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-sm"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-10 rounded-lg bg-slate-900 hover:bg-black text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-950 font-medium text-xs transition-all shadow-sm"
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Updating password...
                      </span>
                    ) : (
                      'Update Password'
                    )}
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Minimalist Sub-Footer */}
      <footer className="w-full px-6 py-4 border-t border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-950/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div>
            CertiScholar Document Verification &amp; Explainable Scholarship Platform
          </div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500">
            EduRev Track J • Enterprise Dual-Stack Architecture
          </div>
        </div>
      </footer>
    </div>
  );
}
