import { Cause, Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  electricityExample,
  fixedCostsExample,
  laborRatesExample,
  quoteDefaultsExample
} from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import {
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import type { Spool } from "@/data/spool.repository"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import {
  calculateLine,
  createQuote,
  formatQuoteNumber,
  getQuote,
  parseQuoteNumber,
  quoteFigures,
  salePriceCents,
  stockShortages,
  type QuoteLineView
} from "@/services/quotes.service"
import type { NewQuoteFields } from "@/services/quotes.validator"
import { listSpools } from "@/services/spool.service"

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
  runResultOnFakes as runResult
} from "@/services/__tests__/run-on-fakes"

// A printer at 20 c/h of depreciation (1 600 € over 8 000 h) and 6 c/h of
// wear (a 15 € nozzle over 500 h, a 45 € bed over 1 500 h), drawing 200 W.
const printer = {
  model: "Voron 2.4 350",
  purchasePriceCents: 160000,
  upgradesCents: 0,
  resaleValueCents: 0,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 200,
  preheatMinutes: 10
}
const wearParts = [
  {
    printerId: 1,
    name: "Buse",
    priceCents: 1500,
    lifetimeMinutes: 500 * 60,
    usedMinutes: 0
  },
  {
    printerId: 1,
    name: "Plateau PEI",
    priceCents: 4500,
    lifetimeMinutes: 1500 * 60,
    usedMinutes: 0
  }
]

// A spool at 25 € the kg, without a density of its own.
const spool: Spool = {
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

// 4 copies of 20 g on a plate of 2 h.
const plate = {
  ...sampleValues,
  copies: 4,
  filamentHundredthsGrams: 8000,
  printSeconds: 2 * 3600
}

// Labor at 30 €/h, quality control at 60 €/h; 0,2000 € the kWh, 0,10 € of
// consumables and 1,40 € of fixed costs (280,50 € over 200 h) per print hour.
const savedSettings = {
  ...laborRatesExample,
  ...electricityExample,
  kwhPriceTenThousandths: 2000,
  ...fixedCostsExample,
  ...quoteDefaultsExample,
  currency: "EUR",
  timeZone: "Europe/Paris"
}

let clientId: number
let slicedFileId: number

beforeEach(async () => {
  resetQuotesFake()
  resetSettingsFake(savedSettings)
  resetPrintersFake([printer], wearParts)
  resetSpoolsFake([spool])
  resetSlicedFilesFake()
  resetClientsFake()
  clientId = await run(
    addClient({
      company: "Garage Moreau",
      contactLastName: null,
      contactFirstName: null,
      email: "contact@garage-moreau.fr",
      address: "3 place Carnot, 69002 Lyon"
    })
  )
  slicedFileId = (await run(addSlicedFile(plate))).id
})

const input = (more: Partial<NewQuoteFields> = {}): NewQuoteFields => ({
  clientId,
  subject: "Supports de téléphone",
  slicedFileId,
  spoolId: 1,
  printerId: 1,
  name: "phone-stand",
  quantity: 10,
  realMarginPercent: 50,
  ...more
})

// Creates a quote at this time.
const createAt = (isoTime: string, quote = input()) =>
  run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse(isoTime))
      return yield* Effect.orDie(createQuote(quote))
    }).pipe(Effect.provide(TestClock.layer()))
  )

describe("quote number", () => {
  it("is D-, the day it was issued and its rank that day, on two digits", () => {
    expect(formatQuoteNumber("2026-12-09", 1)).toBe("D-20261209-01")
    expect(formatQuoteNumber("2026-12-09", 12)).toBe("D-20261209-12")
    expect(formatQuoteNumber("2026-12-09", 100)).toBe("D-20261209-100")
  })

  it("reads back the day and the rank", () => {
    expect(parseQuoteNumber("D-20261209-01")).toEqual({
      issuedOn: "2026-12-09",
      dayNumber: 1
    })
    expect(parseQuoteNumber("D-20261209-100")).toEqual({
      issuedOn: "2026-12-09",
      dayNumber: 100
    })
  })

  it("reads nothing from a malformed number or an impossible day", () => {
    for (const number of [
      "D-2026120-01",
      "20261209-01",
      "D-20261209-1",
      "D-20261209-12345",
      "D-20260230-01",
      "D-20261309-01"
    ])
      expect(parseQuoteNumber(number), number).toBeUndefined()
  })
})

