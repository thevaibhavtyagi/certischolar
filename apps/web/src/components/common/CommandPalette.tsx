'use client';

import React, { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
  CommandShortcut,
} from '../ui/command';
import {
  LayoutDashboard,
  FileText,
  UploadCloud,
  Award,
  History,
  Sparkles,
  ClipboardList,
  Sliders,
  BarChart3,
  User,
  Users,
  LogOut,
  Keyboard,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../hooks/use-auth';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenShortcuts?: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onOpenShortcuts,
}: CommandPaletteProps) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [, startTransition] = useTransition();

  const role = user?.role || 'student';

  const navigateTo = (path: string) => {
    onOpenChange(false);
    startTransition(() => {
      router.push(path);
    });
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search documents, applications, destinations... (⌘K)" />
      <CommandList>
        <CommandEmpty>No matching destinations or commands found.</CommandEmpty>

        {/* Group 1: Documents */}
        <CommandGroup heading="Documents">
          <CommandItem
            onSelect={() => navigateTo('/documents')}
            className="flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-lens-600 dark:text-lens-400" />
              <span>
                {role === 'verification_officer'
                  ? 'All Ingested Documents'
                  : role === 'scholarship_officer'
                  ? 'Candidate Records'
                  : role === 'admin'
                  ? 'Global Documents Repository'
                  : 'My Documents Repository'}
              </span>
            </div>
            <CommandShortcut>G D</CommandShortcut>
          </CommandItem>

          {(role === 'student' || role === 'admin') && (
            <CommandItem
              onSelect={() => navigateTo('/documents/upload')}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <UploadCloud className="h-4 w-4 text-lens-600 dark:text-lens-400" />
                <span>Upload New Document</span>
              </div>
              <CommandShortcut>U</CommandShortcut>
            </CommandItem>
          )}

          {role === 'verification_officer' && (
            <>
              <CommandItem
                onSelect={() => navigateTo('/documents?filter=review')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  <span>Open Exception Review Queue</span>
                </div>
                <CommandShortcut>R</CommandShortcut>
              </CommandItem>
              <CommandItem
                onSelect={() => navigateTo('/audit')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <History className="h-4 w-4 text-slate-500" />
                  <span>Immutable Audit Trail Explorer</span>
                </div>
              </CommandItem>
              <CommandItem
                onSelect={() => navigateTo('/reports')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <BarChart3 className="h-4 w-4 text-slate-500" />
                  <span>Operational Reports &amp; Aggregates</span>
                </div>
              </CommandItem>
            </>
          )}
        </CommandGroup>

        <CommandSeparator />

        {/* Group 2: Applications & Scholarships */}
        <CommandGroup heading="Applications & Scholarships">
          <CommandItem
            onSelect={() => navigateTo('/scholarships')}
            className="flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <Award className="h-4 w-4 text-indigo-500" />
              <span>
                {role === 'scholarship_officer' || role === 'admin'
                  ? 'Scholarship Schemes & Rules'
                  : 'Scholarships Catalogue'}
              </span>
            </div>
          </CommandItem>

          {role === 'scholarship_officer' && (
            <CommandItem
              onSelect={() => navigateTo('/reports')}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <BarChart3 className="h-4 w-4 text-slate-500" />
                <span>Operational Reports &amp; Aggregates</span>
              </div>
            </CommandItem>
          )}

          {role === 'student' && (
            <>
              <CommandItem
                onSelect={() => navigateTo('/applications')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <ClipboardList className="h-4 w-4 text-indigo-500" />
                  <span>My Applications Status</span>
                </div>
              </CommandItem>
              <CommandItem
                onSelect={() => navigateTo('/recommendations')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-lens-500" />
                  <span>Smart Recommendations (M9)</span>
                </div>
              </CommandItem>
              <CommandItem
                onSelect={() => navigateTo('/timeline')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <History className="h-4 w-4 text-slate-500" />
                  <span>Application Journey & Timeline</span>
                </div>
                <CommandShortcut>G J</CommandShortcut>
              </CommandItem>
            </>
          )}

          {(role === 'scholarship_officer' || role === 'admin') && (
            <CommandItem
              onSelect={() => navigateTo('/scholarships/triage')}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <Award className="h-4 w-4 text-indigo-500" />
                <span>Scholarship Award & Triage Desk</span>
              </div>
            </CommandItem>
          )}
        </CommandGroup>

        <CommandSeparator />

        {/* Group 3: Go to (Role Navigation) */}
        <CommandGroup heading="Go to">
          <CommandItem
            onSelect={() => navigateTo('/dashboard')}
            className="flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <LayoutDashboard className="h-4 w-4 text-slate-600 dark:text-slate-400" />
              <span>Desk / Primary Dashboard</span>
            </div>
            <CommandShortcut>G D</CommandShortcut>
          </CommandItem>

          {role === 'admin' && (
            <>
              <CommandItem
                onSelect={() => navigateTo('/admin/staff')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-amber-600" />
                  <span>Staff &amp; Officer Provisioning</span>
                </div>
              </CommandItem>
              <CommandItem
                onSelect={() => navigateTo('/admin/audit')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <History className="h-4 w-4 text-slate-500" />
                  <span>Immutable Audit Trail Explorer</span>
                </div>
              </CommandItem>
              <CommandItem
                onSelect={() => navigateTo('/admin/reports')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <BarChart3 className="h-4 w-4 text-slate-500" />
                  <span>Operational Reports & Aggregates</span>
                </div>
              </CommandItem>
              <CommandItem
                onSelect={() => navigateTo('/admin/rules')}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <Sliders className="h-4 w-4 text-purple-500" />
                  <span>Scholarship Rule Engine Configuration</span>
                </div>
              </CommandItem>
            </>
          )}

          <CommandItem
            onSelect={() => navigateTo('/profile')}
            className="flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <User className="h-4 w-4 text-slate-500" />
              <span>Profile & Security Settings</span>
            </div>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        {/* Group 4: Actions */}
        <CommandGroup heading="Actions">
          {onOpenShortcuts && (
            <CommandItem
              onSelect={() => {
                onOpenChange(false);
                onOpenShortcuts();
              }}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <Keyboard className="h-4 w-4 text-slate-500" />
                <span>Show All Keyboard Shortcuts</span>
              </div>
              <CommandShortcut>?</CommandShortcut>
            </CommandItem>
          )}

          <CommandItem
            onSelect={() => {
              onOpenChange(false);
              logout();
            }}
            className="flex items-center justify-between text-crimson-600 dark:text-crimson-400"
          >
            <div className="flex items-center gap-2.5">
              <LogOut className="h-4 w-4" />
              <span>Sign Out of CertiScholar</span>
            </div>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
