'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Award, FileText } from 'lucide-react';
import { useAuth } from '../../../hooks/use-auth';
import { LoadingSpinner } from '../../../components/common/loading-spinner';
import { ScholarshipCatalog } from '../../../components/scholarships/scholarship-catalog';
import { StudentApplicationTracker } from '../../../components/scholarships/student-application-tracker';
import { AdminScholarshipManager } from '../../../components/scholarships/admin-scholarship-manager';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../../components/ui/tabs';

function ScholarshipsContent() {
  const { user, isLoading } = useAuth();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'applications' ? 'applications' : 'catalog';
  const [activeTab, setActiveTab] = useState(initialTab);

  if (isLoading) {
    return (
      <div className="py-20 flex items-center justify-center">
        <LoadingSpinner size="md" text="Loading scholarships workspace..." />
      </div>
    );
  }

  const role = user?.role?.toLowerCase();

  // Scholarship Officers and Administrators manage institutional scholarship schemes, quotas, and rule criteria
  if (role === 'scholarship_officer' || role === 'admin') {
    return (
      <div className="space-y-6">
        <AdminScholarshipManager />
      </div>
    );
  }

  // Students discover active scholarships, pre-check eligibility, and track their own submissions
  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex items-center justify-between border-b pb-2">
          <TabsList className="bg-slate-100 p-1 rounded-xl">
            <TabsTrigger
              value="catalog"
              className="text-xs font-semibold px-4 py-1.5 flex items-center gap-1.5 data-[state=active]:bg-white data-[state=active]:text-indigo-700 data-[state=active]:shadow-xs"
            >
              <Award className="w-4 h-4" />
              Discover Scholarships
            </TabsTrigger>
            <TabsTrigger
              value="applications"
              className="text-xs font-semibold px-4 py-1.5 flex items-center gap-1.5 data-[state=active]:bg-white data-[state=active]:text-indigo-700 data-[state=active]:shadow-xs"
            >
              <FileText className="w-4 h-4" />
              My Applications &amp; Tracker
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="catalog" className="mt-4">
          <ScholarshipCatalog />
        </TabsContent>

        <TabsContent value="applications" className="mt-4">
          <StudentApplicationTracker />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ScholarshipsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading scholarships...</div>}>
      <ScholarshipsContent />
    </Suspense>
  );
}
