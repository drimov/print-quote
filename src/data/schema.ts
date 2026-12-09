import { integer, pgTable } from "drizzle-orm/pg-core"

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
