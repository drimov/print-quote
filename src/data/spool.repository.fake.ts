import { Effect } from "effect"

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
  fakeSpoolRows().sort((a, b) => a.id - b.id)
)

export const insertSpool: typeof Real.insertSpool = (spool) =>
  Effect.sync(() => {
    const id = Math.max(0, ...rows.map((row) => row.id)) + 1
    const added = { id, ...spool }
    rows.push(added)
    return { ...added }
  })

export const insertWeighing: typeof Real.insertWeighing = (weighing) =>
  Effect.sync(() => {
    const id = Math.max(0, ...weighingRows.map((row) => row.id)) + 1
    const added = { id, ...weighing, weighedAt: new Date() }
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
