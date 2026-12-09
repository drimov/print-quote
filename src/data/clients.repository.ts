import { asc, desc, eq, isNotNull, isNull } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { clients } from "@/data/schema"

export type Client = typeof clients.$inferSelect
// An optional field left out is stored as null.
export type NewClient = Omit<typeof clients.$inferInsert, "id">
// What the client form edits: every field but the archiving time.
export type ClientFields = Omit<NewClient, "archivedAt">

// The active clients, in the order they were added.
export const listClients: Effect.Effect<Client[], never, Database> = Effect.gen(
  function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db
        .select()
        .from(clients)
        .where(isNull(clients.archivedAt))
        .orderBy(asc(clients.id))
    )
  }
)

export type ArchivedClient = Client & { archivedAt: Date }

// The archived clients, the latest archived first.
export const listArchivedClients: Effect.Effect<
  ArchivedClient[],
  never,
  Database
> = Effect.gen(function* () {
  const db = yield* Database
  const rows = yield* Effect.promise(() =>
    db
      .select()
      .from(clients)
      .where(isNotNull(clients.archivedAt))
      .orderBy(desc(clients.archivedAt), desc(clients.id))
  )
  return rows.flatMap((row) =>
    row.archivedAt ? [{ ...row, archivedAt: row.archivedAt }] : []
  )
})

// A client, active or archived; undefined when there is none with this id.
export const getClient = (
  id: number
): Effect.Effect<Client | undefined, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db.select().from(clients).where(eq(clients.id, id))
    )
    return rows[0]
  })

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

// Replaces a client's fields; its archiving time does not change.
export const updateClient = (
  id: number,
  fields: ClientFields
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db
        .update(clients)
        .set({
          company: fields.company ?? null,
          contactLastName: fields.contactLastName ?? null,
          contactFirstName: fields.contactFirstName ?? null,
          email: fields.email,
          address: fields.address ?? null
        })
        .where(eq(clients.id, id))
    )
  })

// Archives a client at this time; its row stays.
export const archiveClient = (
  id: number,
  at: Date
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(clients).set({ archivedAt: at }).where(eq(clients.id, id))
    )
  })

// Brings an archived client back to the list.
export const restoreClient = (
  id: number
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(clients).set({ archivedAt: null }).where(eq(clients.id, id))
    )
  })
