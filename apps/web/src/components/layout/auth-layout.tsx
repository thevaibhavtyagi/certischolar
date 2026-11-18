import React from 'react';
import { Logo } from '../brand';
import { ShieldCheck, Lock, CheckCircle2 } from 'lucide-react';

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-ink-900 text-slate-100 relative overflow-hidden px-4 py-12 selection:bg-lens-100 selection:text-lens-700">
      {/* Decorative Background Elements */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-ink-800/60 via-ink-900 to-[#070F1D] -z-10" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-lens-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Brand Logo */}
      <div className="mb-8 flex flex-col items-center">
        <Logo size="lg" variant="light" />
        <p className="mt-2 text-xs text-slate-400 uppercase tracking-widest font-mono font-medium">
          Evidence-Based Document Verification Platform
        </p>
      </div>

      {/* Form Container Card */}
      <div className="w-full max-w-md bg-white rounded-xl shadow-modal border border-slate-200 p-8 text-slate-700 relative">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-ink-900">
            {title}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 leading-normal">{subtitle}</p>
        </div>

        {children}
      </div>

      {/* Trust Badges */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-lens-300" />
          <span>ClamAV Stream Quarantine</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Lock className="h-4 w-4 text-indigo-400" />
          <span>Encrypted at Rest (AES-256)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-seal-500" />
          <span>Tamper-Evident SHA-256 Audit Trail</span>
        </div>
      </div>
    </div>
  );
}
