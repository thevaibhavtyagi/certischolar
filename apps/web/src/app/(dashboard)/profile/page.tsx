'use client';

import React, { useState, useEffect } from 'react';
import {
  User as UserIcon,
  Lock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Save,
  KeyRound,
  Building2,
  Phone,
  Mail,
  GraduationCap,
  Calendar,
  Sparkles,
  Server,
  Layers,
  Copy,
  Check,
  UserCheck,
  Award,
  Cpu,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../hooks/use-auth';
import { useProfile, useUpdateProfile, useChangePassword } from '../../../hooks/use-profile';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Badge } from '../../../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { UserRole } from '../../../types';
import { formatDate } from '../../../lib/utils';

export default function ProfilePage() {
  const { user: authUser } = useAuth();
  const { data: profileUser } = useProfile();
  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();

  const user = profileUser || authUser;
  const remainingUpdates = user?.dailyUpdatesRemaining ?? 3;
  const isUpdateLimitReached = remainingUpdates === 0;

  // Active Tab: 'profile' | 'security' | 'session'
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'session'>('profile');

  // Profile Form States
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [institution, setInstitution] = useState('');
  const [rollNumber, setRollNumber] = useState('');

  // Password Form States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Copy ID feedback
  const [copiedId, setCopiedId] = useState(false);

  // Synchronize form with loaded user data
  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || '');
      setLastName(user.lastName || '');
      setPhone(user.phone || '');
      setDepartment(user.department || '');
      setInstitution(user.institution || '');
      setRollNumber(user.rollNumber || '');
    }
  }, [user]);

  const handleCopyId = () => {
    if (!user?.id) return;
    navigator.clipboard.writeText(user.id);
    setCopiedId(true);
    toast.success('User ID copied to clipboard');
    setTimeout(() => setCopiedId(false), 2000);
  };

  // Profile update submit
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      toast.error('First name and last name are required');
      return;
    }

    try {
      const res = await updateProfileMutation.mutateAsync({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || undefined,
        department: department.trim() || undefined,
        institution: institution.trim() || undefined,
        rollNumber: rollNumber.trim() || undefined,
      });
      const remaining = (res as any)?.dailyUpdatesRemaining ?? 2;
      toast.success(`Profile credentials updated! (${remaining} of 3 daily updates remaining)`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update profile details');
    }
  };

  // Change password submit
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordError('New password cannot be identical to your current password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      toast.success('Password updated successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError(null);
    } catch (err: any) {
      setPasswordError(err?.message || 'Failed to update password. Please check your credentials.');
    }
  };

  const getRoleBadge = (role?: UserRole) => {
    switch (role) {
      case UserRole.STUDENT:
        return (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-xs gap-1">
            <GraduationCap className="h-3.5 w-3.5 text-emerald-700" />
            <span>Student Applicant</span>
          </Badge>
        );
      case UserRole.VERIFICATION_OFFICER:
        return (
          <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-xs gap-1">
            <UserCheck className="h-3.5 w-3.5 text-amber-700" />
            <span>Verification Officer</span>
          </Badge>
        );
      case UserRole.SCHOLARSHIP_OFFICER:
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-300 font-bold text-xs gap-1">
            <Award className="h-3.5 w-3.5 text-blue-700" />
            <span>Scholarship Committee</span>
          </Badge>
        );
      case UserRole.ADMIN:
        return (
          <Badge className="bg-purple-100 text-purple-800 border-purple-300 font-bold text-xs gap-1">
            <Cpu className="h-3.5 w-3.5 text-purple-700" />
            <span>System Administrator</span>
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-slate-600 font-medium text-xs">
            User
          </Badge>
        );
    }
  };

  const userInitials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U'
    : 'U';

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12 animate-in fade-in duration-200">
      {/* =================================================================== */}
      {/* 1. TOP HEADER & IDENTITY CARD                                       */}
      {/* =================================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          {/* Avatar Ring */}
          <div className="relative">
            <div className="h-20 w-20 rounded-2xl bg-gradient-to-tr from-slate-900 to-indigo-900 text-white flex items-center justify-center font-black text-2xl shadow-md border-2 border-white">
              {userInitials}
            </div>
            <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-emerald-500 border-2 border-white" title="Active Verified Session" />
          </div>

          {/* User Meta */}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                {user?.firstName} {user?.lastName}
              </h1>
              {getRoleBadge(user?.role)}
            </div>

            <p className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-slate-400" />
              <span>{user?.email}</span>
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400 font-mono">
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3 text-slate-400" />
                Member since: {user?.createdAt ? formatDate(user.createdAt) : '2026'}
              </span>
              <span>•</span>
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold border border-emerald-200">
                AES-256 Storage Enclave
              </span>
            </div>
          </div>
        </div>

        {/* Quick User ID Pill with Copy */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col justify-between shrink-0 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
            Unique Identity Reference
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-slate-800 bg-white px-2.5 py-1 rounded-lg border border-slate-200/80 truncate max-w-[170px]">
              {user?.id || 'USR-2026-ACTIVE'}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={handleCopyId}
              className="h-8 w-8 rounded-lg border-slate-200 hover:bg-white"
              title="Copy User ID"
            >
              {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-slate-600" />}
            </Button>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 2. TAB CONTROLS                                                     */}
      {/* =================================================================== */}
      <div className="flex p-1.5 bg-slate-100 rounded-2xl border border-slate-200/80 max-w-xl">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
            activeTab === 'profile'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <UserIcon className="h-4 w-4" />
          <span>Profile Credentials</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
            activeTab === 'security'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Lock className="h-4 w-4" />
          <span>Change Password</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('session')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
            activeTab === 'session'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Security Dossier</span>
        </button>
      </div>

      {/* =================================================================== */}
      {/* 3. TAB 1: PROFILE CREDENTIALS FORM                                  */}
      {/* =================================================================== */}
      {activeTab === 'profile' && (
        <Card className="border-slate-200/90 shadow-xs rounded-3xl">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <UserIcon className="h-5 w-5 text-indigo-600" />
              <span>Personal &amp; Institutional Information</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Update your contact details and academic or institutional affiliation. These attributes appear on verified application dossiers.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6">
            <form onSubmit={handleProfileSubmit} className="space-y-6">
              {/* Daily Modification Quota Badge & Safety Notice */}
              <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isUpdateLimitReached
                  ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                  : 'bg-indigo-50/70 border-indigo-100 text-indigo-950'
              }`}>
                <div className="flex items-start sm:items-center gap-3">
                  <div className={`p-2 rounded-xl shrink-0 ${isUpdateLimitReached ? 'bg-rose-100 text-rose-700' : 'bg-white text-indigo-600 shadow-2xs'}`}>
                    {isUpdateLimitReached ? <AlertCircle className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">
                        {isUpdateLimitReached ? 'Daily Quota Limit Reached' : 'Daily Modification Quota'}
                      </span>
                      <Badge variant="outline" className={`text-[10px] font-bold ${
                        isUpdateLimitReached
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-white text-indigo-700 border-indigo-200'
                      }`}>
                        {remainingUpdates} of 3 remaining today
                      </Badge>
                    </div>
                    <p className={`text-[11px] mt-0.5 ${isUpdateLimitReached ? 'text-rose-700' : 'text-slate-500'}`}>
                      {isUpdateLimitReached
                        ? 'To ensure academic identity integrity, you have utilized all 3 permitted updates for this 24-hour rolling window.'
                        : 'GovTech identity protection limits candidate profile edits to 3 updates per 24 hours to prevent credential tampering.'}
                    </p>
                  </div>
                </div>
                <div className="text-[10px] font-mono text-slate-400 shrink-0 self-end sm:self-center">
                  24h Rolling Window
                </div>
              </div>

              {/* Row 1: Names */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-first-name" className="text-xs font-bold text-slate-700">
                    First Name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="prof-first-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First Name"
                    required
                    className="h-10 rounded-xl border-slate-300 text-sm focus-visible:ring-2 focus-visible:ring-indigo-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-last-name" className="text-xs font-bold text-slate-700">
                    Last Name <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="prof-last-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last Name"
                    required
                    className="h-10 rounded-xl border-slate-300 text-sm focus-visible:ring-2 focus-visible:ring-indigo-600"
                  />
                </div>
              </div>

              {/* Row 2: Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="prof-email" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <span>Institutional Email Address</span>
                      <Lock className="h-3 w-3 text-slate-400" />
                    </Label>
                    <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 font-bold px-1.5 py-0.5 rounded">
                      Permanently Locked
                    </span>
                  </div>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      id="prof-email"
                      value={user?.email || ''}
                      disabled
                      className="h-10 pl-10 rounded-xl border-slate-200 bg-slate-50 text-slate-500 text-sm cursor-not-allowed font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-phone" className="text-xs font-bold text-slate-700">
                    Mobile Phone Number
                  </Label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      id="prof-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="h-10 pl-10 rounded-xl border-slate-300 text-sm focus-visible:ring-2 focus-visible:ring-indigo-600"
                    />
                  </div>
                </div>
              </div>

              {/* Row 3: Role-specific Institutional Affiliation */}
              <div className="pt-2 border-t border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-3 font-mono">
                  {user?.role === UserRole.STUDENT ? 'Academic Intake Credentials' : 'Staff Departmental Designation'}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-institution" className="text-xs font-bold text-slate-700">
                      {user?.role === UserRole.STUDENT ? 'University / College / Board' : 'Institutional Authority'}
                    </Label>
                    <div className="relative">
                      <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        id="prof-institution"
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        placeholder={user?.role === UserRole.STUDENT ? 'e.g. Lovely Professional University / CBSE' : 'e.g. Central Board of Secondary Education'}
                        className="h-10 pl-10 rounded-xl border-slate-300 text-sm focus-visible:ring-2 focus-visible:ring-indigo-600"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="prof-dept" className="text-xs font-bold text-slate-700">
                      {user?.role === UserRole.STUDENT ? 'Registration / Roll Number' : 'Department & Directorate'}
                    </Label>
                    <div className="relative">
                      {user?.role === UserRole.STUDENT ? (
                        <GraduationCap className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      ) : (
                        <Layers className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      )}
                      <Input
                        id="prof-dept"
                        value={user?.role === UserRole.STUDENT ? rollNumber : department}
                        onChange={(e) =>
                          user?.role === UserRole.STUDENT
                            ? setRollNumber(e.target.value)
                            : setDepartment(e.target.value)
                        }
                        placeholder={user?.role === UserRole.STUDENT ? 'e.g. 12400485 / 25181418' : 'e.g. Academic Verification Directorate'}
                        className="h-10 pl-10 rounded-xl border-slate-300 text-sm focus-visible:ring-2 focus-visible:ring-indigo-600"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="pt-4 flex items-center justify-between gap-3 border-t border-slate-100">
                <span className="text-xs text-slate-400 font-medium hidden sm:inline">
                  {isUpdateLimitReached ? 'Daily modification allowance exhausted.' : 'All modifications are logged to the immutable audit ledger.'}
                </span>
                <Button
                  type="submit"
                  disabled={updateProfileMutation.isPending || isUpdateLimitReached}
                  className="h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-xs gap-2 shadow-sm ml-auto"
                >
                  <Save className="h-4 w-4" />
                  <span>
                    {updateProfileMutation.isPending
                      ? 'Saving Details...'
                      : isUpdateLimitReached
                      ? 'Daily Limit Reached (3/3)'
                      : 'Save Profile Changes'}
                  </span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* =================================================================== */}
      {/* 4. TAB 2: CHANGE PASSWORD FORM                                      */}
      {/* =================================================================== */}
      {activeTab === 'security' && (
        <Card className="border-slate-200/90 shadow-xs rounded-3xl">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-indigo-600" />
              <span>Change Account Password</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Update your account password to preserve high-assurance security. All password updates are immutably logged to the audit ledger.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6">
            <form onSubmit={handlePasswordSubmit} className="space-y-5 max-w-lg">
              {/* Error Alert Box */}
              {passwordError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{passwordError}</span>
                </div>
              )}

              {/* Current Password */}
              <div className="space-y-1.5">
                <Label htmlFor="curr-password" className="text-xs font-bold text-slate-700">
                  Current Password <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="curr-password"
                    type={showCurrentPw ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter existing password"
                    required
                    className="h-10 pl-10 pr-10 rounded-xl border-slate-300 text-sm focus-visible:ring-2 focus-visible:ring-indigo-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw(!showCurrentPw)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-1.5">
                <Label htmlFor="new-password" className="text-xs font-bold text-slate-700">
                  New Password <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="new-password"
                    type={showNewPw ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    required
                    className="h-10 pl-10 pr-10 rounded-xl border-slate-300 text-sm focus-visible:ring-2 focus-visible:ring-indigo-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw(!showNewPw)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {/* Password Strength Indicator */}
                {newPassword && (
                  <div className="pt-1.5 flex items-center gap-2 text-[11px]">
                    <span className={`font-semibold ${newPassword.length >= 8 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {newPassword.length >= 8 ? '✓ Meets minimum length (8+ chars)' : '⚠ Must be at least 8 characters'}
                    </span>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <Label htmlFor="conf-password" className="text-xs font-bold text-slate-700">
                  Confirm New Password <span className="text-rose-500">*</span>
                </Label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="conf-password"
                    type={showConfirmPw ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-type new password"
                    required
                    className="h-10 pl-10 pr-10 rounded-xl border-slate-300 text-sm focus-visible:ring-2 focus-visible:ring-indigo-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw(!showConfirmPw)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {confirmPassword && (
                  <div className="pt-1 text-[11px] font-medium">
                    {newPassword === confirmPassword ? (
                      <span className="text-emerald-600 flex items-center gap-1 font-semibold">
                        <Check className="h-3 w-3" /> Passwords match
                      </span>
                    ) : (
                      <span className="text-rose-600">Passwords do not match</span>
                    )}
                  </div>
                )}
              </div>

              {/* Submit CTA */}
              <div className="pt-4">
                <Button
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                  className="h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs gap-2 shadow-sm"
                >
                  <Lock className="h-4 w-4" />
                  <span>{changePasswordMutation.isPending ? 'Updating Password...' : 'Update Password'}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* =================================================================== */}
      {/* 5. TAB 3: SESSION & CRYPTOGRAPHIC SECURITY DOSSIER                  */}
      {/* =================================================================== */}
      {activeTab === 'session' && (
        <Card className="border-slate-200/90 shadow-xs rounded-3xl">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <span>Identity Enclave &amp; Security Entitlements</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Technical session state and cryptographic protections enforced for your authenticated user context.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                  Encryption Enclave
                </span>
                <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>AES-256 GCM Rest</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                  Private bucket storage encrypted with expiring presigned access URLs.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                  Token Architecture
                </span>
                <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <Server className="h-4 w-4 text-indigo-600" />
                  <span>Dual JWT + HTTPOnly</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                  Access token with sliding rotation and background refresh retry loops.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                  Audit Governance
                </span>
                <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-purple-600" />
                  <span>SHA-256 Ledger</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                  Every profile modification and credential mutation recorded immutably.
                </p>
              </div>
            </div>

            {/* Role Entitlements Section */}
            <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block font-mono">
                Active Role Entitlements ({user?.role?.toUpperCase()})
              </span>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Access role-specific intake or review dashboard</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Inspect pipeline events and verification statuses</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Receive and resolve notification dispatches</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Securely update profile credentials and account password</span>
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
