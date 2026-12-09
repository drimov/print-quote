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

import { Database, openDatabase, type Db } from "@/data/database"
import * as Real from "@/data/spool.repository"
import * as Fake from "@/data/spool.repository.fake"

const petg = {
  material: "PETG",
  brand: "Prusament",
  colorName: "orange",
  color: "#ff7a1a",
  netWeightGrams: 1000,
  purchasePriceCents: 2999,
  alertThresholdGrams: 150
}
const pla = {
  ...petg,
  material: "PLA",
  brand: "Sunlu",
  colorName: "blanc",
  color: "#f4f4f0",
  purchasePriceCents: 1699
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
    reset: () => db.execute(sql`truncate table spools restart identity`)
  },
  {
    name: "fake",
    repository: Fake,
    reset: async () => Fake.resetSpoolsFake()
  }
] as const

describe.each(implementations)(
  "spool repository ($name)",
  ({ repository, reset }) => {
    const run = <A>(effect: Effect.Effect<A, never, Database>) =>
      Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

    beforeEach(reset)

    it("has no spool before the first one is added", async () => {
      expect(await run(repository.listSpools)).toEqual([])
    })

    it("returns the added spool with its id", async () => {
      const added = await run(repository.insertSpool(petg))
      expect(added).toEqual({ id: expect.any(Number), ...petg })
    })

    it("lists the spools in the order they were added", async () => {
      const first = await run(repository.insertSpool(petg))
      const second = await run(repository.insertSpool(pla))
      expect(second.id).toBeGreaterThan(first.id)
      expect(await run(repository.listSpools)).toEqual([first, second])
    })
  }
)