describe("salePriceCents", () => {
  it("divides the cost price by 1 − the real margin: 60 € at 75 % sell 240 €", () => {
    expect(salePriceCents(6000, 75)).toBe(24000)
  })

  it("sells at cost price without margin, and rounds to the cent", () => {
    expect(salePriceCents(6000, 0)).toBe(6000)
    expect(salePriceCents(1000, 33)).toBe(1493)
  })
})

describe("calculateLine", () => {
  const rates = {
    spool: { densityThousandths: null, pricePerKgCents: 2500 },
    printer: {
      powerWatts: 200,
      hourlyDepreciationCents: 20,
      hourlyWearCents: 6
    },
    costs: {
      kwhPriceTenThousandths: 2000,
      consumablesCentsPerHour: 10,
      fixedCostPerHourCents: 140
    }
  }

  it("counts 200 g of filament on 3 plates for 10 pieces of 20 g at 4 copies a plate", () => {
    const line = calculateLine({ file: plate, ...rates, quantity: 10 })

    expect(line.plates).toBe(3)
    expect(line.filamentHundredthsGrams).toBe(20000)
    expect(line.plateSeconds).toBe(7200)
    // 200 g at 25 € the kg.
    expect(line.filamentCents).toBe(500)
  })

  it("costs each item from the print time of the plates", () => {
    expect(calculateLine({ file: plate, ...rates, quantity: 10 })).toEqual({
      filamentHundredthsGrams: 20000,
      plates: 3,
      plateSeconds: 7200,
      filamentCents: 500,
      // 3 plates × 200 W × 2 h = 1,2 kWh at 0,20 €.
      electricityCents: 24,
      // 6 h × (0,20 + 0,06) €/h.
      machineWearCents: 156,
      // 6 h × 0,10 €/h.
      consumablesCents: 60,
      // 6 h × 1,40 €/h.
      fixedCostsCents: 840
    })
  })

  it("weighs the filament from the volume for a spool of another density", () => {
    const line = calculateLine({
      file: { ...plate, filamentHundredthsCm3: 6000, densityThousandths: 1270 },
      ...rates,
      spool: { densityThousandths: 1000, pricePerKgCents: 2500 },
      quantity: 4
    })

    // 60 cm³ at 1 g/cm³ for the plate of 4.
    expect(line.filamentHundredthsGrams).toBe(6000)
    expect(line.filamentCents).toBe(150)
  })

  it("rounds each cost to the cent", () => {
    const line = calculateLine({
      file: {
        ...plate,
        copies: 3,
        filamentHundredthsGrams: 1000,
        printSeconds: 100
      },
      ...rates,
      quantity: 1
    })

    expect(line.filamentHundredthsGrams).toBe(333)
    expect(line.filamentCents).toBe(8)
    expect(line.machineWearCents).toBe(1)
    expect(line.fixedCostsCents).toBe(4)
  })
})

describe("quoteFigures", () => {
  it("has no real margin without a total, and no hourly earnings without time spent", () => {
    expect(quoteFigures([], 30)).toEqual({
      totalCents: 0,
      costPriceCents: 0,
      netProfitCents: 0,
      realMarginPercent: null,
      depositCents: 0,
      balanceCents: 0,
      timeSpentMinutes: 0,
      hourlyEarningsCents: null
    })
  })

  it("sums the lines up, rounding the deposit to the cent", () => {
    const line = (salePrice: number, costPrice: number) =>
      ({
        salePriceCents: salePrice,
        costPriceCents: costPrice,
        printSeconds: 3600,
        laborMinutes: 30
      }) as QuoteLineView

    expect(quoteFigures([line(1001, 500), line(2000, 1000)], 30)).toEqual({
      totalCents: 3001,
      costPriceCents: 1500,
      netProfitCents: 1501,
      realMarginPercent: 50,
      depositCents: 900,
      balanceCents: 2101,
      timeSpentMinutes: 180,
      hourlyEarningsCents: 500
    })
  })
})

