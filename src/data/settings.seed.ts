import type {
  Electricity,
  FailureRates,
  FixedCosts,
  LaborRates,
  PrintTimeRounding,
  WearFactors
} from "./settings.repository"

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

// Development values of the production costs, taken from the prototype.
export const productionCostsSeed: LaborRates &
  Electricity &
  FailureRates &
  WearFactors &
  PrintTimeRounding = {
  laborRateDesignCents: 3000,
  laborRateSlicerCents: 3000,
  laborRateLaunchCents: 3000,
  laborRateRemovalCents: 3000,
  laborRateFinishingCents: 3000,
  laborRateQualityCents: 6000,
  kwhPriceTenThousandths: 1948,
  consumablesCentsPerHour: 10,
  failurePercentPla: 3,
  failurePercentPetg: 5,
  failurePercentAbsAsa: 8,
  failurePercentTpu: 10,
  wearFactorNormalHundredths: 100,
  wearFactorTpuHundredths: 120,
  wearFactorAbrasiveHundredths: 500,
  wearFactorGlowHundredths: 400,
  roundPrintTimeUp: false
}
