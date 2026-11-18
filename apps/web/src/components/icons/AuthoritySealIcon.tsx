import React from 'react';
import type { IconProps } from './ScanBoxIcon';

/**
 * AuthoritySealIcon (`authority-seal`)
 * Strictly reserved for 'Confirmed by authority' and official scholarship awards.
 * Notary scalloped seal with central circular emblem.
 * Blueprint Chapter 4, Page 35.
 * 24x24 grid, 2px padding, round caps and joins.
 */
export function AuthoritySealIcon({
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
      {/* 24-point scalloped notary seal boundary */}
      <path d="M12 3L14.1 4.5L16.7 4.2L17.7 6.6L20 7.9L19.6 10.5L21 12L19.6 14.2L20 16.8L17.7 18.1L16.7 20.5L14.1 20.2L12 21L9.9 19.5L7.3 19.8L6.3 17.4L4 16.1L4.4 13.5L3 12L4.4 9.8L4 7.2L6.3 5.9L7.3 3.5L9.9 3.8Z" />
      {/* Central circular authority emblem */}
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
