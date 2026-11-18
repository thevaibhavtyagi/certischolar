import React from 'react';
import type { IconProps } from './ScanBoxIcon';

/**
 * PipelineRunIcon (`pipeline-run`)
 * Pipeline processing, live run status, multi-stage state.
 * Three sequential stage nodes linked with active execution pointer.
 * Blueprint Chapter 4, Page 35.
 * 24x24 grid, 2px padding, round caps and joins.
 */
export function PipelineRunIcon({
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
      {/* 3 Sequential Stage Nodes */}
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
      {/* Stage Connectors */}
      <path d="M7 12H10" />
      <path d="M14 12H17" />
      {/* Active Run Status Pointer */}
      <path d="M12 5V8" />
      <path d="M10.5 6.5L12 5L13.5 6.5" />
    </svg>
  );
}
