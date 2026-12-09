import type {
  Electricity,
  FailureRates,
  FixedCosts,
  LaborRates,
  WearFactors
} from "@/data/settings.repository"

// Values of the prototype, shared by the settings tests.
export const fixedCostsExample: FixedCosts = {
  rentCents: 15000,
  propertyTaxCents: 3000,
  chargesCents: 2500,
  insuranceCents: 2500,
  softwareCents: 1500,
  internetPhoneCents: 2000,
  equipmentCents: 1550,
  printMinutesPerMonth: 200 * 60
}

export const laborRatesExample: LaborRates = {
  laborRateDesignCents: 3000,
  laborRateSlicerCents: 3000,
  laborRateLaunchCents: 3000,
  laborRateRemovalCents: 3000,
  laborRateFinishingCents: 3000,
  laborRateQualityCents: 6000
}

export const electricityExample: Electricity = {
  kwhPriceTenThousandths: 1948,
  consumablesCentsPerHour: 10
}

export const failureRatesExample: FailureRates = {
  failurePercentPla: 3,
  failurePercentPetg: 5,
  failurePercentAbsAsa: 8,
  failurePercentTpu: 10
}

export const wearFactorsExample: WearFactors = {
  wearFactorNormalHundredths: 100,
  wearFactorTpuHundredths: 120,
  wearFactorAbrasiveHundredths: 500,
  wearFactorGlowHundredths: 400
}
