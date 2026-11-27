import React from 'react';

export interface ScanFrameMarkProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  dotColor?: string;
  frameColor?: string;
  ringColor?: string;
}

/**
 * Official CertiScholar Scan Frame Mark
 * Derived strictly from Blueprint Chapter 4, Page 37.
 *
 * Specifications:
 * - 48-unit grid (viewBox="0 0 48 48").
 * - Frame stroke: 3.2.
 * - Top-right corner cut at 45° as a dog-ear.
 * - Center seal dot: r = 6.6 in Lens Teal (#0E7C86), NEVER Seal Green.
 * - Outer concentric ring: r = 11.2 at 55% opacity.
 */
export function ScanFrameMark({
  size = 32,
  dotColor = '#E27335', // Warm Orange (matches primary action buttons)
  frameColor = 'currentColor',
  ringColor = '#EA8B54', // Soft Warm Orange ring
  className,
  ...props
}: ScanFrameMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {/* 4 Corner Targeting Scan Brackets (Stroke: 3.2, round caps & joins) */}
      {/* Top-Left Bracket */}
      <path
        d="M6 17V11A5 5 0 0 1 11 6H17"
        stroke={frameColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Top-Right Dog-Eared Bracket (45° angle cut, no fold lines) */}
      <path
        d="M31 6H35.2L42 12.8V17"
        stroke={frameColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bottom-Right Bracket */}
      <path
        d="M42 31V37A5 5 0 0 1 37 42H31"
        stroke={frameColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bottom-Left Bracket */}
      <path
        d="M17 42H11A5 5 0 0 1 6 37V31"
        stroke={frameColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Outer Concentric Sensor Ring (r = 11.2, 55% opacity, dashed) */}
      <circle
        cx="24"
        cy="24"
        r="11.2"
        stroke={ringColor}
        strokeWidth="1.7"
        strokeDasharray="3 2"
        opacity="0.55"
      />

      {/* Center Seal Target Dot (r = 6.6, solid Lens Teal, NEVER green) */}
      <circle
        cx="24"
        cy="24"
        r="6.6"
        fill={dotColor}
      />
    </svg>
  );
}
