import { describe, it, expect } from 'vitest';
import {
  PRICING_CATALOG,
  validatePricingInput,
  calculatePrintPrice,
} from '../../server/pricing.js';

describe('PrintMate Pricing Engine — Unit Tests (EP, BVA & Negative Testing)', () => {
  describe('1. Equivalence Partitioning (EP) — Valid Print Combinations', () => {
    it('TC-UNIT-01: calculates standard A4 B&W single-sided print cost accurately', () => {
      const result = calculatePrintPrice({
        paperSize: 'A4',
        colorMode: 'bw',
        sided: 'single',
        pages: 10,
        copies: 1,
        binding: 'none',
        laminatedCover: false,
        urgent: false,
      });

      expect(result.currency).toBe('LKR');
      expect(result.ratePerPage).toBe(15);
      expect(result.totalPages).toBe(10);
      expect(result.basePrintCost).toBe(150);
      expect(result.discountAmount).toBe(0);
      expect(result.totalPrice).toBe(150);
    });

    it('TC-UNIT-02: calculates A4 Color double-sided with spiral binding and laminated cover', () => {
      const result = calculatePrintPrice({
        paperSize: 'A4',
        colorMode: 'color',
        sided: 'double',
        pages: 10,
        copies: 2,
        binding: 'spiral',
        laminatedCover: true,
        urgent: false,
      });

      // 20 pages * Rs. 50 = 1000
      // Spiral binding: 2 * 180 = 360
      // Laminated cover: 2 * 120 = 240
      expect(result.basePrintCost).toBe(1000);
      expect(result.bindingCost).toBe(360);
      expect(result.laminatingCost).toBe(240);
      expect(result.totalPrice).toBe(1600);
    });

    it('TC-UNIT-03: calculates A3 Color single-sided with hard binding and urgent express fee', () => {
      const result = calculatePrintPrice({
        paperSize: 'A3',
        colorMode: 'color',
        sided: 'single',
        pages: 5,
        copies: 1,
        binding: 'hard',
        laminatedCover: false,
        urgent: true,
      });

      // 5 * 120 = 600 + 650 (hard) + 150 (urgent) = 1400
      expect(result.basePrintCost).toBe(600);
      expect(result.bindingCost).toBe(650);
      expect(result.urgentCost).toBe(150);
      expect(result.totalPrice).toBe(1400);
    });

    it('TC-UNIT-04: calculates Legal B&W double-sided with staple finishing', () => {
      const result = calculatePrintPrice({
        paperSize: 'Legal',
        colorMode: 'bw',
        sided: 'double',
        pages: 12,
        copies: 3,
        binding: 'staple',
      });

      // 36 * 16 = 576 + (3 * 10) = 606
      expect(result.totalPages).toBe(36);
      expect(result.basePrintCost).toBe(576);
      expect(result.bindingCost).toBe(30);
      expect(result.totalPrice).toBe(606);
    });
  });

  describe('2. Boundary Value Analysis (BVA) — Bulk Discount & Input Limits', () => {
    it('TC-UNIT-05: 49 total pages receives 0% bulk discount (just below 50-page boundary)', () => {
      const result = calculatePrintPrice({
        paperSize: 'A4',
        colorMode: 'bw',
        sided: 'single',
        pages: 49,
        copies: 1,
      });

      expect(result.discountRate).toBe(0);
      expect(result.discountAmount).toBe(0);
      expect(result.totalPrice).toBe(49 * 15);
    });

    it('TC-UNIT-06: 50 total pages triggers exact 10% bulk discount (lower boundary of Tier 1)', () => {
      const result = calculatePrintPrice({
        paperSize: 'A4',
        colorMode: 'bw',
        sided: 'single',
        pages: 50,
        copies: 1,
      });

      // 50 * 15 = 750; 10% discount = 75 -> 675
      expect(result.discountRate).toBe(0.10);
      expect(result.discountAmount).toBe(75);
      expect(result.totalPrice).toBe(675);
    });

    it('TC-UNIT-07: multi-copy total (25 pages x 2 copies = 50) also triggers 10% discount', () => {
      const result = calculatePrintPrice({
        paperSize: 'A4',
        colorMode: 'bw',
        sided: 'single',
        pages: 25,
        copies: 2,
      });

      expect(result.totalPages).toBe(50);
      expect(result.discountRate).toBe(0.10);
      expect(result.totalPrice).toBe(675);
    });

    it('TC-UNIT-08: 199 total pages stays at 10% discount (upper boundary of Tier 1)', () => {
      const result = calculatePrintPrice({
        paperSize: 'A4',
        colorMode: 'bw',
        sided: 'single',
        pages: 199,
        copies: 1,
      });

      expect(result.discountRate).toBe(0.10);
    });

    it('TC-UNIT-09: 200 total pages triggers 15% bulk discount (lower boundary of Tier 2)', () => {
      const result = calculatePrintPrice({
        paperSize: 'A4',
        colorMode: 'bw',
        sided: 'single',
        pages: 100,
        copies: 2,
      });

      // 200 * 15 = 3000; 15% discount = 450 -> 2550
      expect(result.totalPages).toBe(200);
      expect(result.discountRate).toBe(0.15);
      expect(result.discountAmount).toBe(450);
      expect(result.totalPrice).toBe(2550);
    });

    it('TC-UNIT-10: accepts minimum (1 page, 1 copy) and maximum (5000 pages, 1000 copies) boundaries', () => {
      const minOrder = calculatePrintPrice({ pages: 1, copies: 1 });
      expect(minOrder.totalPrice).toBe(15);

      const maxPagesOrder = calculatePrintPrice({ pages: 5000, copies: 1 });
      expect(maxPagesOrder.totalPages).toBe(5000);
      expect(maxPagesOrder.discountRate).toBe(0.15);

      const maxCopiesCheck = validatePricingInput({ pages: 1, copies: 1000 });
      expect(maxCopiesCheck.valid).toBe(true);
    });
  });

  describe('3. Negative & Validation Tests', () => {
    it('TC-UNIT-11: rejects 0, negative, decimal, and >5000 page counts', () => {
      expect(() => calculatePrintPrice({ pages: 0, copies: 1 })).toThrow(/pages must be an integer/);
      expect(() => calculatePrintPrice({ pages: -3, copies: 1 })).toThrow(/pages must be an integer/);
      expect(() => calculatePrintPrice({ pages: 4.5, copies: 1 })).toThrow(/pages must be an integer/);
      expect(() => calculatePrintPrice({ pages: 5001, copies: 1 })).toThrow(/pages must be an integer/);
    });

    it('TC-UNIT-12: rejects invalid copies (0 and 1001)', () => {
      expect(() => calculatePrintPrice({ pages: 10, copies: 0 })).toThrow(/copies must be an integer/);
      expect(() => calculatePrintPrice({ pages: 10, copies: 1001 })).toThrow(/copies must be an integer/);
    });

    it('TC-UNIT-13: rejects unsupported paperSize, colorMode, sided, and binding options', () => {
      expect(() => calculatePrintPrice({ paperSize: 'B5', pages: 5, copies: 1 })).toThrow(/Invalid paperSize/);
      expect(() => calculatePrintPrice({ colorMode: 'grayscale', pages: 5, copies: 1 })).toThrow(/Invalid colorMode/);
      expect(() => calculatePrintPrice({ sided: 'triple', pages: 5, copies: 1 })).toThrow(/Invalid sided/);
      expect(() => calculatePrintPrice({ binding: 'velcro', pages: 5, copies: 1 })).toThrow(/Invalid binding/);
    });

    it('TC-UNIT-14: exposes immutable catalog keys for A4, A3, and Legal sizes', () => {
      expect(Object.keys(PRICING_CATALOG.perPageRates)).toEqual(['A4', 'A3', 'Legal']);
    });
  });
});
