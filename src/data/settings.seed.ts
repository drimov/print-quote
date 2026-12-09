import type {
  CurrencyAndTimeZone,
  Electricity,
  FailureRates,
  FixedCosts,
  LaborRates,
  PrintTimeRounding,
  QuoteDefaults,
  QuoteHeader,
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

// Development header of the quote PDF: a sender address, so that a quote can
// be sent in development (caught by Mailpit).
export const quoteHeaderSeed: QuoteHeader = {
  companyName: "Atelier Impression 3D",
  companyAddress: "8 rue de la Charité, 69002 Lyon",
  companySiret: "000 000 000 00000",
  senderEmail: "devis@atelier.exemple.fr",
  companyPhone: "04 00 00 00 00",
  companyLogo: null
}

// Development defaults of a new quote, currency and time zone, taken from the
// prototype.
export const quoteSettingsSeed: QuoteDefaults & CurrencyAndTimeZone = {
  minimumPriceCents: 1500,
  depositPercent: 30,
  validityDays: 30,
  leadTimeBusinessDays: 10,
  legalNotice:
    "Devis valable 30 jours à compter de sa date d’émission. Acompte de 30 % à la commande, solde à la livraison. [Statut de votre entreprise, numéro RCS ou RM, et toute mention imposée par votre activité.]",
  currency: "EUR",
  timeZone: "Europe/Paris"
}
