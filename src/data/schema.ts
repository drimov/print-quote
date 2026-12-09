import { integer, pgTable, text, timestamp } from "drizzle-orm/pg-core"

// The workshop settings: a single row (id 1). Amounts in cents, durations in minutes.
export const settings = pgTable("settings", {
  id: integer().primaryKey(),
  rentCents: integer().notNull(),
  propertyTaxCents: integer().notNull(),
  chargesCents: integer().notNull(),
  insuranceCents: integer().notNull(),
  softwareCents: integer().notNull(),
  internetPhoneCents: integer().notNull(),
  equipmentCents: integer().notNull(),
  printMinutesPerMonth: integer().notNull()
})

// The workshop's clients. An optional field left empty is null; the lengths
// from INTENT.md are checked by the shared schema (clients.validator.ts).
export const clients = pgTable("clients", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  company: text(),
  contactLastName: text(),
  contactFirstName: text(),
  email: text().notNull(),
  address: text()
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
