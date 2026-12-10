import { asc, desc, eq, isNotNull, isNull } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { printers, wearPartReplacements, wearParts } from "@/data/schema"

export type Printer = typeof printers.$inferSelect
// A printer's own values: every field but its id and archiving time.
export type NewPrinter = Omit<Printer, "id" | "archivedAt">
export type ArchivedPrinter = Printer & { archivedAt: Date }

export type WearPart = typeof wearParts.$inferSelect
export type NewWearPart = Omit<WearPart, "id" | "addedAt">
// A wear part's own values, without the printer it belongs to.
export type WearPartFields = Omit<NewWearPart, "printerId">

export type WearPartReplacement = typeof wearPartReplacements.$inferSelect
// A replacement to add: its moment defaults to now.
export type NewWearPartReplacement = Omit<
  typeof wearPartReplacements.$inferInsert,
  "id"
>
// What the printer notes: the day and the price paid.
export type ReplacementFields = Pick<
  WearPartReplacement,
  "replacedOn" | "priceCents"
>

// The active printers, in the order they were added.
export const listPrinters: Effect.Effect<Printer[], never, Database> =
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db
        .select()
        .from(printers)
        .where(isNull(printers.archivedAt))
        .orderBy(asc(printers.id))
    )
  })

// The archived printers, the latest archived first.
export const listArchivedPrinters: Effect.Effect<
  ArchivedPrinter[],
  never,
  Database
> = Effect.gen(function* () {
  const db = yield* Database
  const rows = yield* Effect.promise(() =>
    db
      .select()
      .from(printers)
      .where(isNotNull(printers.archivedAt))
      .orderBy(desc(printers.archivedAt), desc(printers.id))
  )
  return rows.flatMap((row) =>
    row.archivedAt ? [{ ...row, archivedAt: row.archivedAt }] : []
  )
})

// Replaces a printer's values; its archiving time does not change.
export const updatePrinter = (
  id: number,
  fields: NewPrinter
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db
        .update(printers)
        .set({
          model: fields.model,
          purchasePriceCents: fields.purchasePriceCents,
          upgradesCents: fields.upgradesCents,
          resaleValueCents: fields.resaleValueCents,
          lifetimeMinutes: fields.lifetimeMinutes,
          powerWatts: fields.powerWatts,
          preheatMinutes: fields.preheatMinutes
        })
        .where(eq(printers.id, id))
    )
  })

// Archives a printer at this time; its row and its wear parts stay.
export const archivePrinter = (
  id: number,
  at: Date
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(printers).set({ archivedAt: at }).where(eq(printers.id, id))
    )
  })

// Brings an archived printer back to the list.
export const restorePrinter = (
  id: number
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(printers).set({ archivedAt: null }).where(eq(printers.id, id))
    )
  })

// A new printer with its wear parts, in one transaction.
export const addPrinter = (
  printer: NewPrinter,
  parts: readonly WearPartFields[]
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.transaction(async (tx) => {
        const [added] = await tx
          .insert(printers)
          .values(printer)
          .returning({ id: printers.id })
        if (added && parts.length > 0)
          await tx
            .insert(wearParts)
            .values(parts.map((part) => ({ ...part, printerId: added.id })))
      })
    )
  })

// The wear parts of every printer, in the order they were added.
export const listWearParts: Effect.Effect<WearPart[], never, Database> =
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.select().from(wearParts).orderBy(asc(wearParts.id))
    )
  })

// Adds a wear part to a printer in service at this moment.
export const addWearPart = (
  part: NewWearPart,
  addedAt: Date
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.insert(wearParts).values({ ...part, addedAt })
    )
  })

export const updateWearPart = (
  id: number,
  fields: WearPartFields
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(wearParts).set(fields).where(eq(wearParts.id, id))
    )
  })

export const deleteWearPart = (
  id: number
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.delete(wearParts).where(eq(wearParts.id, id))
    )
  })

// Notes a replacement of a wear part at this moment, in one transaction: the
// replacement keeps the part's counter at this time, then the counter restarts
// from 0. The moment comes from the application's clock, as a print's
// (story 32). Nothing happens for a part that no longer exists.
export const replaceWearPart = (
  wearPartId: number,
  fields: ReplacementFields,
  recordedAt: Date
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.transaction(async (tx) => {
        const [part] = await tx
          .select({ usedMinutes: wearParts.usedMinutes })
          .from(wearParts)
          .where(eq(wearParts.id, wearPartId))
          .for("update")
        if (!part) return
        await tx.insert(wearPartReplacements).values({
          wearPartId,
          replacedOn: fields.replacedOn,
          priceCents: fields.priceCents,
          usedMinutes: part.usedMinutes,
          recordedAt
        })
        await tx
          .update(wearParts)
          .set({ usedMinutes: 0 })
          .where(eq(wearParts.id, wearPartId))
      })
    )
  })

// The replacements of every wear part, in the order they were noted.
export const listWearPartReplacements: Effect.Effect<
  WearPartReplacement[],
  never,
  Database
> = Effect.gen(function* () {
  const db = yield* Database
  return yield* Effect.promise(() =>
    db.select().from(wearPartReplacements).orderBy(asc(wearPartReplacements.id))
  )
})
