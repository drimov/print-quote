import { boolean, integer, pgTable } from "drizzle-orm/pg-core"

// The workshop settings: a single row (id 1). Amounts in cents, durations in
// minutes. Each group is saved on its own, so its columns stay null until then.
export const settings = pgTable("settings", {
  id: integer().primaryKey(),
  // Fixed costs of the workshop, per month.
  rentCents: integer(),
  propertyTaxCents: integer(),
  chargesCents: integer(),
  insuranceCents: integer(),
  softwareCents: integer(),
  internetPhoneCents: integer(),
  equipmentCents: integer(),
  printMinutesPerMonth: integer(),
  // Hourly rate of each labor step, in cents per hour.
  laborRateDesignCents: integer(),
  laborRateSlicerCents: integer(),
  laborRateLaunchCents: integer(),
  laborRateRemovalCents: integer(),
  laborRateFinishingCents: integer(),
  laborRateQualityCents: integer(),
  // Electricity and consumables: the kWh price in ten-thousandths of a euro
  // (4 decimals), the consumables in cents per print hour.
  kwhPriceTenThousandths: integer(),
  consumablesCentsPerHour: integer(),
  // Failure rate of each material, in whole percent.
  failurePercentPla: integer(),
  failurePercentPetg: integer(),
  failurePercentAbsAsa: integer(),
  failurePercentTpu: integer(),
  // Nozzle wear factor of each filament, in hundredths (× 1,2 → 120).
  wearFactorNormalHundredths: integer(),
  wearFactorTpuHundredths: integer(),
  wearFactorAbrasiveHundredths: integer(),
  wearFactorGlowHundredths: integer(),
  // Print time: exact, or rounded up to the hour for each plate.
  roundPrintTimeUp: boolean()
})
