import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  laborRatesExample,
  quoteDefaultsExample
} from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import {
  fakeReplacementRows,
  fakeWearPartRows,
  resetPrintersFake
} from "@/data/printers.repository.fake"
import { deletePrint as deletePrintRow } from "@/data/prints.repository"
import { fakePrintRows, resetPrintsFake } from "@/data/prints.repository.fake"
import {
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import type { QuoteStatus } from "@/data/schema"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import { replaceWearPart } from "@/services/printers.service"
import {
  deletePrint,
  getQuotePrints,
  monthFailedPrintsCostCents,
  recordPrint,
  type PrintInput
} from "@/services/prints.service"
import { createQuote, getQuote } from "@/services/quotes.service"
import { archiveSpool, listSpools } from "@/services/spool.service"

// The fake, whose deletion a test can make find nothing.
vi.mock("@/data/prints.repository", async () => {
  const fake = await import("@/data/prints.repository.fake")
  return { ...fake, deletePrint: vi.fn(fake.deletePrint) }
})
vi.mock(
  "@/data/quotes.repository",
  () => import("@/data/quotes.repository.fake")
)
vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)

import {
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

const number = "D-20261209-01"
const otherNumber = "D-20261209-02"
// The moment the printer records the print, frozen.
const recordedAt = "2026-12-10T17:00:00Z"

const atTime = <A, E, R>(at: string, effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(Date.parse(at))
    return yield* effect
  }).pipe(Effect.provide(TestClock.layer()))

// Records a print on the quote at this moment: its result as the server
// function gives it back.
const record = (
  changes: Partial<PrintInput> = {},
  { at = recordedAt, quoteNumber = number } = {}
) =>
  runResultOnFakes(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse(at))
      return yield* recordPrint(quoteNumber, {
        quoteLineId: 1,
        spoolId: 1,
        printedOn: "2026-12-10",
        grams: 95,
        failed: false,
        ...changes
      })
    }).pipe(Effect.provide(TestClock.layer()))
  )

const readPrints = async (quoteNumber = number, at = recordedAt) => {
  const prints = await run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse(at))
      return yield* getQuotePrints(quoteNumber)
    }).pipe(Effect.provide(TestClock.layer()))
  )
  if (!prints) throw new Error("No quote")
  return prints
}

const remaining = async (spoolId: number) =>
  (await run(listSpools)).find((spool) => spool.id === spoolId)?.remainingGrams

const settings = (timeZone = "Europe/Paris") => ({
  ...laborRatesExample,
  ...quoteDefaultsExample,
  currency: "EUR",
  timeZone
})

const spool = {
  id: 1,
  material: "PETG",
  brand: "Prusament",
  colorName: "orange",
  color: "#f2701d",
  netWeightGrams: 1000,
  purchasePriceCents: 2500,
  alertThresholdGrams: 150,
  densityThousandths: null,
  archivedAt: null
}
const printer = {
  model: "Voron 2.4 350",
  purchasePriceCents: 160000,
  upgradesCents: 0,
  resaleValueCents: 0,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 200,
  preheatMinutes: 0
}

// The expected cost of a print of these grams on spool 1 (25 € the kg): its
// filament, then the electricity and machine wear of one plate of line 1.
const printCost = async (grams: number) => {
  const quote = await run(getQuote(number))
  const line = quote?.lines[0]
  if (!line) throw new Error("No line")
  const cost = (item: string) =>
    line.costs.find((each) => each.item === item)?.amountCents ?? 0
  return (
    Math.round((grams * 2500) / 1000) +
    Math.round((cost("electricity") + cost("machineWear")) / line.plates)
  )
}

