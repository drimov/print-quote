import { Data, DateTime, Effect } from "effect"

import {
  addPrinter as insertPrinter,
  addWearPart as insertWearPart,
  archivePrinter as archivePrinterRow,
  deleteWearPart as removeWearPart,
  listArchivedPrinters as readArchivedPrinters,
  listPrinters as readPrinters,
  listWearPartReplacements as readReplacements,
  listWearParts as readWearParts,
  replaceWearPart as insertReplacement,
  restorePrinter as restorePrinterRow,
  updatePrinter as writePrinter,
  updateWearPart as writeWearPart,
  type NewPrinter,
  type NewWearPart,
  type Printer,
  type ReplacementFields,
  type WearPart,
  type WearPartFields,
  type WearPartReplacement
} from "@/data/printers.repository"
import { shownDay } from "@/services/settings.service"

export type PrinterInput = NewPrinter
// An existing printer, with its new values.
export type PrinterUpdate = PrinterInput & { id: number }

export type ArchivedPrinterRow = {
  id: number
  model: string
  // The day it was archived, as "3 sept.".
  archivedOn: string
}

// A printer a new quote can be made on.
export type QuotablePrinter = { id: number; model: string }
// A new printer with the wear parts kept from the usual ones.
export type NewPrinterInput = PrinterInput & {
  wearParts: readonly WearPartFields[]
}
export type WearPartInput = NewWearPart
export type WearPartUpdate = WearPartFields & { id: number }
// A replacement of a wear part, as the printer notes it.
export type ReplacementInput = ReplacementFields & { wearPartId: number }

// ok; endOfLife: 10 % of its lifetime left or less; toChange: lifetime reached or passed.
export type WearPartStatus = "ok" | "endOfLife" | "toChange"

export type WearPartView = Omit<WearPart, "addedAt"> & {
  // The real average lifetime after several replacements, the lifetime
  // entered otherwise: the usage, the state and the hourly wear count on it.
  shownLifetimeMinutes: number
  // Negative once the lifetime is passed.
  remainingMinutes: number
  status: WearPartStatus
}

