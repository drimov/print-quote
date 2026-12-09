import { Effect, Option } from "effect"

import {
  getFixedCosts as readFixedCosts,
  getProductionCosts as readProductionCosts,
  saveElectricity as writeElectricity,
  saveFailureRates as writeFailureRates,
  saveFixedCosts as writeFixedCosts,
  saveLaborRates as writeLaborRates,
  savePrintTimeRounding as writePrintTimeRounding,
  saveWearFactors as writeWearFactors,
  type Electricity,
  type FailureRates,
  type FixedCosts,
  type LaborRates,
  type PrintTimeRounding,
  type ProductionCosts,
  type WearFactors
} from "@/data/settings.repository"

export type FixedCostsInput = FixedCosts
export type {
  Electricity,
  FailureRates,
  LaborRates,
  PrintTimeRounding,
  WearFactors
}

export type FixedCostsView = {
  values: FixedCostsInput
  totalCents: number
  perHourCents: number
}

const totalCents = (costs: FixedCostsInput) =>
  costs.rentCents +
  costs.propertyTaxCents +
  costs.chargesCents +
  costs.insuranceCents +
  costs.softwareCents +
  costs.internetPhoneCents +
  costs.equipmentCents

// Share of the monthly fixed costs carried by one print hour, to the cent.
// None without a monthly print time: nothing to spread the costs over.
export function fixedCostPerHourCents(
  costs: FixedCostsInput
): Option.Option<number> {
  if (costs.printMinutesPerMonth <= 0) return Option.none()
  return Option.some(
    Math.round((totalCents(costs) * 60) / costs.printMinutesPerMonth)
  )
}

export const getFixedCosts = Effect.map(
  readFixedCosts,
  (values): FixedCostsView | null => {
    if (!values) return null
    return Option.match(fixedCostPerHourCents(values), {
      onNone: () => null,
      onSome: (perHourCents) => ({
        values,
        totalCents: totalCents(values),
        perHourCents
      })
    })
  }
)

export const saveFixedCosts = (input: FixedCostsInput) => writeFixedCosts(input)

// The production cost groups, ready to show: a group never saved is null.
export type ProductionCostsView = {
  laborRates: LaborRates | null
  electricity: Electricity | null
  failureRates: FailureRates | null
  wearFactors: WearFactors
  roundPrintTimeUp: boolean
}

// A wear factor never entered is 1 (INTENT.md, Usure de la buse).
const defaultWearFactorHundredths = 100

// The values of a group once every one is set; null while the group is not saved.
function savedGroup<K extends keyof ProductionCosts>(
  costs: ProductionCosts | undefined,
  names: readonly K[]
) {
  const values = {} as { [P in K]: NonNullable<ProductionCosts[P]> }
  for (const name of names) {
    const value = costs?.[name]
    if (value === null || value === undefined) return null
    values[name] = value
  }
  return values
}

export function productionCostsView(
  costs: ProductionCosts | undefined
): ProductionCostsView {
  const wear = (value: number | null | undefined) =>
    value ?? defaultWearFactorHundredths
  return {
    laborRates: savedGroup(costs, [
      "laborRateDesignCents",
      "laborRateSlicerCents",
      "laborRateLaunchCents",
      "laborRateRemovalCents",
      "laborRateFinishingCents",
      "laborRateQualityCents"
    ]),
    electricity: savedGroup(costs, [
      "kwhPriceTenThousandths",
      "consumablesCentsPerHour"
    ]),
    failureRates: savedGroup(costs, [
      "failurePercentPla",
      "failurePercentPetg",
      "failurePercentAbsAsa",
      "failurePercentTpu"
    ]),
    wearFactors: {
      wearFactorNormalHundredths: wear(costs?.wearFactorNormalHundredths),
      wearFactorTpuHundredths: wear(costs?.wearFactorTpuHundredths),
      wearFactorAbrasiveHundredths: wear(costs?.wearFactorAbrasiveHundredths),
      wearFactorGlowHundredths: wear(costs?.wearFactorGlowHundredths)
    },
    roundPrintTimeUp: costs?.roundPrintTimeUp ?? false
  }
}

export const getProductionCosts = Effect.map(
  readProductionCosts,
  productionCostsView
)

export const saveLaborRates = (input: LaborRates) => writeLaborRates(input)
export const saveElectricity = (input: Electricity) => writeElectricity(input)
export const saveFailureRates = (input: FailureRates) =>
  writeFailureRates(input)
export const saveWearFactors = (input: WearFactors) => writeWearFactors(input)
export const savePrintTimeRounding = (input: PrintTimeRounding) =>
  writePrintTimeRounding(input)
