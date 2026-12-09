import { Effect } from "effect"

// A fake reads or writes the fake of the table it shares, as the database
// does; both stay in tests.
// oxlint-disable-next-line no-restricted-imports -- fake to fake, tests only
import {
  addFakeWearMinutes,
  takeFakeWearMinutes
} from "@/data/printers.repository.fake"
import type * as Real from "@/data/prints.repository"

// In-memory prints table, for the tests only. Ids follow the largest one. A
// print moves on the wear parts of the printers fake.
let rows: Real.Print[] = []

export function resetPrintsFake(initial: Real.Print[] = []) {
  rows = initial.map((print) => ({ ...print }))
}

export function fakePrintRows() {
  return rows.map((print) => ({ ...print }))
}

const byDayThenId = (a: Real.Print, b: Real.Print) =>
  a.printedOn.localeCompare(b.printedOn) || a.id - b.id

export const addPrint: typeof Real.addPrint = (print, printerId) =>
  Effect.sync(() => {
    const id = Math.max(0, ...rows.map((row) => row.id)) + 1
    const added = { id, ...print }
    rows.push(added)
    addFakeWearMinutes(printerId, print.minutes)
    return { ...added }
  })

export const listLinePrints: typeof Real.listLinePrints = (lineIds) =>
  Effect.sync(() =>
    fakePrintRows()
      .filter((print) => lineIds.includes(print.quoteLineId))
      .sort(byDayThenId)
  )

export const listMonthPrints: typeof Real.listMonthPrints = (month) =>
  Effect.sync(() =>
    fakePrintRows()
      .filter((print) => print.printedOn.slice(0, 7) === month)
      .sort(byDayThenId)
  )

// A deleted print takes its minutes back off the wear parts of the printers
// fake.
export const deletePrint: typeof Real.deletePrint = (id, printerId) =>
  Effect.sync(() => {
    const deleted = rows.find((row) => row.id === id)
    if (!deleted) return undefined
    rows = rows.filter((row) => row.id !== id)
    takeFakeWearMinutes(printerId, deleted.minutes, deleted.recordedAt)
    return { ...deleted }
  })
