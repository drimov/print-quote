import { Data, DateTime, Effect } from "effect"

import {
  addPrint,
  deletePrint as deletePrintRow,
  listLinePrints,
  listMonthPrints
} from "@/data/prints.repository"
import { getQuote as readQuote } from "@/data/quotes.repository"
import { getSlicedFile } from "@/data/sliced-file.repository"
import {
  listArchivedSpools as readArchivedSpools,
  listLastWeighings
} from "@/data/spool.repository"
import type { PrintFields } from "@/services/prints.validator"
import { ArchivedSpool, parseQuoteNumber } from "@/services/quotes.service"
import { getQuoteSettings } from "@/services/settings.service"
import { listSpools } from "@/services/spool.service"
import { spoolName } from "@/services/spool.validator"

// Only an accepted quote is printed (INTENT.md, Impression): a page left open
// on a quote that is not, or no longer, accepted.
export class QuoteNotAccepted extends Data.TaggedError(
  "QuoteNotAccepted"
)<{}> {}

// A print as the dialog enters it: the day, the line, the spool, the real
// weight in whole grams and whether it failed.
export type PrintInput = PrintFields

// What the screen says once a print is recorded: the spool it was deducted
// from, the month of its day ("2026-12") and the cost of the failed prints of
// that month, in cents.
export type RecordedPrint = {
  spoolName: string
  month: string
  failedCostCents: number
}

// A recorded print, ready to show: its day ("2026-12-10"), its piece, the
// material of its spool, its weight in grams and its outcome.
export type PrintRow = {
  id: number
  printedOn: string
  lineName: string
  material: string
  grams: number
  failed: boolean
}

// What the print dialog of a quote offers, and its prints: today in the time
// zone of the settings; its lines, each with its spool and the weight of one
// plate of its G-code (whole grams); the spools in stock with the weight left.
export type QuotePrints = {
  today: string
  lines: { id: number; name: string; spoolId: number; plateGrams: number }[]
  spools: { id: number; name: string; remainingGrams: number }[]
  prints: PrintRow[]
}

// A row the screen sent the id of: an unknown one is a bug, not a user error.
const found = <A>(value: A | null | undefined, what: string) =>
  value === null || value === undefined
    ? Effect.die(`No ${what}`)
    : Effect.succeed(value)

// The quote of this number, with its lines; undefined when there is none.
const readNumber = (number: string) =>
  Effect.gen(function* () {
    const parsed = parseQuoteNumber(number)
    if (!parsed) return undefined
    return yield* readQuote(parsed.issuedOn, parsed.dayNumber)
  })

// The cost of the failed prints of a month ("2026-12"), in cents: the sum of
// the costs of its failed prints, by the day they were printed.
export const monthFailedPrintsCostCents = (month: string) =>
  Effect.map(listMonthPrints(month), (prints) =>
    prints
      .filter((print) => print.failed)
      .reduce((sum, print) => sum + print.costCents, 0)
  )

// Records a print of a line of an accepted quote (INTENT.md, Impression),
// at this moment: its weight is deducted from its spool, succeeded or failed;
// the time of one plate read in the line's G-code moves on the wear parts of
// the line's printer. Its cost: the filament weighed at the price per kg of
// the spool used, plus the electricity and machine wear of one plate of the
// line, as the line counted them. Gives back the spool's name, the month of
// the print and the cost of the failed prints of that month.
export const recordPrint = (number: string, input: PrintInput) =>
  Effect.gen(function* () {
    const quote = yield* found(yield* readNumber(number), "quote")
    if (quote.status !== "accepted") return yield* new QuoteNotAccepted()
    const line = yield* found(
      quote.lines.find((each) => each.id === input.quoteLineId),
      "line"
    )
    const inStock = (yield* listSpools).find(
      (each) => each.id === input.spoolId
    )
    if (
      !inStock &&
      (yield* readArchivedSpools).some((each) => each.id === input.spoolId)
    )
      return yield* new ArchivedSpool()
    const spool = yield* found(inStock, "spool")
    const file = yield* found(
      yield* getSlicedFile(line.slicedFileId),
      "sliced file"
    )
    const filamentCents = Math.round(
      (input.grams * (spool.pricePerKgCents ?? 0)) / 1000
    )
    const plateCents = Math.round(
      (line.electricityCents + line.machineWearCents) / line.plates
    )
    const now = yield* DateTime.now
    yield* addPrint(
      {
        quoteLineId: line.id,
        spoolId: spool.id,
        printedOn: input.printedOn,
        grams: input.grams,
        failed: input.failed,
        minutes: Math.round(file.printSeconds / 60),
        costCents: filamentCents + plateCents,
        recordedAt: DateTime.toDateUtc(now)
      },
      line.printerId
    )
    const month = input.printedOn.slice(0, 7)
    const recorded: RecordedPrint = {
      spoolName: spool.name,
      month,
      failedCostCents: yield* monthFailedPrintsCostCents(month)
    }
    return recorded
  })

