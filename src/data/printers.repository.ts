import { asc } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { printers } from "@/data/schema"

export type Printer = typeof printers.$inferSelect
export type NewPrinter = Omit<Printer, "id">

// The printers in the order they were added.
export const listPrinters: Effect.Effect<Printer[], never, Database> =
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.select().from(printers).orderBy(asc(printers.id))
    )
  })

export const addPrinter = (
  printer: NewPrinter
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() => db.insert(printers).values(printer))
  })
