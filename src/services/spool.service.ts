import { Effect, Option } from "effect"

import {
  insertSpool,
  insertWeighing,
  listLastWeighings,
  listSpools as readSpools,
  type NewSpool,
  type NewWeighing,
  type Spool,
  type Weighing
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
  // Empty spool weight of the last weighing; null before the first one.
  emptySpoolGrams: number | null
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

// Weighed weight - empty spool weight of the last weighing; the net weight
// before the first one. Prints are not deducted yet (later story).
function remainingGrams(spool: Spool, lastWeighing: Weighing | undefined) {
  return lastWeighing
    ? lastWeighing.weighedGrams - lastWeighing.emptySpoolGrams
    : spool.netWeightGrams
}

function toView(spool: Spool, lastWeighing: Weighing | undefined): SpoolView {
  const remaining = remainingGrams(spool, lastWeighing)
  return {
    ...spool,
    name: spoolName(spool),
    remainingGrams: remaining,
    // A spool may hold more than announced: the share stops at 100.
    remainingPercent:
      spool.netWeightGrams > 0
        ? Math.min(
            100,
            Math.round((remaining * 1000) / spool.netWeightGrams) / 10
          )
        : 0,
    pricePerKgCents: Option.getOrNull(pricePerKgCents(spool)),
    belowThreshold: remaining < spool.alertThresholdGrams,
    emptySpoolGrams: lastWeighing?.emptySpoolGrams ?? null
  }
}

// The stock, by name, then in the order the spools were added.
export const listSpools = Effect.gen(function* () {
  const spools = yield* readSpools
  const lastWeighings = new Map(
    (yield* listLastWeighings).map((weighing) => [weighing.spoolId, weighing])
  )
  return spools
    .map((spool) => toView(spool, lastWeighings.get(spool.id)))
    .sort((a, b) => a.name.localeCompare(b.name, "fr") || a.id - b.id)
})

export const addSpool = (input: SpoolInput) =>
  Effect.asVoid(
    insertSpool({
      ...input,
      netWeightGrams: input.netWeightGrams ?? defaultNetWeightGrams,
      alertThresholdGrams:
        input.alertThresholdGrams ?? defaultAlertThresholdGrams
    })
  )

export type WeighingInput = NewWeighing

// Records a weighing: it sets the remaining weight, and its empty spool weight
// is offered again at the next weighing of the spool.
export const weighSpool = (input: WeighingInput) =>
  Effect.asVoid(
    insertWeighing({
      spoolId: input.spoolId,
      weighedGrams: input.weighedGrams,
      emptySpoolGrams: input.emptySpoolGrams
    })
  )
