import React from 'react';
import type { IconProps } from './ScanBoxIcon';

/**
 * LedgerLockIcon (`ledger-lock`)
 * Immutable, append-only audit trail and cryptographic ledger verification.
 * Document sheet with integrated cryptographic padlock.
 * Blueprint Chapter 4, Page 35.
 * 24x24 grid, 2px padding, round caps and joins.
 */
export function LedgerLockIcon({
  size = 20,
  strokeWidth = 1.75,
  className,
  ...props
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Ledger document sheet */}
      <path d="M6 3H14A2 2 0 0 1 16 5V12" />
      <path d="M4 5V19A2 2 0 0 0 6 21H11" />
      <path d="M8 8H12" />
      <path d="M8 12H10" />

      {/* Cryptographic Padlock body */}
      <rect x="14" y="14" width="7" height="6" rx="1" />
      {/* Padlock shackle */}
      <path d="M15.5 14V12.5A2 2 0 0 1 19.5 12.5V14" />
    </svg>
  );
}
