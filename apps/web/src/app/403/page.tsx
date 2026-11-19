'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, LogOut, Home, Mail } from 'lucide-react';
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
        return 'Guest / Unverified';
    }
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col justify-between p-6 md:p-12">
      {/* Top Bar with Brand */}
      <header className="flex items-center justify-between max-w-5xl mx-auto w-full pb-8 border-b border-paper-border">
        <Link href="/" className="inline-flex items-center gap-2.5 focus:outline-hidden group">
          <ScanFrameMark size={28} className="text-ink-900 group-hover:text-forest-600 transition-colors" />
          <span className="font-serif text-lg font-bold text-ink-900 tracking-tight">CertiScholar</span>
        </Link>
        <div className="text-xs font-mono text-ink-400">
          HTTP 403 · FORBIDDEN
        </div>
      </header>

      {/* Main Content Card */}
      <main className="max-w-xl mx-auto w-full my-auto py-12 text-center space-y-8">
        <div className="relative inline-flex items-center justify-center">
          <div className="w-20 h-20 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-700 shadow-xs">
            <ShieldAlert className="w-10 h-10 stroke-[1.75]" />
          </div>
          <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded bg-ink-900 text-paper text-[10px] font-mono uppercase tracking-wider font-semibold">
            RBAC Guard
          </span>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-ink-900 tracking-tight">
            You don’t have access to this page
          </h1>
          <p className="text-sm md:text-base text-ink-500 leading-relaxed max-w-md mx-auto">
            This institutional resource requires specific administrative or officer credentials that are not associated with your current session.
          </p>
        </div>

        {/* Current Identity & Role Details */}
        <div className="bg-paper-subtle border border-paper-border rounded-xl p-5 text-left max-w-md mx-auto space-y-3">
          <div className="text-xs font-semibold text-ink-400 uppercase tracking-wider">
            Current Authenticated Identity
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink-900 truncate">
                {user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email : 'Anonymous Session'}
              </div>
              <div className="text-xs text-ink-500 truncate font-mono">
                {user?.email || 'No email associated'}
              </div>
            </div>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-paper border border-paper-border text-ink-800 shrink-0">
              {getRoleLabel(user?.role)}
            </span>
          </div>
          <p className="text-[11px] text-ink-400 leading-normal pt-2 border-t border-paper-border">
            CertiScholar enforces strict Role-Based Access Controls (§7 Security Protocol) to protect verifiable academic credential records.
          </p>
        </div>

        {/* Action CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
          <Link
            href="/dashboard"
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-ink-900 text-paper font-semibold text-sm hover:bg-ink-800 transition-colors shadow-sm"
          >
            <Home className="w-4 h-4" />
            <span>Go to your dashboard</span>
          </Link>

          <button
            onClick={() => logout()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-paper-border bg-paper text-ink-700 font-semibold text-sm hover:bg-paper-subtle transition-colors"
          >
            <LogOut className="w-4 h-4 text-ink-400" />
            <span>Sign out</span>
          </button>
        </div>

        {/* Institutional Support Note */}
        <div className="pt-4 text-xs text-ink-400 flex items-center justify-center gap-1.5">
          <Mail className="w-3.5 h-3.5 text-ink-400" />
          <span>Need elevated role permissions? Contact your institution’s system administrator.</span>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto w-full pt-8 border-t border-paper-border flex flex-col sm:flex-row items-center justify-between text-xs text-ink-400 gap-2">
        <span>CertiScholar Multi-Tier Verification Infrastructure</span>
        <span>Honesty Covenant & DPDP Act 2023 Compliant</span>
      </footer>
    </div>
  );
}