// Two quotes of 10 phone stands (4 a plate, 2 h a plate) for Garage Moreau,
// created on 9 December 2026, then accepted; the first on printer 1, which
// has a nozzle and a bed; printer 2 has a nozzle too. A second spool of PLA.
beforeEach(async () => {
  resetQuotesFake()
  resetPrintsFake()
  resetSettingsFake(settings())
  resetPrintersFake(
    [printer, { ...printer, model: "Prusa MK4S" }],
    [
      {
        printerId: 1,
        name: "Buse",
        priceCents: 1500,
        lifetimeMinutes: 500 * 60,
        usedMinutes: 10 * 60
      },
      {
        printerId: 1,
        name: "Plateau PEI",
        priceCents: 4500,
        lifetimeMinutes: 1500 * 60,
        usedMinutes: 0
      },
      {
        printerId: 2,
        name: "Buse",
        priceCents: 1500,
        lifetimeMinutes: 500 * 60,
        usedMinutes: 0
      }
    ]
  )
  resetSpoolsFake([
    spool,
    { ...spool, id: 2, material: "PLA", brand: "Sunlu", colorName: "blanc" }
  ])
  resetSlicedFilesFake()
  resetClientsFake()
  const clientId = await run(
    addClient({
      company: "Garage Moreau",
      contactLastName: null,
      contactFirstName: null,
      email: "contact@garage-moreau.fr",
      address: null
    })
  )
  const file = await run(
    addSlicedFile({ ...sampleValues, copies: 4, printSeconds: 7200 })
  )
  for (const printerId of [1, 2])
    await run(
      atTime(
        "2026-12-09T09:00:00Z",
        Effect.orDie(
          createQuote({
            clientId,
            subject: "Supports de téléphone",
            slicedFileId: file.id,
            spoolId: 1,
            printerId,
            name: printerId === 1 ? "phone-stand" : "cable-clip",
            quantity: 10,
            realMarginPercent: 50
          })
        )
      )
    )
  setFakeQuoteStatus(1, "accepted")
  setFakeQuoteStatus(2, "accepted")
})

describe("recordPrint", () => {
  it("records the day, line, spool, real weight and outcome, shown with these values", async () => {
    expect(await record()).toEqual({
      ok: true,
      value: {
        spoolName: "PETG Prusament orange",
        month: "2026-12",
        failedCostCents: 0
      }
    })
    await record({
      spoolId: 2,
      grams: 40,
      failed: true,
      printedOn: "2026-12-11"
    })

    expect((await readPrints()).prints).toEqual([
      {
        id: 1,
        printedOn: "2026-12-10",
        lineName: "phone-stand",
        material: "PETG",
        grams: 95,
        failed: false
      },
      {
        id: 2,
        printedOn: "2026-12-11",
        lineName: "phone-stand",
        material: "PLA",
        grams: 40,
        failed: true
      }
    ])
  })

  it("keeps the moment it was recorded, the plate's minutes and its cost", async () => {
    await record()

    expect(fakePrintRows()).toEqual([
      {
        id: 1,
        quoteLineId: 1,
        spoolId: 1,
        printedOn: "2026-12-10",
        grams: 95,
        failed: false,
        minutes: 120,
        costCents: await printCost(95),
        recordedAt: new Date(recordedAt)
      }
    ])
  })

  it("deducts the weight of a succeeded or a failed print from its spool", async () => {
    await record({ grams: 95 })
    expect(await remaining(1)).toBe(905)

    await record({ grams: 40, failed: true })
    expect(await remaining(1)).toBe(865)
    expect(await remaining(2)).toBe(1000)
  })

  it("adds a failed print to the cost of the failed prints of its month, not a succeeded one", async () => {
    const failedCost = await printCost(95)
    expect(failedCost).toBeGreaterThan(0)

    expect(await record({ failed: true })).toEqual({
      ok: true,
      value: {
        spoolName: "PETG Prusament orange",
        month: "2026-12",
        failedCostCents: failedCost
      }
    })
    expect(await record({ failed: false, grams: 200 })).toMatchObject({
      value: { failedCostCents: failedCost }
    })
    expect(
      await record({ failed: true, grams: 60, printedOn: "2026-12-31" })
    ).toMatchObject({
      value: { failedCostCents: failedCost + (await printCost(60)) }
    })
    // Another month, on the other quote: counted in November only.
    expect(
      await record(
        { failed: true, printedOn: "2026-11-30", quoteLineId: 2 },
        { quoteNumber: otherNumber }
      )
    ).toMatchObject({ value: { month: "2026-11" } })

    expect(await run(monthFailedPrintsCostCents("2026-12"))).toBe(
      failedCost + (await printCost(60))
    )
    expect(await run(monthFailedPrintsCostCents("2026-11"))).toBeGreaterThan(0)
    expect(await run(monthFailedPrintsCostCents("2027-01"))).toBe(0)
  })

  it("counts no filament for a spool without net weight", async () => {
    resetSpoolsFake([{ ...spool, netWeightGrams: 0 }])

    await record({ failed: true })

    expect(fakePrintRows()[0]?.costCents).toBe(
      (await printCost(95)) - Math.round((95 * 2500) / 1000)
    )
  })

  it("adds the plate's print time to every wear part of the line's printer, and no other", async () => {
    await record()
    await record({ failed: true })

    expect(
      fakeWearPartRows().map((part) => [
        part.printerId,
        part.name,
        part.usedMinutes
      ])
    ).toEqual([
      [1, "Buse", 10 * 60 + 240],
      [1, "Plateau PEI", 240],
      [2, "Buse", 0]
    ])
  })

  it("records only on an accepted quote: a draft, a sent, a declined or a cancelled one stays as it is", async () => {
    const others: QuoteStatus[] = ["draft", "sent", "declined", "cancelled"]
    for (const status of others) {
      setFakeQuoteStatus(1, status)
      expect(await record()).toEqual({ ok: false, error: "QuoteNotAccepted" })
    }
    expect(fakePrintRows()).toEqual([])
    expect(await remaining(1)).toBe(1000)
  })

  it("refuses an archived spool", async () => {
    await run(archiveSpool(2))

    expect(await record({ spoolId: 2 })).toEqual({
      ok: false,
      error: "ArchivedSpool"
    })
    expect(fakePrintRows()).toEqual([])
  })

  it("stops on a quote, a line or a spool that does not exist", async () => {
    await expect(record({}, { quoteNumber: "D-20261209-09" })).rejects.toThrow(
      "No quote"
    )
    await expect(record({}, { quoteNumber: "D-2026" })).rejects.toThrow(
      "No quote"
    )
    // Line 2 is the other quote's.
    await expect(record({ quoteLineId: 2 })).rejects.toThrow("No line")
    await expect(record({ spoolId: 9 })).rejects.toThrow("No spool")
    expect(fakePrintRows()).toEqual([])
  })
})

