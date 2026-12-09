import { Effect, Option } from "effect"

import {
  getFixedCosts as readFixedCosts,
  saveFixedCosts as writeFixedCosts,
  type FixedCosts
} from "@/data/settings.repository"

export type FixedCostsInput = FixedCosts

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
