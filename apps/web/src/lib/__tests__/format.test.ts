import { describe, it, expect } from 'vitest';
import {
  formatCurrency,
  formatIndianNumber,
  formatPercentage,
  formatIndianDate,
  formatDocumentDate,
  formatConfidence,
  formatExtractedValue,
  formatTypedFieldValue,
} from '../format';

describe('format.ts - Indian Context Formatting', () => {
  describe('formatCurrency', () => {
    it('formats Indian currency with correct lakh grouping', () => {
      expect(formatCurrency(240000)).toMatch(/₹\s*2,40,000/);
      expect(formatCurrency(15000000)).toMatch(/₹\s*1,50,00,000/);
      expect(formatCurrency(50000)).toMatch(/₹\s*50,000/);
    });

    it('handles null, undefined, empty string gracefully', () => {
      expect(formatCurrency(null)).toBe('—');
      expect(formatCurrency(undefined)).toBe('—');
      expect(formatCurrency('')).toBe('—');
    });
  });

  describe('formatIndianNumber', () => {
    it('formats numbers with Indian grouping commas', () => {
      expect(formatIndianNumber(240000)).toBe('2,40,000');
      expect(formatIndianNumber(10000000)).toBe('1,00,00,000');
    });
  });

  describe('formatPercentage', () => {
    it('formats percentage to two decimal places', () => {
      expect(formatPercentage(86.3333)).toBe('86.33%');
      expect(formatPercentage(90)).toBe('90.00%');
    });

    it('handles empty values with dash', () => {
      expect(formatPercentage(null)).toBe('—');
    });
  });

  describe('formatIndianDate', () => {
    it('formats date in canonical UI format: 14 Mar 2006', () => {
      const date = new Date(2006, 2, 14); // March is month index 2
      const formatted = formatIndianDate(date);
      expect(formatted).toMatch(/14\s+Mar\s+2006/);
    });
  });

  describe('formatDocumentDate', () => {
    it('formats date mirroring raw document format: 14/03/2006', () => {
      const date = new Date(2006, 2, 14);
      expect(formatDocumentDate(date)).toBe('14/03/2006');
    });
  });

  describe('formatConfidence', () => {
    it('identifies high confidence (>= 0.80)', () => {
      const result = formatConfidence(0.96);
      expect(result.isLow).toBe(false);
      expect(result.percent).toBe('96%');
      expect(result.label).toBe('High confidence');
    });

    it('identifies low confidence (< 0.80) as needing check', () => {
      const result = formatConfidence(0.71);
      expect(result.isLow).toBe(true);
      expect(result.percent).toBe('71%');
      expect(result.label).toBe('Needs check');
    });
  });

  describe('formatExtractedValue', () => {
    it('renders extracted text correctly', () => {
      expect(formatExtractedValue('Mathematics').display).toBe('Mathematics');
      expect(formatExtractedValue('Mathematics').isMissing).toBe(false);
    });

    it('strictly outputs "Not provided" for empty or missing data (never 0 or blank)', () => {
      expect(formatExtractedValue(null).display).toBe('Not provided');
      expect(formatExtractedValue(null).isMissing).toBe(true);
      expect(formatExtractedValue('').display).toBe('Not provided');
      expect(formatExtractedValue('   ').display).toBe('Not provided');
    });
  });

  describe('formatTypedFieldValue', () => {
    it('formats currency, percentage, numbers including zero, and arrays cleanly', () => {
      expect(formatTypedFieldValue(120000, 'currency')).toEqual({
        display: expect.stringMatching(/₹\s*1,20,000/),
        isMissing: false,
      });
      expect(formatTypedFieldValue(86.5, 'percentage')).toEqual({
        display: '86.50%',
        isMissing: false,
      });
      expect(formatTypedFieldValue(0, 'number')).toEqual({
        display: '0',
        isMissing: false,
      });
      expect(formatTypedFieldValue(['MATH', 'CS'], 'array')).toEqual({
        display: 'MATH, CS',
        isMissing: false,
      });
      expect(formatTypedFieldValue(null, 'string')).toEqual({
        display: 'Not provided',
        isMissing: true,
      });
    });
  });
});
