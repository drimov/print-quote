import { asc } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { spools } from "@/data/schema"

export type Spool = typeof spools.$inferSelect
export type NewSpool = Omit<Spool, "id">

// Every spool, in the order they were added.
export const listSpools: Effect.Effect<Spool[], never, Database> = Effect.gen(
  function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.select().from(spools).orderBy(asc(spools.id))
    )
  }
)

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
