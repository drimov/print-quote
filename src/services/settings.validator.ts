import { createInsertSchema } from "drizzle-orm/effect-schema"
import { Schema, Struct } from "effect"

import { settings } from "@/data/schema"

const atLeastZero = { message: "Un frais fixe vaut 0 ou plus." }
const fixedCost = (schema: Schema.Number) =>
  schema.check(Schema.isGreaterThanOrEqualTo(0, atLeastZero))

// The fixed cost group of the settings, from its table (INTENT.md, Réglages):
// each fixed cost 0 or more, at least 1 h of printing a month.
export const fixedCostsSchema = createInsertSchema(settings, {
  rentCents: fixedCost,
  propertyTaxCents: fixedCost,
  chargesCents: fixedCost,
  insuranceCents: fixedCost,
  softwareCents: fixedCost,
  internetPhoneCents: fixedCost,
  equipmentCents: fixedCost,
  printMinutesPerMonth: (schema) =>
    schema.check(
      Schema.isGreaterThanOrEqualTo(60, {
        message: "Au moins 1 heure d’impression par mois."
      })
    )
}).mapFields(Struct.omit(["id"]))

export type FixedCostsFields = typeof fixedCostsSchema.Type

export const fixedCostsValidator = Schema.toStandardSchemaV1(fixedCostsSchema)

export type CheckResult<A> =
  | { ok: true; value: A }
  | { ok: false; errors: Partial<Record<keyof A, string>> }

// Checks the form before sending it: the message of each refused field, by field.
export function checkFixedCosts(input: unknown): CheckResult<FixedCostsFields> {
  const result = fixedCostsValidator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof FixedCostsFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof FixedCostsFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}
