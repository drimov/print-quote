import { sql } from "drizzle-orm"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Effect, Layer } from "effect"
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it
} from "vite-plus/test"

import * as Real from "@/data/clients.repository"
import * as Fake from "@/data/clients.repository.fake"
import { Database, openDatabase, type Db } from "@/data/database"

const company = {
  company: "Boutique Tactical Lyon",
  contactLastName: "Benali",
  contactFirstName: "Karim",
  email: "commandes@tactical-lyon.fr",
  address: "14 rue Paul-Bert, 69003 Lyon"
}

const person = {
  company: null,
  contactLastName: "Rey",
  contactFirstName: null,
  email: "thomas.rey@exemple.fr",
  address: null
}

const october15 = new Date("2026-10-15T08:00:00.000Z")
const october16 = new Date("2026-10-16T08:00:00.000Z")

// The test database (TEST_DATABASE_URL), migrated once and emptied before each test.
let db: Db
beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  db = openDatabase(url)
  await migrate(db, { migrationsFolder: "drizzle" })
})
afterAll(() => db.$client.end())

const implementations = [
  {
    name: "real",
    repository: Real,
    reset: () =>
      db.execute(sql`truncate table clients restart identity cascade`)
  },
  {
    name: "fake",
    repository: Fake,
    reset: async () => Fake.resetClientsFake()
  }
] as const

describe.each(implementations)(
  "clients repository ($name)",
  ({ repository, reset }) => {
    const run = <A>(effect: Effect.Effect<A, never, Database>) =>
      Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

    beforeEach(reset)

    it("has no client before the first one is added", async () => {
      expect(await run(repository.listClients)).toEqual([])
    })

    it("adds clients and lists them in the order they were added", async () => {
      const first = await run(repository.addClient(company))
      const second = await run(repository.addClient(person))

      expect(second).toBeGreaterThan(first)
      expect(await run(repository.listClients)).toEqual([
        { id: first, ...company, archivedAt: null },
        { id: second, ...person, archivedAt: null }
      ])
    })

    it("reads a client by its id, and nothing for an unknown id", async () => {
      const id = await run(repository.addClient(company))

      expect(await run(repository.getClient(id))).toEqual({
        id,
        ...company,
        archivedAt: null
      })
      expect(await run(repository.getClient(id + 1))).toBeUndefined()
    })

    it("updates a client's fields", async () => {
      const id = await run(repository.addClient(company))
      const other = await run(repository.addClient(person))

      await run(
        repository.updateClient(id, {
          ...company,
          contactFirstName: null,
          email: "karim@tactical-lyon.fr"
        })
      )

      expect(await run(repository.getClient(id))).toEqual({
        id,
        ...company,
        contactFirstName: null,
        email: "karim@tactical-lyon.fr",
        archivedAt: null
      })
      expect(await run(repository.getClient(other))).toEqual({
        id: other,
        ...person,
        archivedAt: null
      })
    })

    it("archives a client: out of the list, in the archives, still readable", async () => {
      const kept = await run(repository.addClient(company))
      const first = await run(repository.addClient(person))
      const second = await run(
        repository.addClient({ ...person, email: "rey@exemple.fr" })
      )

      await run(repository.archiveClient(first, october15))
      await run(repository.archiveClient(second, october16))

      expect(
        (await run(repository.listClients)).map((client) => client.id)
      ).toEqual([kept])
      expect(await run(repository.listArchivedClients)).toEqual([
        {
          id: second,
          ...person,
          email: "rey@exemple.fr",
          archivedAt: october16
        },
        { id: first, ...person, archivedAt: october15 }
      ])
      expect(await run(repository.getClient(first))).toEqual({
        id: first,
        ...person,
        archivedAt: october15
      })
    })

    it("restores an archived client to the list", async () => {
      const id = await run(repository.addClient(company))
      await run(repository.archiveClient(id, october15))

      await run(repository.restoreClient(id))

      expect(await run(repository.listClients)).toEqual([
        { id, ...company, archivedAt: null }
      ])
      expect(await run(repository.listArchivedClients)).toEqual([])
    })
  }
)