describe("createQuote", () => {
  it("numbers the first quotes of 9 December 2026 D-20261209-01 and D-20261209-02", async () => {
    expect(await createAt("2026-12-09T09:00:00Z")).toBe("D-20261209-01")
    expect(await createAt("2026-12-09T15:00:00Z")).toBe("D-20261209-02")
    expect(await createAt("2026-12-10T09:00:00Z")).toBe("D-20261210-01")
  })

  it("takes the day in the time zone of the settings", async () => {
    // 23:30 UTC on 8 December is 00:30 on 9 December in Paris.
    expect(await createAt("2026-12-08T23:30:00Z")).toBe("D-20261209-01")

    resetSettingsFake({ ...savedSettings, timeZone: "America/New_York" })
    expect(await createAt("2026-12-09T03:00:00Z")).toBe("D-20261208-01")
  })

  it("opens as a draft for its client, issued that day, valid for the days of the settings", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")

    expect(await run(getQuote(number))).toMatchObject({
      quoteNumber: "D-20261209-01",
      status: "draft",
      clientName: "Garage Moreau",
      clientEmail: "contact@garage-moreau.fr",
      clientAddress: "3 place Carnot, 69002 Lyon",
      subject: "Supports de téléphone",
      issuedOn: "2026-12-09",
      // 60 days later.
      validUntil: "2027-02-07",
      validityDays: 60,
      depositPercent: 40,
      leadTimeBusinessDays: 5,
      rushSurchargePercent: 0,
      discountPercent: 0
    })
  })

  it("details the cost price of the line, its labor minutes prefilled", async () => {
    const quote = await run(getQuote(await createAt("2026-12-09T09:00:00Z")))

    expect(quote?.lines).toEqual([
      {
        id: 1,
        name: "phone-stand",
        quantity: 10,
        realMarginPercent: 50,
        spoolName: "PETG Prusament orange",
        printerModel: "Voron 2.4 350",
        filamentGrams: 200,
        plates: 3,
        plateMinutes: 120,
        printSeconds: 21600,
        laborEditable: true,
        otherCostsCents: 0,
        costs: [
          { item: "filament", amountCents: 500 },
          { item: "electricity", amountCents: 24 },
          { item: "machineWear", amountCents: 156 },
          { item: "consumables", amountCents: 60 },
          { item: "fixedCosts", amountCents: 840 },
          { item: "labor", amountCents: 7250 },
          { item: "otherCosts", amountCents: 0 }
        ],
        laborGroups: [
          {
            unit: "batch",
            steps: [
              {
                step: "design",
                minutesPerUnit: 0,
                minutes: 0,
                rateCents: 3000,
                amountCents: 0
              },
              {
                step: "slicer",
                minutesPerUnit: 10,
                minutes: 10,
                rateCents: 3000,
                amountCents: 500
              }
            ]
          },
          {
            unit: "plate",
            steps: [
              // 5 min on each of the 3 plates.
              {
                step: "launch",
                minutesPerUnit: 5,
                minutes: 15,
                rateCents: 3000,
                amountCents: 750
              }
            ]
          },
          {
            unit: "piece",
            steps: [
              // On each of the 10 pieces.
              {
                step: "removal",
                minutesPerUnit: 3,
                minutes: 30,
                rateCents: 3000,
                amountCents: 1500
              },
              {
                step: "finishing",
                minutesPerUnit: 5,
                minutes: 50,
                rateCents: 3000,
                amountCents: 2500
              },
              {
                step: "quality",
                minutesPerUnit: 2,
                minutes: 20,
                rateCents: 6000,
                amountCents: 2000
              }
            ]
          }
        ],
        laborMinutes: 125,
        costPriceCents: 8830,
        salePriceCents: 17660,
        unitPriceCents: 1766
      }
    ])
  })

  it("sums the quote up: total, cost price, net profit, real margin, time spent, hourly earnings", async () => {
    const quote = await run(getQuote(await createAt("2026-12-09T09:00:00Z")))

    expect(quote).toMatchObject({
      totalCents: 17660,
      costPriceCents: 8830,
      netProfitCents: 8830,
      realMarginPercent: 50,
      depositCents: 7064,
      balanceCents: 10596,
      // 6 h of print + 2 h 05 of labor.
      timeSpentMinutes: 485,
      hourlyEarningsCents: 1092
    })
  })

  it("keeps what it was calculated with when a setting changes later", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    resetSettingsFake({ ...savedSettings, laborRateSlicerCents: 9000 })

    const quote = await run(getQuote(number))
    expect(quote?.lines[0]?.costPriceCents).toBe(8830)
  })

  it("counts 0 for the settings never saved, and a validity of 30 days", async () => {
    resetSettingsFake()

    const quote = await run(getQuote(await createAt("2026-12-09T09:00:00Z")))

    expect(quote).toMatchObject({
      validUntil: "2027-01-08",
      validityDays: 30,
      depositPercent: 0,
      leadTimeBusinessDays: 0
    })
    expect(quote?.lines[0]?.costs).toEqual([
      { item: "filament", amountCents: 500 },
      { item: "electricity", amountCents: 0 },
      { item: "machineWear", amountCents: 156 },
      { item: "consumables", amountCents: 0 },
      { item: "fixedCosts", amountCents: 0 },
      { item: "labor", amountCents: 0 },
      { item: "otherCosts", amountCents: 0 }
    ])
  })

  it("costs the filament at the price per kg of the last spool bought of its reference", async () => {
    // A second orange PETG Prusament spool bought at 40 € the kg, then
    // another color at 90 €: 200 g at 40 € the kg = 8 €.
    resetSpoolsFake([
      spool,
      { ...spool, id: 2, purchasePriceCents: 4000 },
      { ...spool, id: 3, color: "#1e66d0", purchasePriceCents: 9000 }
    ])

    const quote = await run(
      getQuote(await createAt("2026-12-09T09:00:00Z", input({ spoolId: 1 })))
    )

    expect(quote?.lines[0]?.costs[0]).toEqual({
      item: "filament",
      amountCents: 800
    })
    expect(quote?.lines[0]?.spoolName).toBe("PETG Prusament orange")
  })

  it("fails with a typed error when the last spool of the reference has no price per kg", async () => {
    resetSpoolsFake([spool, { ...spool, id: 2, netWeightGrams: 0 }])

    expect(await runResult(createQuote(input({ spoolId: 1 })))).toEqual({
      ok: false,
      error: "MissingSpoolPrice"
    })
  })

  it("fails with a typed error on a spool without a price per kg or a printer without a rate", async () => {
    resetSpoolsFake([{ ...spool, netWeightGrams: 0 }])
    const noPrice = await runResult(createQuote(input()))
    expect(noPrice).toEqual({ ok: false, error: "MissingSpoolPrice" })

    resetSpoolsFake([spool])
    resetPrintersFake([{ ...printer, lifetimeMinutes: 0 }], wearParts)
    const noDepreciation = await runResult(createQuote(input()))
    expect(noDepreciation).toEqual({ ok: false, error: "MissingPrinterRate" })

    resetPrintersFake(
      [printer],
      wearParts.map((part) => ({ ...part, lifetimeMinutes: 0 }))
    )
    const noWear = await runResult(createQuote(input()))
    expect(noWear).toEqual({ ok: false, error: "MissingPrinterRate" })
  })

  it("dies on a spool, printer, file or client the screen could not have sent", async () => {
    for (const [wrong, defect] of [
      [{ spoolId: 9 }, "No spool"],
      [{ printerId: 9 }, "No printer"],
      [{ slicedFileId: 9 }, "No sliced file"],
      [{ clientId: 9 }, "No client"]
    ] as const) {
      const exit = await run(
        Effect.exit(Effect.orDie(createQuote(input(wrong))))
      )
      expect(exit._tag, defect).toBe("Failure")
      if (exit._tag === "Failure")
        expect(Cause.pretty(exit.cause)).toContain(defect)
    }
  })
})

