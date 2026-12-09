import { Effect } from "effect"

import type * as Real from "@/data/sliced-file.repository"

// In-memory sliced files table, for the tests only. Ids start at 1, as in the
// database.
let rows: Real.SlicedFile[] = []

export function resetSlicedFilesFake() {
  rows = []
}

export function fakeSlicedFileRows() {
  return rows.map((row) => ({ ...row }))
}

export const addSlicedFile: typeof Real.addSlicedFile = (file) =>
  Effect.sync(() => {
    const added = { id: rows.length + 1, ...file }
    rows.push(added)
    return { ...added }
  })

export const getSlicedFile: typeof Real.getSlicedFile = (id) =>
  Effect.sync(() => {
    const file = rows.find((row) => row.id === id)
    return file && { ...file }
  })
