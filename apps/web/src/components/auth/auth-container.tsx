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
  Building2,
  Award,
  GraduationCap,
  Cpu,
  Database,
  Server,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/use-auth';
import { authService } from '../../services/auth.service';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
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

  // Pre-fill demo role if supplied in URL query (e.g., /login?role=officer)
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

    const qRole = searchParams.get('role');
    if (qRole) {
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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950 font-sans selection:bg-emerald-500 selection:text-white">
      {/* ===================================================================== */}
      {/* LEFT PANE: HIGH-ASSURANCE AUTHENTICATION CONSOLE (5 COLS)             */}
      {/* ===================================================================== */}
      <div className="lg:col-span-5 xl:col-span-5 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between p-6 sm:p-10 lg:p-12 z-10 shadow-sm">
        {/* Brand & GovTech Badge */}
        <div>
          <div className="flex items-center justify-between mb-8">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="p-2.5 bg-gradient-to-tr from-emerald-600 to-teal-700 text-white rounded-xl shadow-md shadow-emerald-700/20 group-hover:scale-105 transition-transform">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">
                  Certi<span className="text-emerald-600">Scholar</span>
                </span>
                <span className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Verification Console
                </span>
              </div>
            </Link>

            <Link href="/">
              <Button variant="ghost" size="sm" className="text-xs text-slate-500 hover:text-slate-900 font-semibold">
                Back to Home
              </Button>
            </Link>
          </div>

          {/* Mode Switcher Segmented Control */}
          {mode !== 'forgot' && (
            <div className="flex p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl mb-6 border border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  clearErrors();
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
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
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {/* Form Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {mode === 'login' && 'Sign In to Workspace'}
              {mode === 'register' && 'Student Intake Registration'}
              {mode === 'forgot' && 'Account Recovery'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
              {mode === 'login' && 'Access student intake, verification audit queue, or scholarship adjudication.'}
              {mode === 'register' && 'Register your student applicant profile. Institutional staff require an invite code.'}
              {mode === 'forgot' && 'Enter your institutional email to dispatch a secure recovery token.'}
            </p>
          </div>

          {/* Error Message Notification */}
          {errorMessage && (
            <div className="mb-6 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <div className="flex-1 leading-relaxed font-medium">{errorMessage}</div>
            </div>
          )}

          {/* ================================================================= */}
          {/* MODE: LOGIN                                                       */}
          {/* ================================================================= */}
          {mode === 'login' && (
            <div className="space-y-5">
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Institutional Email
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    <Input
                      id="login-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@certischolar.com"
                      required
                      className="h-11 pl-10 pr-3 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Password
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        clearErrors();
                      }}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="h-11 pl-10 pr-10 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-md shadow-emerald-600/20"
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Authenticating...
                    </span>
                  ) : (
                    'Sign In to Console'
                  )}
                </Button>
              </form>

              {/* Elevated 1-Click Role Workspace Login Cards */}
              <div className="pt-2">
                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                  <span className="flex-shrink mx-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" /> 1-Click Role Test Accounts
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                </div>

                <div className="grid grid-cols-2 gap-2.5 mt-2">
                  {/* Student */}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleInstantLogin('student')}
                    className="p-3 text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 hover:bg-emerald-50/60 hover:border-emerald-300 dark:bg-slate-800/60 dark:hover:bg-slate-800 transition-all group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        Applicant
                      </span>
                    </div>
                    <div className="font-bold text-xs text-slate-900 dark:text-white">
                      Student Desk
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Uploads &amp; Track Status
                    </div>
                  </button>

                  {/* Officer */}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleInstantLogin('officer')}
                    className="p-3 text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 hover:bg-amber-50/60 hover:border-amber-300 dark:bg-slate-800/60 dark:hover:bg-slate-800 transition-all group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
                        <UserCheck className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        Reviewer
                      </span>
                    </div>
                    <div className="font-bold text-xs text-slate-900 dark:text-white">
                      Verification Officer
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      OCR Audit &amp; Correction
                    </div>
                  </button>

                  {/* Scholarship */}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleInstantLogin('scholarship')}
                    className="p-3 text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 hover:bg-blue-50/60 hover:border-blue-300 dark:bg-slate-800/60 dark:hover:bg-slate-800 transition-all group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="p-1.5 rounded-lg bg-blue-100 text-blue-800">
                        <Award className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                        Committee
                      </span>
                    </div>
                    <div className="font-bold text-xs text-slate-900 dark:text-white">
                      Scholarship Officer
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Award &amp; Eligibility
                    </div>
                  </button>

                  {/* Admin */}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleInstantLogin('admin')}
                    className="p-3 text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 hover:bg-purple-50/60 hover:border-purple-300 dark:bg-slate-800/60 dark:hover:bg-slate-800 transition-all group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="p-1.5 rounded-lg bg-purple-100 text-purple-800">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                        Root Ops
                      </span>
                    </div>
                    <div className="font-bold text-xs text-slate-900 dark:text-white">
                      Administrator
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Queues &amp; System Health
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* MODE: REGISTER                                                    */}
          {/* ================================================================= */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-first-name" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    First Name
                  </Label>
                  <Input
                    id="reg-first-name"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Vaibhav"
                    required
                    className="h-10 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-last-name" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Last Name
                  </Label>
                  <Input
                    id="reg-last-name"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Tyagi"
                    required
                    className="h-10 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-email" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@university.edu"
                    required
                    className="h-10 pl-10 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-password" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    required
                    className="h-10 pl-10 pr-10 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-confirm-password" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Confirm Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-type password"
                    required
                    className="h-10 pl-10 pr-10 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Officer Invitation Code Drawer */}
              <div className="pt-1">
                {!showInviteInput ? (
                  <button
                    type="button"
                    onClick={() => setShowInviteInput(true)}
                    className="text-xs font-semibold text-slate-600 hover:text-emerald-700 dark:text-slate-400 flex items-center gap-1.5 transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Institutional Staff? Enter Invitation Code</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="invite-code-input" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Staff Invitation Code
                      </Label>
                      {inviteVerification?.valid && (
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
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
                        className="h-9 text-xs font-mono uppercase bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-800"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => verifyCode(inviteCode)}
                        disabled={isVerifyingInvite || !inviteCode.trim()}
                        className="h-9 px-3 text-xs font-bold text-slate-700 dark:text-slate-300"
                      >
                        {isVerifyingInvite ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Verify'}
                      </Button>
                    </div>

                    {inviteVerification?.valid && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                        Authorized role: <strong className="font-bold">{inviteVerification.role?.replace('_', ' ')}</strong> ({inviteVerification.department})
                      </p>
                    )}
                  </div>
                )}
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-md shadow-emerald-600/20"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating account...
                  </span>
                ) : (
                  'Create Student Profile'
                )}
              </Button>
            </form>
          )}

          {/* ================================================================= */}
          {/* MODE: FORGOT PASSWORD                                             */}
          {/* ================================================================= */}
          {mode === 'forgot' && (
            <div>
              {forgotStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="forgot-email" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Registered Email
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      <Input
                        id="forgot-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@institution.edu"
                        required
                        className="h-11 pl-10 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus-visible:ring-2 focus-visible:ring-emerald-600"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-md shadow-emerald-600/20"
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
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
                      className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  {issuedResetToken && (
                    <div className="p-3.5 bg-slate-100 dark:bg-slate-950/70 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                      <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                        Demo Environment Reset Token
                      </span>
                      <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 break-all select-all">
                        {issuedResetToken}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-token-input" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Reset Token
                    </Label>
                    <Input
                      id="reset-token-input"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste recovery token"
                      required
                      className="h-10 font-mono text-xs rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-new-password" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      New Password
                    </Label>
                    <Input
                      id="reset-new-password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      required
                      className="h-10 rounded-xl border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-md shadow-emerald-600/20"
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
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

        {/* Console Security Sub-Footer */}
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1 font-mono">
            <Lock className="w-3.5 h-3.5 text-slate-400" /> AES-256 GCM Rest Encryption
          </span>
          <span className="font-mono text-emerald-600 font-bold">SHA-256 Ledger</span>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* RIGHT PANE: DEFENSE TELEMETRY & INSTITUTIONAL SOVEREIGNTY (7 COLS)    */}
      {/* ===================================================================== */}
      <div className="lg:col-span-7 xl:col-span-7 hidden lg:flex flex-col justify-between p-10 xl:p-14 bg-gradient-to-br from-slate-950 via-[#0a1120] to-[#040813] text-white relative overflow-hidden">
        {/* Soft Background Grid Glow */}
        <div className="absolute top-1/4 right-1/4 w-[400px] h-[400px] bg-emerald-500/10 blur-[120px] rounded-full pointer-events-none" />

        {/* Top: Live Microservice Telemetry Strip */}
        <div className="space-y-3 z-10">
          <div className="flex items-center justify-between text-xs border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-emerald-400" />
              <span className="font-bold text-slate-300 uppercase tracking-widest text-[11px]">
                Live Platform Gateway Telemetry
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-700/60 text-emerald-400 font-mono text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Cluster Status: Normal
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2.5 pt-1">
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400 font-mono">Core API :4000</div>
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> ONLINE
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400 font-mono">Python OCR :8000</div>
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> ONLINE
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400 font-mono">BullMQ Worker :6379</div>
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> ACTIVE
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-[10px] text-slate-400 font-mono">ClamAV Quarantine</div>
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> ENFORCED
              </div>
            </div>
          </div>
        </div>

        {/* Center: Mission & Live Inspection Snapshot */}
        <div className="my-10 space-y-6 z-10 max-w-xl">
          <div>
            <Badge className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs px-3 py-1 mb-4">
              National Credential Infrastructure
            </Badge>
            <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Anti-Fraud Academic Verification at National Scale
            </h2>
            <p className="mt-3 text-slate-400 text-sm leading-relaxed">
              Every submitted marksheet, provisional transcript, and income certificate passes through spatial bounding-box OCR, mathematical marks recomputation, and issuing repository verification.
            </p>
          </div>

          {/* Terminal Box: Live Verification Pipeline Events */}
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 font-mono text-xs shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-slate-800">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                Live Verification Pipeline Stream
              </span>
              <span className="text-slate-500">M1 to M7 Orchestration</span>
            </div>

            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-start gap-2 text-slate-300">
                <span className="text-emerald-400 font-bold">M2/M6:</span>
                <span>CBSE XII Marks Audit (Roll 25181418) → Aggregate 435/500 (87.00%) recomputed with 0.00% variance.</span>
              </div>
              <div className="flex items-start gap-2 text-slate-300">
                <span className="text-teal-400 font-bold">M7:</span>
                <span>LPU Transcript Reg #12400485 → TGPA 9.00 reconciled against National Academic Depository (NAD).</span>
              </div>
              <div className="flex items-start gap-2 text-slate-300">
                <span className="text-indigo-400 font-bold">M3/M8:</span>
                <span>Revenue Dept EWS Certificate → Verified official Tehsildar seal, income ₹1,80,000 matches bounds.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: Institutional Interoperability & Trust Seals */}
        <div className="pt-6 border-t border-slate-800/80 z-10 space-y-3">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Interoperable National Standards
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300 font-semibold">
            <div className="flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-emerald-400" />
              <span>DigiLocker NAD</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-teal-400" />
              <span>CBSE Examination Board</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Database className="w-4 h-4 text-indigo-400" />
              <span>AES-256 REST Storage</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-emerald-500" />
              <span>ClamAV Zero-Bypass Enclave</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
