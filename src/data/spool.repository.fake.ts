import { Effect } from "effect"

import type * as Real from "@/data/spool.repository"

// In-memory spools table, for the tests only. Ids follow the largest one.
let rows: Real.Spool[] = []

export function resetSpoolsFake(initial: Real.Spool[] = []) {
  rows = initial.map((spool) => ({ ...spool }))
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
