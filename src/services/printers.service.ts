import { Effect, Option } from "effect"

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

// Hourly depreciation = (purchase price + upgrades − resale value) / lifetime,
// to the cent per hour. None without a lifetime.
export function hourlyDepreciationCents(
  printer: PrinterInput
): Option.Option<number> {
  if (printer.lifetimeMinutes <= 0) return Option.none()
  const costCents =
    printer.purchasePriceCents +
    printer.upgradesCents -
    printer.resaleValueCents
  return Option.some(Math.round((costCents * 60) / printer.lifetimeMinutes))
}

export const listPrinters = Effect.map(readPrinters, (printers) =>
  printers.map((printer): PrinterView => ({
    ...printer,
    hourlyDepreciationCents: Option.getOrNull(hourlyDepreciationCents(printer))
  }))
)

export const addPrinter = (input: PrinterInput) => insertPrinter(input)