describe("getQuote", () => {
  it("finds no quote for an unknown or malformed number", async () => {
    await createAt("2026-12-09T09:00:00Z")

    expect(await run(getQuote("D-20261209-02"))).toBeUndefined()
    expect(await run(getQuote("D-20260230-01"))).toBeUndefined()
  })
})

describe("stockShortages", () => {
  const orange = spool
  const blue = { ...spool, id: 3, color: "#1e66d0", colorName: "bleu" }
  const line = (
    of: Pick<Spool, "material" | "brand" | "color">,
    filamentHundredthsGrams: number
  ) => ({
    spool: of,
    spoolName:
      of.color === blue.color ? "PETG Prusament bleu" : "PETG Prusament orange",
    filamentHundredthsGrams
  })

  it("sums the filament of the lines of each reference against its stock, in whole grams rounded up", async () => {
    // Orange: 1 500 + 500,30 g needed for 1 000 + 1 000 g in stock; blue:
    // 100 g for 1 000 g.
    resetSpoolsFake([
      orange,
      { ...spool, id: 2, material: " petg ", color: "#F2701D" },
      blue,
      { ...spool, id: 4, archivedAt: new Date("2026-12-01T10:00:00Z") }
    ])
    const stock = await run(listSpools)

    expect(
      stockShortages(
        [
          line(orange, 150_000),
          line({ ...orange, material: "PETG " }, 50_030),
          line(blue, 10_000)
        ],
        stock
      )
    ).toEqual([
      {
        spoolName: "PETG Prusament orange",
        neededGrams: 2001,
        remainingGrams: 2000
      }
    ])
    // Exactly what is in stock is enough.
    expect(stockShortages([line(orange, 200_000)], stock)).toEqual([])
  })

  it("finds a reference without a spool in stock short", async () => {
    resetSpoolsFake([blue])
    const stock = await run(listSpools)

    expect(stockShortages([line(orange, 100)], stock)).toEqual([
      { spoolName: "PETG Prusament orange", neededGrams: 1, remainingGrams: 0 }
    ])
  })
})

