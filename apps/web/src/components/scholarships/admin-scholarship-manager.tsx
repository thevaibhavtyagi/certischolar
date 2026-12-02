'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  useScholarships,
  useToggleScholarshipActive,
} from '../../hooks/use-scholarships';
import { useAuth } from '../../hooks/use-auth';
import { ScholarshipRuleBuilderModal } from './scholarship-rule-builder-modal';
import { RuleSandboxModal } from './rule-sandbox-modal';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from '../ui/table';
import {
  Search,
  Plus,
  Edit3,
  FlaskConical,
  Power,
  Sliders,
  ClipboardList,
} from 'lucide-react';
import type { ScholarshipItem } from '@certischolar/shared';

export function AdminScholarshipManager() {
  const { user } = useAuth();
  const isScholarshipOfficer = user?.role?.toLowerCase() === 'scholarship_officer';

  const [search, setSearch] = useState('');
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [isSandboxOpen, setIsSandboxOpen] = useState(false);
  const [selectedScholarship, setSelectedScholarship] = useState<ScholarshipItem | null>(null);

  const { data, isLoading } = useScholarships({
    search: search.trim() || undefined,
    activeOnly: false, // Officers and Admins see both active and inactive schemes
  });

  const toggleMutation = useToggleScholarshipActive();

  const handleCreateNew = () => {
    setSelectedScholarship(null);
    setIsBuilderOpen(true);
  };

  const handleEdit = (scholarship: ScholarshipItem) => {
    setSelectedScholarship(scholarship);
    setIsBuilderOpen(true);
  };

  const handleOpenSandbox = (scholarship: ScholarshipItem) => {
    setSelectedScholarship(scholarship);
    setIsSandboxOpen(true);
  };

  const handleToggle = async (scholarship: ScholarshipItem) => {
    try {
      await toggleMutation.mutateAsync(scholarship.id);
    } catch {
      // Toast handled by hook
    }
  };

  return (
    <div className="space-y-6">
      {/* Officer / Admin Scheme & Rules Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-6 h-6 text-indigo-600" />
            {isScholarshipOfficer
              ? 'Scholarship Schemes & Eligibility Criteria'
              : 'Scholarship Rules & Program Architecture'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {isScholarshipOfficer
              ? 'Manage active grant allocations, inspect or refine deterministic eligibility rules, and simulate applicant scenarios in the sandbox.'
              : 'Manage scholarship definitions, configure controlled deterministic evaluation rules, simulate candidate criteria, and version eligibility policies.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code or title..."
              className="pl-9 text-xs"
            />
          </div>

          {isScholarshipOfficer && (
            <Link href="/scholarships/triage">
              <Button variant="outline" size="sm" className="text-xs whitespace-nowrap gap-1.5 border-slate-300">
                <ClipboardList className="w-4 h-4 text-slate-600" />
                Triage Board
              </Button>
            </Link>
          )}

          <Button
            size="sm"
            onClick={handleCreateNew}
            className="bg-lens-600 hover:bg-lens-700 text-white text-xs whitespace-nowrap"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Define Scholarship
          </Button>
        </div>
      </div>

      {/* Table of Scholarships */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 text-xs">
                <TableHead>Code & Version</TableHead>
                <TableHead>Scholarship Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Grant (₹)</TableHead>
                <TableHead>Slots & Awarded</TableHead>
                <TableHead>Rules Count</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-slate-400">
                    Loading scholarship definitions...
                  </TableCell>
                </TableRow>
              ) : data?.scholarships && data.scholarships.length > 0 ? (
                data.scholarships.map((sch: ScholarshipItem) => (
                  <TableRow key={sch.id} className="text-sm hover:bg-slate-50/80">
                    <TableCell>
                      <div className="font-mono font-bold text-slate-900">{sch.code}</div>
                      <span className="text-[10px] text-slate-400">v{sch.rulesVersion || 1}</span>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-slate-900">{sch.name}</div>
                      <div className="text-xs text-slate-500">{sch.fundingOrganization}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {sch.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-semibold text-emerald-700">
                      ₹{sch.grantAmount.toLocaleString('en-IN')}
                    </TableCell>
                    <TableCell className="text-xs">
                      {sch.currentAwardedCount || 0} / {sch.maxRecipients} awarded
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs">
                        {sch.criteria.length} rules
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={`text-xs ${
                          sch.isActive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-400 text-white'
                        }`}
                      >
                        {sch.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenSandbox(sch)}
                          className="text-xs h-8 border-lens-200 text-lens-700 hover:bg-lens-50"
                        >
                          <FlaskConical className="w-3.5 h-3.5 mr-1" /> Test Sandbox
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEdit(sch)}
                          className="text-xs h-8"
                        >
                          <Edit3 className="w-3.5 h-3.5 mr-1" /> Edit Rules
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggle(sch)}
                          disabled={toggleMutation.isPending}
                          className={`text-xs h-8 ${
                            sch.isActive
                              ? 'text-rose-600 hover:bg-rose-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-slate-400">
                    No scholarships configured yet. Click &quot;Define Scholarship&quot; to add one.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modals */}
      <ScholarshipRuleBuilderModal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        scholarshipToEdit={selectedScholarship}
      />

      <RuleSandboxModal
        isOpen={isSandboxOpen}
        onClose={() => setIsSandboxOpen(false)}
        scholarship={selectedScholarship}
      />
    </div>
  );
}
