import { createInsertSchema } from "drizzle-orm/effect-schema"
import { Schema, Struct } from "effect"

import { prints } from "@/data/schema"
import { isCalendarDay } from "@/services/printers.validator"
import { QUOTE_NUMBER_MAX_LENGTH } from "@/services/quotes.validator"
import type { CheckResult } from "@/services/spool.validator"

// Largest value of a 32-bit `integer` column.
const maxInteger = 2147483647

// A row the screen chose: a whole number of the integer column.
const rowId = () =>
  Schema.Number.check(
    Schema.isInt(),
    Schema.isBetween({ minimum: 1, maximum: maxInteger })
  )

// A print of an accepted quote, from its table (INTENT.md, Impression): a real
// day, the line and the spool chosen, the real weight in whole grams above 0
// (INTENT.md, Contraintes), succeeded or failed. Its minutes, cost and moment
// are set by the server.
export const printSchema = createInsertSchema(prints, {
  quoteLineId: rowId,
  spoolId: rowId,
  printedOn: (schema) => schema.check(isCalendarDay),
  grams: () =>
    Schema.Number.check(
      Schema.isInt({ message: "Poids en grammes entiers." }),
      Schema.isGreaterThan(0, {
        message: "Le poids réel doit être supérieur à 0."
      }),
      Schema.isLessThanOrEqualTo(maxInteger, {
        message: "Le poids réel est trop élevé."
      })
    )
}).mapFields(Struct.omit(["minutes", "costCents", "recordedAt"]))

export type PrintFields = typeof printSchema.Type

// A print, with the number of its quote.
export const recordPrintValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: Schema.String.check(Schema.isMaxLength(QUOTE_NUMBER_MAX_LENGTH)),
    ...printSchema.fields
  })
)

// Checks the print form before sending it: the message of each refused field.
export function checkPrint(input: unknown): CheckResult<PrintFields> {
  const result =
    Schema.toStandardSchemaV1(printSchema)["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof PrintFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (typeof key === "object" ? key.key : key) as keyof PrintFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}

// A print to delete: its id, with the number of its quote.
export const deletePrintValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: Schema.String.check(Schema.isMaxLength(QUOTE_NUMBER_MAX_LENGTH)),
    printId: rowId()
  })
)
