'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Logo } from '../components/brand';
import { Button } from '../components/ui/button';
import { MarksheetReadingScene } from '../components/home/MarksheetReadingScene';
import { TrustLadderSection } from '../components/home/TrustLadderSection';
import { PipelineVisualizer } from '../components/home/PipelineVisualizer';
import { RolePerspectivesSection } from '../components/home/RolePerspectivesSection';
import { ExplainabilitySection } from '../components/home/ExplainabilitySection';
import { SecurityGovernanceSection } from '../components/home/SecurityGovernanceSection';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-lens-600 selection:text-white">
      {/* ================================================================= */}
      {/* 1. PUBLIC NAVIGATION HEADER (Strictly Blueprint Page 57)          */}
      {/* ================================================================= */}
      <header className="border-b border-slate-200/90 bg-white/95 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Lockup: ScanFrameMark + Newsreader Wordmark */}
          <div className="flex items-center">
            <Logo size="md" variant="dark" href="/" />
          </div>

          {/* Three Anchors & One Action (Blueprint Page 57: No mega-menu) */}
          <div className="flex items-center gap-6 sm:gap-8">
            <nav className="hidden sm:flex items-center gap-6 text-xs sm:text-sm font-medium text-slate-600">
              <a href="#pipeline" className="hover:text-lens-700 transition-colors">
                How it works
              </a>
              <Link href="/trust" className="hover:text-lens-700 transition-colors">
                Trust &amp; method
              </Link>
              <a href="#security" className="hover:text-lens-700 transition-colors">
                Security
              </a>
            </nav>

            <Link href="/login">
              <Button
                size="sm"
                className="bg-lens-600 hover:bg-lens-700 text-white font-medium text-xs sm:text-sm px-4 py-2 rounded-lg shadow-xs transition-colors"
              >
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* 2. HERO SECTION & LIVE EVIDENCE SCENE (Blueprint Pages 57 & 59)   */}
      {/* ================================================================= */}
      <section className="relative pt-12 pb-16 lg:pt-20 lg:pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Hero Copy & Actions */}
          <div className="lg:col-span-6 text-left">
            {/* Hero Eyebrow */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-lens-600" />
              <span>Document verification and scholarship eligibility</span>
            </div>

            {/* Hero H1 in Newsreader Serif (Blueprint Page 57, 59) */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-ink-900 tracking-tight leading-[1.08]">
              Every decision, traceable to the page.
            </h1>

            {/* Hero Subtitle */}
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed font-sans max-w-xl">
              CertiScholar reads credentials, checks the arithmetic, asks the issuing authority, and shows its reasoning — so a scholarship decision can be explained to the student, the committee and the auditor.
            </p>

            {/* CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/login">
                <Button
                  size="lg"
                  className="h-12 px-6 bg-lens-600 hover:bg-lens-700 text-white font-bold rounded-xl shadow-md shadow-lens-600/20 text-sm gap-2"
                >
                  <span>Sign in to your desk</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>

              <a href="#pipeline">
                <Button
                  variant="outline"
                  size="lg"
                  className="h-12 px-5 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold rounded-xl text-sm shadow-xs"
                >
                  See how it works
                </Button>
              </a>
            </div>

            {/* Claims Policy Note */}
            <div className="mt-8 pt-6 border-t border-slate-200/80 flex items-center gap-3 text-xs text-slate-500 font-mono">
              <span className="inline-block w-2 h-2 rounded-full bg-seal-600 shrink-0" />
              <span>Zero black-box guesses · Complete coordinate audit trail</span>
            </div>
          </div>

          {/* Right Column: Live Evidence Scene (Signature Animation 3) */}
          <div className="lg:col-span-6 w-full">
            <MarksheetReadingScene />
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. THE TRUST LADDER & HONESTY COMMITMENT (§17)                   */}
      {/* ================================================================= */}
      <TrustLadderSection />

      {/* ================================================================= */}
      {/* 4. 7-STAGE PIPELINE VISUALIZER (Upload to Award)                  */}
      {/* ================================================================= */}
      <PipelineVisualizer />

      {/* ================================================================= */}
      {/* 5. ROLE-SPECIFIC WORKSPACES                                       */}
      {/* ================================================================= */}
      <RolePerspectivesSection />

      {/* ================================================================= */}
      {/* 6. EXPLAINABILITY & TRANSPARENT RULE EVALUATION                   */}
      {/* ================================================================= */}
      <ExplainabilitySection />

      {/* ================================================================= */}
      {/* 7. SECURITY & GOVERNANCE COMMITMENTS                              */}
      {/* ================================================================= */}
      <SecurityGovernanceSection />

      {/* ================================================================= */}
      {/* 8. CLOSING CTA BANNER (Exact Blueprint & User Specimen Match)     */}
      {/* ================================================================= */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 w-full">
        <div className="relative overflow-hidden rounded-2xl bg-ink-900 p-8 sm:p-12 shadow-cs-3 border border-ink-800">
          {/* Oversized Watermark Scan Frame + Concentric Seal Mark at right (Image 2 Match) */}
          <div
            className="pointer-events-none absolute -right-10 -bottom-12 select-none opacity-[0.08]"
            aria-hidden="true"
          >
            <svg width="290" height="290" viewBox="0 0 48 48" fill="none">
              <path
                d="M8 18V12C8 9.79086 9.79086 8 12 8H18"
                stroke="#FFFFFF"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M30 8H33.5L40 14.5V18"
                stroke="#FFFFFF"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M8 30V36C8 38.2091 9.79086 40 12 40H18"
                stroke="#FFFFFF"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M40 30V36C40 38.2091 38.2091 40 36 40H30"
                stroke="#FFFFFF"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="24" cy="24" r="11.2" stroke="#6FD0D8" strokeWidth="1.8" />
              <circle cx="24" cy="24" r="6.6" fill="#6FD0D8" />
            </svg>
          </div>

          <div className="relative z-10 max-w-xl space-y-4">
            <h2 className="font-serif-brand text-[34px] sm:text-[42px] leading-[1.1] font-medium text-white tracking-tight">
              Ready when you are
            </h2>
            <p className="text-[15.5px] text-[#AEBBD0] leading-relaxed">
              Sign in with your institution account.
            </p>
            <div className="pt-2">
              <Link href="/login">
                <Button
                  size="lg"
                  className="inline-flex items-center gap-2 px-5 h-[42px] rounded-md bg-lens-600 hover:bg-lens-700 text-white text-[14px] font-medium shadow-cs-2 border-0"
                >
                  <span>Sign in to your desk</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Institutional Legal & Accessibility Footer */}
      <footer className="bg-ink-950 text-slate-400 py-10 border-t border-ink-900 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-6 border-b border-ink-900">
            {/* Logo in footer */}
            <div className="flex items-center">
              <Logo size="sm" variant="light" href="/" />
            </div>

            {/* Navigation links */}
            <div className="flex flex-wrap items-center gap-6 font-medium">
              <Link href="/trust" className="hover:text-white transition-colors">
                Trust &amp; method
              </Link>
              <a href="#pipeline" className="hover:text-white transition-colors">
                Pipeline
              </a>
              <a href="#security" className="hover:text-white transition-colors">
                Security
              </a>
              <Link href="/login" className="hover:text-white transition-colors">
                Sign in
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500 font-sans">
            <p>
              &copy; 2026 CertiScholar. Educational credential verification and scholarship eligibility platform.
            </p>
            <p className="font-mono text-slate-400">
              Built to WCAG 2.2 AA. Tell us if something doesn’t work for you.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
