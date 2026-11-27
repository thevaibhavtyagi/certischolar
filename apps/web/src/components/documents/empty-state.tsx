import React from 'react';
import Link from 'next/link';
import { FileQuestion, UploadCloud, Plus } from 'lucide-react';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

interface EmptyStateProps {
  icon?: React.ElementType;
  title: string;
  description: string;
  actionHref?: string;
  actionText?: string;
  onActionClick?: () => void;
  className?: string;
}

export function EmptyState({
  icon: Icon = FileQuestion,
  title,
  description,
  actionHref,
  actionText,
  onActionClick,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center p-12 bg-white rounded-xl border border-dashed border-slate-300 shadow-xs',
        className
      )}
    >
      <div className="h-16 w-16 rounded-2xl bg-lens-50 border border-lens-200 flex items-center justify-center text-lens-600 mb-4 shadow-sm">
        <Icon className="h-8 w-8" />
      </div>
      <h3 className="text-lg font-semibold text-ink-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500 max-w-sm mb-6">{description}</p>

      {actionHref && actionText && (
        <Link href={actionHref}>
          <Button className="bg-lens-600 hover:bg-lens-700 text-white gap-2">
            <UploadCloud className="h-4 w-4" />
            <span>{actionText}</span>
          </Button>
        </Link>
      )}

      {!actionHref && actionText && onActionClick && (
        <Button onClick={onActionClick} className="bg-lens-600 hover:bg-lens-700 text-white gap-2">
          <Plus className="h-4 w-4" />
          <span>{actionText}</span>
        </Button>
      )}
    </div>
  );
}
