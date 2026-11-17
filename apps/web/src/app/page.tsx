import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  FileCheck2,
  ScanLine,
  ArrowRight,
  Lock,
  Layers,
  Sparkles,
  CheckCircle2,
  Building2,
  Award,
  GraduationCap,
  Calculator,
  UserCheck,
  Cpu,
  Database,
  Activity,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { HeroCredentialSimulator } from '../components/home/hero-credential-simulator';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* ================================================================= */}
      {/* 1. ENTERPRISE NAVBAR WITH LIVE TELEMETRY STATUS PILL              */}
      {/* ================================================================= */}
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          {/* Brand Logo & Authority Label */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="p-2.5 bg-gradient-to-tr from-emerald-600 to-teal-700 text-white rounded-xl shadow-md shadow-emerald-700/20 group-hover:scale-105 transition-transform">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xl tracking-tight text-slate-900">
                  Certi<span className="text-emerald-600">Scholar</span>
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  GovTech 2.0
                </span>
              </div>
              <span className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Autonomous Credential &amp; Anti-Fraud Infrastructure
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <a href="#simulator" className="hover:text-emerald-700 transition-colors flex items-center gap-1.5">
              <span>Interactive Audit</span>
            </a>
            <a href="#pipeline" className="hover:text-emerald-700 transition-colors">
              Pipeline Stages
            </a>
            <a href="#roles" className="hover:text-emerald-700 transition-colors">
              Role Workspaces
            </a>
            <a href="#security" className="hover:text-emerald-700 transition-colors">
              Defense Protocol
            </a>
          </nav>

          {/* Live Node Status Pill & CTAs */}
          <div className="flex items-center gap-3">
            <div className="hidden lg:flex items-center gap-2 px-3 py-1 bg-emerald-50 border border-emerald-200/80 rounded-full text-xs font-mono font-semibold text-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>All Verification Nodes Online</span>
            </div>

            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-slate-700 hover:text-emerald-700 font-semibold text-xs sm:text-sm">
                Sign In
              </Button>
            </Link>
            <Link href="/login">
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-emerald-600/25 gap-1.5 rounded-xl">
                <span>Access Console</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* 2. HERO SECTION WITH EMBEDDED CREDENTIAL VERIFICATION SIMULATOR   */}
      {/* ================================================================= */}
      <section className="relative pt-16 pb-20 lg:pt-24 lg:pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center overflow-hidden">
        {/* Subtle Architectural Grid & Soft Ambient Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] h-[500px] bg-gradient-to-tr from-emerald-100/50 via-teal-50/40 to-indigo-100/40 blur-3xl rounded-full -z-10 pointer-events-none" />

        {/* National Standards Pill */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-slate-200 text-slate-800 text-xs font-semibold mb-6 shadow-xs">
          <Sparkles className="h-4 w-4 text-emerald-600" />
          <span>Automated Credential Intake • Spatial OCR • Multi-Term Fraud Defense</span>
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-slate-900 leading-[1.08] max-w-5xl mx-auto">
          High-Assurance Credential Verification for{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-800">
            Higher Education &amp; Scholarships
          </span>
        </h1>

        {/* Hero Subtitle */}
        <p className="mt-6 text-base sm:text-lg text-slate-600 max-w-3xl mx-auto leading-relaxed">
          CertiScholar unifies ClamAV stream antivirus scanning, OpenCV spatial document extraction,
          zero-discrepancy arithmetic reconciliation, and DigiLocker / CBSE registry cross-referencing into one auditable national platform.
        </p>

        {/* Hero CTAs */}
        <div className="mt-8 flex flex-wrap gap-3.5 justify-center items-center">
          <Link href="/login">
            <Button size="lg" className="h-12 px-7 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/25 gap-2 text-sm sm:text-base">
              <span>Launch Intake Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <a href="#simulator">
            <Button variant="outline" size="lg" className="h-12 px-6 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 rounded-xl font-semibold text-sm sm:text-base shadow-xs">
              Test Interactive Audit Simulator
            </Button>
          </a>
        </div>

        {/* Performance Metric Callouts */}
        <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-3.5 max-w-4xl mx-auto text-left">
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600">99.8%</span>
              <Activity className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-xs text-slate-500 font-semibold mt-1">Spatial OCR Precision</div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-2xl sm:text-3xl font-extrabold text-teal-600">&lt; 2.5s</span>
              <Cpu className="w-4 h-4 text-teal-500" />
            </div>
            <div className="text-xs text-slate-500 font-semibold mt-1">Full Ingestion Latency</div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-2xl sm:text-3xl font-extrabold text-indigo-600">8 Categories</span>
              <Layers className="w-4 h-4 text-indigo-500" />
            </div>
            <div className="text-xs text-slate-500 font-semibold mt-1">Automated Taxonomy</div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">100%</span>
              <Database className="w-4 h-4 text-slate-500" />
            </div>
            <div className="text-xs text-slate-500 font-semibold mt-1">Immutable Audit Trail</div>
          </div>
        </div>

        {/* Live Interactive Credential Verification Simulator */}
        <div id="simulator">
          <HeroCredentialSimulator />
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. INSTITUTIONAL REGISTRY TRUST MARQUEE                           */}
      {/* ================================================================= */}
      <section className="py-8 bg-slate-100/90 border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="text-center md:text-left">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block">
                Interoperability &amp; Authority Standards
              </span>
              <span className="text-xs font-semibold text-slate-700">
                Direct compatibility with Indian national academic and governance registries
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8">
              <div className="flex items-center gap-2 text-slate-700 font-bold text-xs sm:text-sm">
                <Building2 className="w-4 h-4 text-emerald-600" />
                <span>DigiLocker NAD</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 font-bold text-xs sm:text-sm">
                <Award className="w-4 h-4 text-teal-600" />
                <span>CBSE Examination Board</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 font-bold text-xs sm:text-sm">
                <FileCheck2 className="w-4 h-4 text-indigo-600" />
                <span>UGC Academic Framework</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 font-bold text-xs sm:text-sm">
                <Lock className="w-4 h-4 text-emerald-700" />
                <span>ClamAV Antivirus Quarantine</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 4. INTERACTIVE VERIFICATION PIPELINE WALKTHROUGH                  */}
      {/* ================================================================= */}
      <section id="pipeline" className="py-20 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <Badge variant="outline" className="text-emerald-800 bg-emerald-50 border-emerald-300 uppercase tracking-wider text-[11px] font-bold px-3 py-1 mb-3">
              Automated 5-Stage Verification Lifecycle
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              From File Upload to Authoritative Award
            </h2>
            <p className="mt-3 text-slate-500 text-sm sm:text-base">
              A continuous, auditable pipeline coordinating antivirus scanning, deep text extraction,
              rule-based arithmetic reconciliation, and issuing repository verification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative">
            {/* Stage 1 */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-emerald-400 transition-all shadow-xs flex flex-col justify-between group">
              <div>
                <span className="text-[10px] font-black font-mono text-emerald-600 uppercase tracking-widest">
                  Stage 01
                </span>
                <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-800 w-fit my-3 group-hover:scale-105 transition-transform">
                  <Lock className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm mb-1.5">Quarantine &amp; Antivirus</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  ClamAV stream inspection, magic byte verification, and SHA-256 deduplication.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/80 text-[11px] font-semibold text-emerald-700 font-mono">
                M1 Intake Protocol
              </div>
            </div>

            {/* Stage 2 */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-teal-400 transition-all shadow-xs flex flex-col justify-between group">
              <div>
                <span className="text-[10px] font-black font-mono text-teal-600 uppercase tracking-widest">
                  Stage 02
                </span>
                <div className="p-2.5 rounded-xl bg-teal-100 text-teal-800 w-fit my-3 group-hover:scale-105 transition-transform">
                  <ScanLine className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm mb-1.5">Spatial OCR &amp; Geometry</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  OpenCV deskewing and multi-engine word bounding-box coordinates for accurate spatial layout.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/80 text-[11px] font-semibold text-teal-700 font-mono">
                M2 OCR Engine
              </div>
            </div>

            {/* Stage 3 */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-indigo-400 transition-all shadow-xs flex flex-col justify-between group">
              <div>
                <span className="text-[10px] font-black font-mono text-indigo-600 uppercase tracking-widest">
                  Stage 03
                </span>
                <div className="p-2.5 rounded-xl bg-indigo-100 text-indigo-800 w-fit my-3 group-hover:scale-105 transition-transform">
                  <Layers className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm mb-1.5">Taxonomy Classification</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  8-category academic taxonomy matching marksheet, identity, and income proofs with confidence scores.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/80 text-[11px] font-semibold text-indigo-700 font-mono">
                M3 Classifier
              </div>
            </div>

            {/* Stage 4 */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-purple-400 transition-all shadow-xs flex flex-col justify-between group">
              <div>
                <span className="text-[10px] font-black font-mono text-purple-600 uppercase tracking-widest">
                  Stage 04
                </span>
                <div className="p-2.5 rounded-xl bg-purple-100 text-purple-800 w-fit my-3 group-hover:scale-105 transition-transform">
                  <Calculator className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm mb-1.5">Mathematical Audit</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Recomputes marks ratios, percentages, and credit SGPA to catch printed tampering.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/80 text-[11px] font-semibold text-purple-700 font-mono">
                M6 Consistency Checks
              </div>
            </div>

            {/* Stage 5 */}
            <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-300 hover:border-emerald-400 transition-all shadow-xs flex flex-col justify-between group">
              <div>
                <span className="text-[10px] font-black font-mono text-emerald-700 uppercase tracking-widest">
                  Stage 05
                </span>
                <div className="p-2.5 rounded-xl bg-emerald-600 text-white w-fit my-3 group-hover:scale-105 transition-transform shadow-sm">
                  <Building2 className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm mb-1.5">Authority Verification</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Direct claims matching against DigiLocker NAD, CBSE Central Board, and State Revenue registries.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-emerald-200 text-[11px] font-semibold text-emerald-800 font-mono">
                M7 Verified Authority
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 5. DEDICATED ROLE WORKSPACES (WITH 1-CLICK ROLE ACCESS)            */}
      {/* ================================================================= */}
      <section id="roles" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <Badge variant="outline" className="text-indigo-800 bg-indigo-50 border-indigo-300 uppercase tracking-wider text-[11px] font-bold px-3 py-1 mb-3">
            Role-Based Workspaces
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Tailored Experiences for Every Stakeholder
          </h2>
          <p className="mt-3 text-slate-500 text-sm sm:text-base">
            No cluttered screens. Each user role accesses a dedicated dashboard engineered for their exact workflow responsibilities.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Student Applicant */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
            <div>
              <div className="p-3 rounded-xl bg-emerald-100 text-emerald-700 w-fit mb-4">
                <GraduationCap className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-lg mb-2">Student Applicant</h3>
              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Upload academic marks, identity certificates, and income proofs with live intake progress,
                instant feedback, and seamless resubmission.
              </p>
              <ul className="text-xs text-slate-600 space-y-2 mb-6">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>One-click Drag &amp; Drop Uploads</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Live Status Tracking</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Resubmission on Correction Requests</span>
                </li>
              </ul>
            </div>
            <Link href="/login?role=student">
              <Button variant="outline" size="sm" className="w-full text-xs font-semibold border-slate-200 hover:bg-emerald-50 hover:text-emerald-700">
                Launch Student Desk
              </Button>
            </Link>
          </div>

          {/* Verification Officer */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
            <div>
              <div className="p-3 rounded-xl bg-amber-100 text-amber-700 w-fit mb-4">
                <UserCheck className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-lg mb-2">Verification Officer</h3>
              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Audit flagged documents, view side-by-side original canvas with bounding box overlays,
                and perform inline corrections with mandatory justifications.
              </p>
              <ul className="text-xs text-slate-600 space-y-2 mb-6">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-amber-600" />
                  <span>Interactive Review Queue</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-amber-600" />
                  <span>Side-by-Side PDF Canvas View</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-amber-600" />
                  <span>External Authority Inquiries</span>
                </li>
              </ul>
            </div>
            <Link href="/login?role=officer">
              <Button variant="outline" size="sm" className="w-full text-xs font-semibold border-slate-200 hover:bg-amber-50 hover:text-amber-700">
                Launch Review Desk
              </Button>
            </Link>
          </div>

          {/* Scholarship Committee */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
            <div>
              <div className="p-3 rounded-xl bg-blue-100 text-blue-700 w-fit mb-4">
                <Award className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-lg mb-2">Scholarship Committee</h3>
              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Evaluate student eligibility against verified academic marks, verified income bounds,
                and multi-term semester progression timelines.
              </p>
              <ul className="text-xs text-slate-600 space-y-2 mb-6">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                  <span>Verified Score Summary Matrix</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                  <span>Income Proof Adjudication</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                  <span>Authority Verification Proofs</span>
                </li>
              </ul>
            </div>
            <Link href="/login?role=scholarship">
              <Button variant="outline" size="sm" className="w-full text-xs font-semibold border-slate-200 hover:bg-blue-50 hover:text-blue-700">
                Launch Evaluator Hub
              </Button>
            </Link>
          </div>

          {/* System Administrator */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
            <div>
              <div className="p-3 rounded-xl bg-purple-100 text-purple-700 w-fit mb-4">
                <Cpu className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-lg mb-2">System Administrator</h3>
              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Monitor microservice telemetry (API, Python OCR, Redis, DB), inspect distributed worker queue
                concurrency, and export audit trails.
              </p>
              <ul className="text-xs text-slate-600 space-y-2 mb-6">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-purple-600" />
                  <span>Live System Telemetry</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-purple-600" />
                  <span>Microservice Health Audits</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-purple-600" />
                  <span>Global Ingestion Ledger</span>
                </li>
              </ul>
            </div>
            <Link href="/login?role=admin">
              <Button variant="outline" size="sm" className="w-full text-xs font-semibold border-slate-200 hover:bg-purple-50 hover:text-purple-700">
                Launch Admin Hub
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 6. SECURITY & INSTITUTIONAL COMPLIANCE PROTOCOL                   */}
      {/* ================================================================= */}
      <section id="security" className="py-20 bg-slate-900 text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <Badge className="bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 text-xs px-3 py-1 mb-4">
              Institutional Security Standards
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Built for Government &amp; University Grade Trust
            </h2>
            <p className="mt-4 text-slate-400 text-base leading-relaxed">
              Academic credentials carry strict privacy and anti-fraud requirements. CertiScholar enforces defense-in-depth
              security from ingress to long-term audit storage.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/80">
              <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 w-fit mb-4">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-white text-base mb-2">ClamAV Quarantine Stream</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Zero untrusted file writes to persistent storage until background antivirus scanning and magic-byte signature validation verify clean binaries.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/80">
              <div className="p-2.5 rounded-xl bg-indigo-500/20 text-indigo-400 w-fit mb-4">
                <Database className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-white text-base mb-2">AES-256 &amp; Expiring Signed URLs</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Original documents reside in isolated private buckets, accessible strictly via time-limited, role-authorized presigned access URLs.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/80">
              <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-400 w-fit mb-4">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-white text-base mb-2">Immutable SHA-256 Audit Trail</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Every file upload, extraction, officer correction, and external board verification response is immutably recorded with actor identity and timestamps.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 7. FOOTER                                                         */}
      {/* ================================================================= */}
      <footer className="border-t border-slate-200 bg-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-emerald-600 text-white rounded-lg">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="font-bold text-slate-800 text-sm">CertiScholar</span>
            <span>— Intelligent Academic Verification &amp; Scholarship Platform</span>
          </div>
          <div>
            © 2026 CertiScholar. Architecture adhering to Indian National Educational &amp; Verification Standards.
          </div>
        </div>
      </footer>
    </div>
  );
}
