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
// The moment a replacement is recorded, from the application's clock.
const replacedAt = new Date("2026-12-09T10:00:00Z")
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
        { ...voron, archivedAt: null },
        { ...prusa, archivedAt: null }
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
        { printerId: printer?.id, ...nozzle, addedAt: null },
        { printerId: printer?.id, ...bed, addedAt: null }
      ])
    })

    it("adds a wear part to a printer, after the others, at the moment given", async () => {
      await run(repository.addPrinter(voron, [nozzle]))
      await run(repository.addPrinter(prusa, []))
      const printerId = (await run(repository.listPrinters))[1]!.id
      const addedAt = new Date("2026-12-10T10:00:00Z")

      await run(repository.addWearPart({ printerId, ...bed }, addedAt))

      const parts = await run(repository.listWearParts)
      expect(parts.map(({ id: _id, ...part }) => part)).toEqual([
        {
          printerId: (await run(repository.listPrinters))[0]!.id,
          ...nozzle,
          addedAt: null
        },
        { printerId, ...bed, addedAt }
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

    it("notes a replacement with the part's hours done, and restarts its counter from 0 h", async () => {
      await run(repository.addPrinter(voron, [nozzle, bed]))
      const [first, second] = await run(repository.listWearParts)

      await run(
        repository.replaceWearPart(
          first!.id,
          { replacedOn: "2026-12-09", priceCents: 1200 },
          replacedAt
        )
      )

      const replacements = await run(repository.listWearPartReplacements)
      expect(
        replacements.map(({ id: _id, ...replacement }) => replacement)
      ).toEqual([
        {
          wearPartId: first!.id,
          replacedOn: "2026-12-09",
          priceCents: 1200,
          usedMinutes: nozzle.usedMinutes,
          // The moment it was recorded (story 32).
          recordedAt: replacedAt
        }
      ])
      expect(await run(repository.listWearParts)).toEqual([
        { ...first, usedMinutes: 0 },
        second
      ])
    })

    it("lists the replacements in the order they were noted, each with the counter of its time", async () => {
      await run(repository.addPrinter(voron, [nozzle]))
      const [part] = await run(repository.listWearParts)
      await run(
        repository.replaceWearPart(
          part!.id,
          { replacedOn: "2026-12-09", priceCents: 1200 },
          replacedAt
        )
      )
      await run(
        repository.updateWearPart(part!.id, {
          ...nozzle,
          usedMinutes: 300 * 60
        })
      )

      await run(
        repository.replaceWearPart(
          part!.id,
          { replacedOn: "2026-12-01", priceCents: 1400 },
          replacedAt
        )
      )

      const replacements = await run(repository.listWearPartReplacements)
      expect(
        replacements.map(({ replacedOn, priceCents, usedMinutes }) => [
          replacedOn,
          priceCents,
          usedMinutes
        ])
      ).toEqual([
        ["2026-12-09", 1200, nozzle.usedMinutes],
        ["2026-12-01", 1400, 300 * 60]
      ])
      expect(new Set(replacements.map(({ id }) => id)).size).toBe(2)
    })

    it("removes the replacements of a deleted part only", async () => {
      await run(repository.addPrinter(voron, [nozzle, bed]))
      const [first, second] = await run(repository.listWearParts)
      const fields = { replacedOn: "2026-12-09", priceCents: 1200 }
      await run(repository.replaceWearPart(first!.id, fields, replacedAt))
      await run(repository.replaceWearPart(second!.id, fields, replacedAt))

      await run(repository.deleteWearPart(first!.id))

      expect(
        (await run(repository.listWearPartReplacements)).map(
          ({ wearPartId }) => wearPartId
        )
      ).toEqual([second!.id])
    })

    it("updates the values of one printer only, active", async () => {
      await run(repository.addPrinter(voron, []))
      await run(repository.addPrinter(prusa, []))
      const [first, second] = await run(repository.listPrinters)
      const edited = {
        ...voron,
        model: "Voron 2.4 R2",
        purchasePriceCents: 205000
      }

      await run(repository.updatePrinter(first!.id, edited))

      expect(await run(repository.listPrinters)).toEqual([
        { ...first, ...edited },
        second
      ])
    })

    it("has no archived printer before the first one is archived", async () => {
      await run(repository.addPrinter(voron, []))

      expect(await run(repository.listArchivedPrinters)).toEqual([])
    })

    it("moves an archived printer from the list to the archives, with its wear parts kept", async () => {
      await run(repository.addPrinter(voron, [nozzle]))
      await run(repository.addPrinter(prusa, []))
      const [first, second] = await run(repository.listPrinters)
      const at = new Date("2026-09-03T08:00:00Z")

      await run(repository.archivePrinter(first!.id, at))

      expect(await run(repository.listPrinters)).toEqual([second])
      expect(await run(repository.listArchivedPrinters)).toEqual([
        { ...first, archivedAt: at }
      ])
      expect(await run(repository.listWearParts)).toHaveLength(1)
    })

    it("lists the archived printers, the latest archived first", async () => {
      await run(repository.addPrinter(voron, []))
      await run(repository.addPrinter(prusa, []))
      const [first, second] = await run(repository.listPrinters)

      await run(
        repository.archivePrinter(second!.id, new Date("2026-09-01T08:00:00Z"))
      )
      await run(
        repository.archivePrinter(first!.id, new Date("2026-09-03T08:00:00Z"))
      )

      expect(
        (await run(repository.listArchivedPrinters)).map(({ model }) => model)
      ).toEqual([voron.model, prusa.model])
    })

    it("brings a restored printer back to the list", async () => {
      await run(repository.addPrinter(voron, []))
      const [printer] = await run(repository.listPrinters)
      await run(
        repository.archivePrinter(printer!.id, new Date("2026-09-03T08:00:00Z"))
      )

      await run(repository.restorePrinter(printer!.id))

      expect(await run(repository.listPrinters)).toEqual([printer])
      expect(await run(repository.listArchivedPrinters)).toEqual([])
    })
  }
)
