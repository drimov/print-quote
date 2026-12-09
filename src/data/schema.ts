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
