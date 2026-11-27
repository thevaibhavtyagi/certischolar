import React from 'react';
import Link from 'next/link';
import { ScanFrameMark } from './ScanFrameMark';
import { Wordmark } from './Wordmark';
import { cn } from '../../lib/utils';

export interface LogoProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark' | 'auto';
  showWordmark?: boolean;
  href?: string;
}

/**
 * Official CertiScholar Brand Lockup
 * Combines ScanFrameMark and Newsreader Wordmark with exact clear space rules.
 * Clear space on all sides = the seal dot's diameter (~27% mark width).
 * Minimum full lockup width: 96px. Below 96px, use the mark alone.
 * Blueprint Chapter 4, Page 37.
 */
export function Logo({
  size = 'md',
  variant = 'auto',
  showWordmark = true,
  href = '/',
  className,
  ...props
}: LogoProps) {
  const markSize = {
    sm: 24,
    md: 32,
    lg: 40,
  }[size];

  const wordmarkSize = {
    sm: 'sm' as const,
    md: 'md' as const,
    lg: 'lg' as const,
  }[size];

  const markFrameColor = {
    light: '#FFFFFF',
    dark: '#0A0A0A',
    auto: 'currentColor',
  }[variant];

  const content = (
    <span className={cn('inline-flex items-center gap-2.5 transition-opacity hover:opacity-95', className)}>
      <ScanFrameMark
        size={markSize}
        frameColor={markFrameColor}
        className="shrink-0"
      />
      {showWordmark && (
        <Wordmark
          size={wordmarkSize}
          variant={variant}
          className="leading-none"
        />
      )}
    </span>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-lens-600 rounded-md" {...props}>
        {content}
      </Link>
    );
  }

  return content;
}
