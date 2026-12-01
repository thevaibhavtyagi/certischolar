'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
  UploadCloud,
  LogOut,
  Menu,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Award,
  FileSpreadsheet,
  Sliders,
  Sparkles,
  History,
  BarChart3,
  ClipboardList,
  User,
  Users,
  Search,
  Keyboard,
  Settings,
  Activity,
} from 'lucide-react';
import { Logo, ScanFrameMark } from '../brand';
import { useAuth } from '../../hooks/use-auth';
import { Button } from '../ui/button';
import { Avatar, AvatarFallback } from '../ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import { NotificationBell } from '../notifications/notification-bell';
import { Breadcrumbs } from './breadcrumbs';
import { CommandPalette } from '../common/CommandPalette';
import { KeyboardShortcutsModal } from '../common/KeyboardShortcutsModal';
import { useReviewQueueStats } from '../../hooks/use-review';
import { useDocuments } from '../../hooks/use-documents';
import { DocumentStatus } from '@certischolar/shared';

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeVariant?: 'amber' | 'slate' | 'lens';
}

function isNavItemActive(itemHref: string, pathname: string, isReviewQuery: boolean): boolean {
  if (itemHref === '/dashboard') {
    return pathname === '/dashboard';
  }
  if (itemHref === '/documents?filter=review') {
    return pathname === '/documents' && isReviewQuery;
  }
  if (itemHref === '/documents') {
    return (
      (pathname === '/documents' && !isReviewQuery) ||
      (pathname.startsWith('/documents/') &&
        !pathname.startsWith('/documents/upload') &&
        !pathname.includes('/review'))
    );
  }
  if (itemHref === '/scholarships') {
    return (
      pathname === '/scholarships' ||
      (pathname.startsWith('/scholarships/') && !pathname.startsWith('/scholarships/triage'))
    );
  }
  return (
    pathname === itemHref ||
    (itemHref !== '/dashboard' &&
      pathname.startsWith(itemHref) &&
      !itemHref.includes('?'))
  );
}

