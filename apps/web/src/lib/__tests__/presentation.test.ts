import { describe, it, expect } from 'vitest';
import {
  getDocumentPresentation,
  PIPELINE_STAGES,
  type DocPresentationInput,
  type CalculationPresentationInput,
  type VerificationPresentationInput,
} from '../presentation';

describe('presentation.ts - Single Presentation Function (The Trust Ladder)', () => {
  describe('Rule 1: Malware & Security Ingestion Isolation', () => {
    it('maps scan_infected to crimson blocked state', () => {
      const pres = getDocumentPresentation({ status: 'scan_infected' });
      expect(pres.tone).toBe('crimson');
      expect(pres.label).toBe('Blocked by security scan');
      expect(pres.officerLabel).toBe('Blocked · malware');
      expect(pres.currentPipelineStage).toBe('Secure');
      expect(pres.isBlocked).toBe(true);
      expect(pres.trustTier).toBe('Read');
      expect(pres.completedStages).toHaveLength(0);
    });

    it('disambiguates REJECTED caused by malware scan from human officer rejection', () => {
      const pres = getDocumentPresentation({
        status: 'rejected',
        rejectionReason: 'Trojan payload detected in embedded macro stream (infected)',
      });
      expect(pres.tone).toBe('crimson');
      expect(pres.label).toBe('Blocked by security scan');
      expect(pres.officerLabel).toBe('Blocked · malware');
      expect(pres.isBlocked).toBe(true);
    });
  });

  describe('Rule 2: Retryable Infrastructure Failures', () => {
    it('maps scan_failed to amber retryable failure', () => {
      const pres = getDocumentPresentation({ status: 'scan_failed' });
      expect(pres.tone).toBe('amber');
      expect(pres.label).toBe('We’ll retry this');
      expect(pres.officerLabel).toBe('Retryable failure');
      expect(pres.actionRequired?.actionType).toBe('retry');
      expect(pres.isBlocked).toBe(false);
    });

    it('maps ocr_failed to amber retryable failure at Read stage', () => {
      const pres = getDocumentPresentation({ status: 'ocr_failed' });
      expect(pres.tone).toBe('amber');
      expect(pres.label).toBe('We’ll retry this');
      expect(pres.currentPipelineStage).toBe('Read');
    });

    it('maps classification_failed to amber retryable failure at Classify stage', () => {
      const pres = getDocumentPresentation({ status: 'classification_failed' });
      expect(pres.tone).toBe('amber');
      expect(pres.label).toBe('We’ll retry this');
      expect(pres.currentPipelineStage).toBe('Classify');
    });

    it('maps verification_failed to amber retryable failure at Authority stage', () => {
      const pres = getDocumentPresentation({ status: 'verification_failed' });
      expect(pres.tone).toBe('amber');
      expect(pres.label).toBe('We’ll retry this');
      expect(pres.currentPipelineStage).toBe('Authority');
    });
  });

  describe('Rule 3: Return for Correction Flow', () => {
    it('maps returned_for_correction with actionable student instructions', () => {
      const doc: DocPresentationInput = {
        status: 'returned_for_correction',
        returnInstructions: 'Bottom seal cut off. Please re-upload complete page.',
      };
      const pres = getDocumentPresentation(doc);
      expect(pres.tone).toBe('amber');
      expect(pres.label).toBe('Action needed — upload again');
      expect(pres.officerLabel).toBe('Returned');
      expect(pres.trustTier).toBe('Read');
      expect(pres.currentPipelineStage).toBe('Review');
      expect(pres.actionRequired?.actionType).toBe('upload_again');
      expect(pres.description).toContain('Bottom seal cut off');
      expect(pres.completedStages).toEqual(['Secure', 'Read', 'Classify', 'Extract']);
    });
  });

  describe('Rule 4: Officer Rejection Decision', () => {
    it('maps officer rejection with reason description', () => {
      const doc: DocPresentationInput = {
        status: 'rejected',
        rejectionReason: 'Certificate year 2021 does not match current scholarship eligibility cohort.',
      };
      const pres = getDocumentPresentation(doc);
      expect(pres.tone).toBe('crimson');
      expect(pres.label).toBe('Not accepted — see reason');
      expect(pres.officerLabel).toBe('Rejected');
      expect(pres.isBlocked).toBe(true);
      expect(pres.actionRequired?.actionType).toBe('view_details');
      expect(pres.description).toContain('Certificate year 2021');
    });
  });

  describe('Rule 5: Authority Verification Gating (Real vs Simulated)', () => {
    it('illuminates Seal Green ONLY for confirmed, non-simulated authority results', () => {
      const doc: DocPresentationInput = { status: 'verified' };
      const verification: VerificationPresentationInput = {
        authenticityConfirmed: true,
        isSimulatedData: false,
        authorityName: 'DigiLocker / CBSE',
      };
      const pres = getDocumentPresentation(doc, null, verification);

      expect(pres.tone).toBe('seal');
      expect(pres.trustTier).toBe('Confirmed');
      expect(pres.label).toBe('Confirmed by DigiLocker / CBSE');
      expect(pres.officerLabel).toContain('Confirmed by authority');
      expect(pres.isConfirmedReal).toBe(true);
      expect(pres.isSimulated).toBe(false);
      expect(pres.currentPipelineStage).toBe('Authority');
      expect(pres.completedStages).toEqual(PIPELINE_STAGES);
    });

    it('NEVER illuminates Seal Green for simulated verification checks', () => {
      const doc: DocPresentationInput = { status: 'verified' };
      const verification: VerificationPresentationInput = {
        authenticityConfirmed: true,
        isSimulatedData: true, // SIMULATED FLAG ACTIVE
        authorityName: 'CBSE Simulated Adapter',
      };
      const pres = getDocumentPresentation(doc, null, verification);

      expect(pres.tone).not.toBe('seal');
      expect(pres.tone).toBe('slate');
      expect(pres.trustTier).toBe('Checked'); // Downgraded from Confirmed
      expect(pres.label).toBe('Simulated check — not an authority');
      expect(pres.officerLabel).toBe('Simulated verification (demo)');
      expect(pres.isConfirmedReal).toBe(false);
      expect(pres.isSimulated).toBe(true);
    });
  });

  describe('Rule 6: Arithmetic & Consistency Discrepancy (M6)', () => {
    it('flags arithmetic discrepancy when subject marks differ from declared total', () => {
      const doc: DocPresentationInput = { status: 'reviewed' };
      const calc: CalculationPresentationInput = {
        overallStatus: 'discrepancy_detected',
        consistencyChecks: [
          {
            ruleId: 'M6-SUM-CHECK',
            status: 'FAIL',
            explanation: 'Subject marks sum to 435, but printed grand total states 450.',
          },
        ],
      };
      const pres = getDocumentPresentation(doc, calc);

      expect(pres.tone).toBe('amber');
      expect(pres.label).toBe('Marks differ from total');
      expect(pres.officerLabel).toBe('Arithmetic mismatch');
      expect(pres.trustTier).toBe('Checked');
      expect(pres.currentPipelineStage).toBe('Check');
      expect(pres.hasArithmeticMismatch).toBe(true);
      expect(pres.actionRequired?.actionType).toBe('inspect_evidence');
    });

    it('flags discrepancy if percentage discrepancy exceeds tolerance', () => {
      const doc: DocPresentationInput = { status: 'reviewed' };
      const calc: CalculationPresentationInput = {
        calculatedPercentage: 87.2,
        declaredPercentage: 90.0,
      };
      const pres = getDocumentPresentation(doc, calc);

      expect(pres.tone).toBe('amber');
      expect(pres.label).toBe('Marks differ from total');
      expect(pres.hasArithmeticMismatch).toBe(true);
    });
  });

  describe('Rule 7: Review Queue and Low Confidence Flagging', () => {
    it('labels standard queued document waiting for reviewer', () => {
      const doc: DocPresentationInput = {
        status: 'review_pending',
        overallConfidence: 0.94,
      };
      const pres = getDocumentPresentation(doc);

      expect(pres.tone).toBe('slate');
      expect(pres.label).toBe('Waiting for a reviewer');
      expect(pres.officerLabel).toBe('In queue');
      expect(pres.hasLowConfidence).toBe(false);
    });

    it('labels low confidence document (<0.80) with amber warning', () => {
      const doc: DocPresentationInput = {
        status: 'review_pending',
        overallConfidence: 0.72,
      };
      const pres = getDocumentPresentation(doc);

      expect(pres.tone).toBe('amber');
      expect(pres.label).toBe('Needs officer review');
      expect(pres.officerLabel).toBe('In queue (low confidence)');
      expect(pres.hasLowConfidence).toBe(true);
      expect(pres.iconName).toBe('ConfidenceGaugeIcon');
    });

    it('labels active review in progress (officer locked)', () => {
      const doc: DocPresentationInput = { status: 'review_in_progress' };
      const pres = getDocumentPresentation(doc);

      expect(pres.tone).toBe('lens');
      expect(pres.label).toBe('A reviewer is checking it');
      expect(pres.officerLabel).toBe('In review (locked)');
      expect(pres.iconName).toBe('EvidenceTetherIcon');
    });
  });

  describe('Rule 8: Ingestion, Reading, and Security Stages', () => {
    it('handles initial uploading state', () => {
      const pres = getDocumentPresentation({ status: 'uploading' });
      expect(pres.label).toBe('Uploading');
      expect(pres.currentPipelineStage).toBe('Secure');
      expect(pres.completedStages).toHaveLength(0);
    });

    it('handles security scan in progress', () => {
      const pres = getDocumentPresentation({ status: 'scanning' });
      expect(pres.label).toBe('Securing your file');
      expect(pres.officerLabel).toBe('Security scan');
      expect(pres.iconName).toBe('ScanBoxIcon');
    });

    it('handles OCR machine reading', () => {
      const pres = getDocumentPresentation({ status: 'ocr_processing' });
      expect(pres.label).toBe('Reading your document');
      expect(pres.officerLabel).toBe('Machine reading');
      expect(pres.iconName).toBe('PipelineRunIcon');
    });

    it('handles field extraction in progress', () => {
      const pres = getDocumentPresentation({ status: 'extracting' });
      expect(pres.label).toBe('Reading your document');
      expect(pres.officerLabel).toBe('Machine reading (extracting fields)');
      expect(pres.currentPipelineStage).toBe('Extract');
      expect(pres.completedStages).toEqual(['Secure', 'Read', 'Classify']);
    });
  });

  describe('Edge Cases and Safety Guarantees', () => {
    it('handles null, undefined, or empty document gracefully', () => {
      const presNull = getDocumentPresentation(null);
      expect(presNull.label).toBe('Uploading');
      expect(presNull.trustTier).toBe('Read');

      const presUndef = getDocumentPresentation(undefined);
      expect(presUndef.label).toBe('Uploading');
    });

    it('handles unknown status string by falling back safely', () => {
      const pres = getDocumentPresentation({ status: 'unknown_future_status' });
      expect(pres.label).toBe('Uploading');
      expect(pres.isBlocked).toBe(false);
    });
  });
});
