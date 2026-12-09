import { createInsertSchema } from "drizzle-orm/effect-schema"
import { Schema, Struct } from "effect"

import {
  defaultAlertThresholdGrams,
  defaultNetWeightGrams,
  spools,
  weighings
} from "@/data/schema"

export { defaultAlertThresholdGrams, defaultNetWeightGrams }

// Longest displayed name of a spool: material, brand and color name together (INTENT.md, Bobine).
export const spoolNameMaxLength = 80

// The displayed name of a spool: "PETG Prusament orange".
export function spoolName(spool: {
  material: string
  brand: string
  colorName: string
}) {
  return `${spool.material} ${spool.brand} ${spool.colorName}`
}

const required = (message: string) => (schema: Schema.String) =>
  schema.check(
    Schema.isMinLength(1, { message }),
    Schema.isMaxLength(spoolNameMaxLength, {
      message: `${spoolNameMaxLength} caractères au plus.`
    })
  )
// Largest value of a 32-bit `integer` column.
const maxInteger = 2147483647

// The color name of a palette swatch: its label, in lower case.
export function paletteColorName(label: string) {
  return label.toLocaleLowerCase("fr-FR")
}

// Replaces the column's own schema, whose bounds carry an English message.
const aboveZero = (message: string, tooHigh: string) => () =>
  Schema.Int.check(
    Schema.isGreaterThan(0, { message }),
    Schema.isLessThanOrEqualTo(maxInteger, { message: tooHigh })
  )

// A new or edited spool, from its table (INTENT.md, Bobine): material, brand
// and color name required, 80 characters at most together; weight and
// threshold above 0, left to their defaults when missing; purchase price above
// 0. The archiving time is left out: no form archives a spool; the density
// too: it is never typed, only taken from a G-code.
export const spoolSchema = createInsertSchema(spools, {
  material: required("Le matériau est obligatoire."),
  brand: required("La marque est obligatoire."),
  colorName: required("Le nom de la couleur est obligatoire."),
  color: (schema) =>
    schema.check(
      Schema.isPattern(/^#[0-9a-f]{6}$/i, { message: "Couleur invalide." })
    ),
  netWeightGrams: () =>
    Schema.optional(
      aboveZero(
        "Le poids de filament doit être supérieur à 0.",
        "Le poids de filament est trop élevé."
      )()
    ),
  purchasePriceCents: aboveZero(
    "Le prix d’achat doit être supérieur à 0.",
    "Le prix d’achat est trop élevé."
  ),
  alertThresholdGrams: () =>
    Schema.optional(
      aboveZero(
        "Le seuil d’alerte doit être supérieur à 0.",
        "Le seuil d’alerte est trop élevé."
      )()
    )
})
  .mapFields(Struct.omit(["archivedAt", "densityThousandths"]))
  .check(
    Schema.makeFilter((spool) =>
      spoolName(spool).length > spoolNameMaxLength
        ? {
            path: ["material"],
            issue: `Matériau, marque et couleur : ${spoolNameMaxLength} caractères au plus en tout.`
          }
        : undefined
    )
  )

export type SpoolFields = typeof spoolSchema.Type

export const spoolValidator = Schema.toStandardSchemaV1(spoolSchema)

// A spool id: a whole number of the integer column (1 to 2 147 483 647).
const spoolIdSchema = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 1, maximum: maxInteger })
)

export const spoolIdValidator = Schema.toStandardSchemaV1(
  Schema.Struct({ id: spoolIdSchema })
)

// An edited spool: its id and the fields of the spool form.
export const updateSpoolValidator = Schema.toStandardSchemaV1(
  Schema.Struct({ id: spoolIdSchema, spool: spoolSchema })
)

export type CheckResult<A> =
  | { ok: true; value: A }
  | { ok: false; errors: Partial<Record<keyof A, string>> }

// Checks the form before sending it: the message of each refused field, by field.
export function checkSpool(input: unknown): CheckResult<SpoolFields> {
  const result = spoolValidator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof SpoolFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (typeof key === "object" ? key.key : key) as keyof SpoolFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}

const wholeGrams = Schema.isInt({ message: "Poids en grammes entiers." })

// A weighing of a spool (INTENT.md, Bobine): remaining = weighed weight - empty
// spool weight, both in whole grams. The weighed weight is above 0, the empty
// spool 0 or more and never heavier than the weighed weight.
export const weighingSchema = createInsertSchema(weighings, {
  spoolId: (schema) => schema.check(Schema.isInt(), Schema.isGreaterThan(0)),
  weighedGrams: (schema) =>
    schema.check(
      wholeGrams,
      Schema.isGreaterThan(0, {
        message: "Le poids pesé doit être supérieur à 0."
      })
    ),
  emptySpoolGrams: (schema) =>
    schema.check(
      wholeGrams,
      Schema.isGreaterThanOrEqualTo(0, {
        message: "Le poids de la bobine vide vaut 0 ou plus."
      })
    )
})
  .mapFields(Struct.omit(["weighedAt"]))
  .check(
    Schema.makeFilter((weighing) =>
      weighing.emptySpoolGrams > weighing.weighedGrams
        ? {
            path: ["emptySpoolGrams"],
            issue: "La bobine vide ne peut pas peser plus que le poids pesé."
          }
        : undefined
    )
  )

export type WeighingFields = typeof weighingSchema.Type

export const weighingValidator = Schema.toStandardSchemaV1(weighingSchema)

// Checks the weighing form before sending it: the message of each refused field.
export function checkWeighing(input: unknown): CheckResult<WeighingFields> {
  const result = weighingValidator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof WeighingFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof WeighingFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}
