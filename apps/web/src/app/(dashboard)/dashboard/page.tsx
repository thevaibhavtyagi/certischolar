'use client';

import React, { useState } from 'react';
import { useAuth } from '../../../hooks/use-auth';
import { useDocuments } from '../../../hooks/use-documents';
import { StudentDashboard } from '../../../components/dashboard/student-dashboard';
import { OfficerDashboard } from '../../../components/dashboard/officer-dashboard';
import { ScholarshipDashboard } from '../../../components/dashboard/scholarship-dashboard';
import { AdminDashboard } from '../../../components/dashboard/admin-dashboard';
import { OcrTextViewer } from '../../../components/documents/ocr-text-viewer';
import { ExtractedFieldsViewer } from '../../../components/documents/extracted-fields-viewer';
import { ClassificationDetailModal } from '../../../components/documents/classification-detail-modal';
import { DocumentReviewModal } from '../../../components/review/document-review-modal';
import { AcademicCalculationModal } from '../../../components/academic/academic-calculation-modal';
import { VerificationDetailModal } from '../../../components/verification/verification-detail-modal';
import { UserRole, type DocumentItem } from '../../../types';

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, refetch } = useDocuments({ limit: 50 });

  const documents = data?.documents || [];

  // Modal inspection states
  const [selectedOcrDoc, setSelectedOcrDoc] = useState<DocumentItem | null>(null);
  const [selectedFieldsDoc, setSelectedFieldsDoc] = useState<DocumentItem | null>(null);
  const [selectedClassificationDoc, setSelectedClassificationDoc] = useState<DocumentItem | null>(null);
  const [selectedReviewDoc, setSelectedReviewDoc] = useState<DocumentItem | null>(null);
  const [selectedAcademicDoc, setSelectedAcademicDoc] = useState<DocumentItem | null>(null);
  const [selectedVerificationDoc, setSelectedVerificationDoc] = useState<DocumentItem | null>(null);

  const role = user?.role || UserRole.STUDENT;

  const renderDashboardByRole = () => {
    switch (role) {
      case UserRole.VERIFICATION_OFFICER:
        return (
          <OfficerDashboard
            user={user}
            documents={documents}
            isLoading={isLoading}
            onOpenOcr={setSelectedOcrDoc}
            onOpenFields={setSelectedFieldsDoc}
            onOpenClassification={setSelectedClassificationDoc}
            onOpenReview={setSelectedReviewDoc}
            onOpenAcademic={setSelectedAcademicDoc}
            onOpenVerification={setSelectedVerificationDoc}
          />
        );
      case UserRole.SCHOLARSHIP_OFFICER:
        return (
          <ScholarshipDashboard
            user={user}
            documents={documents}
            isLoading={isLoading}
            onOpenOcr={setSelectedOcrDoc}
            onOpenFields={setSelectedFieldsDoc}
            onOpenClassification={setSelectedClassificationDoc}
            onOpenAcademic={setSelectedAcademicDoc}
            onOpenVerification={setSelectedVerificationDoc}
          />
        );
      case UserRole.ADMIN:
        return (
          <AdminDashboard
            user={user}
            documents={documents}
            isLoading={isLoading}
            onOpenOcr={setSelectedOcrDoc}
            onOpenFields={setSelectedFieldsDoc}
            onOpenClassification={setSelectedClassificationDoc}
            onOpenAcademic={setSelectedAcademicDoc}
            onOpenVerification={setSelectedVerificationDoc}
          />
        );
      case UserRole.STUDENT:
      default:
        return (
          <StudentDashboard
            user={user}
            documents={documents}
            isLoading={isLoading}
            onOpenOcr={setSelectedOcrDoc}
            onOpenFields={setSelectedFieldsDoc}
            onOpenClassification={setSelectedClassificationDoc}
            onOpenAcademic={setSelectedAcademicDoc}
            onOpenVerification={setSelectedVerificationDoc}
          />
        );
    }
  };

  return (
    <>
      {renderDashboardByRole()}

      {/* OCR Text Viewer Modal */}
      {selectedOcrDoc && (
        <OcrTextViewer
          documentId={selectedOcrDoc.id}
          documentName={selectedOcrDoc.originalFilename}
          isOpen={Boolean(selectedOcrDoc)}
          onClose={() => setSelectedOcrDoc(null)}
        />
      )}

      {/* Extracted Fields & Bounding Boxes Modal */}
      {selectedFieldsDoc && (
        <ExtractedFieldsViewer
          documentId={selectedFieldsDoc.id}
          documentFilename={selectedFieldsDoc.originalFilename}
          isOpen={Boolean(selectedFieldsDoc)}
          onClose={() => setSelectedFieldsDoc(null)}
        />
      )}

      {/* Classification Details & Audited Override Modal */}
      {selectedClassificationDoc && (
        <ClassificationDetailModal
          documentId={selectedClassificationDoc.id}
          documentFilename={selectedClassificationDoc.originalFilename}
          isOpen={Boolean(selectedClassificationDoc)}
          onClose={() => setSelectedClassificationDoc(null)}
        />
      )}

      {/* Human Review & Correction Dossier Modal (M5) */}
      {selectedReviewDoc && (
        <DocumentReviewModal
          documentId={selectedReviewDoc.id}
          isOpen={Boolean(selectedReviewDoc)}
          onClose={() => setSelectedReviewDoc(null)}
        />
      )}

      {/* Academic Calculation & Consistency Modal (M6) */}
      {selectedAcademicDoc && (
        <AcademicCalculationModal
          documentId={selectedAcademicDoc.id}
          documentFilename={selectedAcademicDoc.originalFilename}
          isOpen={Boolean(selectedAcademicDoc)}
          onClose={() => setSelectedAcademicDoc(null)}
        />
      )}

      {/* Authorised Document Verification Modal (M7) */}
      {selectedVerificationDoc && (
        <VerificationDetailModal
          documentId={selectedVerificationDoc.id}
          documentFilename={selectedVerificationDoc.originalFilename}
          isOpen={Boolean(selectedVerificationDoc)}
          onClose={() => {
            setSelectedVerificationDoc(null);
            refetch();
          }}
          userRole={user?.role}
        />
      )}
    </>
  );
}
