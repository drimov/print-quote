import {
  createInsertSchema,
  createUpdateSchema
} from "drizzle-orm/effect-schema"
import { Schema, Struct } from "effect"

import { quoteLines, quotes } from "@/data/schema"
import { marginMessage, quantityMessage } from "@/lib/messages"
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

// A quantity of a quote line: from 1 to 999 (INTENT.md, Ligne de devis).
const quantityRange = Schema.isBetween(
  { minimum: 1, maximum: 999 },
  { message: quantityMessage }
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
    quantity: (schema) => schema.check(quantityRange),
    realMarginPercent: (schema) =>
      schema.check(
        Schema.isBetween(
          { minimum: 0, maximum: 95 },
          { message: marginMessage }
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

export const QUOTE_NUMBER_MAX_LENGTH = 20

// A quote number in a page address: "D-20261209-01", 20 characters at most.
export const quoteNumberValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: Schema.String.check(Schema.isMaxLength(QUOTE_NUMBER_MAX_LENGTH))
  })
)

// The draft the new quote page adds a piece to, when there is one: its
// number, 20 characters at most.
export const newQuotePageValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    quote: Schema.optional(
      Schema.String.check(Schema.isMaxLength(QUOTE_NUMBER_MAX_LENGTH))
    )
  })
)

// A quantity of a quote line: a whole number from 1 to 999.
export const quoteQuantitySchema = Schema.Number.check(
  Schema.isInt(),
  quantityRange
)

export const isQuoteQuantity = Schema.is(quoteQuantitySchema)

const percent = (message: string) => (schema: Schema.Number) =>
  schema.check(Schema.isBetween({ minimum: 0, maximum: 100 }, { message }))

// The adjustments of a quote, from its table (INTENT.md, Devis): rush
// surcharge, discount and deposit from 0 to 100 %, lead time from 0 to 365
// business days, validity from 1 to 365 days; the integer columns refuse a
// number with decimals.
const adjustmentColumns = createUpdateSchema(quotes, {
  validityDays: (schema) =>
    schema.check(
      Schema.isBetween(
        { minimum: 1, maximum: 365 },
        { message: "La validité va de 1 à 365 jours." }
      )
    ),
  rushSurchargePercent: percent("L’urgence va de 0 à 100 %."),
  discountPercent: percent("La remise va de 0 à 100 %."),
  depositPercent: percent("L’acompte va de 0 à 100 %."),
  leadTimeBusinessDays: (schema) =>
    schema.check(
      Schema.isBetween(
        { minimum: 0, maximum: 365 },
        { message: "Le délai de réalisation va de 0 à 365 jours ouvrés." }
      )
    )
}).fields

// Every adjustment is sent: drops the optional member the update schema adds
// around the refined column.
function required<S extends Schema.Top>(
  field: Schema.optional<Schema.UndefinedOr<S>>
): S {
  return Schema.required(field).members[0]
}

export const quoteAdjustmentsSchema = Schema.Struct({
  rushSurchargePercent: required(adjustmentColumns.rushSurchargePercent),
  discountPercent: required(adjustmentColumns.discountPercent),
  depositPercent: required(adjustmentColumns.depositPercent),
  leadTimeBusinessDays: required(adjustmentColumns.leadTimeBusinessDays),
  validityDays: required(adjustmentColumns.validityDays)
})

export type QuoteAdjustmentsFields = typeof quoteAdjustmentsSchema.Type

const quoteAdjustmentsValidator = Schema.toStandardSchemaV1(
  quoteAdjustmentsSchema
)

// Checks the adjustments before sending them: the message of each refused
// field, by field.
export function checkQuoteAdjustments(
  input: unknown
): CheckResult<QuoteAdjustmentsFields> {
  const result = quoteAdjustmentsValidator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof QuoteAdjustmentsFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof QuoteAdjustmentsFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}

// The adjustments of the quote of this number, sent by its screen.
export const adjustQuoteValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: Schema.String.check(Schema.isMaxLength(20)),
    ...quoteAdjustmentsSchema.fields
  })
)

const quoteNumberField = Schema.String.check(Schema.isMaxLength(20))
const lineIdField = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 1, maximum: 2_147_483_647 })
)

// The client and the subject of a draft, from its table, as on a new quote.
export const quoteDetailsSchema = Schema.Struct(
  createInsertSchema(quotes, {
    clientId: pickedId("Choisissez le client."),
    subject: shortText("L’objet est obligatoire, 80 caractères au plus.")
  }).mapFields(Struct.pick(["clientId", "subject"])).fields
)

export type QuoteDetailsFields = typeof quoteDetailsSchema.Type

const quoteDetailsValidator = Schema.toStandardSchemaV1(quoteDetailsSchema)

export const checkQuoteDetails = (input: unknown) =>
  check(quoteDetailsValidator, input)

// The client and the subject of the quote of this number, sent by its screen.
export const editQuoteValidator = Schema.toStandardSchemaV1(
  Schema.Struct({ number: quoteNumberField, ...quoteDetailsSchema.fields })
)

