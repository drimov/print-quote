import { createInsertSchema } from "drizzle-orm/effect-schema"
import { Schema } from "effect"

import { printers } from "@/data/schema"
import type { CheckResult } from "@/services/settings.validator"

const greaterThanZero = (message: string) => (schema: Schema.Number) =>
  schema.check(Schema.isGreaterThan(0, { message }))
const atLeastZero = (message: string) => (schema: Schema.Number) =>
  schema.check(Schema.isGreaterThanOrEqualTo(0, { message }))
const modelMessage = {
  message: "Le modèle est obligatoire, 80 caractères au plus."
}

// A new printer, from its table (INTENT.md, Imprimante): model required, 80
// characters at most; purchase price, lifetime and power above 0; upgrades,
// resale value and preheat 0 or more.
export const printerSchema = createInsertSchema(printers, {
  model: (schema) =>
    schema.check(
      Schema.isMinLength(1, modelMessage),
      Schema.isMaxLength(80, modelMessage)
    ),
  purchasePriceCents: greaterThanZero(
    "Le prix d’achat doit être supérieur à 0."
  ),
  upgradesCents: atLeastZero("Les améliorations valent 0 ou plus."),
  resaleValueCents: atLeastZero("La valeur de revente vaut 0 ou plus."),
  lifetimeMinutes: greaterThanZero("La durée de vie doit être supérieure à 0."),
  powerWatts: greaterThanZero("La puissance doit être supérieure à 0."),
  preheatMinutes: atLeastZero("Le préchauffage vaut 0 ou plus.")
})

export type PrinterFields = typeof printerSchema.Type

export const printerValidator = Schema.toStandardSchemaV1(printerSchema)

// Checks the form before sending it: the message of each refused field, by field.
export function checkPrinter(input: unknown): CheckResult<PrinterFields> {
  const result = printerValidator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof PrinterFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof PrinterFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}
