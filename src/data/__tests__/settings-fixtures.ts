import type {
  CurrencyAndTimeZone,
  Electricity,
  FailureRates,
  FixedCosts,
  LaborRates,
  QuoteDefaults,
  QuoteHeader,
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

export const quoteHeaderExample: QuoteHeader = {
  companyName: "Atelier Dupont 3D",
  companyAddress: "12 rue des Imprimeurs, 69002 Lyon",
  companySiret: "123 456 789 00012",
  senderEmail: "devis@atelier-dupont.fr",
  companyPhone: "04 72 00 00 00",
  companyLogo: "logo.png"
}

export const quoteDefaultsExample: QuoteDefaults = {
  minimumPriceCents: 2000,
  depositPercent: 40,
  validityDays: 60,
  leadTimeBusinessDays: 5,
  legalNotice:
    "Devis valable 30 jours à compter de sa date d’émission. Acompte de 30 % à la commande, solde à la livraison."
}

export const currencyAndTimeZoneExample: CurrencyAndTimeZone = {
  currency: "CHF",
  timeZone: "Europe/Zurich"
}
