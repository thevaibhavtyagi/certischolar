import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import mongoose from 'mongoose';
import {
  DocumentCategory,
  DocumentStatus,
  VerificationStatus,
  UserRole,
  AuditAction,
} from '@certischolar/shared';
import { VerificationAdapterRegistry } from '../adapters/verification/adapter-registry.js';
import { SimulatedVerificationAdapter } from '../adapters/verification/simulated-verification.adapter.js';
import { CentralBoardAdapter } from '../adapters/verification/central-board.adapter.js';
import { DigiLockerNadAdapter } from '../adapters/verification/digilocker-nad.adapter.js';
import { VerificationService } from '../services/verification.service.js';
import { DocumentModel } from '../models/document.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';
import { VerificationRequestModel } from '../models/verification-request.model.js';
import { VerificationResultModel } from '../models/verification-result.model.js';
import { auditService } from '../services/audit.service.js';

describe('Module M7: External Verification Adapter & Production Guardrails', () => {
  const originalEnv = process.env.NODE_ENV;
  const mockStudentId = new mongoose.Types.ObjectId().toString();
  const mockOtherStudentId = new mongoose.Types.ObjectId().toString();
  const mockOfficerId = new mongoose.Types.ObjectId().toString();
  const mockDocId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  describe('1. Production Security Guardrail', () => {
    it('MUST strictly reject simulated adapters when NODE_ENV === production', () => {
      process.env.NODE_ENV = 'production';
      const registry = new VerificationAdapterRegistry();
      const simulatedAdapter = new SimulatedVerificationAdapter();

      expect(() => {
        registry.registerAdapter(simulatedAdapter);
      }).toThrow(/CRITICAL SECURITY VIOLATION: Simulated verification adapter/);
    });

    it('allows simulated adapters in development/test environment', () => {
      process.env.NODE_ENV = 'development';
      const registry = new VerificationAdapterRegistry();
      const simulatedAdapter = new SimulatedVerificationAdapter();

      expect(() => {
        registry.registerAdapter(simulatedAdapter);
      }).not.toThrow();

      expect(registry.hasAdapter('SIMULATED_PROVIDER')).toBe(true);
    });

    it('always permits real authority adapters regardless of environment', () => {
      process.env.NODE_ENV = 'production';
      const registry = new VerificationAdapterRegistry();
      const cbseAdapter = new CentralBoardAdapter();
      const digilockerAdapter = new DigiLockerNadAdapter();

      expect(() => {
        registry.registerAdapter(cbseAdapter);
        registry.registerAdapter(digilockerAdapter);
      }).not.toThrow();

      expect(registry.hasAdapter('CENTRAL_BOARD_CBSE')).toBe(true);
      expect(registry.hasAdapter('DIGILOCKER_NAD')).toBe(true);
    });
  });

  describe('2. Authoritative Data Lineage & Precedence (M5 > M4 > M2)', () => {
    it('prioritizes M5 human review corrections over M4 automated extractions', async () => {
      // Mock M4 Extraction Result
      vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue({
        fields: [
          { fieldName: 'candidate_name', value: 'ROHIT KUMAR (M4 EXTRACTED)' },
          { fieldName: 'roll_number', value: 'CBSE12345' },
          { fieldName: 'total_marks_obtained', value: 450 },
        ],
      } as any);

      // Mock M5 Review Record with officer correction
      vi.spyOn(ReviewRecordModel, 'findOne').mockReturnValue({
        sort: vi.fn().mockResolvedValue({
          fieldCorrections: [
            {
              fieldName: 'candidate_name',
              correctedValue: 'ROHIT KUMAR (M5 REVIEWED)',
              justification: 'Officer corrected minor spelling OCR artifact',
            },
          ],
        }),
      } as any);

      const verificationService = new VerificationService();
      const { claims, identityPayload } = await verificationService.resolveAuthoritativeClaims(mockDocId);

      // The candidate_name should be the M5 reviewed value, not the M4 extracted value
      expect(claims['candidate_name']).toBe('ROHIT KUMAR (M5 REVIEWED)');
      expect(identityPayload.candidateName).toBe('ROHIT KUMAR (M5 REVIEWED)');
      // Uncorrected fields remain intact from M4
      expect(claims['roll_number']).toBe('CBSE12345');
      expect(identityPayload.rollNumber).toBe('CBSE12345');
    });
  });

  describe('3. Claims Comparison & Discrepancy Detection', () => {
    it('detects matching claims accurately with simulated authentic data', async () => {
      const adapter = new SimulatedVerificationAdapter();
      const result = await adapter.verifyDocument(
        DocumentCategory.ACADEMIC_MARKSHEET,
        {
          rollNumber: 'CBSE-CLEAN-2026',
          candidateName: 'PRIYA SHARMA',
          registrationYear: 2026,
        },
        {
          candidate_name: 'PRIYA SHARMA',
          total_marks_obtained: 450,
          maximum_marks: 500,
          percentage: 90.0,
        }
      );

      expect(result.status).toBe(VerificationStatus.VERIFIED);
      expect(result.authenticityConfirmed).toBe(true);
      expect(result.isSimulatedData).toBe(true);
      expect(result.claims.every((c) => c.isMatched)).toBe(true);
    });

    it('detects mismatched claims when trigger values or disparities exist', async () => {
      const adapter = new SimulatedVerificationAdapter();
      const result = await adapter.verifyDocument(
        DocumentCategory.ACADEMIC_MARKSHEET,
        {
          rollNumber: 'CBSE-MISMATCH-999',
          candidateName: 'PRIYA SHARMA',
          registrationYear: 2026,
        },
        {
          candidate_name: 'PRIYA SHARMA',
          total_marks_obtained: 400,
          percentage: 80.0,
        }
      );

      expect(result.status).toBe(VerificationStatus.NOT_VERIFIED);
      expect(result.authenticityConfirmed).toBe(false);
      const mismatchedClaim = result.claims.find((c) => !c.isMatched);
      expect(mismatchedClaim).toBeDefined();
      expect(mismatchedClaim?.varianceNote).toBeDefined();
    });
  });

  describe('4. Officer Manual Fallback Attestation', () => {
    it('applies manual fallback with officer audit when external authority is offline', async () => {
      const mockDoc = {
        _id: mockDocId,
        publicId: 'DOC-OFFLINE-001',
        owner: mockStudentId,
        status: DocumentStatus.REVIEWED,
        verificationStatus: VerificationStatus.PENDING,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
      vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue({ fields: [] } as any);
      vi.spyOn(ReviewRecordModel, 'findOne').mockReturnValue({
        sort: vi.fn().mockResolvedValue(null),
      } as any);

      vi.spyOn(VerificationRequestModel, 'create').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
      } as any);

      vi.spyOn(VerificationResultModel, 'create').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        claims: [],
        verifiedAt: new Date(),
      } as any);

      const auditSpy = vi.spyOn(auditService, 'createEntry').mockResolvedValue({} as any);

      const verificationService = new VerificationService();
      const result = await verificationService.applyManualFallback(
        mockDocId.toString(),
        {
          verifiedStatus: 'VERIFIED',
          reason: 'Verified manually via physical registry ledger at CBSE office',
          externalReference: 'OFFICER-CBSE-LEDGER-451',
        },
        mockOfficerId,
        UserRole.VERIFICATION_OFFICER
      );

      expect(result.status).toBe(VerificationStatus.VERIFIED);
      expect(result.adapterIdentifier).toBe('MANUAL_OFFICER_ATTESTATION');
      expect(mockDoc.save).toHaveBeenCalled();
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.VERIFICATION_MANUAL_FALLBACK,
          actorRole: UserRole.VERIFICATION_OFFICER,
        })
      );
    });

    it('forbids students from triggering manual fallback attestation', async () => {
      const verificationService = new VerificationService();
      await expect(
        verificationService.applyManualFallback(
          mockDocId.toString(),
          {
            verifiedStatus: 'VERIFIED',
            reason: 'Student attempting self-attestation',
          },
          mockStudentId,
          UserRole.STUDENT
        )
      ).rejects.toThrow(/Only Verification Officers and Administrators may perform manual verification fallback/);
    });
  });

  describe('5. Access Control & Privacy Isolation', () => {
    it('forbids students from viewing verification details belonging to other students', async () => {
      const mockDoc = {
        _id: mockDocId,
        publicId: 'DOC-OTHER-STUDENT',
        owner: mockOtherStudentId, // Different owner
        save: vi.fn(),
      };

      vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);

      const verificationService = new VerificationService();
      await expect(
        verificationService.getVerificationStatus(
          mockDocId.toString(),
          mockStudentId,
          UserRole.STUDENT
        )
      ).rejects.toThrow(/You are not authorized to access verification details for this document/);
    });

    it('allows students to view verification status of their own documents', async () => {
      const mockDoc = {
        _id: mockDocId,
        publicId: 'DOC-OWN-STUDENT',
        owner: mockStudentId, // Same owner
        verificationStatus: VerificationStatus.VERIFIED,
      };

      vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
      vi.spyOn(VerificationResultModel, 'findOne').mockReturnValue({
        sort: vi.fn().mockResolvedValue(null),
      } as any);

      const verificationService = new VerificationService();
      const status = await verificationService.getVerificationStatus(
        mockDocId.toString(),
        mockStudentId,
        UserRole.STUDENT
      );

      expect(status.publicId).toBe('DOC-OWN-STUDENT');
      expect(status.verificationStatus).toBe(VerificationStatus.VERIFIED);
    });
  });
});