describe("getQuote and the stock", () => {
  it("warns on a draft whose reference lacks filament, and stays a usable draft", async () => {
    // 200 g needed, 150 g on the spool.
    resetSpoolsFake([{ ...spool, netWeightGrams: 150 }])

    const quote = await run(getQuote(await createAt("2026-12-09T09:00:00Z")))

    expect(quote?.status).toBe("draft")
    expect(quote?.stockShortages).toEqual([
      {
        spoolName: "PETG Prusament orange",
        neededGrams: 200,
        remainingGrams: 150
      }
    ])

    // The stock of the moment: no warning once the reference has enough.
    resetSpoolsFake([spool])
    expect((await run(getQuote("D-20261209-01")))?.stockShortages).toEqual([])
  })

  it("reads the reference of a line whose spool was archived since", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    resetSpoolsFake([
      { ...spool, archivedAt: new Date("2026-12-10T10:00:00Z") },
      { ...spool, id: 2, netWeightGrams: 150 }
    ])

    expect((await run(getQuote(number)))?.stockShortages).toEqual([
      {
        spoolName: "PETG Prusament orange",
        neededGrams: 200,
        remainingGrams: 150
      }
    ])
  })

  it("warns on a sent quote, never on an accepted, declined or cancelled one", async () => {
    resetSpoolsFake([{ ...spool, netWeightGrams: 150 }])
    const number = await createAt("2026-12-09T09:00:00Z")

    setFakeQuoteStatus(1, "sent")
    expect((await run(getQuote(number)))?.stockShortages).toHaveLength(1)
    for (const status of ["accepted", "declined", "cancelled"] as const) {
      setFakeQuoteStatus(1, status)
      expect((await run(getQuote(number)))?.stockShortages, status).toEqual([])
    }
  })
})