function SidebarNavItems({
  navItems,
  pathname,
  isCollapsed,
}: {
  navItems: NavItem[];
  pathname: string;
  isCollapsed: boolean;
}) {
  const searchParams = useSearchParams();
  const isReviewQuery = searchParams.get('filter') === 'review';

  return (
    <>
      {navItems.map((item) => {
        const isActive = isNavItemActive(item.href, pathname, isReviewQuery);
        const Icon = item.icon;

        const linkContent = (
          <Link
            key={item.href}
            href={item.href}
            className={`relative flex items-center rounded-lg text-[13.5px] font-medium transition-colors ${
              isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
            } ${
              isActive
                ? 'text-white bg-white/[0.08] shadow-2xs before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:bg-lens-600 before:rounded-r'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
            }`}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActive ? 'text-white' : 'text-zinc-400'
              }`}
            />
            {!isCollapsed && (
              <>
                <span className="flex-1 truncate">{item.title}</span>
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-semibold ${
                      item.badgeVariant === 'amber'
                        ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30'
                        : 'bg-white/10 text-zinc-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </Link>
        );

        if (isCollapsed) {
          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
              <TooltipContent side="right" className="font-medium text-xs">
                {item.title}
                {item.badge !== undefined && ` (${item.badge})`}
              </TooltipContent>
            </Tooltip>
          );
        }

        return linkContent;
      })}
    </>
  );
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  // Responsive sidebar collapse state:
  // Expanded (232px) on >=1280px, collapsible to 64px
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);

  const role = user?.role || 'student';

  // Live Queue count for Verification Officers
  const { data: reviewStats } = useReviewQueueStats(role === 'verification_officer');
  const pendingReviewCount = reviewStats?.pendingCount ?? reviewStats?.totalReviewable;

  // Live Document Action counts for Students
  const { data: studentDocs } = useDocuments({ limit: 50 });
  const returnedDocsCount = studentDocs?.documents?.filter(
    (d: { status: DocumentStatus }) => d.status === DocumentStatus.RETURNED_FOR_CORRECTION
  ).length ?? 0;

  // Global Keyboard Shortcuts (Blueprint Pages 63, 75):
  // 1. ⌘K or Ctrl+K -> Command Palette
  // 2. '?' -> Keyboard Shortcuts Modal
  // 3. 'g' then 'd' -> Go to Desk / Dashboard
  useEffect(() => {
    let lastKey = '';
    let lastKeyTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = (e.target as HTMLElement)?.tagName;
      const isInputFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;

      // ⌘K or Ctrl+K (Open Command Palette)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      // If typing in input, skip single-key shortcuts
      if (isInputFocused) return;

      // '?' -> Open Shortcuts
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }

      // 'g' then 'd' -> Go to Dashboard
      const now = Date.now();
      if (e.key.toLowerCase() === 'g') {
        lastKey = 'g';
        lastKeyTime = now;
      } else if (e.key.toLowerCase() === 'd' && lastKey === 'g' && now - lastKeyTime < 1000) {
        e.preventDefault();
        lastKey = '';
        router.push('/dashboard');
      } else {
        lastKey = '';
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  // Role-dedicated styling and navigation (Blueprint Page 63)
  let badgeLabel = 'Student';
  let badgeColor = 'bg-lens-50 text-lens-800 border-lens-200 dark:bg-lens-950/40 dark:text-lens-300 dark:border-lens-800';
  let navSectionTitle = 'Student Workspace';
  let navItems: NavItem[] = [
    {
      title: 'Home',
      href: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      title: 'My documents',
      href: '/documents',
      icon: FileText,
      badge: returnedDocsCount > 0 ? returnedDocsCount : undefined,
      badgeVariant: 'amber',
    },
    {
      title: 'Upload',
      href: '/documents/upload',
      icon: UploadCloud,
    },
    {
      title: 'Scholarships',
      href: '/scholarships',
      icon: Award,
    },
    {
      title: 'Recommendations',
      href: '/recommendations',
      icon: Sparkles,
    },
    {
      title: 'My journey',
      href: '/timeline',
      icon: History,
    },
  ];

  let quickActionBtn = (
    <Link href="/documents/upload">
      <Button size="sm" className="hidden sm:inline-flex items-center gap-1.5 bg-lens-600 hover:bg-lens-700 text-white h-8 px-3 text-xs font-medium shadow-xs">
        <UploadCloud className="h-3.5 w-3.5" />
        <span>Upload Document</span>
      </Button>
    </Link>
  );

  if (role === 'verification_officer') {
    badgeLabel = 'Verification Officer';
    badgeColor = 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
    navSectionTitle = 'Verification Desk';
    navItems = [
      {
        title: 'Review desk',
        href: '/documents?filter=review',
        icon: LayoutDashboard,
        badge: pendingReviewCount ? pendingReviewCount : undefined,
        badgeVariant: 'amber',
      },
      {
        title: 'All documents',
        href: '/documents',
        icon: FileText,
      },
      {
        title: 'Audit explorer',
        href: '/admin/audit',
        icon: History,
      },
      {
        title: 'Operational reports',
        href: '/admin/reports',
        icon: BarChart3,
      },
    ];
    quickActionBtn = (
      <Link href="/documents?filter=review">
        <Button size="sm" className="hidden sm:inline-flex items-center gap-1.5 bg-lens-600 hover:bg-lens-700 text-white h-8 px-3 text-xs font-medium shadow-xs">
          <span>Review Queue</span>
          {pendingReviewCount ? (
            <span className="px-1.5 py-0.2 bg-lens-700/80 rounded-full text-[10px] font-mono">
              {pendingReviewCount}
            </span>
          ) : null}
        </Button>
      </Link>
    );
  } else if (role === 'scholarship_officer') {
    badgeLabel = 'Scholarship Officer';
    badgeColor = 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800';
    navSectionTitle = 'Scholarship Desk';
    navItems = [
      {
        title: 'Awards desk',
        href: '/dashboard',
        icon: LayoutDashboard,
      },
      {
        title: 'Scholarships',
        href: '/scholarships',
        icon: Award,
      },
      {
        title: 'Triage board',
        href: '/scholarships/triage',
        icon: ClipboardList,
      },
      {
        title: 'Candidate records',
        href: '/documents',
        icon: FileSpreadsheet,
      },
      {
        title: 'Operational reports',
        href: '/admin/reports',
        icon: BarChart3,
      },
    ];
    quickActionBtn = (
      <Link href="/scholarships/triage">
        <Button size="sm" className="hidden sm:inline-flex items-center gap-1.5 bg-lens-600 hover:bg-lens-700 text-white h-8 px-3 text-xs font-medium shadow-xs">
          <Award className="h-3.5 w-3.5" />
          <span>Triage Desk</span>
        </Button>
      </Link>
    );
  } else if (role === 'admin') {
    badgeLabel = 'Administrator';
    badgeColor = 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800';
    navSectionTitle = 'System Governance';
    navItems = [
      {
        title: 'Governance',
        href: '/dashboard',
        icon: LayoutDashboard,
      },
      {
        title: 'Staff & Officers',
        href: '/admin/staff',
        icon: Users,
      },
      {
        title: 'Audit trail',
        href: '/admin/audit',
        icon: History,
      },
      {
        title: 'Reports',
        href: '/admin/reports',
        icon: BarChart3,
      },
      {
        title: 'Scholarship rules',
        href: '/admin/rules',
        icon: Sliders,
      },
      {
        title: 'Configuration',
        href: '/admin/configuration',
        icon: Settings,
      },
      {
        title: 'System health',
        href: '/admin/health',
        icon: Activity,
      },
      {
        title: 'Global repository',
        href: '/documents',
        icon: FileText,
      },
    ];
    quickActionBtn = (
      <Link href="/admin/audit">
        <Button size="sm" className="hidden sm:inline-flex items-center gap-1.5 bg-ink-900 hover:bg-ink-800 text-white h-8 px-3 text-xs font-medium shadow-xs">
          <History className="h-3.5 w-3.5" />
          <span>Audit Explorer</span>
        </Button>
      </Link>
    );
  }

  const userInitials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U'
    : 'U';

  const isReviewWorkspace = pathname.includes('/review');

  if (isReviewWorkspace) {
    return (
      <TooltipProvider delayDuration={150}>
        <div className="h-screen w-full bg-slate-100 flex flex-col overflow-hidden font-sans antialiased">
          {children}
          {/* Global Command Palette (⌘K) */}
          <CommandPalette
            open={commandPaletteOpen}
            onOpenChange={setCommandPaletteOpen}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
          {/* Keyboard Shortcuts Modal (?) */}
          <KeyboardShortcutsModal
            open={shortcutsOpen}
            onOpenChange={setShortcutsOpen}
          />
        </div>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col text-slate-900 dark:text-slate-100 font-sans antialiased">
        {/* Desktop Left Rail (232px expanded / 64px collapsed - Blueprint Page 63) */}
        <aside
          className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-ink-900 border-r border-white/[0.08] text-zinc-200 transition-all duration-200 ease-in-out ${
            isCollapsed ? 'w-16' : 'w-[232px]'
          }`}
          aria-label="Sidebar navigation"
        >
          {/* Brand Lockup Header (52px matching topbar) */}
          <div className="h-[52px] flex items-center px-4 border-b border-white/[0.07] bg-white/[0.02] shrink-0">
            {isCollapsed ? (
              <div className="w-full flex justify-center">
                <Link href="/dashboard" aria-label="CertiScholar Home">
                  <ScanFrameMark size={28} frameColor="#FFFFFF" />
                </Link>
              </div>
            ) : (
              <Logo size="md" variant="light" href="/dashboard" />
            )}
          </div>

          {/* Navigation Items */}
          <div className="flex-1 py-4 px-2.5 space-y-1 overflow-y-auto scrollbar-none">
            {!isCollapsed && (
              <div className="px-3 pb-1.5 pt-1 text-[11px] font-mono uppercase tracking-wider text-zinc-400 select-none">
                {navSectionTitle}
              </div>
            )}

            <Suspense fallback={null}>
              <SidebarNavItems
                navItems={navItems}
                pathname={pathname}
                isCollapsed={isCollapsed}
              />
            </Suspense>
          </div>

          {/* Account & Collapse Footer */}
          <div className="p-3 border-t border-white/[0.07] bg-white/[0.02] shrink-0">
            <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2.5'}`}>
              <Link
                href="/profile"
                className="group shrink-0"
                title="Profile & Security Settings"
              >
                <Avatar className="h-8 w-8 border border-white/15 group-hover:border-lens-500 transition-colors">
                  <AvatarFallback className="bg-lens-700 text-white font-medium text-xs">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
              </Link>

              {!isCollapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-white truncate">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-400 truncate capitalize">
                    {role.replace('_', ' ')}
                  </p>
                </div>
              )}

              {/* Collapse / Expand Toggle Button */}
              <button
                type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
                title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {isCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" />
                ) : (
                  <ChevronLeft className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Header (h-[52px] - visible on <1024px) */}
        <div className="lg:hidden flex items-center justify-between h-[52px] px-4 bg-ink-900 text-white sticky top-0 z-40 border-b border-white/[0.08] shrink-0">
          <Logo size="sm" variant="light" href="/dashboard" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
              aria-label="Open search"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.08]"
              aria-label="Toggle navigation drawer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation (Off-canvas for tablet / mobile) */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            {/* Scrim Overlay */}
            <div
              className="fixed inset-0 bg-ink-950/60 backdrop-blur-xs transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />

            {/* Drawer Pane */}
            <div className="relative w-72 max-w-[80vw] bg-ink-900 border-r border-white/[0.08] text-zinc-200 p-4 flex flex-col justify-between shadow-2xl z-10">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] mb-3">
                  <Logo size="sm" variant="light" href="/dashboard" />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1 rounded-lg text-zinc-400 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                    {navSectionTitle}
                  </div>
                  {navItems.map((item) => {
                    const isActive =
                      item.href === '/dashboard'
                        ? pathname === '/dashboard'
                        : pathname === item.href;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-white/[0.08] text-white font-semibold'
                            : 'text-zinc-300 hover:bg-white/[0.05]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="flex-1">{item.title}</span>
                        {item.badge !== undefined && (
                          <span className="text-[10px] font-mono px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded-full">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Drawer User block */}
              <div className="pt-4 border-t border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <div className="text-xs">
                    <p className="font-semibold text-white">
                      {user?.firstName} {user?.lastName}
                    </p>
                    <p className="text-[11px] text-zinc-400 capitalize">{role.replace('_', ' ')}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => logout()}
                    className="text-crimson-400 hover:text-crimson-300 hover:bg-crimson-950/30 text-xs h-7 px-2"
                  >
                    <LogOut className="h-3.5 w-3.5 mr-1" />
                    <span>Logout</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Content Shell with responsive left offset */}
        <div
          className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ease-in-out ${
            isCollapsed ? 'lg:pl-16' : 'lg:pl-[232px]'
          }`}
        >
          {/* Top Bar Header (52px height - Blueprint Page 63) */}
          <header className="h-[52px] bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 shadow-2xs overflow-hidden">
            {/* Left: Dynamic Breadcrumbs */}
            <div className="flex items-center gap-2 min-w-0 shrink">
              <Breadcrumbs role={role} />
            </div>

            {/* Center: Command Palette Trigger Bar (Blueprint Page 63, 84) */}
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden md:flex items-center gap-2 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-[13px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 transition-colors w-48 lg:w-56 xl:w-72 shrink shadow-2xs"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span className="flex-1 text-left truncate">Search documents, applications…</span>
              <kbd className="inline-flex items-center gap-0.5 rounded bg-slate-200/80 dark:bg-slate-700 px-1.5 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                ⌘K
              </kbd>
            </button>

            {/* Right: Actions, Notifications, Role Badge, User Avatar */}
            <div className="flex items-center gap-2 sm:gap-3">
              {quickActionBtn}

              {/* Keyboard Shortcuts Trigger */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setShortcutsOpen(true)}
                    className="hidden sm:inline-flex items-center justify-center h-8 w-8 rounded-lg text-slate-400 hover:text-ink-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    aria-label="Keyboard shortcuts"
                  >
                    <Keyboard className="h-4 w-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  Keyboard shortcuts (?)
                </TooltipContent>
              </Tooltip>

              {/* Notification Bell (Blueprint Page 84) */}
              <NotificationBell />

              {/* Authenticated Role Badge (Blueprint Page 63) */}
              <div
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 select-none ${badgeColor}`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                <span>{badgeLabel}</span>
              </div>

              {/* User Avatar & Clutter-Free Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="flex items-center gap-1.5 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-lens-600"
                    aria-label="User account menu"
                  >
                    <Avatar className="h-7 w-7 border border-slate-200 dark:border-slate-700">
                      <AvatarFallback className="bg-lens-700 text-white font-medium text-xs">
                        {userInitials}
                      </AvatarFallback>
                    </Avatar>
                    <ChevronDown className="h-3 w-3 text-slate-400 hidden sm:block" />
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  className="w-64 p-1.5 shadow-modal border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900"
                >
                  <DropdownMenuLabel className="p-2">
                    <p className="font-semibold text-xs text-ink-900 dark:text-slate-100">
                      {user?.firstName} {user?.lastName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
                      {user?.email}
                    </p>
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400 font-mono text-[10px] uppercase">
                        Role
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize text-[11px]">
                        {role.replace('_', ' ')}
                      </span>
                    </div>

                    {/* Daily Profile Edit Quota Indicator (Clutter-Free Rate Limit Cue) */}
                    {typeof user?.dailyUpdatesRemaining === 'number' && (
                      <div className="mt-1 text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                        {user.dailyUpdatesRemaining} daily profile {user.dailyUpdatesRemaining === 1 ? 'update' : 'updates'} remaining
                      </div>
                    )}
                  </DropdownMenuLabel>

                  <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800" />

                  <DropdownMenuItem asChild>
                    <Link
                      href="/dashboard"
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5 text-slate-500" />
                      <span>Workspace Desk</span>
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <Link
                      href="/profile"
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <User className="h-3.5 w-3.5 text-slate-500" />
                      <span>Profile & Security Settings</span>
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800" />

                  <DropdownMenuItem
                    onClick={() => logout()}
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-crimson-600 dark:text-crimson-400 hover:bg-crimson-50 dark:hover:bg-crimson-950/40 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          {/* Page Main Content Area */}
          <main
            className={`flex-1 ${
              isReviewWorkspace
                ? 'w-full max-w-none p-0 overflow-hidden'
                : 'max-w-[1280px] w-full mx-auto p-4 sm:p-6 lg:p-8'
            }`}
          >
            {children}
          </main>
        </div>

        {/* Global Command Palette (⌘K) */}
        <CommandPalette
          open={commandPaletteOpen}
          onOpenChange={setCommandPaletteOpen}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        {/* Keyboard Shortcuts Modal (?) */}
        <KeyboardShortcutsModal
          open={shortcutsOpen}
          onOpenChange={setShortcutsOpen}
        />
      </div>
    </TooltipProvider>
  );
}
