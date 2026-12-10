import { createInsertSchema } from "drizzle-orm/effect-schema"
import { Schema, Struct } from "effect"

import { products } from "@/data/schema"
import { marginMessage } from "@/lib/messages"
import type { CheckResult } from "@/services/settings.validator"

// The labor minutes a new product starts from, by step (INTENT.md, Produit du
// catalogue): design and file repair, slicer preparation, launch, removal and
// supports, finishing, quality control.
export const defaultMinutes = {
  designMinutes: 0,
  slicerMinutes: 10,
  launchMinutes: 5,
  removalMinutes: 3,
  finishingMinutes: 5,
  qualityMinutes: 2
}

const nameMessage = {
  message: "Le nom est obligatoire, 80 caractères au plus."
}

// Whole minutes, 0 or more, with no maximum (INTENT.md, Ligne de devis). The
// integer columns already refuse a number with decimals.
const laborMinutes = (schema: Schema.Number) =>
  schema.check(
    Schema.isGreaterThanOrEqualTo(0, {
      message: "Les minutes valent 0 ou plus, en nombre entier."
    })
  )

// A new product, from its table (INTENT.md, Produit du catalogue): name
// required, 80 characters at most; the sliced file of its plate's G-code; whole
// labor minutes of 0 or more; a real margin in whole percent, from 0 to 95. The
// archiving time is left out: no form archives a product.
export const newProductSchema = createInsertSchema(products, {
  name: (schema) =>
    schema.check(
      Schema.isMinLength(1, nameMessage),
      Schema.isPattern(/\S/, nameMessage),
      Schema.isMaxLength(80, nameMessage)
    ),
  // The id of the sliced file the G-code was read into: a whole number of the
  // integer column (1 to 2 147 483 647).
  slicedFileId: (schema) =>
    schema.check(
      Schema.isBetween(
        { minimum: 1, maximum: 2_147_483_647 },
        { message: "Importez le G-code du plateau." }
      )
    ),
  designMinutes: laborMinutes,
  slicerMinutes: laborMinutes,
  launchMinutes: laborMinutes,
  removalMinutes: laborMinutes,
  finishingMinutes: laborMinutes,
  qualityMinutes: laborMinutes,
  realMarginPercent: (schema) =>
    schema.check(
      Schema.isBetween({ minimum: 0, maximum: 95 }, { message: marginMessage })
    )
}).mapFields(Struct.omit(["archivedAt"]))

export type NewProductFields = typeof newProductSchema.Type

export const newProductValidator = Schema.toStandardSchemaV1(newProductSchema)

// A product id: a whole number of the integer column (1 to 2 147 483 647).
const productIdSchema = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 1, maximum: 2_147_483_647 })
)

export const productIdValidator = Schema.toStandardSchemaV1(
  Schema.Struct({ id: productIdSchema })
)

// An edited product: its id and the fields of the product form, its G-code
// included.
export const updateProductValidator = Schema.toStandardSchemaV1(
  newProductSchema.mapFields(Struct.assign({ id: productIdSchema }))
)

// Checks the form before sending it: the message of each refused field, by field.
export function checkProduct(input: unknown): CheckResult<NewProductFields> {
  const result = newProductValidator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof NewProductFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof NewProductFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}
