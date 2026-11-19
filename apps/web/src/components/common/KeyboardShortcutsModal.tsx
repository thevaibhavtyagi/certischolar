'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Keyboard } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ShortcutItem {
  keys: string[];
  description: string;
  category: 'Global' | 'Review Desk' | 'Navigation';
}

const SHORTCUTS: ShortcutItem[] = [
  { keys: ['⌘', 'K'], description: 'Open Command Palette & Search', category: 'Global' },
  { keys: ['?'], description: 'Open Keyboard Shortcuts', category: 'Global' },
  { keys: ['G', 'then', 'D'], description: 'Go directly to Desk / Dashboard', category: 'Navigation' },
  { keys: ['Esc'], description: 'Close modals, drawers, and overlays', category: 'Global' },
  { keys: ['J'], description: 'Select next field in review', category: 'Review Desk' },
  { keys: ['K'], description: 'Select previous field in review', category: 'Review Desk' },
  { keys: ['E'], description: 'Edit selected field inline', category: 'Review Desk' },
  { keys: ['Enter'], description: 'Confirm & save inline field edit', category: 'Review Desk' },
  { keys: ['⌘', '↵'], description: 'Approve document & advance', category: 'Review Desk' },
  { keys: ['R'], description: 'Return document for correction', category: 'Review Desk' },
  { keys: ['X'], description: 'Reject document with reason', category: 'Review Desk' },
  { keys: ['N'], description: 'Open next document in queue', category: 'Review Desk' },
  { keys: ['Alt'], description: 'Hold to reveal all OCR word regions', category: 'Review Desk' },
];

export function KeyboardShortcutsModal({ open, onOpenChange }: KeyboardShortcutsModalProps) {
  const categories = ['Global', 'Navigation', 'Review Desk'] as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1.5 rounded-lg bg-lens-100 dark:bg-lens-900/60 text-lens-700 dark:text-lens-300">
              <Keyboard className="w-4 h-4" />
            </div>
            <DialogTitle className="text-base font-semibold text-ink-900 dark:text-slate-100">
              Keyboard Shortcuts
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Speed through verification, navigation, and review without leaving the keyboard.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {categories.map((cat) => {
            const items = SHORTCUTS.filter((s) => s.category === cat);
            if (!items.length) return null;

            return (
              <div key={cat} className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {cat}
                </h4>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/60 overflow-hidden">
                  {items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-2 text-xs bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        {item.description}
                      </span>
                      <div className="flex items-center gap-1">
                        {item.keys.map((k, kIdx) =>
                          k === 'then' ? (
                            <span key={kIdx} className="text-[10px] text-slate-400 font-sans px-0.5">
                              then
                            </span>
                          ) : (
                            <kbd
                              key={kIdx}
                              className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-medium text-slate-600 dark:text-slate-300 shadow-2xs"
                            >
                              {k}
                            </kbd>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
