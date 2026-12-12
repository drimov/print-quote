import { and, asc, eq, gt, gte, inArray, lt, sql } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { prints, wearPartReplacements, wearParts } from "@/data/schema"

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
    const firstDay = sql`${`${month}-01`}::date`
    return yield* Effect.promise(() =>
      db
        .select()
        .from(prints)
        // From its first day to the first day of the next one, excluded: a
        // range the index on the day can serve.
        .where(
          and(
            gte(prints.printedOn, firstDay),
            lt(prints.printedOn, sql`(${firstDay} + interval '1 month')::date`)
          )
        )
        .orderBy(asc(prints.printedOn), asc(prints.id))
    )
  })

// Deletes a print recorded by mistake and takes its minutes back off the wear
// parts of the printer it ran on, in one transaction, never below 0: off the
// counter addPrint added them to. A part replaced after the print was
// recorded had them counted on the part it replaced: they come off the
// counter its first such replacement kept, and its current counter stays. A
// part added after the print never had them. Gives back the deleted print;
// nothing for a print that no longer exists.
export const deletePrint = (
  id: number,
  printerId: number
): Effect.Effect<Print | undefined, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.transaction(async (tx) => {
        const [deleted] = await tx
          .delete(prints)
          .where(eq(prints.id, id))
          .returning()
        if (!deleted) return undefined
        const parts = await tx
          .select({ id: wearParts.id, addedAt: wearParts.addedAt })
          .from(wearParts)
          .where(eq(wearParts.printerId, printerId))
        for (const part of parts) {
          // Added after the print: it never counted its minutes.
          if (part.addedAt && part.addedAt > deleted.recordedAt) continue
          const [replacement] = await tx
            .select({ id: wearPartReplacements.id })
            .from(wearPartReplacements)
            .where(
              and(
                eq(wearPartReplacements.wearPartId, part.id),
                gt(wearPartReplacements.recordedAt, deleted.recordedAt)
              )
            )
            .orderBy(
              asc(wearPartReplacements.recordedAt),
              asc(wearPartReplacements.id)
            )
            .limit(1)
          if (replacement)
            await tx
              .update(wearPartReplacements)
              .set({
                usedMinutes: sql`greatest(${wearPartReplacements.usedMinutes} - ${deleted.minutes}, 0)`
              })
              .where(eq(wearPartReplacements.id, replacement.id))
          else
            await tx
              .update(wearParts)
              .set({
                usedMinutes: sql`greatest(${wearParts.usedMinutes} - ${deleted.minutes}, 0)`
              })
              .where(eq(wearParts.id, part.id))
        }
        return deleted
      })
    )
  })
