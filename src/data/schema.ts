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
