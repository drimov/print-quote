import { eq, sql } from "drizzle-orm"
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
import * as PrintersReal from "@/data/printers.repository"
import * as PrintersFake from "@/data/printers.repository.fake"
import * as Real from "@/data/prints.repository"
import * as Fake from "@/data/prints.repository.fake"
import {
  clients,
  printers,
  quoteLines,
  quotes,
  slicedFiles,
  spools,
  wearParts
} from "@/data/schema"
import * as SpoolReal from "@/data/spool.repository"
import * as SpoolFake from "@/data/spool.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"

const voron = {
  model: "Voron 2.4 350",
  purchasePriceCents: 165000,
  upgradesCents: 0,
  resaleValueCents: 0,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 180,
  preheatMinutes: 0
}
const prusa = { ...voron, model: "Prusa MK4S" }
const nozzle = {
  name: "Buse",
  priceCents: 1200,
  lifetimeMinutes: 480 * 60,
  usedMinutes: 100 * 60
}
const bed = {
  name: "Plateau PEI",
  priceCents: 4500,
  lifetimeMinutes: 1500 * 60,
  usedMinutes: 0
}

// The test database (TEST_DATABASE_URL), migrated once. A print needs a line
// of a quote and a spool, and moves on the wear parts of a printer: two
// printers with their parts, two spools and a quote of two lines are added
// once; the prints are emptied and the parts' counters set back before each
// test.
let db: Db
let ids: {
  lines: [number, number]
  spools: [number, number]
  printers: [number, number]
}
beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  db = openDatabase(url)
  await migrate(db, { migrationsFolder: "drizzle" })
  const [client] = await db
    .insert(clients)
    .values({ company: "Garage Moreau", email: "contact@garage-moreau.fr" })
    .returning()
  const [file] = await db.insert(slicedFiles).values(sampleValues).returning()
  const addedSpools = await db
    .insert(spools)
    .values([
      {
        material: "PETG",
        brand: "Prusament",
        colorName: "orange",
        color: "#f2701d",
        purchasePriceCents: 2999
      },
      {
        material: "PLA",
        brand: "Sunlu",
        colorName: "blanc",
        color: "#f4f4f0",
        purchasePriceCents: 1699
      }
    ])
    .returning()
  const addedPrinters = await db
    .insert(printers)
    .values([voron, prusa])
    .returning()
  const [first, second] = addedPrinters
  const [petg, pla] = addedSpools
  if (!client || !file || !first || !second || !petg || !pla)
    throw new Error("The references were not added")
  await db.insert(wearParts).values([
    { ...nozzle, printerId: first.id },
    { ...bed, printerId: first.id },
    { ...nozzle, printerId: second.id }
  ])
  const [quote] = await db
    .insert(quotes)
    .values({
      issuedOn: "2026-12-09",
      dayNumber: 90,
      clientId: client.id,
      subject: "Supports de téléphone",
      status: "accepted",
      validityDays: 30,
      depositPercent: 30,
      leadTimeBusinessDays: 10
    })
    .returning()
  if (!quote) throw new Error("The quote was not added")
  const line = {
    quoteId: quote.id,
    slicedFileId: file.id,
    spoolId: petg.id,
    printerId: first.id,
    name: "phone-stand",
    quantity: 10,
    realMarginPercent: 50,
    designMinutes: 0,
    slicerMinutes: 10,
    launchMinutes: 5,
    removalMinutes: 3,
    finishingMinutes: 5,
    qualityMinutes: 2,
    otherCostsCents: 0,
    spoolName: "PETG Prusament orange",
    printerModel: "Voron 2.4 350",
    filamentHundredthsGrams: 5670,
    plates: 5,
    plateSeconds: 7512,
    filamentCents: 170,
    electricityCents: 12,
    machineWearCents: 250,
    consumablesCents: 104,
    fixedCostsCents: 1460,
    laborRateDesignCents: 3000,
    laborRateSlicerCents: 3000,
    laborRateLaunchCents: 3000,
    laborRateRemovalCents: 3000,
    laborRateFinishingCents: 3000,
    laborRateQualityCents: 6000
  }
  const lines = await db
    .insert(quoteLines)
    .values([line, { ...line, name: "cable-clip" }])
    .returning()
  const [lineA, lineB] = lines
  if (!lineA || !lineB) throw new Error("The lines were not added")
  ids = {
    lines: [lineA.id, lineB.id],
    spools: [petg.id, pla.id],
    printers: [first.id, second.id]
  }
})
afterAll(async () => {
  await db.execute(
    sql`truncate table prints, quote_lines, quotes, quote_day_counters, wear_part_replacements, wear_parts, printers, weighings, spools, sliced_files, clients restart identity cascade`
  )
  await db.$client.end()
})

