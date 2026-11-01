import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-indigo-600 text-white shadow hover:bg-indigo-700',
        secondary:
          'border-transparent bg-slate-100 text-slate-800 hover:bg-slate-200/80',
        destructive:
          'border-transparent bg-red-100 text-red-700 border-red-200 hover:bg-red-200/80',
        success:
          'border-transparent bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200/80',
        warning:
          'border-transparent bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200/80',
        info:
          'border-transparent bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200/80',
        outline: 'text-slate-700 border-slate-300',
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
