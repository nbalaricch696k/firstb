/**
 * Snyder Logistics - Pricing Engine
 * Calculates shipping rates based on parcel details
 */

const PRICING_CONFIG = {
  baseRate: 10.00,           // Standard base rate in USD
  weightRate: 2.00,          // Per kg rate
  fragileFee: 5.00,          // Flat fee for fragile items
  insuranceRate: 0.02,       // 2% of insurance value
  taxRate: 0.08,             // 8% tax (optional)
};

/**
 * Calculate shipping rate breakdown
 * @param {object} parcelDetails - Parcel details from shipment
 * @returns {object} - Price breakdown
 */
const calculateShippingRate = (parcelDetails) => {
  const { weight = 0, dimensions, isFragile = false, insurance = {} } = parcelDetails || {};

  // Base shipping cost
  const baseCost = PRICING_CONFIG.baseRate;

  // Weight-based cost
  const weightCost = weight * PRICING_CONFIG.weightRate;

  // Fragile handling fee
  const fragileCost = isFragile ? PRICING_CONFIG.fragileFee : 0;

  // Insurance cost (2% of declared value)
  const insuranceValue = insurance.value || 0;
  const insuranceCost = insuranceValue * PRICING_CONFIG.insuranceRate;

  // Subtotal before tax
  const subtotal = baseCost + weightCost + fragileCost + insuranceCost;

  // Tax (optional)
  const tax = subtotal * PRICING_CONFIG.taxRate;

  // Total
  const total = subtotal + tax;

  return {
    currency: 'USD',
    breakdown: {
      base: {
        label: 'Base Shipping Rate',
        amount: baseCost,
      },
      weight: {
        label: 'Weight Charge',
        amount: weightCost,
        detail: `${weight} kg × $${PRICING_CONFIG.weightRate}/kg`,
      },
      fragile: {
        label: 'Fragile Handling',
        amount: fragileCost,
        detail: isFragile ? 'Special care required' : null,
      },
      insurance: {
        label: 'Insurance Premium',
        amount: insuranceCost,
        detail: insuranceValue > 0 ? `2% of $${insuranceValue}` : null,
      },
      tax: {
        label: 'Tax (8%)',
        amount: tax,
        detail: 'Applicable taxes',
      },
    },
    subtotal,
    tax,
    total: Math.round(total * 100) / 100, // Round to 2 decimal places
    weight,
    isFragile,
    insuranceValue,
  };
};

/**
 * Format price for display
 * @param {number} amount - Amount in USD
 * @returns {string} - Formatted string
 */
const formatPrice = (amount) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

/**
 * Validate pricing input
 * @param {object} parcelDetails - Parcel details
 * @returns {object} - Validation result
 */
const validatePricingInput = (parcelDetails) => {
  const errors = [];

  if (!parcelDetails) {
    return { valid: false, errors: ['Parcel details are required'] };
  }

  if (parcelDetails.weight !== undefined) {
    if (parcelDetails.weight < 0) {
      errors.push('Weight cannot be negative');
    }
    if (parcelDetails.weight > 100) {
      errors.push('Weight exceeds maximum allowed (100 kg)');
    }
  }

  if (parcelDetails.insurance?.value !== undefined) {
    if (parcelDetails.insurance.value < 0) {
      errors.push('Insurance value cannot be negative');
    }
    if (parcelDetails.insurance.value > 10000) {
      errors.push('Insurance value exceeds maximum allowed ($10,000)');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

module.exports = {
  calculateShippingRate,
  formatPrice,
  validatePricingInput,
  PRICING_CONFIG,
};