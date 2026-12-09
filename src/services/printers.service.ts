import { Data, Effect } from "effect"

import {
  addPrinter as insertPrinter,
  addWearPart as insertWearPart,
  deleteWearPart as removeWearPart,
  listPrinters as readPrinters,
  listWearParts as readWearParts,
  updateWearPart as writeWearPart,
  type NewPrinter,
  type NewWearPart,
  type Printer,
  type WearPart,
  type WearPartFields
} from "@/data/printers.repository"

export type PrinterInput = NewPrinter
// A new printer with the wear parts kept from the usual ones.
export type NewPrinterInput = PrinterInput & {
  wearParts: readonly WearPartFields[]
}
export type WearPartInput = NewWearPart
export type WearPartUpdate = WearPartFields & { id: number }

// ok; endOfLife: 10 % of its lifetime left or less; toChange: lifetime reached or passed.
export type WearPartStatus = "ok" | "endOfLife" | "toChange"

export type WearPartView = WearPart & {
  // Negative once the lifetime is passed.
  remainingMinutes: number
  status: WearPartStatus
}

// A printer ready to show: its values, its hourly depreciation, wear and cost
// in cents (null without a lifetime to spread a cost over), and its wear parts.
export type PrinterView = Printer & {
  hourlyDepreciationCents: number | null
  hourlyWearCents: number | null
  hourlyCostCents: number | null
  wearParts: WearPartView[]
}

// The printer has no lifetime to spread its cost over.
export class MissingLifetime extends Data.TaggedError("MissingLifetime")<{}> {}

// A wear part has no lifetime to spread its price over.
export class MissingWearPartLifetime extends Data.TaggedError(
  "MissingWearPartLifetime"
)<{}> {}

// Hourly depreciation = (purchase price + upgrades − resale value) / lifetime,
// to the cent per hour. Fails with MissingLifetime without a lifetime.
export function hourlyDepreciationCents(
  printer: PrinterInput
): Effect.Effect<number, MissingLifetime> {
  if (printer.lifetimeMinutes <= 0) return Effect.fail(new MissingLifetime())
  const costCents =
    printer.purchasePriceCents +
    printer.upgradesCents -
    printer.resaleValueCents
  return Effect.succeed(Math.round((costCents * 60) / printer.lifetimeMinutes))
}

// Hourly wear = sum of price / lifetime of each wear part, rounded once to the
// cent per hour. The nozzle's wear factor only applies to a quote (story 16).
// Fails with MissingWearPartLifetime when a part has no lifetime.
export function hourlyWearCents(
  parts: readonly Pick<WearPart, "priceCents" | "lifetimeMinutes">[]
): Effect.Effect<number, MissingWearPartLifetime> {
  if (parts.some((part) => part.lifetimeMinutes <= 0))
    return Effect.fail(new MissingWearPartLifetime())
  const centsPerHour = parts.reduce(
    (sum, part) => sum + (part.priceCents * 60) / part.lifetimeMinutes,
    0
  )
  return Effect.succeed(Math.round(centsPerHour))
}

// Share of the lifetime left under which a part is close to its end of life.
const endOfLifeShare = 0.1

export function wearPartStatus(
  part: Pick<WearPart, "lifetimeMinutes" | "usedMinutes">
): WearPartStatus {
  const remaining = part.lifetimeMinutes - part.usedMinutes
  if (remaining <= 0) return "toChange"
  if (remaining <= part.lifetimeMinutes * endOfLifeShare) return "endOfLife"
  return "ok"
}

const orNull = <A, E>(effect: Effect.Effect<A, E>) =>
  effect.pipe(Effect.catch(() => Effect.succeed(null)))

function toView(
  printer: Printer,
  parts: WearPart[]
): Effect.Effect<PrinterView> {
  return Effect.gen(function* () {
    const depreciation = yield* orNull(hourlyDepreciationCents(printer))
    const wear = yield* orNull(hourlyWearCents(parts))
    return {
      ...printer,
      hourlyDepreciationCents: depreciation,
      hourlyWearCents: wear,
      hourlyCostCents:
        depreciation === null || wear === null ? null : depreciation + wear,
      wearParts: parts.map((part) => ({
        ...part,
        remainingMinutes: part.lifetimeMinutes - part.usedMinutes,
        status: wearPartStatus(part)
      }))
    }
  })
}

// The printers, each with its wear parts in the order they were added.
export const listPrinters = Effect.gen(function* () {
  const printers = yield* readPrinters
  const parts = yield* readWearParts
  return yield* Effect.forEach(printers, (printer) =>
    toView(
      printer,
      parts.filter((part) => part.printerId === printer.id)
    )
  )
})

export const addPrinter = ({ wearParts, ...printer }: NewPrinterInput) =>
  insertPrinter(printer, wearParts)

export const addWearPart = (input: WearPartInput) => insertWearPart(input)

export const updateWearPart = ({ id, ...fields }: WearPartUpdate) =>
  writeWearPart(id, fields)

export const deleteWearPart = ({ id }: { id: number }) => removeWearPart(id)
