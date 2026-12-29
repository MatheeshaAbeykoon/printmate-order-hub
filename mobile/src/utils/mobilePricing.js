/**
 * PrintMate Mobile Pricing & Backend URL Resolver
 * Shared deterministic logic for instant mobile UI price quotes and QA unit testing.
 */

const MOBILE_PRICING_CATALOG = {
  currency: 'LKR',
  perPageRates: {
    A4: {
      bw: { single: 15, double: 12 },
      color: { single: 60, double: 50 },
    },
    A3: {
      bw: { single: 35, double: 30 },
      color: { single: 120, double: 100 },
    },
    Legal: {
      bw: { single: 20, double: 16 },
      color: { single: 75, double: 65 },
    },
  },
  bindingRates: {
    none: { label: 'No Binding', pricePerCopy: 0 },
    staple: { label: 'Corner Staple', pricePerCopy: 10 },
    spiral: { label: 'Spiral Binding', pricePerCopy: 180 },
    hard: { label: 'Hard Cover', pricePerCopy: 650 },
  },
  laminatedCoverPerCopy: 120,
  urgentFee: 150,
  bulkDiscounts: [
    { minTotalPages: 200, rate: 0.15, label: '15% Bulk Discount (200+ pages)' },
    { minTotalPages: 50, rate: 0.10, label: '10% Bulk Discount (50+ pages)' },
  ],
};

function calculateMobilePrintPrice({
  paperSize = 'A4',
  colorMode = 'bw',
  sided = 'single',
  pages = 1,
  copies = 1,
  binding = 'none',
  laminatedCover = false,
  urgent = false,
} = {}) {
  const safePages = Math.max(1, Math.min(5000, parseInt(pages, 10) || 1));
  const safeCopies = Math.max(1, Math.min(1000, parseInt(copies, 10) || 1));

  const sizeRates =
    MOBILE_PRICING_CATALOG.perPageRates[paperSize] ||
    MOBILE_PRICING_CATALOG.perPageRates.A4;
  const modeRates = sizeRates[colorMode] || sizeRates.bw;
  const ratePerPage = modeRates[sided] || modeRates.single;

  const totalPages = safePages * safeCopies;
  const basePrintCost = totalPages * ratePerPage;

  let discountRate = 0;
  let discountLabel = null;
  for (const tier of MOBILE_PRICING_CATALOG.bulkDiscounts) {
    if (totalPages >= tier.minTotalPages) {
      discountRate = tier.rate;
      discountLabel = tier.label;
      break;
    }
  }

  const discountAmount = Math.round(basePrintCost * discountRate * 100) / 100;
  const discountedPrintCost = Math.round((basePrintCost - discountAmount) * 100) / 100;

  const bindingInfo =
    MOBILE_PRICING_CATALOG.bindingRates[binding] ||
    MOBILE_PRICING_CATALOG.bindingRates.none;
  const bindingCost = bindingInfo.pricePerCopy * safeCopies;
  const laminatingCost = laminatedCover
    ? MOBILE_PRICING_CATALOG.laminatedCoverPerCopy * safeCopies
    : 0;
  const urgentCost = urgent ? MOBILE_PRICING_CATALOG.urgentFee : 0;

  const totalPrice =
    Math.round(
      (discountedPrintCost + bindingCost + laminatingCost + urgentCost) * 100
    ) / 100;

  return {
    currency: MOBILE_PRICING_CATALOG.currency,
    ratePerPage,
    totalPages,
    basePrintCost,
    discountRate,
    discountLabel,
    discountAmount,
    discountedPrintCost,
    bindingCost,
    laminatingCost,
    urgentCost,
    totalPrice,
  };
}

/**
 * Automatically derives the PrintMate Node.js backend URL (port 4000)
 * from Expo Metro's hostUri so physical phones running Expo Go connect over Wi-Fi seamlessly.
 */
function resolveDefaultBackendUrl({ hostUri, platform = 'android', port = 4000 } = {}) {
  if (hostUri && typeof hostUri === 'string') {
    const cleanHost = hostUri.replace(/^https?:\/\//, '').split(':')[0].trim();
    if (cleanHost && cleanHost !== 'localhost' && cleanHost !== '127.0.0.1') {
      return `http://${cleanHost}:${port}`;
    }
  }

  if (platform === 'android') {
    return `http://10.0.2.2:${port}`;
  }

  return `http://localhost:${port}`;
}

module.exports = {
  MOBILE_PRICING_CATALOG,
  calculateMobilePrintPrice,
  resolveDefaultBackendUrl,
};