// A printer ready to show: its values, its hourly depreciation, wear and cost
// in cents (null without a lifetime to spread a cost over), and its wear parts.
export type PrinterView = PrinterInput & {
  id: number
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

// The nozzle among the wear parts: the part named "Buse", as the tool proposes
// it, or "Buse acier trempé", whatever the case.
export function isNozzle(part: Pick<WearPart, "name">) {
  return /^\s*buse\b/iu.test(part.name)
}

// Hourly wear = sum of price / lifetime of each wear part, the nozzle's share
// multiplied by the wear factor of the filament printed (in hundredths, 1 for
// the printer's own figure), rounded once to the cent per hour. Fails with
// MissingWearPartLifetime when a part has no lifetime.
export function hourlyWearCents(
  parts: readonly (Pick<WearPart, "priceCents" | "lifetimeMinutes"> &
    Partial<Pick<WearPart, "name">>)[],
  nozzleWearFactorHundredths = 100
): Effect.Effect<number, MissingWearPartLifetime> {
  if (parts.some((part) => part.lifetimeMinutes <= 0))
    return Effect.fail(new MissingWearPartLifetime())
  const centsPerHour = parts.reduce((sum, part) => {
    const factorHundredths =
      part.name !== undefined && isNozzle({ name: part.name })
        ? nozzleWearFactorHundredths
        : 100
    return (
      sum +
      (part.priceCents * 60 * factorHundredths) / (part.lifetimeMinutes * 100)
    )
  }, 0)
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

// Real lifetime of a part = time printed between two replacements: the counter
// each replacement kept, from the second one on (the first one counts from the
// part's installation, often before the tool). Their average, to the minute;
// a time of 0 h is left out (nothing printed). Null without any such time:
// the lifetime entered stays.
export function realLifetimeMinutes(
  replacements: readonly Pick<WearPartReplacement, "usedMinutes">[]
): number | null {
  const lifetimes = replacements
    .slice(1)
    .map(({ usedMinutes }) => usedMinutes)
    .filter((minutes) => minutes > 0)
  if (lifetimes.length === 0) return null
  const total = lifetimes.reduce((sum, minutes) => sum + minutes, 0)
  return Math.round(total / lifetimes.length)
}

const orNull = <A, E>(effect: Effect.Effect<A, E>) =>
  effect.pipe(Effect.catch(() => Effect.succeed(null)))

function toPartView(
  part: WearPart,
  replacements: readonly WearPartReplacement[]
): WearPartView {
  const shownLifetimeMinutes =
    realLifetimeMinutes(
      replacements.filter(({ wearPartId }) => wearPartId === part.id)
    ) ?? part.lifetimeMinutes
  const shown = { ...part, lifetimeMinutes: shownLifetimeMinutes }
  // When it was added only matters to a deleted print.
  const { addedAt: _addedAt, ...fields } = part
  return {
    ...fields,
    shownLifetimeMinutes,
    remainingMinutes: shownLifetimeMinutes - part.usedMinutes,
    status: wearPartStatus(shown)
  }
}

function toView(
  printer: Printer,
  parts: WearPart[],
  replacements: readonly WearPartReplacement[]
): Effect.Effect<PrinterView> {
  return Effect.gen(function* () {
    const partViews = parts.map((part) => toPartView(part, replacements))
    const depreciation = yield* orNull(hourlyDepreciationCents(printer))
    const wear = yield* orNull(
      hourlyWearCents(
        partViews.map((part) => ({
          priceCents: part.priceCents,
          lifetimeMinutes: part.shownLifetimeMinutes
        }))
      )
    )
    // A listed printer is active: its archiving time is not shown.
    const { archivedAt: _archivedAt, ...values } = printer
    return {
      ...values,
      hourlyDepreciationCents: depreciation,
      hourlyWearCents: wear,
      hourlyCostCents:
        depreciation === null || wear === null ? null : depreciation + wear,
      wearParts: partViews
    }
  })
}

// The active printers, each with its wear parts in the order they were added.
export const listPrinters = Effect.gen(function* () {
  const [printers, parts, replacements] = yield* Effect.all(
    [readPrinters, readWearParts, readReplacements],
    { concurrency: "unbounded" }
  )
  return yield* Effect.forEach(printers, (printer) =>
    toView(
      printer,
      parts.filter((part) => part.printerId === printer.id),
      replacements
    )
  )
})

export const addPrinter = ({ wearParts, ...printer }: NewPrinterInput) =>
  insertPrinter(printer, wearParts)

// Adds a wear part now, on the application's clock as a print: deleting a
// print recorded before it leaves its counter alone.
export const addWearPart = (input: WearPartInput) =>
  Effect.flatMap(DateTime.now, (now) =>
    insertWearPart(input, DateTime.toDateUtc(now))
  )

export const updateWearPart = ({ id, ...fields }: WearPartUpdate) =>
  writeWearPart(id, fields)

export const deleteWearPart = ({ id }: { id: number }) => removeWearPart(id)

// Notes a replacement (day, price paid) now: the part's counter restarts from
// 0 h. Recorded on the application's clock, as a print, so that deleting a
// print finds the replacements recorded after it (story 32).
export const replaceWearPart = ({ wearPartId, ...fields }: ReplacementInput) =>
  Effect.flatMap(DateTime.now, (now) =>
    insertReplacement(wearPartId, fields, DateTime.toDateUtc(now))
  )

export const updatePrinter = ({ id, ...fields }: PrinterUpdate) =>
  writePrinter(id, fields)

// Archives a printer now (sold): it leaves the list and is no longer proposed
// for a new quote; its row and its wear parts stay.
export const archivePrinter = ({ id }: { id: number }) =>
  Effect.flatMap(DateTime.now, (now) =>
    archivePrinterRow(id, DateTime.toDateUtc(now))
  )

export const restorePrinter = ({ id }: { id: number }) => restorePrinterRow(id)

// The archives, the latest archived printer first.
export const listArchivedPrinters = Effect.gen(function* () {
  const day = yield* shownDay
  return (yield* readArchivedPrinters).map((printer): ArchivedPrinterRow => ({
    id: printer.id,
    model: printer.model,
    archivedOn: day(printer.archivedAt)
  }))
})

// The printers a new quote can use: the active ones, never an archived one.
export const listQuotablePrinters = Effect.map(readPrinters, (rows) =>
  rows.map((printer): QuotablePrinter => ({
    id: printer.id,
    model: printer.model
  }))
)

// The printers page: the printers in service and the archived ones, read
// concurrently, so that the page loads in one request.
export const getPrintersPage = Effect.all(
  { printers: listPrinters, archived: listArchivedPrinters },
  { concurrency: "unbounded" }
)
