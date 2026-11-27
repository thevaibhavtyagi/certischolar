import React from 'react';
import Link from 'next/link';
import { ScanFrameMark } from '../../components/brand';

export default function AuthRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col lg:grid lg:grid-cols-12 bg-white">
      {/* Mobile / Tablet Slim Brand Header (< 1024px — Blueprint p. 60 item 1) */}
      <header className="lg:hidden bg-ink-900 text-white px-6 py-4 flex items-center justify-between border-b border-ink-800 select-none">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <ScanFrameMark size={24} frameColor="#FFFFFF" dotColor="#E27335" ringColor="#EA8B54" />
          <span className="font-serif font-medium text-[20px] tracking-tight text-white">CertiScholar</span>
        </Link>
        <span className="text-[12px] text-zinc-300">Every decision, traceable.</span>
      </header>

      {/* Desktop Left Ink 900 Brand Panel (≥ 1024px — Blueprint p. 60 item 1) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 bg-ink-900 text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden border-r border-ink-800 select-none">
        {/* Subtle Warm Editorial Atmospheric Layer */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(226,115,53,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(255,255,255,0.03),transparent_55%)]"
          aria-hidden="true"
        />

        {/* Top Brand Lockup */}
        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <ScanFrameMark size={28} frameColor="#FFFFFF" dotColor="#E27335" ringColor="#EA8B54" />
            <span className="font-serif font-medium text-[22px] tracking-tight text-white group-hover:text-zinc-200 transition-colors">
              CertiScholar
            </span>
          </Link>
        </div>

        {/* Center Promise Copy (exact wording from Blueprint p. 60) */}
        <div className="relative z-10 max-w-[380px] my-auto">
          <h2 className="font-serif font-medium text-[40px] xl:text-[44px] leading-[1.08] tracking-[-0.015em] text-white">
            Every decision,<br />traceable to the page.
          </h2>
          <p className="mt-4 text-[15px] leading-[1.6] text-zinc-300">
            Sign in to review documents, track your application or manage awards.
          </p>
        </div>

        {/* Oversized Scan Frame + Seal Watermark (bottom-right of brand panel, warm-themed) */}
        <div className="pointer-events-none absolute -right-14 top-1/2 -translate-y-1/4 opacity-[0.075]" aria-hidden="true">
          <svg width="340" height="340" viewBox="0 0 48 48" fill="none">
            <path d="M8 18V12C8 9.79086 9.79086 8 12 8H18" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M30 8H33.5L40 14.5V18" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M8 30V36C8 38.2091 9.79086 40 12 40H18" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M40 30V36C40 38.2091 38.2091 40 36 40H30" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
            <circle cx="24" cy="24" r="11.2" stroke="#EA8B54" strokeWidth="1.6"/>
            <circle cx="24" cy="24" r="6.6" fill="#E27335"/>
          </svg>
        </div>

        {/* Bottom Honesty Line (exact wording from Blueprint p. 60) */}
        <div className="relative z-10 text-[12px] leading-[1.55] text-zinc-400 border-t border-white/10 pt-5 max-w-[400px]">
          CertiScholar presents extraction and consistency assessments. Confirmation of authenticity comes only from an authorised issuing source.
        </div>
      </aside>

      {/* Right Form Surface (Single task per screen, same card width as sign-in — Blueprint pp. 60–62) */}
      <main className="flex-1 lg:col-span-7 xl:col-span-7 bg-white flex flex-col items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-[400px]">
          {children}
        </div>
      </main>
    </div>
  );
}
