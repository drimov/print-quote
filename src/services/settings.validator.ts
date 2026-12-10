import { createUpdateSchema } from "drizzle-orm/effect-schema"
import { Schema } from "effect"

import { settings } from "@/data/schema"
import { emailMaxLength, emailPattern } from "@/services/clients.validator"

const atLeastZero = (message: string) => (schema: Schema.Number) =>
  schema.check(Schema.isGreaterThanOrEqualTo(0, { message }))

const fixedCost = atLeastZero("Un frais fixe vaut 0 ou plus.")
const laborRate = atLeastZero("Un taux horaire vaut 0 ou plus.")
const failureRate = (schema: Schema.Number) =>
  schema.check(
    Schema.isBetween(
      { minimum: 0, maximum: 99 },
      { message: "Un taux d’échec va de 0 à 99 %." }
    )
  )
const wearFactor = atLeastZero("Un coefficient d’usure vaut 0 ou plus.")
// The integer columns already refuse a number with decimals.
const between =
  (minimum: number, maximum: number, message: string) =>
  (schema: Schema.Number) =>
    schema.check(Schema.isBetween({ minimum, maximum }, { message }))
const atMost = (maximum: number, message: string) => (schema: Schema.String) =>
  schema.check(Schema.isMaxLength(maximum, { message }))
const inList =
  (list: readonly string[], message: string) => (schema: Schema.String) =>
    schema.check(
      Schema.makeFilter((value: string) => list.includes(value), { message })
    )

// The header has no criterion in INTENT.md: lengths taken from the client's
// fields or from the standards (plan-story-3, decision 5).
const nameMaxLength = 100
const addressMaxLength = 200
const phoneMaxLength = 20
// A SIRET is 14 digits, typed in one block or grouped as 3 3 3 5.
const siretPattern = /^(\d{14}|\d{3} \d{3} \d{3} \d{5})$/
export const legalNoticeMaxLength = 2000

// The maximum length of each field of the header, for its input.
export const quoteHeaderMaxLengths = {
  companyName: nameMaxLength,
  companyAddress: addressMaxLength,
  companySiret: "000 000 000 00000".length,
  senderEmail: emailMaxLength,
  companyPhone: phoneMaxLength
}

// Largest logo accepted: 1 Mo, counted as the systems show it, 1 024 × 1 024
// bytes. Checked by the screen before sending, then by the service.
export const logoMaxBytes = 1024 * 1024

export function isLogoTooLarge(bytes: number) {
  return bytes > logoMaxBytes
}

// The signatures of the formats accepted for the logo. An SVG is refused: it
// can hold a script.
const logoSignatures = [
  {
    mimeType: "image/png",
    bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  },
  { mimeType: "image/jpeg", bytes: [0xff, 0xd8, 0xff] }
] as const

export type LogoMimeType = (typeof logoSignatures)[number]["mimeType"]

// The type of a logo read from its first bytes, never from its name or the
// type the browser sent; undefined when it is neither a PNG nor a JPEG.
export function logoMimeType(bytes: Uint8Array): LogoMimeType | undefined {
  return logoSignatures.find((signature) =>
    signature.bytes.every((byte, index) => bytes[index] === byte)
  )?.mimeType
}

