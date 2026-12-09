import { Effect, Option } from "effect"

import {
  insertSpool,
  listSpools as readSpools,
  type NewSpool,
  type Spool
} from "@/data/spool.repository"
import {
  defaultAlertThresholdGrams,
  defaultNetWeightGrams,
  spoolName
} from "@/services/spool.validator"

// A new spool as entered: weight and threshold may be left to their defaults.
export type SpoolInput = Omit<
  NewSpool,
  "netWeightGrams" | "alertThresholdGrams"
> &
  Partial<Pick<NewSpool, "netWeightGrams" | "alertThresholdGrams">>

export type SpoolView = Spool & {
  name: string
  remainingGrams: number
  // Share of the net weight left, from 0 to 100.
  remainingPercent: number
  pricePerKgCents: number | null
  belowThreshold: boolean
}

// Purchase price / net weight, to the cent. None without a net weight.
export function pricePerKgCents(spool: {
  purchasePriceCents: number
  netWeightGrams: number
}): Option.Option<number> {
  if (spool.netWeightGrams <= 0) return Option.none()
  return Option.some(
    Math.round((spool.purchasePriceCents * 1000) / spool.netWeightGrams)
  )
}

function toView(spool: Spool): SpoolView {
  // No weighing nor print yet (later stories): the whole net weight is left.
  const remainingGrams = spool.netWeightGrams
  return {
    ...spool,
    name: spoolName(spool),
    remainingGrams,
    remainingPercent:
      spool.netWeightGrams > 0
        ? Math.round((remainingGrams * 1000) / spool.netWeightGrams) / 10
        : 0,
    pricePerKgCents: Option.getOrNull(pricePerKgCents(spool)),
    belowThreshold: remainingGrams < spool.alertThresholdGrams
  }
}

// The stock, by name, then in the order the spools were added.
export const listSpools = Effect.map(readSpools, (spools) =>
  spools
    .map(toView)
    .sort((a, b) => a.name.localeCompare(b.name, "fr") || a.id - b.id)
)

export const addSpool = (input: SpoolInput) =>
  Effect.asVoid(
    insertSpool({
      ...input,
      netWeightGrams: input.netWeightGrams ?? defaultNetWeightGrams,
      alertThresholdGrams:
        input.alertThresholdGrams ?? defaultAlertThresholdGrams
    })
  )
