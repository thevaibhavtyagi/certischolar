'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  FileText,
  UploadCloud,
  LogOut,
  Menu,
  X,
  ChevronDown,
  GraduationCap,
  Award,
  AlertTriangle,
  FileSpreadsheet,
  Sliders,
  Sparkles,
  History,
  BarChart3,
  ClipboardList,
  User,
  Settings,
} from 'lucide-react';
import { Logo } from '../brand';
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
import { Badge } from '../ui/badge';
import { NotificationBell } from '../notifications/notification-bell';

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const role = user?.role || 'student';

  // Role-dedicated branding and navigation
  let badgeLabel = 'Student Applicant';
  let badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  let navSectionTitle = 'My Application Space';
  let navItems: NavItem[] = [
    {
      title: 'Intake Dashboard',
      href: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      title: 'My Applications',
      href: '/applications',
      icon: ClipboardList,
      badge: 'Status',
    },
    {
      title: 'Timeline & Status',
      href: '/timeline',
      icon: History,
      badge: 'M10',
    },
    {
      title: 'Recommendations',
      href: '/recommendations',
      icon: Sparkles,
      badge: 'M9',
    },
    {
      title: 'Scholarships & Rules',
      href: '/scholarships',
      icon: Award,
      badge: 'M8',
    },
    {
      title: 'My Documents',
      href: '/documents',
      icon: FileText,
    },
    {
      title: 'Upload Document',
      href: '/documents/upload',
      icon: UploadCloud,
    },
  ];

  let headerAction = (
    <Link href="/documents/upload">
      <Button size="sm" className="hidden sm:flex gap-1.5 bg-lens-600 hover:bg-lens-700 text-white shadow-xs">
        <UploadCloud className="h-4 w-4" />
        <span>Upload Document</span>
      </Button>
    </Link>
  );

  if (role === 'verification_officer') {
    badgeLabel = 'Verification Officer';
    badgeColor = 'bg-amber-50 text-amber-700 border-amber-200';
    navSectionTitle = 'Verification Pipeline';
    navItems = [
      {
        title: 'Officer Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
      },
      {
        title: 'Exception Review Queue',
        href: '/documents?filter=review',
        icon: AlertTriangle,
        badge: 'Priority',
      },
      {
        title: 'All Ingested Documents',
        href: '/documents',
        icon: FileText,
      },
      {
        title: 'Audit Trail Explorer',
        href: '/admin/audit',
        icon: History,
        badge: 'M10',
      },
      {
        title: 'Operational Reports',
        href: '/admin/reports',
        icon: BarChart3,
        badge: 'M10',
      },
    ];
    headerAction = (
      <Link href="/documents?filter=review">
        <Button size="sm" className="hidden sm:flex gap-1.5 bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
          <AlertTriangle className="h-4 w-4" />
          <span>Review Queue</span>
        </Button>
      </Link>
    );
  } else if (role === 'scholarship_officer') {
    badgeLabel = 'Scholarship Officer';
    badgeColor = 'bg-blue-50 text-blue-700 border-blue-200';
    navSectionTitle = 'Scholarship Evaluation';
    navItems = [
      {
        title: 'Evaluation Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
      },
      {
        title: 'Award & Triage Desk',
        href: '/scholarships/triage',
        icon: Award,
        badge: 'M8',
      },
      {
        title: 'Candidate Records',
        href: '/documents',
        icon: FileSpreadsheet,
      },
      {
        title: 'Academic Marksheets',
        href: '/documents?type=marksheet',
        icon: GraduationCap,
      },
      {
        title: 'Income Certificates',
        href: '/documents?type=income_certificate',
        icon: FileText,
      },
      {
        title: 'Audit Trail Explorer',
        href: '/admin/audit',
        icon: History,
        badge: 'M10',
      },
      {
        title: 'Operational Reports',
        href: '/admin/reports',
        icon: BarChart3,
        badge: 'M10',
      },
    ];
    headerAction = (
      <Link href="/documents">
        <Button size="sm" className="hidden sm:flex gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs">
          <FileSpreadsheet className="h-4 w-4" />
          <span>Candidate Records</span>
        </Button>
      </Link>
    );
  } else if (role === 'admin') {
    badgeLabel = 'Administrator';
    badgeColor = 'bg-purple-50 text-purple-700 border-purple-200';
    navSectionTitle = 'System Administration';
    navItems = [
      {
        title: 'System Telemetry',
        href: '/dashboard',
        icon: LayoutDashboard,
      },
      {
        title: 'Scholarship Rules (M8)',
        href: '/admin/scholarships',
        icon: Sliders,
        badge: 'Admin',
      },
      {
        title: 'Global Repository',
        href: '/documents',
        icon: FileText,
      },
      {
        title: 'Ingest Test Document',
        href: '/documents/upload',
        icon: UploadCloud,
      },
      {
        title: 'Audit Trail Explorer',
        href: '/admin/audit',
        icon: History,
        badge: 'M10',
      },
      {
        title: 'Operational Reports',
        href: '/admin/reports',
        icon: BarChart3,
        badge: 'M10',
      },
    ];
    headerAction = (
      <Link href="/documents/upload">
        <Button size="sm" className="hidden sm:flex gap-1.5 bg-purple-600 hover:bg-purple-700 text-white shadow-xs">
          <UploadCloud className="h-4 w-4" />
          <span>Ingest Test Document</span>
        </Button>
      </Link>
    );
  }

  const userInitials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U'
    : 'U';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row text-slate-900">
      {/* Desktop Sidebar (Ink-900 / Blueprint Specification) */}
      <aside className="hidden md:flex w-64 flex-col fixed inset-y-0 z-30 bg-ink-900 border-r border-ink-800 text-slate-200">
        {/* Brand Header */}
        <div className="h-16 flex items-center px-5 border-b border-ink-800 bg-ink-900">
          <Logo size="md" variant="light" href="/dashboard" />
        </div>

        {/* Navigation Items */}
        <div className="flex-1 py-6 px-4 space-y-1.5 overflow-y-auto">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {navSectionTitle}
          </div>
          {navItems.map((item) => {
            const isActive =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href) && !item.href.includes('?'));
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-white bg-lens-600 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className="flex-1 truncate">{item.title}</span>
                {item.badge && (
                  <Badge variant="secondary" className="text-[10px] bg-rose-500/20 text-rose-300 border-none">
                    {item.badge}
                  </Badge>
                )}
                {isActive && (
                  <motion.div
                    layoutId="activeNavIndicator"
                    className="absolute left-0 w-1 h-6 bg-white rounded-r-full"
                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                  />
                )}
              </Link>
            );
          })}
        </div>

        {/* Sidebar Footer User info */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-950/40">
          <div className="flex items-center gap-3">
            <Link href="/profile" className="group shrink-0" title="Profile & Security Settings">
              <Avatar className="h-9 w-9 border border-indigo-500/30 group-hover:border-indigo-400 transition-colors">
                <AvatarFallback className="bg-indigo-600 text-white font-medium text-xs">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
            </Link>
            <Link href="/profile" className="flex-1 min-w-0 group" title="Profile & Security Settings">
              <p className="text-xs font-semibold text-white truncate group-hover:text-indigo-300 transition-colors">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
            </Link>
            <Link href="/profile">
              <Button
                variant="ghost"
                size="icon"
                title="Profile & Settings"
                className="text-slate-400 hover:text-white hover:bg-slate-800 h-8 w-8"
              >
                <Settings className="h-4 w-4" />
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => logout()}
              title="Sign out"
              className="text-slate-400 hover:text-white hover:bg-slate-800 h-8 w-8"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between h-16 px-4 bg-ink-900 text-white sticky top-0 z-40 border-b border-ink-800">
        <Logo size="sm" variant="light" href="/dashboard" />
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 text-slate-300 hover:text-white"
          aria-label="Toggle Navigation"
        >
          {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-[#0b1d30] border-b border-slate-800 px-4 pt-2 pb-6 space-y-2 z-30"
          >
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
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.title}</span>
                </Link>
              );
            })}
            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <div className="text-xs text-slate-300">
                <p className="font-medium">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-slate-400">{user?.email}</p>
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => logout()}
                className="gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-20 shadow-xs">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span className="hidden sm:inline font-medium text-slate-400">Workspace /</span>
            <span className="font-semibold text-slate-800 capitalize">
              {pathname === '/dashboard'
                ? `${badgeLabel} Workspace`
                : pathname.replace('/', '').replace('/', ' - ')}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Authenticated Role Badge (Professional Production Indicator - No fake switchers) */}
            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${badgeColor}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              <span>{badgeLabel}</span>
            </div>

            {headerAction}

            {/* Notification Bell (EduRev Section 11) */}
            <NotificationBell />

            {/* User Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 p-1.5 rounded-full hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-indigo-600 text-white font-medium text-xs">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="font-medium text-slate-900">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                  {user?.role && (
                    <Badge variant="outline" className="mt-1.5 text-[10px] capitalize">
                      {user.role.replace('_', ' ')}
                    </Badge>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard" className="flex items-center gap-2 cursor-pointer">
                    <LayoutDashboard className="h-4 w-4 text-slate-500" />
                    <span>Workspace Dashboard</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/documents" className="flex items-center gap-2 cursor-pointer">
                    <FileText className="h-4 w-4 text-slate-500" />
                    <span>Document Registry</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="flex items-center gap-2 cursor-pointer">
                    <User className="h-4 w-4 text-slate-500" />
                    <span>Profile & Security</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => logout()}
                  className="text-red-600 focus:text-red-600 cursor-pointer"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Main Content */}
        <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
