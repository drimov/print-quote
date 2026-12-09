import { Effect } from "effect"

import type * as Real from "@/data/printers.repository"

// In-memory printers and wear parts tables, for the tests only. Ids start at 1,
// as in the database.
let rows: Real.Printer[] = []
let partRows: Real.WearPart[] = []
let nextPartId = 1

export function resetPrintersFake(
  initial: Real.NewPrinter[] = [],
  initialParts: Real.NewWearPart[] = []
) {
  rows = initial.map((printer, index) => ({
    id: index + 1,
    ...printer,
    archivedAt: null
  }))
  partRows = initialParts.map((part, index) => ({ id: index + 1, ...part }))
  nextPartId = partRows.length + 1
}

export function fakePrinterRows() {
  return rows.map((row) => ({ ...row }))
}

export function fakeWearPartRows() {
  return partRows.map((row) => ({ ...row }))
}

function insertPart(part: Real.NewWearPart) {
  partRows.push({ id: nextPartId++, ...part })
}

export const listPrinters: typeof Real.listPrinters = Effect.sync(() =>
  fakePrinterRows().filter((row) => row.archivedAt === null)
)

export const listArchivedPrinters: typeof Real.listArchivedPrinters =
  Effect.sync(() =>
    fakePrinterRows()
      .flatMap((row) =>
        row.archivedAt ? [{ ...row, archivedAt: row.archivedAt }] : []
      )
      .sort(
        (a, b) => b.archivedAt.getTime() - a.archivedAt.getTime() || b.id - a.id
      )
  )

function setPrinter(id: number, values: Partial<Real.Printer>) {
  rows = rows.map((row) => (row.id === id ? { ...row, ...values } : row))
}

export const updatePrinter: typeof Real.updatePrinter = (id, fields) =>
  Effect.sync(() => setPrinter(id, fields))

export const archivePrinter: typeof Real.archivePrinter = (id, at) =>
  Effect.sync(() => setPrinter(id, { archivedAt: at }))

export const restorePrinter: typeof Real.restorePrinter = (id) =>
  Effect.sync(() => setPrinter(id, { archivedAt: null }))

export const addPrinter: typeof Real.addPrinter = (printer, parts) =>
  Effect.sync(() => {
    const id = rows.length + 1
    rows.push({ id, ...printer, archivedAt: null })
    for (const part of parts) insertPart({ ...part, printerId: id })
  })

export const listWearParts: typeof Real.listWearParts = Effect.sync(() =>
  fakeWearPartRows()
)

export const addWearPart: typeof Real.addWearPart = (part) =>
  Effect.sync(() => insertPart(part))

export const updateWearPart: typeof Real.updateWearPart = (id, fields) =>
  Effect.sync(() => {
    partRows = partRows.map((row) =>
      row.id === id ? { ...row, ...fields } : row
    )
  })

export const deleteWearPart: typeof Real.deleteWearPart = (id) =>
  Effect.sync(() => {
    partRows = partRows.filter((row) => row.id !== id)
  })
