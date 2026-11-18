import React from 'react';

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number;
}

/**
 * ScanBoxIcon (`scan-box`)
 * Document intake, 'Read' stage. Corner brackets targeting an extracted region.
 * Blueprint Chapter 4, Page 35.
 * 24x24 grid, 2px padding, round caps and joins.
 */
export function ScanBoxIcon({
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
      {/* 4 Corner Targeting Brackets */}
      <path d="M4 8V6A2 2 0 0 1 6 4H8" />
      <path d="M16 4H18A2 2 0 0 1 20 6V8" />
      <path d="M20 16V18A2 2 0 0 1 18 20H16" />
      <path d="M8 20H6A2 2 0 0 1 4 18V16" />
      {/* Center Extracted Target Reticle */}
      <rect x="8.5" y="9" width="7" height="6" rx="1" />
    </svg>
  );
}
