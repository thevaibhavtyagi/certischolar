import React from 'react';
import type { IconProps } from './ScanBoxIcon';

/**
 * QuotaTokenIcon (`quota-token`)
 * Scholarship award quota, allocated seats, remaining places.
 * Quota coin badge on stepped institutional foundation bars.
 * Blueprint Chapter 4, Page 35.
 * 24x24 grid, 2px padding, round caps and joins.
 */
export function QuotaTokenIcon({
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
      {/* Quota Coin */}
      <circle cx="12" cy="8" r="4" />
      {/* Coin Center Key Mark */}
      <path d="M12 6.5V9.5" />
      <path d="M10.8 8H13.2" />
      {/* Stepped Allocation Base Bars */}
      <path d="M4 18H20" />
      <path d="M7 21H17" />
    </svg>
  );
}