const implementations = [
  {
    name: "real",
    repository: Real,
    printers: PrintersReal,
    spools: SpoolReal,
    reset: async () => {
      await db.execute(
        sql`truncate table prints, wear_part_replacements restart identity`
      )
      // A part a test added is removed: the printers keep their usual parts.
      await db.execute(
        sql`delete from wear_parts where name not in (${nozzle.name}, ${bed.name})`
      )
      await db
        .update(wearParts)
        .set({ usedMinutes: nozzle.usedMinutes })
        .where(eq(wearParts.name, nozzle.name))
      await db
        .update(wearParts)
        .set({ usedMinutes: bed.usedMinutes })
        .where(eq(wearParts.name, bed.name))
    }
  },
  {
    name: "fake",
    repository: Fake,
    printers: PrintersFake,
    spools: SpoolFake,
    reset: async () => {
      Fake.resetPrintsFake()
      // The same printers and parts, at the ids of the database.
      PrintersFake.resetPrintersFake(
        [voron, prusa],
        [
          { ...nozzle, printerId: ids.printers[0] },
          { ...bed, printerId: ids.printers[0] },
          { ...nozzle, printerId: ids.printers[1] }
        ]
      )
    }
  }
] as const

describe.each(implementations)(
  "prints repository ($name)",
  ({
    repository,
    printers: printerRepository,
    spools: spoolRepository,
    reset
  }) => {
    const run = <A>(effect: Effect.Effect<A, never, Database>) =>
      Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

    const print = (changes: Partial<Real.NewPrint> = {}): Real.NewPrint => ({
      quoteLineId: ids.lines[0],
      spoolId: ids.spools[0],
      printedOn: "2026-12-10",
      grams: 95,
      failed: false,
      minutes: 125,
      costCents: 312,
      recordedAt: new Date("2026-12-10T09:00:00Z"),
      ...changes
    })

    const usedMinutes = async (printerId: number) =>
      (await run(printerRepository.listWearParts))
        .filter((part) => part.printerId === printerId)
        .map((part) => [part.name, part.usedMinutes])

    beforeEach(reset)

    it("has no print before the first one is recorded", async () => {
      expect(await run(repository.listLinePrints(ids.lines))).toEqual([])
      expect(await run(repository.listMonthPrints("2026-12"))).toEqual([])
      expect(await run(spoolRepository.listPrintedWeights)).toEqual([])
    })

    it("gives back the recorded print with its id", async () => {
      const added = await run(repository.addPrint(print(), ids.printers[0]))

      expect(added).toEqual({ id: expect.any(Number), ...print() })
      expect(await run(repository.listLinePrints(ids.lines))).toEqual([added])
    })

    it("adds the print's minutes to every wear part of the printer, and to no other", async () => {
      await run(repository.addPrint(print(), ids.printers[0]))
      await run(
        repository.addPrint(
          print({ minutes: 30, failed: true }),
          ids.printers[0]
        )
      )

      expect(await usedMinutes(ids.printers[0])).toEqual([
        ["Buse", 100 * 60 + 155],
        ["Plateau PEI", 155]
      ])
      expect(await usedMinutes(ids.printers[1])).toEqual([["Buse", 100 * 60]])
    })

    it("lists the prints of these lines only, by day, then in the order they were recorded", async () => {
      const later = await run(
        repository.addPrint(print({ printedOn: "2026-12-12" }), ids.printers[0])
      )
      const other = await run(
        repository.addPrint(
          print({ quoteLineId: ids.lines[1], printedOn: "2026-12-11" }),
          ids.printers[0]
        )
      )
      const first = await run(repository.addPrint(print(), ids.printers[0]))
      const second = await run(
        repository.addPrint(print({ failed: true }), ids.printers[0])
      )

      expect(await run(repository.listLinePrints(ids.lines))).toEqual([
        first,
        second,
        other,
        later
      ])
      expect(await run(repository.listLinePrints([ids.lines[1]]))).toEqual([
        other
      ])
      expect(await run(repository.listLinePrints([]))).toEqual([])
    })

    it("lists the prints of a month, whatever their line", async () => {
      await run(
        repository.addPrint(print({ printedOn: "2026-11-30" }), ids.printers[0])
      )
      const first = await run(
        repository.addPrint(print({ printedOn: "2026-12-01" }), ids.printers[0])
      )
      const last = await run(
        repository.addPrint(
          print({ printedOn: "2026-12-31", quoteLineId: ids.lines[1] }),
          ids.printers[0]
        )
      )
      await run(
        repository.addPrint(print({ printedOn: "2027-01-01" }), ids.printers[0])
      )

      expect(await run(repository.listMonthPrints("2026-12"))).toEqual([
        first,
        last
      ])
    })

    it("lists the spool, weight and moment of every print", async () => {
      await run(repository.addPrint(print(), ids.printers[0]))
      await run(
        repository.addPrint(
          print({
            spoolId: ids.spools[1],
            grams: 40,
            recordedAt: new Date("2026-12-11T10:00:00Z")
          }),
          ids.printers[0]
        )
      )

      expect(await run(spoolRepository.listPrintedWeights)).toEqual([
        {
          spoolId: ids.spools[0],
          grams: 95,
          recordedAt: new Date("2026-12-10T09:00:00Z")
        },
        {
          spoolId: ids.spools[1],
          grams: 40,
          recordedAt: new Date("2026-12-11T10:00:00Z")
        }
      ])
    })

    describe("deletePrint", () => {
      const replacements = async () =>
        (await run(printerRepository.listWearPartReplacements)).map(
          (replacement) => [replacement.replacedOn, replacement.usedMinutes]
        )

      it("removes the print and gives it back", async () => {
        const kept = await run(repository.addPrint(print(), ids.printers[0]))
        const added = await run(
          repository.addPrint(print({ grams: 40 }), ids.printers[0])
        )

        expect(
          await run(repository.deletePrint(added.id, ids.printers[0]))
        ).toEqual(added)
        expect(await run(repository.listLinePrints(ids.lines))).toEqual([kept])
        expect(await run(spoolRepository.listPrintedWeights)).toEqual([
          {
            spoolId: kept.spoolId,
            grams: kept.grams,
            recordedAt: kept.recordedAt
          }
        ])
      })

      it("gives back nothing for a print that does not exist, and changes nothing", async () => {
        const added = await run(repository.addPrint(print(), ids.printers[0]))

        expect(
          await run(repository.deletePrint(added.id + 1, ids.printers[0]))
        ).toBe(undefined)
        expect(await run(repository.listLinePrints(ids.lines))).toEqual([added])
        expect(await usedMinutes(ids.printers[0])).toEqual([
          ["Buse", 100 * 60 + 125],
          ["Plateau PEI", 125]
        ])
      })

      it("takes the print's minutes off every wear part of the printer, and off no other", async () => {
        const added = await run(repository.addPrint(print(), ids.printers[0]))
        await run(repository.addPrint(print({ minutes: 30 }), ids.printers[0]))
        await run(repository.addPrint(print(), ids.printers[1]))

        await run(repository.deletePrint(added.id, ids.printers[0]))

        expect(await usedMinutes(ids.printers[0])).toEqual([
          ["Buse", 100 * 60 + 30],
          ["Plateau PEI", 30]
        ])
        expect(await usedMinutes(ids.printers[1])).toEqual([
          ["Buse", 100 * 60 + 125]
        ])
      })

      it("never takes a counter below 0", async () => {
        const added = await run(repository.addPrint(print(), ids.printers[0]))
        const [nozzlePart, bedPart] = (
          await run(printerRepository.listWearParts)
        ).filter((part) => part.printerId === ids.printers[0])
        if (!nozzlePart || !bedPart) throw new Error("No wear part")
        await run(
          printerRepository.updateWearPart(bedPart.id, {
            name: bed.name,
            priceCents: bed.priceCents,
            lifetimeMinutes: bed.lifetimeMinutes,
            usedMinutes: 60
          })
        )

        await run(repository.deletePrint(added.id, ids.printers[0]))

        expect(await usedMinutes(ids.printers[0])).toEqual([
          ["Buse", 100 * 60],
          ["Plateau PEI", 0]
        ])
      })

      it("leaves alone a wear part added after the print: it never counted its minutes", async () => {
        const added = await run(repository.addPrint(print(), ids.printers[0]))
        await run(
          printerRepository.addWearPart(
            {
              printerId: ids.printers[0],
              name: "Courroies",
              priceCents: 3000,
              lifetimeMinutes: 480 * 60,
              usedMinutes: 444 * 60
            },
            new Date("2026-12-10T10:00:00Z")
          )
        )

        await run(repository.deletePrint(added.id, ids.printers[0]))

        expect(await usedMinutes(ids.printers[0])).toEqual([
          ["Buse", 100 * 60],
          ["Plateau PEI", 0],
          ["Courroies", 444 * 60]
        ])
      })

      // A replacement recorded at noon, on the application's clock, as a
      // print: a print recorded an hour before or after it.
      const replacedAt = new Date("2026-12-10T12:00:00Z")
      const hourBefore = () => new Date("2026-12-10T11:00:00Z")
      const hourAfter = () => new Date("2026-12-10T13:00:00Z")

      const printerParts = async () => {
        const [nozzlePart, bedPart] = (
          await run(printerRepository.listWearParts)
        ).filter((part) => part.printerId === ids.printers[0])
        if (!nozzlePart || !bedPart) throw new Error("No wear part")
        return { nozzlePart, bedPart }
      }

      it("takes the minutes of a print recorded before a replacement of the same day off the counter its first later replacement kept, not off the new part", async () => {
        const added = await run(
          repository.addPrint(
            print({ printedOn: "2026-12-10", recordedAt: hourBefore() }),
            ids.printers[0]
          )
        )
        const { nozzlePart } = await printerParts()
        // The nozzle is replaced twice after the print was recorded, on the
        // day of the print; the bed is not.
        for (const priceCents of [1200, 1300])
          await run(
            printerRepository.replaceWearPart(
              nozzlePart.id,
              { replacedOn: "2026-12-10", priceCents },
              replacedAt
            )
          )
        await run(
          repository.addPrint(
            print({ minutes: 30, recordedAt: hourAfter() }),
            ids.printers[0]
          )
        )

        await run(repository.deletePrint(added.id, ids.printers[0]))

        expect(await usedMinutes(ids.printers[0])).toEqual([
          ["Buse", 30],
          ["Plateau PEI", 30]
        ])
        expect(await replacements()).toEqual([
          ["2026-12-10", 100 * 60],
          ["2026-12-10", 0]
        ])
      })

      it("takes the minutes of a backdated print recorded after a replacement off the new part", async () => {
        const { nozzlePart } = await printerParts()
        await run(
          printerRepository.replaceWearPart(
            nozzlePart.id,
            { replacedOn: "2026-12-10", priceCents: 1200 },
            replacedAt
          )
        )
        const added = await run(
          repository.addPrint(
            print({ printedOn: "2026-12-01", recordedAt: hourAfter() }),
            ids.printers[0]
          )
        )

        await run(repository.deletePrint(added.id, ids.printers[0]))

        expect(await usedMinutes(ids.printers[0])).toEqual([
          ["Buse", 0],
          ["Plateau PEI", 0]
        ])
        expect(await replacements()).toEqual([["2026-12-10", 100 * 60]])
      })
    })
  }
)
