import { asc, desc, eq, isNotNull, isNull } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { prints, spools, weighings } from "@/data/schema"

export type Spool = typeof spools.$inferSelect
// What the spool form enters, and the density of the G-code it was created
// from: every field but the archiving time.
export type NewSpool = Omit<Spool, "id" | "archivedAt">
export type ArchivedSpool = Spool & { archivedAt: Date }
export type Weighing = typeof weighings.$inferSelect
export type NewWeighing = Omit<Weighing, "id" | "weighedAt">

// The spools in stock, in the order they were added.
export const listSpools: Effect.Effect<Spool[], never, Database> = Effect.gen(
  function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db
        .select()
        .from(spools)
        .where(isNull(spools.archivedAt))
        .orderBy(asc(spools.id))
    )
  }
)

// The archived spools, the latest archived first.
export const listArchivedSpools: Effect.Effect<
  ArchivedSpool[],
  never,
  Database
> = Effect.gen(function* () {
  const db = yield* Database
  const rows = yield* Effect.promise(() =>
    db
      .select()
      .from(spools)
      .where(isNotNull(spools.archivedAt))
      .orderBy(desc(spools.archivedAt), desc(spools.id))
  )
  return rows.flatMap((row) =>
    row.archivedAt ? [{ ...row, archivedAt: row.archivedAt }] : []
  )
})

export const insertSpool = (
  spool: NewSpool
): Effect.Effect<Spool, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db.insert(spools).values(spool).returning()
    )
    const added = rows[0]
    if (!added) return yield* Effect.die("The new spool was not returned")
    return added
  })

// Replaces a spool's fields; its archiving time and weighings do not change.
export const updateSpool = (
  id: number,
  fields: NewSpool
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db
        .update(spools)
        .set({
          material: fields.material,
          brand: fields.brand,
          colorName: fields.colorName,
          color: fields.color,
          netWeightGrams: fields.netWeightGrams,
          purchasePriceCents: fields.purchasePriceCents,
          alertThresholdGrams: fields.alertThresholdGrams
        })
        .where(eq(spools.id, id))
    )
  })

// Archives a spool at this time: it leaves the stock, its row stays.
export const archiveSpool = (
  id: number,
  at: Date
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(spools).set({ archivedAt: at }).where(eq(spools.id, id))
    )
  })

// Brings an archived spool back to the stock.
export const restoreSpool = (
  id: number
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(spools).set({ archivedAt: null }).where(eq(spools.id, id))
    )
  })

// Records a weighing at this moment, from the application's clock as a
// print's: the two are compared to know which prints came after it.
export const insertWeighing = (
  weighing: NewWeighing,
  weighedAt: Date
): Effect.Effect<Weighing, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db
        .insert(weighings)
        .values({ ...weighing, weighedAt })
        .returning()
    )
    const added = rows[0]
    if (!added) return yield* Effect.die("The new weighing was not returned")
    return added
  })

// The last weighing of each weighed spool, by spool.
export const listLastWeighings: Effect.Effect<Weighing[], never, Database> =
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db
        .selectDistinctOn([weighings.spoolId])
        .from(weighings)
        .orderBy(asc(weighings.spoolId), desc(weighings.id))
    )
  })

// The spool, weight and moment of each print, deducted from its spool.
export type PrintedWeight = { spoolId: number; grams: number; recordedAt: Date }

export const listPrintedWeights: Effect.Effect<
  PrintedWeight[],
  never,
  Database
> = Effect.gen(function* () {
  const db = yield* Database
  return yield* Effect.promise(() =>
    db
      .select({
        spoolId: prints.spoolId,
        grams: prints.grams,
        recordedAt: prints.recordedAt
      })
      .from(prints)
      .orderBy(asc(prints.id))
  )
})
