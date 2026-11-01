import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Lock, CheckCircle2, Shield } from 'lucide-react';

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-slate-900 text-slate-100 relative overflow-hidden px-4 py-12 selection:bg-indigo-500 selection:text-white">
      {/* Decorative Background Elements */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/40 via-slate-900/90 to-slate-950 -z-10" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Brand Logo */}
      <div className="mb-8 flex flex-col items-center">
        <Link
          href="/"
          className="flex items-center gap-2.5 group transition-transform hover:scale-105"
        >
          <div className="p-2.5 bg-indigo-600 group-hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/30 transition-colors">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <span className="font-bold text-2xl tracking-tight text-white">
            Certi<span className="text-indigo-400">Scholar</span>
          </span>
        </Link>
        <p className="mt-2 text-xs text-indigo-300 uppercase tracking-widest font-semibold">
          OCR Document Verification & Scholarship Platform
        </p>
      </div>

      {/* Form Container Card */}
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/80 p-8 text-slate-900 relative">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
        </div>

        {children}
      </div>

      {/* Trust Badges */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <Shield className="h-4 w-4 text-emerald-400" />
          <span>ClamAV Antivirus Quarantine</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Lock className="h-4 w-4 text-indigo-400" />
          <span>Encrypted at Rest (AES-256)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-sky-400" />
          <span>Tamper-Evident Audit Trail</span>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} CertiScholar Inc. All rights reserved.
      </div>
    </div>
  );
}
