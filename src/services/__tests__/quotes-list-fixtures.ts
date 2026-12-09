import type { NewQuote, NewQuoteLine } from "@/data/quotes.repository"

// A quote of this client, issued that day, as the repository keeps it.
export const clientQuote = (clientId: number, issuedOn: string): NewQuote => ({
  issuedOn,
  clientId,
  subject: "Supports de téléphone",
  validityDays: 30,
  depositPercent: 30,
  leadTimeBusinessDays: 10,
  rushSurchargePercent: 0,
  discountPercent: 0,
  minimumPriceCents: 0
})

// A line costing 10 € of filament only, sold at 50 % of real margin: 20 €.
export const clientQuoteLine = (): NewQuoteLine => ({
  productId: null,
  slicedFileId: 1,
  spoolId: 1,
  printerId: 1,
  name: "phone-stand",
  quantity: 1,
  realMarginPercent: 50,
  designMinutes: 0,
  slicerMinutes: 0,
  launchMinutes: 0,
  removalMinutes: 0,
  finishingMinutes: 0,
  qualityMinutes: 0,
  otherCostsCents: 0,
  spoolName: "PETG Prusament orange",
  printerModel: "Voron 2.4 350",
  filamentHundredthsGrams: 2000,
  plates: 1,
  plateSeconds: 3600,
  filamentCents: 1000,
  electricityCents: 0,
  machineWearCents: 0,
  failuresCents: 0,
  consumablesCents: 0,
  fixedCostsCents: 0,
  laborRateDesignCents: 3000,
  laborRateSlicerCents: 3000,
  laborRateLaunchCents: 3000,
  laborRateRemovalCents: 3000,
  laborRateFinishingCents: 3000,
  laborRateQualityCents: 6000
})
