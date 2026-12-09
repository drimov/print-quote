import { Effect } from "effect"

import type * as Real from "@/data/settings.repository"

// In-memory settings row, for the tests only.
let row: Real.FixedCosts | undefined

export function resetSettingsFake(initial?: Real.FixedCosts) {
  row = initial && { ...initial }
}

export function fakeSettingsRow() {
  return row && { ...row }
}

export const getFixedCosts: typeof Real.getFixedCosts = Effect.sync(() =>
  fakeSettingsRow()
)

export const saveFixedCosts: typeof Real.saveFixedCosts = (fixedCosts) =>
  Effect.sync(() => {
    row = { ...fixedCosts }
  })
