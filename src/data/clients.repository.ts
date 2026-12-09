import { asc } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { clients } from "@/data/schema"

export type Client = typeof clients.$inferSelect
// An optional field left out is stored as null.
export type NewClient = Omit<typeof clients.$inferInsert, "id">

// Every client, in the order they were added.
export const listClients: Effect.Effect<Client[], never, Database> = Effect.gen(
  function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.select().from(clients).orderBy(asc(clients.id))
    )
  }
)

// Adds a client and returns its id.
export const addClient = (
  client: NewClient
): Effect.Effect<number, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db.insert(clients).values(client).returning({ id: clients.id })
    )
    const row = rows[0]
    if (!row) return yield* Effect.die("The new client has no id")
    return row.id
  })
