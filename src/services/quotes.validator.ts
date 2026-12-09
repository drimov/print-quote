import { createInsertSchema } from "drizzle-orm/effect-schema"
import { Schema, Struct } from "effect"

import { quoteLines, quotes } from "@/data/schema"
import { check, type CheckResult } from "@/services/settings.validator"

// An id the screen picked: a whole number of the integer column (1 to
// 2 147 483 647); 0 when nothing was picked.
const pickedId = (message: string) => (schema: Schema.Number) =>
  schema.check(
    Schema.isBetween({ minimum: 1, maximum: 2_147_483_647 }, { message })
  )

// Required, not only spaces, 80 characters at most.
const shortText = (message: string) => (schema: Schema.String) =>
  schema.check(
    Schema.isMinLength(1, { message }),
    Schema.isPattern(/\S/, { message }),
    Schema.isMaxLength(80, { message })
  )

// A new quote for a one-off part, from its tables (INTENT.md, Devis and Ligne
// de devis): the client; the subject, required, 80 characters at most; the
// G-code's sliced file, its spool and printer; the designation, required, 80
// characters at most (as a product's name); a quantity from 1 to 999; a real
// margin in whole percent, from 0 to 95. The labor minutes start from the
// prefilled ones.
export const newQuoteSchema = Schema.Struct({
  ...createInsertSchema(quotes, {
    clientId: pickedId("Choisissez le client."),
    subject: shortText("L’objet est obligatoire, 80 caractères au plus.")
  }).mapFields(Struct.pick(["clientId", "subject"])).fields,
  ...createInsertSchema(quoteLines, {
    slicedFileId: pickedId("Importez le G-code de la pièce."),
    spoolId: pickedId("Choisissez la bobine."),
    printerId: pickedId("Choisissez l’imprimante."),
    name: shortText("La désignation est obligatoire, 80 caractères au plus."),
    quantity: (schema) =>
      schema.check(
        Schema.isBetween(
          { minimum: 1, maximum: 999 },
          { message: "La quantité va de 1 à 999, en nombre entier." }
        )
      ),
    realMarginPercent: (schema) =>
      schema.check(
        Schema.isBetween(
          { minimum: 0, maximum: 95 },
          { message: "La marge réelle va de 0 à 95 %." }
        )
      )
  }).mapFields(
    Struct.pick([
      "slicedFileId",
      "spoolId",
      "printerId",
      "name",
      "quantity",
      "realMarginPercent"
    ])
  ).fields
})

export type NewQuoteFields = typeof newQuoteSchema.Type

export const newQuoteValidator = Schema.toStandardSchemaV1(newQuoteSchema)

// Checks the form before sending it: the message of each refused field, by field.
export function checkNewQuote(input: unknown): CheckResult<NewQuoteFields> {
  const result = newQuoteValidator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof NewQuoteFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof NewQuoteFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}

// A new quote for a product of the catalog (INTENT.md, Ligne de devis): the
// client and subject as for a one-off part; the product, its spool and
// printer; a quantity from 1 to 999. The G-code, designation, minutes and real
// margin are the product's.
export const newProductQuoteSchema = Schema.Struct({
  ...newQuoteSchema.mapFields(Struct.pick(["clientId", "subject"])).fields,
  // The column is null for a one-off part: here the product is required.
  ...createInsertSchema(quoteLines, {
    productId: pickedId("Choisissez le produit.")(Schema.Number)
  }).mapFields(Struct.pick(["productId"])).fields,
  ...newQuoteSchema.mapFields(Struct.pick(["spoolId", "printerId", "quantity"]))
    .fields
})

export type NewProductQuoteFields = typeof newProductQuoteSchema.Type

export const newProductQuoteValidator = Schema.toStandardSchemaV1(
  newProductQuoteSchema
)

// Checks the form before sending it: the message of each refused field, by field.
export function checkNewProductQuote(
  input: unknown
): CheckResult<NewProductQuoteFields> {
  return check(newProductQuoteValidator, input)
}

// A quote number in a page address: "D-20261209-01", 20 characters at most.
export const quoteNumberValidator = Schema.toStandardSchemaV1(
  Schema.Struct({ number: Schema.String.check(Schema.isMaxLength(20)) })
)
