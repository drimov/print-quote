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
const nozzle = {
  name: "Buse",
  priceCents: 1200,
  lifetimeMinutes: 480 * 60,
  usedMinutes: 455 * 60
}
const bed = {
  name: "Plateau PEI",
  priceCents: 4500,
  lifetimeMinutes: 1500 * 60,
  usedMinutes: 0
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
      db.execute(sql`truncate table printers restart identity cascade`)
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
      await run(repository.addPrinter(voron, []))
      await run(repository.addPrinter(prusa, []))

      const listed = await run(repository.listPrinters)
      expect(listed.map(({ id: _id, ...printer }) => printer)).toEqual([
        voron,
        prusa
      ])
      expect(new Set(listed.map((printer) => printer.id)).size).toBe(2)
    })

    it("has no wear part before the first one is added", async () => {
      expect(await run(repository.listWearParts)).toEqual([])
    })

    it("adds a printer with its wear parts", async () => {
      await run(repository.addPrinter(voron, [nozzle, bed]))

      const [printer] = await run(repository.listPrinters)
      const parts = await run(repository.listWearParts)
      expect(parts.map(({ id: _id, ...part }) => part)).toEqual([
        { printerId: printer?.id, ...nozzle },
        { printerId: printer?.id, ...bed }
      ])
    })

    it("adds a wear part to a printer, after the others", async () => {
      await run(repository.addPrinter(voron, [nozzle]))
      await run(repository.addPrinter(prusa, []))
      const printerId = (await run(repository.listPrinters))[1]!.id

      await run(repository.addWearPart({ printerId, ...bed }))

      const parts = await run(repository.listWearParts)
      expect(parts.map(({ id: _id, ...part }) => part)).toEqual([
        { printerId: (await run(repository.listPrinters))[0]!.id, ...nozzle },
        { printerId, ...bed }
      ])
    })

    it("updates the values of one wear part only", async () => {
      await run(repository.addPrinter(voron, [nozzle, bed]))
      const [first, second] = await run(repository.listWearParts)
      const edited = {
        name: "Buse acier trempé",
        priceCents: 2500,
        lifetimeMinutes: 2000 * 60,
        usedMinutes: 444 * 60
      }

      await run(repository.updateWearPart(first!.id, edited))

      expect(await run(repository.listWearParts)).toEqual([
        { ...first, ...edited },
        second
      ])
    })

    it("deletes one wear part only", async () => {
      await run(repository.addPrinter(voron, [nozzle, bed]))
      const [first, second] = await run(repository.listWearParts)

      await run(repository.deleteWearPart(first!.id))

      expect(await run(repository.listWearParts)).toEqual([second])
    })
  }
)
