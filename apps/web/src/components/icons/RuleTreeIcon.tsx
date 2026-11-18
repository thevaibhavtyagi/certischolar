import React from 'react';
import type { IconProps } from './ScanBoxIcon';

/**
 * RuleTreeIcon (`rule-tree`)
 * Decision tree, conditional scholarship rules, and eligibility logic nodes.
 * Hierarchical decision root branching into condition evaluation nodes.
 * Blueprint Chapter 4, Page 35.
 * 24x24 grid, 2px padding, round caps and joins.
 */
export function RuleTreeIcon({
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
      {/* Root Decision Node */}
      <circle cx="12" cy="5" r="2" />
      {/* Branching Tree Path */}
      <path d="M12 7V10" />
      <path d="M6 15V10H18V15" />
      {/* Child Condition Nodes */}
      <circle cx="6" cy="17" r="2" />
      <circle cx="18" cy="17" r="2" />
    </svg>
  );
}
