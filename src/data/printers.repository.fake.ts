import { Effect } from "effect"

import type * as Real from "@/data/printers.repository"

// In-memory printers table, for the tests only. Ids start at 1, as in the database.
let rows: Real.Printer[] = []

export function resetPrintersFake(initial: Real.NewPrinter[] = []) {
  rows = initial.map((printer, index) => ({ id: index + 1, ...printer }))
}

export function fakePrinterRows() {
  return rows.map((row) => ({ ...row }))
}

export const listPrinters: typeof Real.listPrinters = Effect.sync(() =>
  fakePrinterRows()
)

export const addPrinter: typeof Real.addPrinter = (printer) =>
  Effect.sync(() => {
    rows.push({ id: rows.length + 1, ...printer })
  })