// The spool, the printer, the other costs, the quantity and the real margin of
// a line, from its table (INTENT.md, Ligne de devis): other costs of 0 or
// more, in cents; the quantity and the real margin as on a new quote.
export const quoteLineChangesSchema = Schema.Struct({
  ...createInsertSchema(quoteLines, {
    spoolId: pickedId("Choisissez la bobine."),
    printerId: pickedId("Choisissez l’imprimante."),
    otherCostsCents: (schema) =>
      schema.check(
        Schema.isGreaterThanOrEqualTo(0, {
          message: "Les autres coûts valent 0 ou plus."
        })
      )
  }).mapFields(Struct.pick(["spoolId", "printerId", "otherCostsCents"])).fields,
  ...newQuoteSchema.mapFields(Struct.pick(["quantity", "realMarginPercent"]))
    .fields
})

export type QuoteLineChangesFields = typeof quoteLineChangesSchema.Type

const quoteLineChangesValidator = Schema.toStandardSchemaV1(
  quoteLineChangesSchema
)

export const checkQuoteLineChanges = (input: unknown) =>
  check(quoteLineChangesValidator, input)

// The changes of a line of the quote of this number, sent by its screen.
export const editQuoteLineValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: quoteNumberField,
    lineId: lineIdField,
    ...quoteLineChangesSchema.fields
  })
)

// Whole minutes, 0 or more, with no maximum (INTENT.md, Ligne de devis). The
// integer columns already refuse a number with decimals.
const laborMinutes = (schema: Schema.Number) =>
  schema.check(
    Schema.isGreaterThanOrEqualTo(0, {
      message: "Les minutes valent 0 ou plus, en nombre entier."
    })
  )

// The labor minutes of a one-off part, step by step, from its table.
export const laborMinutesSchema = Schema.Struct(
  createInsertSchema(quoteLines, {
    designMinutes: laborMinutes,
    slicerMinutes: laborMinutes,
    launchMinutes: laborMinutes,
    removalMinutes: laborMinutes,
    finishingMinutes: laborMinutes,
    qualityMinutes: laborMinutes
  }).mapFields(
    Struct.pick([
      "designMinutes",
      "slicerMinutes",
      "launchMinutes",
      "removalMinutes",
      "finishingMinutes",
      "qualityMinutes"
    ])
  ).fields
)

export type LaborMinutesFields = typeof laborMinutesSchema.Type

const laborMinutesValidator = Schema.toStandardSchemaV1(laborMinutesSchema)

export const checkLaborMinutes = (input: unknown) =>
  check(laborMinutesValidator, input)

// The labor minutes of a line of the quote of this number, sent by its screen.
export const setLineMinutesValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: quoteNumberField,
    lineId: lineIdField,
    ...laborMinutesSchema.fields
  })
)

// A one-off part added to a draft (story 19): a new quote's line, without the
// client and the subject, which are the quote's.
export const newQuoteLineSchema = Schema.Struct(
  newQuoteSchema.mapFields(
    Struct.pick([
      "slicedFileId",
      "spoolId",
      "printerId",
      "name",
      "quantity",
      "realMarginPercent"
    ])
  ).fields
)

export type NewQuoteLineFields = typeof newQuoteLineSchema.Type

const newQuoteLineValidator = Schema.toStandardSchemaV1(newQuoteLineSchema)

export const checkNewQuoteLine = (input: unknown) =>
  check(newQuoteLineValidator, input)

// A product of the catalog added to a draft: its spool, printer and quantity.
export const newProductQuoteLineSchema = Schema.Struct(
  newProductQuoteSchema.mapFields(
    Struct.pick(["productId", "spoolId", "printerId", "quantity"])
  ).fields
)

export type NewProductQuoteLineFields = typeof newProductQuoteLineSchema.Type

const newProductQuoteLineValidator = Schema.toStandardSchemaV1(
  newProductQuoteLineSchema
)

export const checkNewProductQuoteLine = (input: unknown) =>
  check(newProductQuoteLineValidator, input)

// The piece added to the draft of this number, sent by the screen.
export const addQuoteLineValidator = Schema.toStandardSchemaV1(
  Schema.Struct({ number: quoteNumberField, ...newQuoteLineSchema.fields })
)

export const addProductQuoteLineValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: quoteNumberField,
    ...newProductQuoteLineSchema.fields
  })
)

const isQuoteNumber = Schema.is(quoteNumberField)
const isLineId = Schema.is(lineIdField)

// The search of /quotes/new: the draft a piece is added to, its number 20
// characters at most; another value is left out.
export function newQuoteSearch(search: Record<string, unknown>): {
  quote?: string
} {
  return isQuoteNumber(search.quote) ? { quote: search.quote } : {}
}

// The search of /quotes/$number: the line to open; another value is left out.
export function quoteSearch(search: Record<string, unknown>): {
  line?: number
} {
  return isLineId(search.line) ? { line: search.line } : {}
}

// The answer of the client to the quote of this number, marked by its screen.
export const decideQuoteValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: Schema.String.check(Schema.isMaxLength(QUOTE_NUMBER_MAX_LENGTH)),
    decision: Schema.Literals(["accepted", "declined"])
  })
)
