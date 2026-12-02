'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { isRouteAllowedForRole } from '../../lib/rbac';

interface BreadcrumbsProps {
  role?: string;
  className?: string;
}

const ROLE_DISPLAY_NAMES: Record<string, string> = {
  student: 'Student',
  verification_officer: 'Verification Officer',
  scholarship_officer: 'Scholarship Officer',
  admin: 'Administrator',
};

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Workspace Desk',
  documents: 'Documents',
  upload: 'Upload',
  review: 'Review Workspace',
  scholarships: 'Scholarships',
  triage: 'Award & Triage',
  recommendations: 'Recommendations',
  timeline: 'Application Journey',
  applications: 'Applications',
  profile: 'Profile & Security',
  admin: 'Oversight',
  staff: 'Staff & Officers',
  configuration: 'Configuration',
  rules: 'Scholarship Rules',
  health: 'System Health',
  audit: 'Audit Trail',
  reports: 'Operational Reports',
  'domain-test': 'Domain UI Audit',
};

export function Breadcrumbs({ role = 'student', className }: BreadcrumbsProps) {
  const pathname = usePathname();

  // Break pathname into segments
  const rawSegments = pathname.split('/').filter(Boolean);

  // If on home/dashboard, display 2 levels: Role > Workspace Desk
  if (rawSegments.length === 0 || (rawSegments.length === 1 && rawSegments[0] === 'dashboard')) {
    return (
      <nav aria-label="Breadcrumb" className={cn('flex items-center gap-1.5 text-[13px] text-slate-500', className)}>
        <span className="font-medium text-slate-500 dark:text-slate-400">
          {ROLE_DISPLAY_NAMES[role] || 'Workspace'}
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 shrink-0" />
        <span className="font-semibold text-ink-900 dark:text-slate-200">
          Desk
        </span>
      </nav>
    );
  }

  // Build items (max 3 levels per Blueprint page 63)
  const items: { label: string; href: string; isLast: boolean }[] = [];

  let accumulatedPath = '';
  // Limit to at most 2 trailing segments after role
  const segments = rawSegments.slice(0, 2);

  segments.forEach((seg, idx) => {
    accumulatedPath += `/${seg}`;
    const isLast = idx === segments.length - 1;
    // Map recognized route or humanize
    const label = ROUTE_LABELS[seg] || decodeURIComponent(seg).replace(/[-_]/g, ' ');
    items.push({
      label,
      href: accumulatedPath,
      isLast,
    });
  });

  return (
    <nav aria-label="Breadcrumb" className={cn('flex items-center gap-1.5 text-xs text-slate-500 min-w-0 whitespace-nowrap', className)}>
      <Link
        href="/dashboard"
        className="font-medium text-slate-500 dark:text-slate-400 hover:text-ink-900 dark:hover:text-white transition-colors whitespace-nowrap truncate max-w-[135px] xl:max-w-none"
      >
        {ROLE_DISPLAY_NAMES[role] || 'Workspace'}
      </Link>

      {items.map((item) => {
        const canLink = !item.isLast && isRouteAllowedForRole(item.href, role);
        return (
          <React.Fragment key={item.href}>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 shrink-0" />
            {item.isLast ? (
              <span className="font-semibold text-ink-900 dark:text-slate-100 capitalize truncate max-w-[140px] xl:max-w-[200px]">
                {item.label}
              </span>
            ) : canLink ? (
              <Link
                href={item.href}
                className="font-medium text-slate-500 dark:text-slate-400 hover:text-ink-900 dark:hover:text-white transition-colors capitalize truncate max-w-[110px] xl:max-w-[150px]"
              >
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-slate-400 dark:text-slate-500 capitalize truncate max-w-[110px] xl:max-w-[150px]">
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
