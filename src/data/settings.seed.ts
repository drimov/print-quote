import type { FixedCosts } from "./settings.repository"

// Development values of the fixed costs, taken from the prototype: 280,50 € a month over 200 h.
export const fixedCostsSeed: FixedCosts = {
  rentCents: 15000,
  propertyTaxCents: 3000,
  chargesCents: 2500,
  insuranceCents: 2500,
  softwareCents: 1500,
  internetPhoneCents: 2000,
  equipmentCents: 1550,
  printMinutesPerMonth: 200 * 60
}
