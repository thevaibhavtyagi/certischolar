import { describe, it, expect } from 'vitest';
import {
  normalizeDate,
  normalizeNumber,
  normalizeCurrency,
  normalizePercentage,
  normalizeText,
} from '@certischolar/shared/pipeline';

describe('Module M4: Field Normalizers', () => {
  describe('Date Normalizer', () => {
    it('should parse DD/MM/YYYY into ISO YYYY-MM-DD', () => {
      const res = normalizeDate('15/08/2004');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('2004-08-15');
    });

    it('should parse DD-MM-YYYY into ISO YYYY-MM-DD', () => {
      const res = normalizeDate('24-12-2021');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('2021-12-24');
    });

    it('should parse text month formats such as 05-Jan-2023 or 15 August 2004', () => {
      const res1 = normalizeDate('05-Jan-2023');
      expect(res1.isValid).toBe(true);
      expect(res1.normalized).toBe('2023-01-05');

      const res2 = normalizeDate('15 August 2004');
      expect(res2.isValid).toBe(true);
      expect(res2.normalized).toBe('2004-08-15');
    });

    it('should reject invalid dates like 32/13/2020', () => {
      const res = normalizeDate('32/13/2020');
      expect(res.isValid).toBe(false);
      expect(res.normalized).toBeNull();
    });
  });

  describe('Number Normalizer', () => {
    it('should strip commas and convert to finite numbers', () => {
      const res = normalizeNumber('1,50,000');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe(150000);
    });

    it('should handle decimals correctly', () => {
      const res = normalizeNumber('450.50');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe(450.5);
    });

    it('should reject non-numeric inputs', () => {
      const res = normalizeNumber('NotANumber');
      expect(res.isValid).toBe(false);
      expect(res.normalized).toBeNull();
    });
  });

  describe('Currency Normalizer', () => {
    it('should parse Indian currency prefixes Rs., INR, and ₹', () => {
      const res1 = normalizeCurrency('Rs. 1,20,000/-');
      expect(res1.isValid).toBe(true);
      expect(res1.normalized).toBe(120000);

      const res2 = normalizeCurrency('₹ 85,500.00');
      expect(res2.isValid).toBe(true);
      expect(res2.normalized).toBe(85500);

      const res3 = normalizeCurrency('INR 250000');
      expect(res3.isValid).toBe(true);
      expect(res3.normalized).toBe(250000);
    });

    it('should reject negative or empty currency strings', () => {
      const res = normalizeCurrency('');
      expect(res.isValid).toBe(false);
      expect(res.normalized).toBeNull();
    });
  });

  describe('Percentage Normalizer', () => {
    it('should parse percentage strings and strip % symbol', () => {
      const res = normalizePercentage('88.50%');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe(88.5);
    });

    it('should reject percentages above 100 or below 0', () => {
      const res1 = normalizePercentage('105%');
      expect(res1.isValid).toBe(false);
      expect(res1.normalized).toBeNull();

      const res2 = normalizePercentage('-5%');
      expect(res2.isValid).toBe(false);
      expect(res2.normalized).toBeNull();
    });
  });

  describe('Text Normalizer', () => {
    it('should collapse extra whitespaces and trim strings', () => {
      const res = normalizeText('  John    Doe   \n\r  ');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('John Doe');
    });
  });
});
