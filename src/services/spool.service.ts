import { Data, DateTime, Effect, Option } from "effect"

import {
  archiveSpool as archiveSpoolRow,
  insertSpool,
  insertWeighing,
  listArchivedSpools as readArchivedSpools,
  listLastWeighings,
  listPrintedWeights,
  listSpools as readSpools,
  restoreSpool as restoreSpoolRow,
  updateSpool as updateSpoolRow,
  type NewSpool,
  type NewWeighing,
  type PrintedWeight,
  type Spool,
  type Weighing
} from "@/data/spool.repository"
import { shownDay } from "@/services/settings.service"
import {
  defaultAlertThresholdGrams,
  defaultNetWeightGrams,
  spoolName
} from "@/services/spool.validator"

// The spool chosen or edited is archived: another one in service is needed,
// or the spool restored first.
export class ArchivedSpool extends Data.TaggedError("ArchivedSpool")<{}> {}

// A new spool as entered: weight and threshold may be left to their defaults.
// Only a spool created from a G-code has a density.
export type SpoolInput = Omit<
  NewSpool,
  "netWeightGrams" | "alertThresholdGrams" | "densityThousandths"
> &
  Partial<
    Pick<
      NewSpool,
      "netWeightGrams" | "alertThresholdGrams" | "densityThousandths"
    >
  >

