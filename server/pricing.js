/**
 * PrintMate Pricing Engine (LKR / Rs.)
 * Pure deterministic module for live price estimation, order billing, and QA unit testing.
 */

const PRICING_CATALOG = {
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
    hard: { label: 'Hard Cover Binding', pricePerCopy: 650 },
  },
  laminatedCoverPerCopy: 120,
  urgentFee: 150,
  bulkDiscounts: [
    { minTotalPages: 200, rate: 0.15, label: '15% Bulk Discount (200+ pages)' },
    { minTotalPages: 50, rate: 0.10, label: '10% Bulk Discount (50+ pages)' },
  ],
};

function validatePricingInput(input = {}) {
  const errors = [];
  const {
    paperSize = 'A4',
    colorMode = 'bw',
    sided = 'single',
    pages,
    copies,
    binding = 'none',
    laminatedCover = false,
    urgent = false,
  } = input;

  if (!PRICING_CATALOG.perPageRates[paperSize]) {
    errors.push(`Invalid paperSize "${paperSize}". Allowed: A4, A3, Legal.`);
  }
  if (!['bw', 'color'].includes(colorMode)) {
    errors.push(`Invalid colorMode "${colorMode}". Allowed: bw, color.`);
  }
  if (!['single', 'double'].includes(sided)) {
    errors.push(`Invalid sided "${sided}". Allowed: single, double.`);
  }
  if (!PRICING_CATALOG.bindingRates[binding]) {
    errors.push(`Invalid binding "${binding}". Allowed: none, staple, spiral, hard.`);
  }

  const parsedPages = Number(pages);
  if (!Number.isInteger(parsedPages) || parsedPages < 1 || parsedPages > 5000) {
    errors.push('pages must be an integer between 1 and 5000.');
  }

  const parsedCopies = Number(copies);
  if (!Number.isInteger(parsedCopies) || parsedCopies < 1 || parsedCopies > 1000) {
    errors.push('copies must be an integer between 1 and 1000.');
  }

  if (typeof laminatedCover !== 'boolean') {
    errors.push('laminatedCover must be a boolean.');
  }
  if (typeof urgent !== 'boolean') {
    errors.push('urgent must be a boolean.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      paperSize,
      colorMode,
      sided,
      pages: parsedPages,
      copies: parsedCopies,
      binding,
      laminatedCover: Boolean(laminatedCover),
      urgent: Boolean(urgent),
    },
  };
}

function calculatePrintPrice(rawInput = {}) {
  const check = validatePricingInput(rawInput);
  if (!check.valid) {
    const err = new Error(check.errors.join(' '));
    err.statusCode = 400;
    err.details = check.errors;
    throw err;
  }

  const {
    paperSize,
    colorMode,
    sided,
    pages,
    copies,
    binding,
    laminatedCover,
    urgent,
  } = check.normalized;

  const ratePerPage = PRICING_CATALOG.perPageRates[paperSize][colorMode][sided];
  const totalPages = pages * copies;
  const basePrintCost = totalPages * ratePerPage;

  let discountRate = 0;
  let discountLabel = null;
  for (const tier of PRICING_CATALOG.bulkDiscounts) {
    if (totalPages >= tier.minTotalPages) {
      discountRate = tier.rate;
      discountLabel = tier.label;
      break;
    }
  }

  const discountAmount = Math.round(basePrintCost * discountRate * 100) / 100;
  const discountedPrintCost = Math.round((basePrintCost - discountAmount) * 100) / 100;

  const bindingUnitCost = PRICING_CATALOG.bindingRates[binding].pricePerCopy;
  const bindingCost = bindingUnitCost * copies;
  const laminatingCost = laminatedCover ? PRICING_CATALOG.laminatedCoverPerCopy * copies : 0;
  const urgentCost = urgent ? PRICING_CATALOG.urgentFee : 0;

  const totalPrice = Math.round((discountedPrintCost + bindingCost + laminatingCost + urgentCost) * 100) / 100;

  return {
    currency: PRICING_CATALOG.currency,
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

module.exports = {
  PRICING_CATALOG,
  validatePricingInput,
  calculatePrintPrice,
};
