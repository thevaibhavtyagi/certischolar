import React from 'react';
import { cn } from '../../lib/utils';

export interface WordmarkProps extends React.HTMLAttributes<HTMLSpanElement> {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'light' | 'dark' | 'auto';
}

/**
 * Official CertiScholar Wordmark
 * Derived strictly from Blueprint Chapter 4, Page 37-38.
 * Rendered in Newsreader variable serif font (Medium weight 520).
 */
export function Wordmark({
  size = 'md',
  variant = 'auto',
  className,
  ...props
}: WordmarkProps) {
  const sizeClasses = {
    sm: 'text-base tracking-tight',
    md: 'text-xl tracking-tight',
    lg: 'text-2xl tracking-tight',
    xl: 'text-3xl tracking-tight',
  }[size];

  const variantClasses = {
    light: 'text-white',
    dark: 'text-ink-900',
    auto: 'text-ink-900 dark:text-white',
  }[variant];

  return (
    <span
      className={cn(
        'font-serif select-none',
        sizeClasses,
        variantClasses,
        className
      )}
      style={{ fontWeight: 520, ...props.style }}
      {...props}
    >
      CertiScholar
    </span>
  );
}