// A spool of the stock: the archiving time is left out, always null there.
export type SpoolView = Omit<Spool, "archivedAt"> & {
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
// before the first one. Then minus the weight of each print of the spool
// recorded after that weighing, succeeded or failed (INTENT.md, Impression):
// a weighing sets the stock, prints included.
function remainingGrams(
  spool: Pick<Spool, "id" | "netWeightGrams">,
  lastWeighing: Weighing | undefined,
  printed: readonly PrintedWeight[]
) {
  const weighed = lastWeighing
    ? lastWeighing.weighedGrams - lastWeighing.emptySpoolGrams
    : spool.netWeightGrams
  return printed
    .filter(
      (print) =>
        print.spoolId === spool.id &&
        (!lastWeighing || print.recordedAt > lastWeighing.weighedAt)
    )
    .reduce((left, print) => left - print.grams, weighed)
}

function toView(
  { archivedAt: _archivedAt, ...spool }: Spool,
  lastWeighing: Weighing | undefined,
  printed: readonly PrintedWeight[]
): SpoolView {
  const remaining = remainingGrams(spool, lastWeighing, printed)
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

// A filament reference in the stock (INTENT.md, Bobine): the price per kg of
// its last spool bought, the weight left on all its spools.
export type FilamentReference = {
  pricePerKgCents: number | null
  remainingGrams: number
}

// "PETG " and "petg" are the same material, #F2701D and #f2701d the same tint.
export const sameText = (text: string) =>
  text.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr-FR")

// Material + brand + tint: spools of one reference share it.
export const referenceKey = (
  spool: Pick<Spool, "material" | "brand" | "color">
) =>
  [sameText(spool.material), sameText(spool.brand), sameText(spool.color)].join(
    "|"
  )

// The reference of a spool in the stock (never an archived spool): the price
// per kg of the last spool added, the weight left on all of them. No price and
// no stock without a spool of the reference in the stock.
export function filamentReference(
  spool: Pick<Spool, "material" | "brand" | "color">,
  stock: readonly SpoolView[]
): FilamentReference {
  const key = referenceKey(spool)
  const spools = stock.filter((each) => referenceKey(each) === key)
  const last = spools.reduce<SpoolView | undefined>(
    (latest, each) => (latest && latest.id > each.id ? latest : each),
    undefined
  )
  return {
    pricePerKgCents: last?.pricePerKgCents ?? null,
    remainingGrams: spools.reduce((sum, each) => sum + each.remainingGrams, 0)
  }
}

// The stock, by name, then in the order the spools were added.
export const listSpools = Effect.gen(function* () {
  const [spools, weighed, printed] = yield* Effect.all(
    [readSpools, listLastWeighings, listPrintedWeights],
    { concurrency: "unbounded" }
  )
  const lastWeighings = new Map(
    weighed.map((weighing) => [weighing.spoolId, weighing])
  )
  return spools
    .map((spool) => toView(spool, lastWeighings.get(spool.id), printed))
    .sort((a, b) => a.name.localeCompare(b.name, "fr") || a.id - b.id)
})

// The spool as saved: a weight or threshold left empty takes its default.
function withDefaults(input: SpoolInput): NewSpool {
  return {
    ...input,
    netWeightGrams: input.netWeightGrams ?? defaultNetWeightGrams,
    alertThresholdGrams:
      input.alertThresholdGrams ?? defaultAlertThresholdGrams,
    densityThousandths: input.densityThousandths ?? null
  }
}

export const addSpool = (input: SpoolInput) =>
  Effect.asVoid(insertSpool(withDefaults(input)))

// Whether the spool of this id is in the stock or archived. An id the screen
// sent that matches no spool is a bug, not a user error.
const spoolState = (id: number) =>
  Effect.gen(function* () {
    if ((yield* readSpools).some((spool) => spool.id === id))
      return "inStock" as const
    if ((yield* readArchivedSpools).some((spool) => spool.id === id))
      return "archived" as const
    return yield* Effect.die(`No spool ${id}`)
  })

// Edits a spool of the stock: its price per kg follows at the next reading.
// Its weighings stay, so a weighed spool keeps its remaining weight. An
// archived spool is restored before it is edited.
export const updateSpool = (id: number, input: SpoolInput) =>
  Effect.gen(function* () {
    if ((yield* spoolState(id)) === "archived")
      return yield* new ArchivedSpool()
    yield* updateSpoolRow(id, withDefaults(input))
  })

export type ArchivedSpoolView = {
  id: number
  name: string
  // The day it was archived, as "2 déc.".
  archivedOn: string
  // Nothing remained on it.
  empty: boolean
}

// The archives, the latest archived spool first.
export const listArchivedSpools = Effect.gen(function* () {
  const [spools, weighed, printed, day] = yield* Effect.all(
    [readArchivedSpools, listLastWeighings, listPrintedWeights, shownDay],
    { concurrency: "unbounded" }
  )
  const lastWeighings = new Map(
    weighed.map((weighing) => [weighing.spoolId, weighing])
  )
  return spools.map((spool): ArchivedSpoolView => ({
    id: spool.id,
    name: spoolName(spool),
    archivedOn: day(spool.archivedAt),
    empty: remainingGrams(spool, lastWeighings.get(spool.id), printed) <= 0
  }))
})

// Archives a spool now: it leaves the stock, its row and weighings stay.
export const archiveSpool = (id: number) =>
  Effect.gen(function* () {
    yield* spoolState(id)
    const now = yield* DateTime.now
    yield* archiveSpoolRow(id, DateTime.toDateUtc(now))
  })

export const restoreSpool = (id: number) =>
  Effect.andThen(spoolState(id), restoreSpoolRow(id))

export type WeighingInput = NewWeighing

// Records a weighing at this moment: it sets the remaining weight, and its
// empty spool weight is offered again at the next weighing of the spool. The
// moment comes from the application's clock, as a print's: the prints after
// it are the ones it does not count yet.
export const weighSpool = (input: WeighingInput) =>
  Effect.gen(function* () {
    const weighedAt = DateTime.toDateUtc(yield* DateTime.now)
    yield* insertWeighing(
      {
        spoolId: input.spoolId,
        weighedGrams: input.weighedGrams,
        emptySpoolGrams: input.emptySpoolGrams
      },
      weighedAt
    )
  })

// The spools page: the stock and the archived spools, read concurrently, so
// that the page loads in one request.
export const getSpoolsPage = Effect.all(
  { spools: listSpools, archived: listArchivedSpools },
  { concurrency: "unbounded" }
)
