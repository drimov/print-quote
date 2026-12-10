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
  alertThresholdGrams: 150,
  densityThousandths: null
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
    reset: () =>
      db.execute(sql`truncate table weighings, spools restart identity cascade`)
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
      expect(added).toEqual({
        id: expect.any(Number),
        ...petg,
        archivedAt: null
      })
    })

    it("lists the spools in the order they were added", async () => {
      const first = await run(repository.insertSpool(petg))
      const second = await run(repository.insertSpool(pla))
      expect(second.id).toBeGreaterThan(first.id)
      expect(await run(repository.listSpools)).toEqual([first, second])
    })

    it("has no weighing before the first one is made", async () => {
      expect(await run(repository.listLastWeighings)).toEqual([])
    })

    it("returns the added weighing with its id and the time it was given", async () => {
      const spool = await run(repository.insertSpool(petg))
      const weighing = {
        spoolId: spool.id,
        weighedGrams: 620,
        emptySpoolGrams: 210
      }
      const weighedAt = new Date("2026-12-10T08:30:00Z")
      const added = await run(repository.insertWeighing(weighing, weighedAt))
      expect(added).toEqual({ id: expect.any(Number), ...weighing, weighedAt })
    })

    it("lists the last weighing of each weighed spool, by spool", async () => {
      const a = await run(repository.insertSpool(petg))
      const b = await run(repository.insertSpool(pla))
      await run(repository.insertSpool({ ...pla, colorName: "noir" }))
      await run(
        repository.insertWeighing(
          {
            spoolId: a.id,
            weighedGrams: 900,
            emptySpoolGrams: 210
          },
          new Date()
        )
      )
      const lastOfB = await run(
        repository.insertWeighing(
          {
            spoolId: b.id,
            weighedGrams: 700,
            emptySpoolGrams: 180
          },
          new Date()
        )
      )
      const lastOfA = await run(
        repository.insertWeighing(
          {
            spoolId: a.id,
            weighedGrams: 620,
            emptySpoolGrams: 200
          },
          new Date()
        )
      )
      expect(await run(repository.listLastWeighings)).toEqual([
        lastOfA,
        lastOfB
      ])
    })

    it("updates a spool's fields, its archiving time unchanged", async () => {
      const spool = await run(repository.insertSpool(petg))
      const at = new Date("2026-12-02T10:00:00Z")
      await run(repository.archiveSpool(spool.id, at))
      await run(
        repository.updateSpool(spool.id, {
          ...pla,
          netWeightGrams: 750,
          alertThresholdGrams: 100
        })
      )
      expect(await run(repository.listArchivedSpools)).toEqual([
        {
          id: spool.id,
          ...pla,
          netWeightGrams: 750,
          alertThresholdGrams: 100,
          archivedAt: at
        }
      ])
    })

    it("keeps the density of a spool created from a G-code, unchanged by an edit", async () => {
      const added = await run(
        repository.insertSpool({ ...petg, densityThousandths: 1270 })
      )
      expect(added.densityThousandths).toBe(1270)

      await run(repository.updateSpool(added.id, pla))

      expect(await run(repository.listSpools)).toEqual([
        { id: added.id, ...pla, densityThousandths: 1270, archivedAt: null }
      ])
    })

    it("takes an archived spool out of the stock and into the archives", async () => {
      const kept = await run(repository.insertSpool(petg))
      const archived = await run(repository.insertSpool(pla))
      const at = new Date("2026-12-02T10:00:00Z")
      await run(repository.archiveSpool(archived.id, at))
      expect(await run(repository.listSpools)).toEqual([kept])
      expect(await run(repository.listArchivedSpools)).toEqual([
        { ...archived, archivedAt: at }
      ])
    })

    it("lists the archived spools, the latest archived first", async () => {
      const first = await run(repository.insertSpool(petg))
      const second = await run(repository.insertSpool(pla))
      await run(
        repository.archiveSpool(second.id, new Date("2026-11-03T10:00:00Z"))
      )
      await run(
        repository.archiveSpool(first.id, new Date("2026-12-02T10:00:00Z"))
      )
      expect(
        (await run(repository.listArchivedSpools)).map((spool) => spool.id)
      ).toEqual([first.id, second.id])
    })

    it("brings a restored spool back to the stock", async () => {
      const spool = await run(repository.insertSpool(petg))
      await run(
        repository.archiveSpool(spool.id, new Date("2026-12-02T10:00:00Z"))
      )
      await run(repository.restoreSpool(spool.id))
      expect(await run(repository.listArchivedSpools)).toEqual([])
      expect(await run(repository.listSpools)).toEqual([spool])
    })
  }
)
