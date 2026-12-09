import { asc, eq } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { printers, wearParts } from "@/data/schema"

export type Printer = typeof printers.$inferSelect
export type NewPrinter = Omit<Printer, "id">

export type WearPart = typeof wearParts.$inferSelect
export type NewWearPart = Omit<WearPart, "id">
// A wear part's own values, without the printer it belongs to.
export type WearPartFields = Omit<NewWearPart, "printerId">

// The printers in the order they were added.
export const listPrinters: Effect.Effect<Printer[], never, Database> =
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.select().from(printers).orderBy(asc(printers.id))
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

export const addWearPart = (
  part: NewWearPart
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() => db.insert(wearParts).values(part))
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