// The prints of the quote of this number and what its print dialog offers;
// undefined when there is no such quote.
export const getQuotePrints = (number: string) =>
  Effect.gen(function* () {
    const quote = yield* readNumber(number)
    if (!quote) return undefined
    const stock = yield* listSpools
    const spools = [...stock, ...(yield* readArchivedSpools)]
    const lines = yield* Effect.forEach(quote.lines, (line) =>
      Effect.map(
        Effect.flatMap(getSlicedFile(line.slicedFileId), (file) =>
          found(file, "sliced file")
        ),
        (file) => ({
          id: line.id,
          name: line.name,
          spoolId: line.spoolId,
          plateGrams: Math.round(file.filamentHundredthsGrams / 100)
        })
      )
    )
    const prints = yield* Effect.forEach(
      yield* listLinePrints(quote.lines.map((line) => line.id)),
      (print) =>
        Effect.gen(function* () {
          const spool = yield* found(
            spools.find((each) => each.id === print.spoolId),
            "spool"
          )
          const line = yield* found(
            lines.find((each) => each.id === print.quoteLineId),
            "line"
          )
          const row: PrintRow = {
            id: print.id,
            printedOn: print.printedOn,
            lineName: line.name,
            material: spool.material,
            grams: print.grams,
            failed: print.failed
          }
          return row
        })
    )
    const { timeZone } = (yield* getQuoteSettings).currencyAndTimeZone
    const now = yield* DateTime.now
    const view: QuotePrints = {
      today: DateTime.formatIsoDate(DateTime.setZoneNamedUnsafe(now, timeZone)),
      lines,
      spools: stock.map(({ id, name, remainingGrams }) => ({
        id,
        name,
        remainingGrams
      })),
      prints
    }
    return view
  })

// What the screen says once a print is deleted: the spool its weight went
// back to, and the grams given back.
export type DeletedPrint = { spoolName: string; returnedGrams: number }

// Deletes a print of the quote of this number, recorded by mistake
// (INTENT.md, Impression): its weight goes back to its spool, unless the spool
// was weighed after it was recorded, since the weighing set the stock; its
// hours no longer count in the use of the wear parts of the line's printer.
// Gives back the spool's name and the grams given back.
export const deletePrint = (number: string, printId: number) =>
  Effect.gen(function* () {
    const quote = yield* found(yield* readNumber(number), "quote")
    const print = yield* found(
      (yield* listLinePrints(quote.lines.map((line) => line.id))).find(
        (each) => each.id === printId
      ),
      "print"
    )
    const line = yield* found(
      quote.lines.find((each) => each.id === print.quoteLineId),
      "line"
    )
    const spool = yield* found(
      [...(yield* listSpools), ...(yield* readArchivedSpools)].find(
        (each) => each.id === print.spoolId
      ),
      "spool"
    )
    const lastWeighing = (yield* listLastWeighings).find(
      (weighing) => weighing.spoolId === print.spoolId
    )
    // Gone since it was read (another tab): nothing to give back.
    yield* found(yield* deletePrintRow(print.id, line.printerId), "print")
    const deleted: DeletedPrint = {
      spoolName: spoolName(spool),
      returnedGrams:
        !lastWeighing || print.recordedAt > lastWeighing.weighedAt
          ? print.grams
          : 0
    }
    return deleted
  })
