'use client';

import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { Logo } from '../../components/brand';
import { Button } from '../../components/ui/button';
import { TrustRail } from '../../components/domain/TrustRail';

export default function TrustMethodologyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-lens-600 selection:text-white">
      {/* ================================================================= */}
      {/* 1. PUBLIC HEADER                                                  */}
      {/* ================================================================= */}
      <header className="border-b border-slate-200/90 bg-white/95 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center">
            <Logo size="md" variant="dark" href="/" />
          </div>

          <div className="flex items-center gap-6 sm:gap-8">
            <nav className="hidden sm:flex items-center gap-6 text-xs sm:text-sm font-medium text-slate-600">
              <Link href="/" className="hover:text-lens-700 transition-colors">
                Overview
              </Link>
              <Link href="/#pipeline" className="hover:text-lens-700 transition-colors">
                Pipeline
              </Link>
              <Link href="/#security" className="hover:text-lens-700 transition-colors">
                Security
              </Link>
            </nav>

            <Link href="/login">
              <Button
                size="sm"
                className="bg-lens-600 hover:bg-lens-700 text-white font-medium text-xs sm:text-sm px-4 py-2 rounded-lg shadow-xs"
              >
                Sign in to your desk
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* 2. PAGE HERO                                                      */}
      {/* ================================================================= */}
      <section className="bg-white border-b border-slate-200 pt-16 pb-16 lg:pt-20 lg:pb-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lens-50 border border-lens-200 text-lens-800 text-xs font-semibold mb-4">
            <span>Evidence &amp; Governance Whitepaper</span>
            <span>·</span>
            <span className="font-mono">Screen P2</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-ink-900 tracking-tight leading-[1.1]">
            Trust &amp; Verification Methodology
          </h1>

          <p className="mt-5 text-lg sm:text-xl text-slate-600 leading-relaxed font-sans max-w-2xl mx-auto">
            Why CertiScholar never says &ldquo;authentic&rdquo; or &ldquo;genuine&rdquo; without an issuing authority.
          </p>

          <div className="mt-8 flex justify-center">
            <div className="inline-flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700">
              <span className="font-semibold text-ink-900">Document Trust Ladder:</span>
              <TrustRail tier="Confirmed" isConfirmedReal={true} size="sm" />
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. CORE PRINCIPLE: THE TRUST BOUNDARY                             */}
      {/* ================================================================= */}
      <section className="py-16 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="prose prose-slate max-w-none text-slate-700 text-sm sm:text-base leading-relaxed space-y-6">
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink-900 tracking-tight">
            1. The Cardinal Rule of Evidence
          </h2>
          <p>
            In academic credential verification and scholarship administration, high OCR confidence is often confused with authenticity.
            A modern neural OCR model can transcribe a forged PDF marksheet with 99.8% character confidence.
            However, <strong>legibility is not veracity</strong>.
          </p>
          <p>
            CertiScholar was engineered from first principles around a strict epistemic boundary:
            <strong> no machine model and no standalone algorithm may declare an educational certificate to be &ldquo;authentic&rdquo;.</strong>
            The platform only establishes what was observed, what was mathematically audited, and what a sanctioned registry answered.
          </p>

          <div className="p-5 rounded-xl bg-ink-900 text-white my-8 shadow-sm not-prose">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-6 h-6 text-lens-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-base text-white font-sans">
                  The Institutional Honesty Covenant (Brief §17)
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                  &ldquo;CertiScholar does not decide whether a document is genuine. It shows what was read, what was checked, and what an issuing authority confirmed.&rdquo;
                </p>
              </div>
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink-900 tracking-tight pt-6">
            2. The Three Tiers of the Trust Ladder
          </h2>
          <p>
            Every credential and extracted data point in CertiScholar belongs exclusively to one of three hierarchical tiers:
          </p>
        </div>

        {/* The 3 Tiers Detailed Breakdown Cards */}
        <div className="space-y-6 mt-8">
          {/* Tier 1 */}
          <div className="p-6 rounded-xl bg-white border border-lens-200 shadow-xs">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-lens-100 text-lens-800 font-mono font-bold flex items-center justify-center text-xs">
                1
              </span>
              <h3 className="text-lg font-bold text-ink-900 font-sans">Read · Machine Observation</h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-lens-50 text-lens-700 border border-lens-200 ml-auto">
                Lens Teal Token
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pl-10">
              The platform rasterizes the document with PyMuPDF, executes spatial OCR, and normalizes candidate tokens into coordinate boxes.
              Each value carries a confidence metric (e.g. 0.99).
              <strong> What this means:</strong> The computer was able to read these characters from the pixel grid.
              <strong> What this does not mean:</strong> The document is authentic or mathematically consistent.
            </p>
          </div>

          {/* Tier 2 */}
          <div className="p-6 rounded-xl bg-white border border-indigo-200 shadow-xs">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-800 font-mono font-bold flex items-center justify-center text-xs">
                2
              </span>
              <h3 className="text-lg font-bold text-ink-900 font-sans">Checked · Human Review &amp; Arithmetic Reconciliation</h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200 ml-auto">
                Indigo Token
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pl-10">
              The system executes cross-field arithmetic checks (sum of marks obtained versus maximum aggregate, and percentage derivation).
              A verified human officer inspects any flagged discrepancy in the 3-pane desk.
              Any field correction requires a mandatory reason and is logged in the append-only audit trail.
              <strong> What this means:</strong> Internal arithmetic is reconciled, and a human officer took legal responsibility for the review.
              <strong> What this does not mean:</strong> The issuing institution validated the record.
            </p>
          </div>

          {/* Tier 3 */}
          <div className="p-6 rounded-xl bg-white border border-seal-300 shadow-xs ring-1 ring-seal-500/10">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-seal-100 text-seal-800 font-mono font-bold flex items-center justify-center text-xs">
                3
              </span>
              <h3 className="text-lg font-bold text-ink-900 font-sans">Confirmed · Issuing Authority Cross-Reference</h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-seal-50 text-seal-800 border border-seal-300 ml-auto font-bold">
                Reserved Seal Green
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pl-10">
              CertiScholar transmits a cryptographically signed query to an official authority gateway:
              DigiLocker NAD (National Academic Depository), CBSE Registry, or a State Revenue Depository.
              If and only if the authority responds with a positive cryptographic match, the credential reaches Confirmed status and receives the Seal Green mark.
            </p>
          </div>
        </div>

        {/* The Reserved-Color Rule */}
        <div className="mt-12 p-6 rounded-xl bg-amber-50/70 border border-amber-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-sm sm:text-base text-amber-950 font-sans">
                The Reserved-Colour Rule
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-amber-900 leading-relaxed font-sans">
                In CertiScholar, <strong>Seal Green (#0F7A4F) is reserved exclusively for two events:</strong>
                an authorised issuing authority confirmed the record, or an official scholarship committee awarded a bursary.
                Seal Green is <em>never</em> used for OCR success, file upload success, arithmetic consistency, or generic form submission.
                This guarantees that green is never misread as institutional validation.
              </p>
            </div>
          </div>
        </div>

        {/* The Simulated Provider Protocol */}
        <div className="mt-8 p-6 rounded-xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
              SIMULATED PROTOCOL
            </span>
            <h3 className="font-bold text-sm sm:text-base text-ink-900 font-sans">
              Non-Production Simulation Handling
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-sans">
            When running in staging or development environments where real DigiLocker credentials are unavailable, mock providers are explicitly tagged as <strong>SIMULATED</strong> with hatched amber styling.
            Simulated providers never press the green seal, ensuring test runs can never be mistaken for authentic verification records.
          </p>
        </div>

        {/* Technical Security Architecture */}
        <div className="mt-12 pt-10 border-t border-slate-200">
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink-900 tracking-tight mb-6">
            3. Technical Security Architecture
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
            <div className="p-4 rounded-lg bg-white border border-slate-200 space-y-1.5">
              <span className="font-mono text-lens-700 font-bold">STREAM SANITIZATION</span>
              <p className="font-semibold text-ink-900 text-sm">ClamAV Antivirus Socket</p>
              <p className="text-slate-600 text-xs">
                Incoming binary streams are scanned in-memory via TCP socket before disk serialization.
              </p>
            </div>
            <div className="p-4 rounded-lg bg-white border border-slate-200 space-y-1.5">
              <span className="font-mono text-lens-700 font-bold">TAMPER-EVIDENCE</span>
              <p className="font-semibold text-ink-900 text-sm">SHA-256 Digest Sealing</p>
              <p className="text-slate-600 text-xs">
                File bytes are fingerprinted immediately at intake. Byte modifications break verification integrity.
              </p>
            </div>
            <div className="p-4 rounded-lg bg-white border border-slate-200 space-y-1.5">
              <span className="font-mono text-lens-700 font-bold">MEMORY ISOLATION</span>
              <p className="font-semibold text-ink-900 text-sm">PyMuPDF Sandboxing</p>
              <p className="text-slate-600 text-xs">
                PDF rasterization runs under strict memory caps, mitigating polyglot buffer exploitation.
              </p>
            </div>
            <div className="p-4 rounded-lg bg-white border border-slate-200 space-y-1.5">
              <span className="font-mono text-lens-700 font-bold">IMMUTABLE AUDIT</span>
              <p className="font-semibold text-ink-900 text-sm">Append-Only Event Ledger</p>
              <p className="text-slate-600 text-xs">
                Module M10 records state changes, officer timestamps, and justifications in a read-only stream.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Navigation CTA */}
        <div className="mt-16 pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link href="/" className="text-xs font-bold text-slate-600 hover:text-ink-900 transition-colors">
            ← Return to Homepage
          </Link>
          <Link href="/login">
            <Button className="bg-lens-600 hover:bg-lens-700 text-white font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl shadow-xs gap-2">
              <span>Sign in to verify documents</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-ink-950 text-slate-400 py-8 border-t border-ink-900 text-xs mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-slate-500 font-sans">
          &copy; 2026 CertiScholar. Educational credential verification and scholarship eligibility platform. Built to WCAG 2.2 AA.
        </div>
      </footer>
    </div>
  );
}