// Every group of the settings refined from its table (INTENT.md, Réglages).
// The columns are nullable, as a group is saved on its own.
const columns = createUpdateSchema(settings, {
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
    ),
  laborRateDesignCents: laborRate,
  laborRateSlicerCents: laborRate,
  laborRateLaunchCents: laborRate,
  laborRateRemovalCents: laborRate,
  laborRateFinishingCents: laborRate,
  laborRateQualityCents: laborRate,
  kwhPriceTenThousandths: atLeastZero("Le prix du kWh vaut 0 ou plus."),
  consumablesCentsPerHour: atLeastZero("Les consommables valent 0 ou plus."),
  failurePercentPla: failureRate,
  failurePercentPetg: failureRate,
  failurePercentAbsAsa: failureRate,
  failurePercentTpu: failureRate,
  wearFactorNormalHundredths: wearFactor,
  wearFactorTpuHundredths: wearFactor,
  wearFactorAbrasiveHundredths: wearFactor,
  wearFactorGlowHundredths: wearFactor,
  companyName: atMost(
    nameMaxLength,
    `Le nom fait ${nameMaxLength} caractères au plus.`
  ),
  companyAddress: atMost(
    addressMaxLength,
    `L’adresse fait ${addressMaxLength} caractères au plus.`
  ),
  companySiret: (schema) =>
    schema.check(
      Schema.isPattern(siretPattern, {
        message: "Le SIRET compte 14 chiffres."
      })
    ),
  senderEmail: (schema) =>
    schema.check(
      Schema.isMaxLength(emailMaxLength, {
        message: `L’email fait ${emailMaxLength} caractères au plus.`
      }),
      Schema.isPattern(emailPattern, {
        message: "Email invalide, par exemple contact@exemple.fr."
      })
    ),
  companyPhone: atMost(
    phoneMaxLength,
    `Le téléphone fait ${phoneMaxLength} caractères au plus.`
  ),
  minimumPriceCents: atLeastZero("Le prix minimum vaut 0 ou plus."),
  depositPercent: between(0, 100, "L’acompte va de 0 à 100 %."),
  validityDays: between(1, 365, "La validité va de 1 à 365 jours."),
  leadTimeBusinessDays: between(
    0,
    365,
    "Le délai de réalisation va de 0 à 365 jours ouvrés."
  ),
  legalNotice: atMost(
    legalNoticeMaxLength,
    "Les mentions légales font 2 000 caractères au plus."
  ),
  currency: inList(
    Intl.supportedValuesOf("currency"),
    "Choisissez une devise de la liste."
  ),
  timeZone: inList(
    Intl.supportedValuesOf("timeZone"),
    "Choisissez un fuseau horaire de la liste."
  )
}).fields

// A field of the group being saved is required: drops the optional and null
// members the update schema adds around the refined column.
function filled<S extends Schema.Top>(
  field: Schema.optional<Schema.UndefinedOr<Schema.NullOr<S>>>
): S {
  return Schema.required(field).members[0].members[0]
}

// The fixed cost group: each fixed cost 0 or more, at least 1 h of printing a month.
export const fixedCostsSchema = Schema.Struct({
  rentCents: filled(columns.rentCents),
  propertyTaxCents: filled(columns.propertyTaxCents),
  chargesCents: filled(columns.chargesCents),
  insuranceCents: filled(columns.insuranceCents),
  softwareCents: filled(columns.softwareCents),
  internetPhoneCents: filled(columns.internetPhoneCents),
  equipmentCents: filled(columns.equipmentCents),
  printMinutesPerMonth: filled(columns.printMinutesPerMonth)
})

// Hourly rate of each labor step: 0 or more.
export const laborRatesSchema = Schema.Struct({
  laborRateDesignCents: filled(columns.laborRateDesignCents),
  laborRateSlicerCents: filled(columns.laborRateSlicerCents),
  laborRateLaunchCents: filled(columns.laborRateLaunchCents),
  laborRateRemovalCents: filled(columns.laborRateRemovalCents),
  laborRateFinishingCents: filled(columns.laborRateFinishingCents),
  laborRateQualityCents: filled(columns.laborRateQualityCents)
})

// kWh price (4 decimals) and consumables per print hour: 0 or more.
export const electricitySchema = Schema.Struct({
  kwhPriceTenThousandths: filled(columns.kwhPriceTenThousandths),
  consumablesCentsPerHour: filled(columns.consumablesCentsPerHour)
})

// Failure rate of each material: a whole percentage from 0 to 99.
export const failureRatesSchema = Schema.Struct({
  failurePercentPla: filled(columns.failurePercentPla),
  failurePercentPetg: filled(columns.failurePercentPetg),
  failurePercentAbsAsa: filled(columns.failurePercentAbsAsa),
  failurePercentTpu: filled(columns.failurePercentTpu)
})

// Nozzle wear factor of each filament: 0 or more.
export const wearFactorsSchema = Schema.Struct({
  wearFactorNormalHundredths: filled(columns.wearFactorNormalHundredths),
  wearFactorTpuHundredths: filled(columns.wearFactorTpuHundredths),
  wearFactorAbrasiveHundredths: filled(columns.wearFactorAbrasiveHundredths),
  wearFactorGlowHundredths: filled(columns.wearFactorGlowHundredths)
})

