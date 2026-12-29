import { describe, it, expect } from 'vitest';
import { calculatePrintPrice } from '../../server/pricing.js';
import {
  MOBILE_PRICING_CATALOG,
  calculateMobilePrintPrice,
  resolveDefaultBackendUrl,
} from '../../mobile/src/utils/mobilePricing.js';

describe('PrintMate React Native (Expo) Mobile — Cross-Platform QA Unit Tests', () => {
  it('TC-MOB-01: Mobile price calculator matches Backend LKR pricing engine across all paper, discount & add-on combinations', () => {
    const scenarios = [
      { paperSize: 'A4', colorMode: 'bw', sided: 'single', pages: 10, copies: 1, binding: 'none', laminatedCover: false, urgent: false },
      { paperSize: 'A4', colorMode: 'bw', sided: 'single', pages: 49, copies: 1, binding: 'staple', laminatedCover: false, urgent: false },
      { paperSize: 'A4', colorMode: 'bw', sided: 'single', pages: 50, copies: 1, binding: 'spiral', laminatedCover: true, urgent: false },
      { paperSize: 'A4', colorMode: 'color', sided: 'double', pages: 100, copies: 2, binding: 'hard', laminatedCover: true, urgent: true },
      { paperSize: 'A3', colorMode: 'color', sided: 'single', pages: 15, copies: 2, binding: 'none', laminatedCover: false, urgent: true },
      { paperSize: 'Legal', colorMode: 'bw', sided: 'double', pages: 30, copies: 2, binding: 'spiral', laminatedCover: false, urgent: false },
    ];

    for (const input of scenarios) {
      const serverQuote = calculatePrintPrice(input);
      const mobileQuote = calculateMobilePrintPrice(input);

      expect(mobileQuote.ratePerPage).toBe(serverQuote.ratePerPage);
      expect(mobileQuote.totalPages).toBe(serverQuote.totalPages);
      expect(mobileQuote.discountRate).toBe(serverQuote.discountRate);
      expect(mobileQuote.discountAmount).toBe(serverQuote.discountAmount);
      expect(mobileQuote.bindingCost).toBe(serverQuote.bindingCost);
      expect(mobileQuote.laminatingCost).toBe(serverQuote.laminatingCost);
      expect(mobileQuote.urgentCost).toBe(serverQuote.urgentCost);
      expect(mobileQuote.totalPrice).toBe(serverQuote.totalPrice);
    }
  });

  it('TC-MOB-02: Mobile catalog currency and paper sizes remain strictly synced with server catalog', () => {
    expect(MOBILE_PRICING_CATALOG.currency).toBe('LKR');
    expect(Object.keys(MOBILE_PRICING_CATALOG.perPageRates)).toEqual(['A4', 'A3', 'Legal']);
  });

  it('TC-MOB-03: resolveDefaultBackendUrl derives PC Wi-Fi LAN IP from Expo hostUri for Expo Go phones', () => {
    expect(
      resolveDefaultBackendUrl({ hostUri: '192.168.1.45:8081', platform: 'android', port: 4000 })
    ).toBe('http://192.168.1.45:4000');

    expect(
      resolveDefaultBackendUrl({ hostUri: 'http://10.10.0.8:8081', platform: 'ios', port: 4000 })
    ).toBe('http://10.10.0.8:4000');
  });

  it('TC-MOB-04: resolveDefaultBackendUrl falls back to 10.0.2.2 on Android Emulator and localhost on iOS/Web', () => {
    expect(resolveDefaultBackendUrl({ hostUri: '', platform: 'android', port: 4000 })).toBe(
      'http://10.0.2.2:4000'
    );
    expect(resolveDefaultBackendUrl({ hostUri: '', platform: 'ios', port: 4000 })).toBe(
      'http://localhost:4000'
    );
  });
});
