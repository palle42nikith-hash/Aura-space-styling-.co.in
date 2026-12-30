/**
 * AURA SPACE — Single Source of Truth Pricing Configuration (INR)
 * Founders can edit any placeholder figure here to update the entire storefront,
 * Design Lab live estimator, Cart drawer, and Checkout server verification.
 */

export const PRICING_CONFIG = {
  currency: 'INR',
  locale: 'en-IN',

  // Standard Ready-to-Wear Drop Base Prices (INR)
  drops: {
    'iron-and-ink': {
      cars: 1899,
      anime: 1999,
    },
    'eternal-echo': {
      mythology: 2299,
    },
  },

  // Base Blank Garment Pricing for Custom Print Studio ("Design Lab")
  customBase: {
    regular200: 999,
    oversized240: 1299,
    heavyweight260: 1599,
  },

  // GSM Upgrade Surcharge (for ready-to-wear or studio upgrades)
  gsmUpgrades: {
    200: 0,
    240: 300,
    260: 600,
  },

  // Custom Print Zone Surcharges (based on print area & ink density)
  printZones: {
    'left-chest': {
      label: 'Left Chest',
      maxWidthIn: 4.5,
      maxHeightIn: 4.5,
      surcharge: 250,
    },
    'front-center': {
      label: 'Front Center',
      maxWidthIn: 11.5,
      maxHeightIn: 14.0,
      surcharge: 499,
    },
    'oversized-back': {
      label: 'Oversized Back',
      maxWidthIn: 14.0,
      maxHeightIn: 17.5,
      surcharge: 699,
    },
    sleeve: {
      label: 'Sleeve Hit',
      maxWidthIn: 3.5,
      maxHeightIn: 10.5,
      surcharge: 299,
    },
  },

  // Extra print-area tier surcharge if artwork exceeds threshold sq. inches
  largeAreaThresholdSqIn: 130,
  largeAreaSurcharge: 199,

  // AI Generation Daily Credit Allowance (per user/session)
  aiDailyFreeCredits: 5,

  // Shipping, GST & COD
  shipping: {
    freeThresholdInr: 2499,
    standardFeeInr: 149,
    expressFeeInr: 299,
  },
  cod: {
    enabled: true,
    handlingFeeInr: 99,
    maxOrderValueInr: 15000,
  },
  gstRatePercent: 5, // Apparel under INR 2,500 GST rate placeholder (adjust as needed)

  // Collectible Unboxing Presentation (included free on Drop editions)
  collectorBoxUpgradeInr: 199,
} as const;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat(PRICING_CONFIG.locale, {
    style: 'currency',
    currency: PRICING_CONFIG.currency,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
