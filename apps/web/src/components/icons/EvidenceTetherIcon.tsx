import React from 'react';
import type { IconProps } from './ScanBoxIcon';

/**
 * EvidenceTetherIcon (`evidence-tether`)
 * Field <-> source region link. Top-left field box connected via tether line to source region anchor.
 * Blueprint Chapter 4, Page 35.
 * 24x24 grid, 2px padding, round caps and joins.
 */
export function EvidenceTetherIcon({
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
      {/* Field Box */}
      <rect x="3" y="4" width="8" height="5" rx="1" />
      {/* Tether Connector Curve */}
      <path d="M7 9V13A3 3 0 0 0 10 16H15" />
      {/* Source Region Anchor Circle */}
      <circle cx="18" cy="16" r="2.2" />
    </svg>
  );
}
