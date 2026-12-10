import { createInsertSchema } from "drizzle-orm/effect-schema"
import { Schema, Struct } from "effect"

import { printers, wearPartReplacements, wearParts } from "@/data/schema"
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
// resale value and preheat 0 or more. The archiving time is left out: no form
// archives a printer.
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
}).mapFields(Struct.omit(["archivedAt"]))

export type PrinterFields = typeof printerSchema.Type

export const printerValidator = Schema.toStandardSchemaV1(printerSchema)

// A printer id: a whole number of the integer column (1 to 2 147 483 647).
const printerIdSchema = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 1, maximum: 2_147_483_647 })
)

export const printerIdValidator = Schema.toStandardSchemaV1(
  Schema.Struct({ id: printerIdSchema })
)

// An edited printer: its id and the fields of the printer form.
export const updatePrinterValidator = Schema.toStandardSchemaV1(
  printerSchema.mapFields(Struct.assign({ id: printerIdSchema }))
)

const nameMessage = {
  message: "Le nom est obligatoire, 80 caractères au plus."
}

// A wear part of a printer, from its table (INTENT.md, Imprimante): name
// required, 80 characters at most; price 0 or more; lifetime above 0; hours
// already done 0 or more, with no maximum.
export const wearPartSchema = createInsertSchema(wearParts, {
  name: (schema) =>
    schema.check(
      Schema.isMinLength(1, nameMessage),
      Schema.isMaxLength(80, nameMessage)
    ),
  priceCents: atLeastZero("Le prix vaut 0 ou plus."),
  lifetimeMinutes: greaterThanZero("La durée de vie doit être supérieure à 0."),
  usedMinutes: atLeastZero("Les heures déjà faites valent 0 ou plus.")
  // The moment it was added comes from the clock, never from a form.
}).mapFields(Struct.omit(["addedAt"]))

export const wearPartValidator = Schema.toStandardSchemaV1(wearPartSchema)

// A wear part's own values, as entered in a form.
export const wearPartFieldsSchema = wearPartSchema.mapFields(
  Struct.omit(["printerId"])
)

export type WearPartFields = typeof wearPartFieldsSchema.Type

// An existing wear part, with its new values.
export const wearPartUpdateValidator = Schema.toStandardSchemaV1(
  wearPartFieldsSchema.mapFields(Struct.assign({ id: Schema.Int }))
)

export const wearPartIdValidator = Schema.toStandardSchemaV1(
  Schema.Struct({ id: Schema.Int })
)

// A new printer with the wear parts kept from the usual ones.
export const newPrinterValidator = Schema.toStandardSchemaV1(
  printerSchema.mapFields(
    Struct.assign({ wearParts: Schema.Array(wearPartFieldsSchema) })
  )
)

// The wear parts proposed for a new printer, new, with an indicative price and
// lifetime the printer corrects (the prototype's indicative values).
const usual = (name: string, euros: number, hours: number): WearPartFields => ({
  name,
  priceCents: euros * 100,
  lifetimeMinutes: hours * 60,
  usedMinutes: 0
})
export const usualWearParts: WearPartFields[] = [
  usual("Buse", 15, 500),
  usual("Plateau PEI", 45, 1500),
  usual("Courroies", 30, 3000),
  usual("Ventilateurs", 25, 2000),
  usual("Hotend", 60, 4000)
]

// Checks a wear part form before sending it: the message of each refused field.
export function checkWearPart(input: unknown): CheckResult<WearPartFields> {
  const result =
    Schema.toStandardSchemaV1(wearPartFieldsSchema)["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof WearPartFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof WearPartFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}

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

// A day of the calendar, as "2026-12-09" (an <input type="date">): checked as a
// real date, so "2026-02-30" is refused.
export const isCalendarDay = Schema.makeFilter<string>(
  (text) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
    if (!match) return false
    const [year, month, day] = match.slice(1).map(Number) as [
      number,
      number,
      number
    ]
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    const daysInMonth = [
      31,
      leap ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31
    ]
    const lastDay = daysInMonth[month - 1]
    return lastDay !== undefined && day >= 1 && day <= lastDay
  },
  { message: "Date invalide." }
)

// A replacement of a wear part, from its table (INTENT.md, Imprimante: date and
// price): a real day, a price paid of 0 or more as a part's price. The hours
// done are the part's counter, read when the replacement is saved; its moment
// is set by the database.
export const wearPartReplacementSchema = createInsertSchema(
  wearPartReplacements,
  {
    replacedOn: (schema) => schema.check(isCalendarDay),
    priceCents: atLeastZero("Le prix vaut 0 ou plus.")
  }
).mapFields(Struct.omit(["usedMinutes", "recordedAt"]))

export const wearPartReplacementValidator = Schema.toStandardSchemaV1(
  wearPartReplacementSchema
)

// What the replacement form enters: the day and the price paid.
export const wearPartReplacementFieldsSchema =
  wearPartReplacementSchema.mapFields(Struct.omit(["wearPartId"]))

export type ReplacementFields = typeof wearPartReplacementFieldsSchema.Type

// Checks the replacement form before sending it: the message of each refused field.
export function checkWearPartReplacement(
  input: unknown
): CheckResult<ReplacementFields> {
  const result = Schema.toStandardSchemaV1(wearPartReplacementFieldsSchema)[
    "~standard"
  ].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof ReplacementFields, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (
      typeof key === "object" ? key.key : key
    ) as keyof ReplacementFields
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}
