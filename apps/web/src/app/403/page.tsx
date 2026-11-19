'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, LogOut, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../providers/auth-provider';
import { ScanFrameMark } from '../../components/brand';

export default function AccessDeniedPage() {
  const { user, logout } = useAuth();

  const getRoleLabel = (role?: string) => {
    switch (role?.toLowerCase()) {
      case 'student':
        return 'Student';
      case 'verification_officer':
        return 'Verification Officer';
      case 'scholarship_officer':
        return 'Scholarship Officer';
      case 'admin':
        return 'System Administrator';
      default:
        return 'Authenticated User';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6 sm:p-10 font-sans selection:bg-lens-600 selection:text-white">
      {/* Top Brand Bar */}
      <header className="max-w-xl mx-auto w-full flex items-center justify-between pb-6 border-b border-slate-200">
        <Link href="/" className="inline-flex items-center gap-2.5 group">
          <ScanFrameMark size={26} frameColor="#0E1F38" dotColor="#0E7C86" ringColor="#0E7C86" />
          <span className="font-serif font-medium text-[20px] tracking-tight text-ink-900 group-hover:text-lens-700 transition-colors">
            CertiScholar
          </span>
        </Link>
        <span className="font-mono text-[11px] text-slate-400 uppercase tracking-wider">
          HTTP 403 · FORBIDDEN
        </span>
      </header>

      {/* Main Content (Blueprint Page 62 A4: Access denied · 403) */}
      <main className="max-w-[420px] mx-auto w-full my-auto py-10 auth-enter text-center">
        {/* Lock Icon in Lens Circle */}
        <div className="w-12 h-12 rounded-full bg-lens-100 text-lens-700 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-5 h-5 stroke-[2]" aria-hidden="true" />
        </div>

        <h1 className="font-serif font-medium text-[28px] leading-[1.15] text-ink-900">
          You don’t have access to this page
        </h1>
        <p className="mt-2 text-[14px] text-slate-500 leading-relaxed">
          This area is restricted. Go back to your dashboard or switch to an authorized institutional account.
        </p>

        {/* Identity Details Card */}
        {user && (
          <div className="mt-6 p-4 rounded-xl bg-white border border-slate-200 shadow-cs-1 text-left space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold">
              Current Session
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-ink-900 truncate">
                  {`${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email}
                </div>
                <div className="text-[12px] text-slate-400 font-mono truncate">
                  {user.email}
                </div>
              </div>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                {getRoleLabel(user.role)}
              </span>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col sm:flex-row items-center gap-2.5">
          <Link
            href="/dashboard"
            className="cs-btn cs-focus flex-1 w-full h-[40px] rounded-md bg-lens-600 hover:bg-lens-700 text-white text-[13.5px] font-medium shadow-cs-1 flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go back to your dashboard</span>
          </Link>

          <button
            type="button"
            onClick={() => logout()}
            className="cs-btn cs-focus w-full sm:w-auto px-4 h-[40px] rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[13px] font-medium flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-400" />
            <span>Sign out</span>
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-xl mx-auto w-full pt-6 border-t border-slate-200 text-center text-[11.5px] text-slate-400">
        CertiScholar · Educational credential verification platform · Role-Based Access Control
      </footer>
    </div>
  );
}
