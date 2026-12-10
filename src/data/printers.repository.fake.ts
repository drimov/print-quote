import { Effect } from "effect"

import type * as Real from "@/data/printers.repository"

// In-memory printers and wear parts tables, for the tests only. Ids start at 1,
// as in the database.
let rows: Real.Printer[] = []
let partRows: Real.WearPart[] = []
let nextPartId = 1
let replacementRows: Real.WearPartReplacement[] = []
let nextReplacementId = 1

export function resetPrintersFake(
  initial: Real.NewPrinter[] = [],
  initialParts: Real.NewWearPart[] = [],
  initialReplacements: Real.NewWearPartReplacement[] = []
) {
  rows = initial.map((printer, index) => ({
    id: index + 1,
    ...printer,
    archivedAt: null
  }))
  partRows = initialParts.map((part, index) => ({
    id: index + 1,
    ...part,
    addedAt: null
  }))
  nextPartId = partRows.length + 1
  replacementRows = initialReplacements.map((replacement, index) => ({
    id: index + 1,
    ...replacement,
    recordedAt: replacement.recordedAt ?? new Date()
  }))
  nextReplacementId = replacementRows.length + 1
}

export function fakePrinterRows() {
  return rows.map((row) => ({ ...row }))
}

export function fakeWearPartRows() {
  return partRows.map((row) => ({ ...row }))
}

function insertPart(part: Real.NewWearPart, addedAt: Date | null = null) {
  partRows.push({ id: nextPartId++, ...part, addedAt })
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

export const addWearPart: typeof Real.addWearPart = (part, addedAt) =>
  Effect.sync(() => insertPart(part, addedAt))

export const updateWearPart: typeof Real.updateWearPart = (id, fields) =>
  Effect.sync(() => {
    partRows = partRows.map((row) =>
      row.id === id ? { ...row, ...fields } : row
    )
  })

// A deleted part takes its replacements with it, as the database cascade.
export const deleteWearPart: typeof Real.deleteWearPart = (id) =>
  Effect.sync(() => {
    partRows = partRows.filter((row) => row.id !== id)
    replacementRows = replacementRows.filter((row) => row.wearPartId !== id)
  })

export function fakeReplacementRows() {
  return replacementRows.map((row) => ({ ...row }))
}

export const replaceWearPart: typeof Real.replaceWearPart = (
  wearPartId,
  fields,
  recordedAt
) =>
  Effect.sync(() => {
    const part = partRows.find((row) => row.id === wearPartId)
    if (!part) return
    replacementRows.push({
      id: nextReplacementId++,
      wearPartId,
      replacedOn: fields.replacedOn,
      priceCents: fields.priceCents,
      usedMinutes: part.usedMinutes,
      recordedAt
    })
    partRows = partRows.map((row) =>
      row.id === wearPartId ? { ...row, usedMinutes: 0 } : row
    )
  })

export const listWearPartReplacements: typeof Real.listWearPartReplacements =
  Effect.sync(() => fakeReplacementRows())

// Moves on every wear part of a printer by these minutes, as a recorded print
// does (prints.repository.fake.ts).
export function addFakeWearMinutes(printerId: number, minutes: number) {
  partRows = partRows.map((row) =>
    row.printerId === printerId
      ? { ...row, usedMinutes: row.usedMinutes + minutes }
      : row
  )
}

// Takes these minutes back off every wear part of a printer, as a deleted
// print does (prints.repository.fake.ts), never below 0: off the counter kept
// by the first replacement of a part recorded after the print, otherwise off
// the part's own counter.
export function takeFakeWearMinutes(
  printerId: number,
  minutes: number,
  recordedAt: Date
) {
  const less = (used: number) => Math.max(used - minutes, 0)
  for (const part of partRows.filter((row) => row.printerId === printerId)) {
    // Added after the print: it never counted its minutes.
    if (part.addedAt && part.addedAt > recordedAt) continue
    const [replacement] = replacementRows
      .filter(
        (row) => row.wearPartId === part.id && row.recordedAt > recordedAt
      )
      .sort(
        (a, b) => a.recordedAt.getTime() - b.recordedAt.getTime() || a.id - b.id
      )
    if (replacement) replacement.usedMinutes = less(replacement.usedMinutes)
    else part.usedMinutes = less(part.usedMinutes)
  }
}
