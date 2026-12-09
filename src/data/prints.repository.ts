import { asc, eq, inArray, sql } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { prints, wearParts } from "@/data/schema"

export type Print = typeof prints.$inferSelect
// A print to record: every column but its id.
export type NewPrint = Omit<Print, "id">

// Records a print and moves on the wear parts of the printer it ran on, in
// one transaction: each part's counter grows by the print's minutes.
export const addPrint = (
  print: NewPrint,
  printerId: number
): Effect.Effect<Print, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.transaction(async (tx) => {
        const [added] = await tx.insert(prints).values(print).returning()
        if (!added) throw new Error("The print was not added")
        await tx
          .update(wearParts)
          .set({
            usedMinutes: sql`${wearParts.usedMinutes} + ${print.minutes}`
          })
          .where(eq(wearParts.printerId, printerId))
        return added
      })
    )
  })

// The prints of these lines, by day, then in the order they were recorded.
export const listLinePrints = (
  lineIds: readonly number[]
): Effect.Effect<Print[], never, Database> =>
  Effect.gen(function* () {
    if (lineIds.length === 0) return []
    const db = yield* Database
    return yield* Effect.promise(() =>
      db
        .select()
        .from(prints)
        .where(inArray(prints.quoteLineId, [...lineIds]))
        .orderBy(asc(prints.printedOn), asc(prints.id))
    )
  })

// The prints of a month ("2026-12"), by day, then in the order they were
// recorded.
export const listMonthPrints = (
  month: string
): Effect.Effect<Print[], never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db
        .select()
        .from(prints)
        .where(sql`to_char(${prints.printedOn}, 'YYYY-MM') = ${month}`)
        .orderBy(asc(prints.printedOn), asc(prints.id))
    )
  })
