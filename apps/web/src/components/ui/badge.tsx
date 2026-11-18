import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium transition-colors select-none',
  {
    variants: {
      variant: {
        default:
          'bg-lens-100 text-lens-700 border-lens-200/80',
        read:
          'bg-lens-100 text-lens-700 border-lens-300/60 font-mono',
        info:
          'bg-lens-100 text-lens-700 border-lens-300/60',
        checked:
          'bg-indigo-100 text-indigo-700 border-indigo-300/60 font-mono',
        confirmed:
          'bg-seal-100 text-seal-700 border-seal-500/40 font-semibold',
        success:
          'bg-seal-100 text-seal-700 border-seal-500/40',
        warning:
          'bg-amber-100 text-amber-700 border-amber-300/60',
        danger:
          'bg-crimson-100 text-crimson-700 border-crimson-300/60',
        destructive:
          'bg-crimson-100 text-crimson-700 border-crimson-300/60',
        simulated:
          'bg-amber-100 text-amber-700 border-dashed border-amber-500/80 uppercase font-mono tracking-wider',
        neutral:
          'bg-slate-100 text-slate-700 border-slate-200',
        secondary:
          'bg-slate-100 text-slate-700 border-slate-200',
        outline:
          'bg-transparent text-slate-700 border-slate-300',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
