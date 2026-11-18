import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-all duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lens-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ring-offset-background select-none cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-lens-600 text-white shadow-subtle hover:bg-lens-700 active:bg-lens-700 focus-visible:ring-lens-600',
        primary:
          'bg-lens-600 text-white shadow-subtle hover:bg-lens-700 active:bg-lens-700 focus-visible:ring-lens-600',
        secondary:
          'bg-slate-100 text-slate-700 border border-slate-200/80 shadow-subtle hover:bg-slate-200/90 active:bg-slate-200 text-slate-800 focus-visible:ring-slate-400',
        outline:
          'border border-slate-200 bg-white text-slate-700 shadow-subtle hover:bg-slate-50 hover:text-ink-900 hover:border-slate-300 focus-visible:ring-lens-600',
        ghost:
          'text-slate-600 hover:bg-slate-100 hover:text-ink-900 focus-visible:ring-slate-300',
        destructive:
          'bg-crimson-600 text-white shadow-subtle hover:bg-crimson-700 active:bg-crimson-700 focus-visible:ring-crimson-500',
        award:
          'bg-seal-600 text-white shadow-subtle hover:bg-seal-700 active:bg-seal-700 focus-visible:ring-seal-600',
        link: 'text-lens-600 underline-offset-4 hover:underline hover:text-lens-700 p-0 h-auto font-normal',
      },
      size: {
        default: 'h-[34px] px-3.5 py-1.5',
        sm: 'h-7 rounded px-2.5 text-xs',
        lg: 'h-10 rounded-md px-5 text-sm',
        icon: 'h-[34px] w-[34px] p-0',
        'icon-sm': 'h-7 w-7 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-current" />
            <span className="opacity-90">{children}</span>
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