describe("getQuotePrints", () => {
  it("offers the lines with their spool and the weight of a plate, and the spools in stock with their weight left", async () => {
    await record({ grams: 95 })

    const prints = await readPrints()
    expect(prints.lines).toEqual([
      { id: 1, name: "phone-stand", spoolId: 1, plateGrams: 11 }
    ])
    expect(prints.spools).toEqual([
      { id: 1, name: "PETG Prusament orange", remainingGrams: 905 },
      { id: 2, name: "PLA Sunlu blanc", remainingGrams: 1000 }
    ])
  })

  it("gives today in the time zone of the settings", async () => {
    const lastEvening = "2026-12-31T23:30:00Z"
    expect((await readPrints(number, lastEvening)).today).toBe("2027-01-01")

    resetSettingsFake(settings("America/New_York"))
    expect((await readPrints(number, lastEvening)).today).toBe("2026-12-31")
  })

  it("lists the quote's prints only, by day, with the material of a spool archived since", async () => {
    await record({ printedOn: "2026-12-12", spoolId: 2 })
    await record({ quoteLineId: 2 }, { quoteNumber: otherNumber })
    await record({ printedOn: "2026-12-11" })
    await run(archiveSpool(2))

    expect(
      (await readPrints()).prints.map((print) => [
        print.printedOn,
        print.material
      ])
    ).toEqual([
      ["2026-12-11", "PETG"],
      ["2026-12-12", "PLA"]
    ])
    expect((await readPrints(otherNumber)).prints).toHaveLength(1)
  })

  it("has no print before the first one is recorded", async () => {
    expect((await readPrints()).prints).toEqual([])
  })

  it("has nothing for a quote that does not exist", async () => {
    expect(await run(atTime(recordedAt, getQuotePrints("D-20261209-09")))).toBe(
      undefined
    )
    expect(await run(atTime(recordedAt, getQuotePrints("D-2026")))).toBe(
      undefined
    )
  })
})

