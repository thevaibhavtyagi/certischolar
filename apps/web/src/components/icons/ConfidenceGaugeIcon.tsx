import React from 'react';
import type { IconProps } from './ScanBoxIcon';

/**
 * ConfidenceGaugeIcon (`confidence-gauge`)
 * Confidence scores and thresholds. Calibrated radial meter with needle indicator.
 * Blueprint Chapter 4, Page 35.
 * 24x24 grid, 2px padding, round caps and joins.
 */
export function ConfidenceGaugeIcon({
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
      {/* 180-degree semi-circular dial arch */}
      <path d="M4 17A8 8 0 0 1 20 17" />
      {/* Top calibration tick mark */}
      <path d="M12 6.5V7.7" />
      {/* Indicator needle to high confidence zone */}
      <path d="M12 17L15.5 12.5" />
      {/* Center pivot hub circle */}
      <circle cx="12" cy="17" r="1" />
    </svg>
  );
}
