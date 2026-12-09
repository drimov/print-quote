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
import * as Real from "@/data/settings.repository"
import * as Fake from "@/data/settings.repository.fake"

const example = {
  rentCents: 15000,
  propertyTaxCents: 3000,
  chargesCents: 2500,
  insuranceCents: 2500,
  softwareCents: 1500,
  internetPhoneCents: 2000,
  equipmentCents: 1550,
  printMinutesPerMonth: 12000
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
    reset: () => db.execute(sql`truncate table settings`)
  },
  {
    name: "fake",
    repository: Fake,
    reset: async () => Fake.resetSettingsFake()
  }
] as const

describe.each(implementations)(
  "settings repository ($name)",
  ({ repository, reset }) => {
    const run = <A>(effect: Effect.Effect<A, never, Database>) =>
      Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

    beforeEach(reset)

    it("has no fixed costs before the first save", async () => {
      expect(await run(repository.getFixedCosts)).toBeUndefined()
    })

    it("saves the fixed costs, then replaces them on the next save", async () => {
      await run(repository.saveFixedCosts(example))
      await run(repository.saveFixedCosts({ ...example, rentCents: 20000 }))
      expect(await run(repository.getFixedCosts)).toEqual({
        ...example,
        rentCents: 20000
      })
    })
  }
)