describe("deletePrint", () => {
  const remove = (printId: number, quoteNumber = number) =>
    run(deletePrint(quoteNumber, printId))

  const wearMinutes = () =>
    fakeWearPartRows().map((part) => [
      part.printerId,
      part.name,
      part.usedMinutes
    ])

  it("gives the print's weight back to its spool, and says so", async () => {
    await record({ grams: 95 })
    await record({ grams: 40, failed: true })
    expect(await remaining(1)).toBe(865)

    expect(await remove(1)).toEqual({
      spoolName: "PETG Prusament orange",
      returnedGrams: 95
    })
    expect(await remaining(1)).toBe(960)
    expect(await remaining(2)).toBe(1000)
  })

  it("removes the print from the quote's prints", async () => {
    await record({ grams: 95 })
    await record({ grams: 40, printedOn: "2026-12-11" })

    await remove(1)

    expect((await readPrints()).prints).toEqual([
      {
        id: 2,
        printedOn: "2026-12-11",
        lineName: "phone-stand",
        material: "PETG",
        grams: 40,
        failed: false
      }
    ])
    expect(fakePrintRows().map((print) => print.id)).toEqual([2])
  })

  it("gives nothing back after a later weighing of the spool, which set the stock", async () => {
    await record({ grams: 95 })
    resetSpoolsFake(
      [spool],
      [
        {
          id: 1,
          spoolId: 1,
          weighedGrams: 1100,
          emptySpoolGrams: 250,
          weighedAt: new Date("2026-12-10T18:00:00Z")
        }
      ]
    )
    expect(await remaining(1)).toBe(850)

    expect(await remove(1)).toEqual({
      spoolName: "PETG Prusament orange",
      returnedGrams: 0
    })
    expect(await remaining(1)).toBe(850)
  })

  it("gives the weight back after an earlier weighing", async () => {
    resetSpoolsFake(
      [spool],
      [
        {
          id: 1,
          spoolId: 1,
          weighedGrams: 1100,
          emptySpoolGrams: 250,
          weighedAt: new Date("2026-12-10T08:00:00Z")
        }
      ]
    )
    await record({ grams: 95 })
    expect(await remaining(1)).toBe(755)

    expect(await remove(1)).toMatchObject({ returnedGrams: 95 })
    expect(await remaining(1)).toBe(850)
  })

  it("names a spool archived since the print", async () => {
    await record({ spoolId: 2, grams: 40 })
    await run(archiveSpool(2))

    expect(await remove(1)).toEqual({
      spoolName: "PLA Sunlu blanc",
      returnedGrams: 40
    })
  })

  it("takes the print's hours off the wear parts of the line's printer, and no other", async () => {
    await record()
    await record({ quoteLineId: 2 }, { quoteNumber: otherNumber })
    expect(wearMinutes()).toEqual([
      [1, "Buse", 10 * 60 + 120],
      [1, "Plateau PEI", 120],
      [2, "Buse", 120]
    ])

    await remove(1)

    expect(wearMinutes()).toEqual([
      [1, "Buse", 10 * 60],
      [1, "Plateau PEI", 0],
      [2, "Buse", 120]
    ])
  })

  it("takes the hours of a print off the counter of a replacement recorded after it, both on the application's clock", async () => {
    // Far from the real time: only the application's clock orders them.
    await record({}, { at: "2030-01-01T10:00:00Z" })
    await run(
      atTime(
        "2030-01-01T11:00:00Z",
        replaceWearPart({
          wearPartId: 1,
          replacedOn: "2026-12-10",
          priceCents: 1500
        })
      )
    )

    await remove(1)

    expect(
      fakeReplacementRows().map(({ usedMinutes, recordedAt }) => [
        usedMinutes,
        recordedAt
      ])
    ).toEqual([[10 * 60, new Date("2030-01-01T11:00:00Z")]])
    expect(wearMinutes()[0]).toEqual([1, "Buse", 0])
  })

  it("stops on a quote or a print that does not exist, or a print of another quote", async () => {
    await record()
    await record({ quoteLineId: 2 }, { quoteNumber: otherNumber })

    await expect(remove(1, "D-20261209-09")).rejects.toThrow("No quote")
    await expect(remove(1, "D-2026")).rejects.toThrow("No quote")
    await expect(remove(9)).rejects.toThrow("No print")
    await expect(remove(2)).rejects.toThrow("No print")
    expect(fakePrintRows()).toHaveLength(2)
  })
})

describe("deletePrint, a print already deleted", () => {
  it("stops when the print is gone by the time it is deleted, from another tab", async () => {
    await record()
    // Another tab deletes it between the read and the deletion.
    vi.mocked(deletePrintRow).mockReturnValueOnce(Effect.succeed(undefined))

    await expect(run(deletePrint(number, 1))).rejects.toThrow("No print")
  })
})
