'use client';

import React from 'react';
import { useAuth } from '../../../hooks/use-auth';
import { LoadingSpinner } from '../../../components/common/loading-spinner';
import { StudentApplicationTracker } from '../../../components/scholarships/student-application-tracker';
import { ScholarshipOfficerDesk } from '../../../components/scholarships/scholarship-officer-desk';

export default function ApplicationsPage() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="py-20 flex items-center justify-center">
        <LoadingSpinner size="md" text="Loading applications workspace..." />
      </div>
    );
  }

  const role = user?.role?.toLowerCase();

  if (role === 'scholarship_officer' || role === 'admin') {
    return (
      <div className="space-y-6">
        <ScholarshipOfficerDesk />
      </div>
    );
  }

  if (role === 'verification_officer') {
    return (
      <div className="space-y-6">
        <ScholarshipOfficerDesk readOnly={true} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StudentApplicationTracker />
    </div>
  );
}