// Print time: exact or rounded up.
export const printTimeRoundingSchema = Schema.Struct({
  roundPrintTimeUp: filled(columns.roundPrintTimeUp)
})

// An optional field of the group being saved: always sent, its value or null.
function optional<S extends Schema.Top>(
  field: Schema.optional<Schema.UndefinedOr<Schema.NullOr<S>>>
) {
  return Schema.NullOr(filled(field))
}

// The quote PDF header: every field optional, an empty one is null.
export const quoteHeaderSchema = Schema.Struct({
  companyName: optional(columns.companyName),
  companyAddress: optional(columns.companyAddress),
  companySiret: optional(columns.companySiret),
  senderEmail: optional(columns.senderEmail),
  companyPhone: optional(columns.companyPhone)
})

// Defaults of a new quote: minimum price 0 or more, deposit from 0 to 100 %,
// validity from 1 to 365 days, lead time from 0 to 365 business days, legal
// notices optional, of 2 000 characters at most.
export const quoteDefaultsSchema = Schema.Struct({
  minimumPriceCents: filled(columns.minimumPriceCents),
  depositPercent: filled(columns.depositPercent),
  validityDays: filled(columns.validityDays),
  leadTimeBusinessDays: filled(columns.leadTimeBusinessDays),
  legalNotice: optional(columns.legalNotice)
})

// Currency and time zone: each picked in its full list.
export const currencyAndTimeZoneSchema = Schema.Struct({
  currency: filled(columns.currency),
  timeZone: filled(columns.timeZone)
})

export type FixedCostsFields = typeof fixedCostsSchema.Type

export const fixedCostsValidator = Schema.toStandardSchemaV1(fixedCostsSchema)
export const laborRatesValidator = Schema.toStandardSchemaV1(laborRatesSchema)
export const electricityValidator = Schema.toStandardSchemaV1(electricitySchema)
export const failureRatesValidator =
  Schema.toStandardSchemaV1(failureRatesSchema)
export const wearFactorsValidator = Schema.toStandardSchemaV1(wearFactorsSchema)
export const printTimeRoundingValidator = Schema.toStandardSchemaV1(
  printTimeRoundingSchema
)
export const quoteHeaderValidator = Schema.toStandardSchemaV1(quoteHeaderSchema)
export const quoteDefaultsValidator =
  Schema.toStandardSchemaV1(quoteDefaultsSchema)
export const currencyAndTimeZoneValidator = Schema.toStandardSchemaV1(
  currencyAndTimeZoneSchema
)

export type CheckResult<A> =
  | { ok: true; value: A }
  | { ok: false; errors: Partial<Record<keyof A, string>> }

// Checks a form before sending it: the message of each refused field, by field.
export function check<A>(
  validator: ReturnType<typeof Schema.toStandardSchemaV1<Schema.Codec<A>>>,
  input: unknown
): CheckResult<A> {
  const result = validator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  if (!result.issues) return { ok: true, value: result.value }
  const errors: Partial<Record<keyof A, string>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]
    const field = (typeof key === "object" ? key.key : key) as keyof A
    errors[field] ??= issue.message
  }
  return { ok: false, errors }
}

export const checkFixedCosts = (input: unknown) =>
  check(fixedCostsValidator, input)
export const checkLaborRates = (input: unknown) =>
  check(laborRatesValidator, input)
export const checkElectricity = (input: unknown) =>
  check(electricityValidator, input)
export const checkFailureRates = (input: unknown) =>
  check(failureRatesValidator, input)
export const checkWearFactors = (input: unknown) =>
  check(wearFactorsValidator, input)
export const checkQuoteHeader = (input: unknown) =>
  check(quoteHeaderValidator, input)
export const checkQuoteDefaults = (input: unknown) =>
  check(quoteDefaultsValidator, input)
export const checkCurrencyAndTimeZone = (input: unknown) =>
  check(currencyAndTimeZoneValidator, input)
