'use client';

import React from 'react';
import { Toaster as Sonner } from 'sonner';

type ToasterProps = React.ComponentProps<typeof Sonner>;

export const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      richColors
      position="top-right"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-white group-[.toaster]:text-slate-900 group-[.toaster]:border-slate-200 group-[.toaster]:shadow-lg group-[.toaster]:rounded-lg font-sans',
          description: 'group-[.toast]:text-slate-500 text-xs',
          actionButton:
            'group-[.toast]:bg-indigo-600 group-[.toast]:text-white group-[.toast]:rounded-md font-medium text-xs',
          cancelButton:
            'group-[.toast]:bg-slate-100 group-[.toast]:text-slate-600 group-[.toast]:rounded-md text-xs',
        },
      }}
      {...props}
    />
  );
};
