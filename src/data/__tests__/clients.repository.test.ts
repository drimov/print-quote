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
    reset: () => db.execute(sql`truncate table clients restart identity`)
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
        { id: first, ...company },
        { id: second, ...person }
      ])
    })
  }
)
