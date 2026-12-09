import { integer, pgTable, text } from "drizzle-orm/pg-core"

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
