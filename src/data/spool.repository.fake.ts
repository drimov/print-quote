import { Effect } from "effect"

// A fake reads or writes the fake of the table it shares, as the database
// does; both stay in tests.
// oxlint-disable-next-line no-restricted-imports -- fake to fake, tests only
import { fakePrintRows } from "@/data/prints.repository.fake"
import type * as Real from "@/data/spool.repository"

// In-memory spools and weighings tables, for the tests only. Ids follow the largest one.
let rows: Real.Spool[] = []
let weighingRows: Real.Weighing[] = []

export function resetSpoolsFake(
  initial: Real.Spool[] = [],
  weighings: Real.Weighing[] = []
) {
  rows = initial.map((spool) => ({ ...spool }))
  weighingRows = weighings.map((weighing) => ({ ...weighing }))
}

export function fakeWeighingRows() {
  return weighingRows.map((weighing) => ({ ...weighing }))
}

export function fakeSpoolRows() {
  return rows.map((spool) => ({ ...spool }))
}

export const listSpools: typeof Real.listSpools = Effect.sync(() =>
  fakeSpoolRows()
    .filter((spool) => spool.archivedAt === null)
    .sort((a, b) => a.id - b.id)
)

export const listArchivedSpools: typeof Real.listArchivedSpools = Effect.sync(
  () =>
    fakeSpoolRows()
      .flatMap((row) =>
        row.archivedAt ? [{ ...row, archivedAt: row.archivedAt }] : []
      )
      .sort(
        (a, b) => b.archivedAt.getTime() - a.archivedAt.getTime() || b.id - a.id
      )
)

export const insertSpool: typeof Real.insertSpool = (spool) =>
  Effect.sync(() => {
    const id = Math.max(0, ...rows.map((row) => row.id)) + 1
    const added = { id, ...spool, archivedAt: null }
    rows.push(added)
    return { ...added }
  })

function change(id: number, changes: Partial<Real.Spool>) {
  rows = rows.map((row) => (row.id === id ? { ...row, ...changes } : row))
}

export const updateSpool: typeof Real.updateSpool = (id, fields) =>
  Effect.sync(() =>
    change(id, {
      material: fields.material,
      brand: fields.brand,
      colorName: fields.colorName,
      color: fields.color,
      netWeightGrams: fields.netWeightGrams,
      purchasePriceCents: fields.purchasePriceCents,
      alertThresholdGrams: fields.alertThresholdGrams
    })
  )

export const archiveSpool: typeof Real.archiveSpool = (id, at) =>
  Effect.sync(() => change(id, { archivedAt: at }))

export const restoreSpool: typeof Real.restoreSpool = (id) =>
  Effect.sync(() => change(id, { archivedAt: null }))

export const insertWeighing: typeof Real.insertWeighing = (
  weighing,
  weighedAt
) =>
  Effect.sync(() => {
    const id = Math.max(0, ...weighingRows.map((row) => row.id)) + 1
    const added = { id, ...weighing, weighedAt }
    weighingRows.push(added)
    return { ...added }
  })

export const listLastWeighings: typeof Real.listLastWeighings = Effect.sync(
  () => {
    const last = new Map<number, Real.Weighing>()
    for (const weighing of fakeWeighingRows().sort((a, b) => a.id - b.id))
      last.set(weighing.spoolId, weighing)
    return [...last.values()].sort((a, b) => a.spoolId - b.spoolId)
  }
)

// The prints of the prints fake, in the order they were recorded.
export const listPrintedWeights: typeof Real.listPrintedWeights = Effect.sync(
  () =>
    fakePrintRows()
      .sort((a, b) => a.id - b.id)
      .map(({ spoolId, grams, recordedAt }) => ({ spoolId, grams, recordedAt }))
)
