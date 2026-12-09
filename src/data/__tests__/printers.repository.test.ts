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
import * as Real from "@/data/printers.repository"
import * as Fake from "@/data/printers.repository.fake"

const voron = {
  model: "Voron 2.4 350",
  purchasePriceCents: 165000,
  upgradesCents: 25000,
  resaleValueCents: 40000,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 180,
  preheatMinutes: 10
}
const prusa = {
  model: "Prusa MK4S",
  purchasePriceCents: 110000,
  upgradesCents: 0,
  resaleValueCents: 30000,
  lifetimeMinutes: 6000 * 60,
  powerWatts: 120,
  preheatMinutes: 5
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
    reset: () => db.execute(sql`truncate table printers restart identity`)
  },
  {
    name: "fake",
    repository: Fake,
    reset: async () => Fake.resetPrintersFake()
  }
] as const

describe.each(implementations)(
  "printers repository ($name)",
  ({ repository, reset }) => {
    const run = <A>(effect: Effect.Effect<A, never, Database>) =>
      Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

    beforeEach(reset)

    it("has no printer before the first one is added", async () => {
      expect(await run(repository.listPrinters)).toEqual([])
    })

    it("lists the added printers in the order they were added", async () => {
      await run(repository.addPrinter(voron))
      await run(repository.addPrinter(prusa))

      const listed = await run(repository.listPrinters)
      expect(listed.map(({ id: _id, ...printer }) => printer)).toEqual([
        voron,
        prusa
      ])
      expect(new Set(listed.map((printer) => printer.id)).size).toBe(2)
    })
  }
)
