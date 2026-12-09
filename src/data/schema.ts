import { boolean, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core"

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

// The workshop's clients. An optional field left empty is null; the lengths
// from INTENT.md are checked by the shared schema (clients.validator.ts). An
// archived client keeps its row (its quotes stay), with the time it was
// archived; null while it is active.
export const clients = pgTable("clients", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  company: text(),
  contactLastName: text(),
  contactFirstName: text(),
  email: text().notNull(),
  address: text(),
  archivedAt: timestamp({ withTimezone: true })
})

// The printers of the workshop. Amounts in cents, durations in minutes, power
// in watts. The model's 80 characters are checked by the form schema.
export const printers = pgTable("printers", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  model: text().notNull(),
  purchasePriceCents: integer().notNull(),
  upgradesCents: integer().notNull(),
  resaleValueCents: integer().notNull(),
  lifetimeMinutes: integer().notNull(),
  powerWatts: integer().notNull(),
  preheatMinutes: integer().notNull()
})

// The wear parts of a printer (nozzle, bed, belts…), removed with it. Price in
// cents, lifetime and hours already done in minutes. The name's 80 characters
// are checked by the form schema.
export const wearParts = pgTable("wear_parts", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  printerId: integer()
    .notNull()
    .references(() => printers.id, { onDelete: "cascade" }),
  name: text().notNull(),
  priceCents: integer().notNull(),
  lifetimeMinutes: integer().notNull(),
  usedMinutes: integer().notNull()
})

// A new spool's filament weight and alert threshold when none is entered (INTENT.md, Bobine).
export const defaultNetWeightGrams = 1000
export const defaultAlertThresholdGrams = 150

// The spools in stock. Prices in cents, weights in whole grams; the color is the
// tint's hex code, its name the palette name or the one typed.
export const spools = pgTable("spools", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  material: text().notNull(),
  brand: text().notNull(),
  colorName: text().notNull(),
  color: text().notNull(),
  netWeightGrams: integer().notNull().default(defaultNetWeightGrams),
  purchasePriceCents: integer().notNull(),
  alertThresholdGrams: integer().notNull().default(defaultAlertThresholdGrams)
})

// Each weighing of a spool: remaining = weighed weight - empty spool weight
// (INTENT.md, Bobine). The last one sets the remaining weight; weighedAt orders
// it against the prints recorded later. Weights in whole grams.
export const weighings = pgTable("weighings", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  spoolId: integer()
    .notNull()
    .references(() => spools.id),
  weighedGrams: integer().notNull(),
  emptySpoolGrams: integer().notNull(),
  weighedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
})

// A G-code imported from OrcaSlicer: the values read in it and its largest
// thumbnail, never the file itself (INTENT.md, Fichier tranché). Each value is a
// whole number at the scale the slicer writes it: filament in hundredths of mm,
// cm³ and g, print time in seconds, diameter in hundredths of mm, density in
// thousandths of g/cm³, layer height in µm. The thumbnail is a data URL, null
// when the G-code has none.
export const slicedFiles = pgTable("sliced_files", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  fileName: text().notNull(),
  slicer: text().notNull(),
  partName: text().notNull(),
  copies: integer().notNull(),
  filamentHundredthsMm: integer().notNull(),
  filamentHundredthsCm3: integer().notNull(),
  filamentHundredthsGrams: integer().notNull(),
  printSeconds: integer().notNull(),
  material: text().notNull(),
  brand: text().notNull(),
  colorCode: text().notNull(),
  diameterHundredthsMm: integer().notNull(),
  densityThousandths: integer().notNull(),
  printerModel: text().notNull(),
  supportsEnabled: boolean().notNull(),
  supportType: text().notNull(),
  layerHeightMicrons: integer().notNull(),
  infillPercent: integer().notNull(),
  wallLoops: integer().notNull(),
  thumbnail: text()
})
