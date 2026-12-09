import { createUpdateSchema } from "drizzle-orm/effect-schema"
import { Schema } from "effect"

import { settings } from "@/data/schema"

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
  wearFactorGlowHundredths: wearFactor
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

export type CheckResult<A> =
  | { ok: true; value: A }
  | { ok: false; errors: Partial<Record<keyof A, string>> }

// Checks a form before sending it: the message of each refused field, by field.
function check<A>(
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
