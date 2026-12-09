import { Data, Effect } from "effect"

import {
  addPrinter as insertPrinter,
  listPrinters as readPrinters,
  type NewPrinter,
  type Printer
} from "@/data/printers.repository"

export type PrinterInput = NewPrinter

// A printer ready to show: its values and its hourly depreciation in cents,
// null without a lifetime to spread its cost over.
export type PrinterView = Printer & { hourlyDepreciationCents: number | null }

// The printer has no lifetime to spread its cost over.
export class MissingLifetime extends Data.TaggedError("MissingLifetime")<{}> {}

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

export const listPrinters = Effect.flatMap(readPrinters, (printers) =>
  Effect.forEach(printers, (printer) =>
    hourlyDepreciationCents(printer).pipe(
      Effect.catchTag("MissingLifetime", () => Effect.succeed(null)),
      Effect.map((hourlyDepreciationCents): PrinterView => ({
        ...printer,
        hourlyDepreciationCents
      }))
    )
  )
)

export const addPrinter = (input: PrinterInput) => insertPrinter(input)
