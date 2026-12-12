import { Cause, Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  electricityExample,
  failureRatesExample,
  fixedCostsExample,
  laborRatesExample,
  quoteDefaultsExample,
  wearFactorsExample
} from "@/data/__tests__/settings-fixtures"
import {
  addClient,
  archiveClient,
  resetClientsFake
} from "@/data/clients.repository.fake"
import type { Database } from "@/data/database"
import {
  archivePrinter,
  resetPrintersFake
} from "@/data/printers.repository.fake"
import {
  addProduct,
  archiveProduct,
  resetProductsFake,
  updateProduct
} from "@/data/products.repository.fake"
import {
  fakeQuoteRows,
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
  addProductQuoteLine,
  addQuoteLine,
  adjustQuote,
  calculateLine,
  createProductQuote,
  createQuote,
  editQuote,
  editQuoteLine,
  failurePercent,
  formatQuoteNumber,
  getClientPage,
  getNewQuotePage,
  getQuote,
  listQuoteChoices,
  parseQuoteNumber,
  quoteFigures,
  reviseQuote,
  salePriceCents,
  setLineMinutes,
  stockShortages,
  wearFactorHundredths,
  type QuoteLineView
} from "@/services/quotes.service"
import type {
  NewProductQuoteFields,
  NewProductQuoteLineFields,
  NewQuoteFields,
  NewQuoteLineFields
} from "@/services/quotes.validator"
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
vi.mock(
  "@/data/products.repository",
  () => import("@/data/products.repository.fake")
)

import {
  freezeFakesClock,
  runOnFakes as run,
  runResultOnFakes as runResult
} from "@/services/__tests__/run-on-fakes"

// Read on 12 December 2026, before the end of validity of the quotes sent
// here: they stay sent (story 28).
freezeFakesClock("2026-12-12T15:00:00Z")

// A printer at 20 c/h of depreciation (1 600 € over 8 000 h) and 6 c/h of
// wear (a 15 € nozzle over 500 h, a 45 € bed over 1 500 h), drawing 200 W,
// without preheat (the preheat has tests of its own).
const printer = {
  model: "Voron 2.4 350",
  purchasePriceCents: 160000,
  upgradesCents: 0,
  resaleValueCents: 0,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 200,
  preheatMinutes: 0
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
  resetProductsFake()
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
      preheatMinutes: 0,
      hourlyDepreciationCents: 20,
      hourlyWearCents: 6
    },
    costs: {
      kwhPriceTenThousandths: 2000,
      consumablesCentsPerHour: 10,
      fixedCostPerHourCents: 140,
      failurePercent: 0,
      roundPrintTimeUp: false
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
      fixedCostsCents: 840,
      failuresCents: 0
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

  // One piece of 400 g on a plate of 1 h: 10 € of filament, nothing else.
  const tenEuros = {
    file: {
      ...plate,
      copies: 1,
      filamentHundredthsGrams: 40000,
      printSeconds: 3600
    },
    spool: rates.spool,
    printer: {
      ...rates.printer,
      hourlyDepreciationCents: 0,
      hourlyWearCents: 0
    },
    costs: { ...rates.costs, kwhPriceTenThousandths: 0 },
    quantity: 1
  }

  it("adds 1,11 € of failures to 10 € of filament, electricity and machine wear at 10 % of failures", () => {
    const line = calculateLine({
      ...tenEuros,
      costs: { ...tenEuros.costs, failurePercent: 10 }
    })

    expect(line.filamentCents).toBe(1000)
    expect(line.failuresCents).toBe(111)
  })

  it("counts the failures on filament, electricity and machine wear only, to the cent", () => {
    const line = calculateLine({
      file: plate,
      ...rates,
      costs: { ...rates.costs, failurePercent: 5 },
      quantity: 10
    })

    // (5,00 + 0,24 + 1,56) € × (1 / 0,95 − 1) = 0,358 €.
    expect(line.failuresCents).toBe(36)
    expect(line.consumablesCents).toBe(60)
    expect(line.fixedCostsCents).toBe(840)
  })

  it("adds no failures at 0 %", () => {
    expect(calculateLine(tenEuros).failuresCents).toBe(0)
  })

  // 2 plates of 1 h on a 1 000 W printer, at 1 € the kWh.
  const twoPlates = {
    ...tenEuros,
    printer: {
      ...tenEuros.printer,
      powerWatts: 1000,
      hourlyDepreciationCents: 100
    },
    costs: { ...tenEuros.costs, kwhPriceTenThousandths: 10000 },
    quantity: 2
  }

  it("counts 20 min of preheat in the electricity of 2 plates with a preheat of 10 min", () => {
    expect(calculateLine(twoPlates).electricityCents).toBe(200)

    const line = calculateLine({
      ...twoPlates,
      printer: { ...twoPlates.printer, preheatMinutes: 10 }
    })

    // 2 × 1 kW × (1 h + 10 min) at 1 €.
    expect(line.electricityCents).toBe(233)
    // Neither in the print time nor in the machine wear.
    expect(line.plateSeconds).toBe(3600)
    expect(line.machineWearCents).toBe(200)
  })

  // 3 plates of 1 h 13.
  const longPlates = {
    file: { ...plate, printSeconds: 73 * 60 },
    ...rates,
    quantity: 10
  }

  it("counts a plate of 1 h 13 as 2 h with the print time rounded up", () => {
    const line = calculateLine({
      ...longPlates,
      costs: { ...rates.costs, roundPrintTimeUp: true }
    })

    expect(line.plateSeconds).toBe(7200)
    // 6 h, as plates of 2 h: 0,24 € of electricity, 1,56 € of wear, 0,60 €
    // of consumables, 8,40 € of fixed costs.
    expect(line).toMatchObject({
      electricityCents: 24,
      machineWearCents: 156,
      consumablesCents: 60,
      fixedCostsCents: 840
    })
    // Exact without the rounding; a whole hour stays as it is.
    expect(calculateLine(longPlates).plateSeconds).toBe(4380)
    expect(
      calculateLine({
        file: plate,
        ...rates,
        costs: { ...rates.costs, roundPrintTimeUp: true },
        quantity: 10
      }).plateSeconds
    ).toBe(7200)
  })
})

describe("failurePercent", () => {
  it.each([
    ["PLA", 3],
    ["PLA+", 3],
    ["pla", 3],
    ["PLA-CF", 3],
    ["PETG", 5],
    ["PETG-CF", 5],
    ["ABS", 8],
    ["ASA", 8],
    ["TPU", 10],
    ["TPU 95A", 10],
    ["PA", 0],
    ["PC", 0]
  ])("takes the failure rate of %s from its material", (material, percent) => {
    expect(failurePercent(material, failureRatesExample)).toBe(percent)
  })

  it("counts 0 % while the failure rates were never saved", () => {
    expect(failurePercent("PETG", null)).toBe(0)
  })
})

describe("wearFactorHundredths", () => {
  it.each([
    ["PLA", "orange", 100],
    ["PETG", "noir", 100],
    ["ABS", "blanc", 100],
    ["TPU", "noir", 120],
    ["PLA-CF", "noir", 500],
    ["PETG-GF", "gris", 500],
    ["TPU-CF", "noir", 500],
    ["PLA", "Glow vert", 400],
    ["PLA", "phosphorescent", 400],
    ["PLA-Glow", "vert", 400],
    ["PLA", "luminescent", 400]
  ])(
    "takes the wear factor of %s %s from its filament",
    (material, colorName, factor) => {
      expect(
        wearFactorHundredths({ material, colorName }, wearFactorsExample)
      ).toBe(factor)
    }
  )
})

// A quote without rush surcharge, discount, deposit or minimum price.
const noAdjustment = {
  rushSurchargePercent: 0,
  discountPercent: 0,
  depositPercent: 0,
  minimumPriceCents: 0
}

// A line of this sale price and cost price, of 1 h of print and 30 min of labor.
const pricedLine = (salePrice: number, costPrice = 0) =>
  ({
    salePriceCents: salePrice,
    costPriceCents: costPrice,
    printSeconds: 3600,
    laborMinutes: 30
  }) as QuoteLineView

describe("quoteFigures", () => {
  it("has no real margin without a total, and no hourly earnings without time spent", () => {
    expect(quoteFigures([], { ...noAdjustment, depositPercent: 30 })).toEqual({
      subtotalCents: 0,
      rushSurchargeCents: 0,
      discountCents: 0,
      minimumPriceApplied: false,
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

    expect(
      quoteFigures([line(1001, 500), line(2000, 1000)], {
        ...noAdjustment,
        depositPercent: 30
      })
    ).toEqual({
      subtotalCents: 3001,
      rushSurchargeCents: 0,
      discountCents: 0,
      minimumPriceApplied: false,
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

describe("quoteFigures with adjustments", () => {
  it("raises the total by the rush surcharge and lowers it by the discount, rounded once to the cent", () => {
    // 42,67 € × 1,2 × 0,9 = 46,0836 €.
    expect(
      quoteFigures([pricedLine(4267, 2000)], {
        ...noAdjustment,
        rushSurchargePercent: 20,
        discountPercent: 10
      })
    ).toMatchObject({
      subtotalCents: 4267,
      // 51,204 € rounded, less the subtotal.
      rushSurchargeCents: 853,
      // 51,20 € less the total.
      discountCents: 512,
      minimumPriceApplied: false,
      totalCents: 4608,
      costPriceCents: 2000,
      netProfitCents: 2608,
      realMarginPercent: 57
    })
  })

  it("takes the minimum price when the adjusted total is below it", () => {
    expect(
      quoteFigures([pricedLine(1200, 600)], {
        ...noAdjustment,
        discountPercent: 10,
        minimumPriceCents: 1500
      })
    ).toMatchObject({
      subtotalCents: 1200,
      discountCents: 120,
      minimumPriceApplied: true,
      totalCents: 1500,
      netProfitCents: 900
    })
    expect(
      quoteFigures([pricedLine(1500, 600)], {
        ...noAdjustment,
        minimumPriceCents: 1500
      })
    ).toMatchObject({ minimumPriceApplied: false, totalCents: 1500 })
  })

  it("asks a deposit of 300 € and a balance of 700 € on a total of 1 000 € at 30 %", () => {
    expect(
      quoteFigures([pricedLine(100000)], {
        ...noAdjustment,
        depositPercent: 30
      })
    ).toMatchObject({
      totalCents: 100000,
      depositCents: 30000,
      balanceCents: 70000
    })
  })

  it("takes the deposit from the adjusted total", () => {
    expect(
      quoteFigures([pricedLine(100000)], {
        rushSurchargePercent: 50,
        discountPercent: 100,
        depositPercent: 30,
        minimumPriceCents: 2000
      })
    ).toMatchObject({
      rushSurchargeCents: 50000,
      discountCents: 150000,
      minimumPriceApplied: true,
      totalCents: 2000,
      depositCents: 600,
      balanceCents: 1400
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
      clientId,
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
        spoolId: 1,
        spoolName: "PETG Prusament orange",
        printerId: 1,
        printerModel: "Voron 2.4 350",
        filamentGrams: 200,
        plates: 3,
        plateMinutes: 120,
        printSeconds: 21600,
        fromProduct: false,
        laborEditable: true,
        otherCostsCents: 0,
        costs: [
          { item: "filament", amountCents: 500 },
          { item: "electricity", amountCents: 24 },
          { item: "machineWear", amountCents: 156 },
          { item: "failures", amountCents: 0 },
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
      { item: "failures", amountCents: 0 },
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

describe("createQuote, with failures, preheat, nozzle wear and rounding", () => {
  const costOf = async (item: string) => {
    const quote = await run(getQuote(await createAt("2026-12-09T09:00:00Z")))
    return quote?.lines[0]?.costs.find((cost) => cost.item === item)
      ?.amountCents
  }

  it("adds the failures at the rate of the spool's material", async () => {
    resetSettingsFake({ ...savedSettings, ...failureRatesExample })

    const quote = await run(getQuote(await createAt("2026-12-09T09:00:00Z")))

    // PETG at 5 %: (5,00 + 0,24 + 1,56) € × (1 / 0,95 − 1).
    expect(quote?.lines[0]?.costs).toContainEqual({
      item: "failures",
      amountCents: 36
    })
    expect(quote?.lines[0]?.costPriceCents).toBe(8866)
  })

  it("counts the preheat of the printer on each plate in the electricity", async () => {
    resetPrintersFake([{ ...printer, preheatMinutes: 10 }], wearParts)

    // 3 plates × 0,2 kW × (2 h + 10 min) at 0,20 €.
    expect(await costOf("electricity")).toBe(26)
  })

  it("multiplies the nozzle's wear by the wear factor of an abrasive filament", async () => {
    resetSettingsFake({ ...savedSettings, ...wearFactorsExample })
    resetSpoolsFake([{ ...spool, material: "PETG-CF" }])

    // 6 h × (0,20 € + 0,03 € × 5 + 0,03 €).
    expect(await costOf("machineWear")).toBe(228)
  })

  it("counts a plate of 1 h 13 as 2 h with the print time rounded up", async () => {
    resetSettingsFake({ ...savedSettings, roundPrintTimeUp: true })
    const file = await run(addSlicedFile({ ...plate, printSeconds: 73 * 60 }))

    const quote = await run(
      getQuote(
        await createAt("2026-12-09T09:00:00Z", input({ slicedFileId: file.id }))
      )
    )

    expect(quote?.lines[0]).toMatchObject({
      plates: 3,
      plateMinutes: 120,
      printSeconds: 21600
    })
    expect(quote?.lines[0]?.costs.slice(0, 3)).toEqual([
      { item: "filament", amountCents: 500 },
      { item: "electricity", amountCents: 24 },
      { item: "machineWear", amountCents: 156 }
    ])
  })
})

describe("getQuote", () => {
  it("finds no quote for an unknown or malformed number", async () => {
    await createAt("2026-12-09T09:00:00Z")

    expect(await run(getQuote("D-20261209-02"))).toBeUndefined()
    expect(await run(getQuote("D-20260230-01"))).toBeUndefined()
  })
})

describe("getClientPage", () => {
  it("reads the client and its quotes, in one request", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")

    const page = await run(getClientPage(clientId))

    expect(page.client?.id).toBe(clientId)
    expect(page.quotes.map((quote) => quote.quoteNumber)).toEqual([number])
  })

  it("gives null for the client when there is none with this id", async () => {
    const page = await run(getClientPage(clientId + 1))

    expect(page.client).toBeNull()
    expect(page.quotes).toEqual([])
  })
})

describe("getNewQuotePage", () => {
  it("reads the clients and the products to choose from, without a quote when there is no number", async () => {
    const page = await run(getNewQuotePage(undefined))

    expect(page.clients.map((client) => client.id)).toEqual([clientId])
    expect(page.products).toEqual([])
    expect(page.quote).toBeNull()
  })

  it("reads the draft a piece is added to, or null when there is no quote with this number", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")

    expect((await run(getNewQuotePage(number))).quote?.quoteNumber).toBe(number)
    expect((await run(getNewQuotePage("D-20261209-02"))).quote).toBeNull()
  })
})

describe("createProductQuote", () => {
  // A product of the catalog on the plate of 4 copies of 20 g: 40 % of real
  // margin, its own minutes.
  const productFields = {
    name: "Silencieux",
    designMinutes: 0,
    slicerMinutes: 15,
    launchMinutes: 5,
    removalMinutes: 6,
    finishingMinutes: 12,
    qualityMinutes: 5,
    realMarginPercent: 40
  }
  let productId: number
  beforeEach(async () => {
    productId = await run(addProduct({ ...productFields, slicedFileId }))
  })

  const productInput = (
    more: Partial<NewProductQuoteFields> = {}
  ): NewProductQuoteFields => ({
    clientId,
    subject: "Silencieux pour Garage Moreau",
    productId,
    spoolId: 1,
    printerId: 1,
    quantity: 10,
    ...more
  })

  const createProductAt = (isoTime: string, quote = productInput()) =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse(isoTime))
        return yield* Effect.orDie(createProductQuote(quote))
      }).pipe(Effect.provide(TestClock.layer()))
    )

  const minutesOf = (line: QuoteLineView | undefined) =>
    line?.laborGroups.flatMap((group) =>
      group.steps.map((step) => step.minutesPerUnit)
    )

  it("takes the product's G-code, name, minutes and real margin into the line", async () => {
    const quote = await run(
      getQuote(await createProductAt("2026-12-09T09:00:00Z"))
    )

    expect(quote).toMatchObject({
      quoteNumber: "D-20261209-01",
      status: "draft",
      subject: "Silencieux pour Garage Moreau"
    })
    const line = quote?.lines[0]
    expect(line).toMatchObject({
      name: "Silencieux",
      quantity: 10,
      realMarginPercent: 40,
      // The product's plate: 10 pieces of 20 g at 4 copies a plate.
      filamentGrams: 200,
      plates: 3,
      plateMinutes: 120,
      fromProduct: true
    })
    expect(minutesOf(line)).toEqual([0, 15, 5, 6, 12, 5])
    // Same plate as the one-off part, other minutes: 15 + 15 + 60 + 120 + 50.
    expect(line?.laborMinutes).toBe(260)
    expect(line?.costs.slice(0, 3)).toEqual([
      { item: "filament", amountCents: 500 },
      { item: "electricity", amountCents: 24 },
      { item: "machineWear", amountCents: 156 }
    ])
  })

  it("shows the product's minutes on a draft without letting them be typed", async () => {
    const quote = await run(
      getQuote(await createProductAt("2026-12-09T09:00:00Z"))
    )

    expect(quote?.status).toBe("draft")
    expect(quote?.lines[0]?.laborEditable).toBe(false)
  })

  it("takes the new minutes of a product edited since", async () => {
    await run(
      updateProduct(productId, {
        ...productFields,
        slicedFileId,
        finishingMinutes: 20
      })
    )

    const quote = await run(
      getQuote(await createProductAt("2026-12-09T09:00:00Z"))
    )

    expect(minutesOf(quote?.lines[0])).toEqual([0, 15, 5, 6, 20, 5])
  })

  it("keeps the quote as it was when the product is edited, then archived", async () => {
    const number = await createProductAt("2026-12-09T09:00:00Z")
    const before = await run(getQuote(number))
    const otherPlate = await run(
      addSlicedFile({ ...plate, copies: 1, printSeconds: 3600 })
    )

    await run(
      updateProduct(productId, {
        name: "Silencieux long",
        slicedFileId: otherPlate.id,
        designMinutes: 30,
        slicerMinutes: 30,
        launchMinutes: 30,
        removalMinutes: 30,
        finishingMinutes: 30,
        qualityMinutes: 30,
        realMarginPercent: 80
      })
    )
    expect(await run(getQuote(number))).toEqual(before)

    await run(archiveProduct(productId, new Date("2026-12-10T09:00:00Z")))
    expect(await run(getQuote(number))).toEqual(before)
  })

  it("dies on an archived or unknown product, never offered to a new quote", async () => {
    await run(archiveProduct(productId, new Date("2026-12-10T09:00:00Z")))

    for (const id of [productId, 9]) {
      const exit = await run(
        Effect.exit(
          Effect.orDie(createProductQuote(productInput({ productId: id })))
        )
      )
      expect(exit._tag).toBe("Failure")
      if (exit._tag === "Failure")
        expect(Cause.pretty(exit.cause)).toContain("No product")
    }
  })

  it("fails with the typed error of a spool without a price per kg", async () => {
    resetSpoolsFake([{ ...spool, netWeightGrams: 0 }])

    expect(await runResult(createProductQuote(productInput()))).toEqual({
      ok: false,
      error: "MissingSpoolPrice"
    })
  })

  it("keeps a product's line and its minutes when its spool changes", async () => {
    resetSpoolsFake([spool, otherSpool])
    const number = await createProductAt("2026-12-09T09:00:00Z")
    const before = (await run(getQuote(number)))?.lines[0]

    expect(
      await runResult(
        editQuoteLine(number, 1, {
          spoolId: 2,
          printerId: 1,
          otherCostsCents: 0,
          quantity: 10,
          realMarginPercent: 40
        })
      )
    ).toEqual({ ok: true, value: { repriced: true } })

    const after = (await run(getQuote(number)))?.lines[0]
    expect(after).toMatchObject({
      spoolName: "PLA Prusament noir",
      fromProduct: true,
      laborEditable: false
    })
    expect(minutesOf(after)).toEqual(minutesOf(before))
  })

  it("never takes typed minutes on a product's line", async () => {
    const number = await createProductAt("2026-12-09T09:00:00Z")

    await expectDefect(
      setLineMinutes(number, 1, {
        designMinutes: 30,
        slicerMinutes: 10,
        launchMinutes: 5,
        removalMinutes: 3,
        finishingMinutes: 10,
        qualityMinutes: 2
      }),
      "No one-off part"
    )
    expect(minutesOf((await run(getQuote(number)))?.lines[0])).toEqual([
      0, 15, 5, 6, 12, 5
    ])
  })

  it("changes the quantity of a product's line, its real margin the product's", async () => {
    const number = await createProductAt("2026-12-09T09:00:00Z")
    const changes = {
      spoolId: 1,
      printerId: 1,
      otherCostsCents: 0,
      quantity: 20,
      realMarginPercent: 40
    }

    expect(await runResult(editQuoteLine(number, 1, changes))).toEqual({
      ok: true,
      value: { repriced: true }
    })
    expect((await run(getQuote(number)))?.lines[0]).toMatchObject({
      quantity: 20,
      plates: 5,
      realMarginPercent: 40,
      fromProduct: true
    })

    await expectDefect(
      editQuoteLine(number, 1, { ...changes, realMarginPercent: 60 }),
      "No one-off part"
    )
    expect((await run(getQuote(number)))?.lines[0]?.realMarginPercent).toBe(40)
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

describe("adjustQuote", () => {
  const adjustments = {
    rushSurchargePercent: 20,
    discountPercent: 10,
    depositPercent: 30,
    leadTimeBusinessDays: 15,
    validityDays: 45
  }

  it("opens without rush surcharge or discount, with the minimum price of the settings", async () => {
    const quote = await run(getQuote(await createAt("2026-12-09T09:00:00Z")))
    expect(quote).toMatchObject({
      rushSurchargePercent: 0,
      discountPercent: 0,
      minimumPriceCents: 2000,
      minimumPriceApplied: false
    })

    resetSettingsFake()
    const bare = await run(getQuote(await createAt("2026-12-09T10:00:00Z")))
    expect(bare?.minimumPriceCents).toBe(0)
  })

  it("saves the adjustments of a draft: the rush surcharge raises the total, the discount lowers it", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    const before = await run(getQuote(number))
    if (!before) throw new Error("The quote was not created")

    expect(await runResult(adjustQuote(number, adjustments))).toEqual({
      ok: true,
      value: undefined
    })

    const after = await run(getQuote(number))
    const total = Math.round((before.totalCents * 120 * 90) / 10000)
    expect(after).toMatchObject({
      ...adjustments,
      subtotalCents: before.totalCents,
      totalCents: total,
      costPriceCents: before.costPriceCents,
      netProfitCents: total - before.costPriceCents,
      depositCents: Math.round((total * 30) / 100),
      balanceCents: total - Math.round((total * 30) / 100)
    })
    expect(after?.totalCents).toBeGreaterThan(before.totalCents)
  })

  it("keeps the minimum price of the quote when the settings change later", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    resetSettingsFake({ ...savedSettings, minimumPriceCents: 9_999_999 })

    await runResult(adjustQuote(number, adjustments))

    expect(await run(getQuote(number))).toMatchObject({
      minimumPriceCents: 2000,
      minimumPriceApplied: false
    })
  })

  it("refuses to adjust a quote that is no longer a draft, and changes nothing", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    setFakeQuoteStatus(1, "sent")

    expect(await runResult(adjustQuote(number, adjustments))).toEqual({
      ok: false,
      error: "QuoteNotDraft"
    })
    expect(await run(getQuote(number))).toMatchObject({
      rushSurchargePercent: 0,
      discountPercent: 0,
      depositPercent: 40,
      leadTimeBusinessDays: 5,
      validityDays: 60
    })
  })

  it("refuses a quote sent between the status check and the update, and keeps it as sent", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    const quotesFake = await import("@/data/quotes.repository.fake")
    const update = quotesFake.updateQuoteAdjustments
    const spy = vi
      .spyOn(quotesFake, "updateQuoteAdjustments")
      .mockImplementationOnce((id, values) => {
        setFakeQuoteStatus(id, "sent")
        return update(id, values)
      })

    expect(await runResult(adjustQuote(number, adjustments))).toEqual({
      ok: false,
      error: "QuoteNotDraft"
    })
    spy.mockRestore()
    expect(await run(getQuote(number))).toMatchObject({
      status: "sent",
      discountPercent: 0
    })
  })

  it("dies on a quote number the screen could not have sent", async () => {
    for (const number of ["D-20261209-07", "not-a-number"]) {
      const exit = await run(
        Effect.exit(Effect.result(adjustQuote(number, adjustments)))
      )
      expect(exit._tag, number).toBe("Failure")
      if (exit._tag === "Failure")
        expect(Cause.pretty(exit.cause)).toContain("No quote")
    }
  })
})

// Runs a service and expects it to die with this defect.
async function expectDefect<E>(
  effect: Effect.Effect<unknown, E, Database>,
  defect: string
) {
  const exit = await run(Effect.exit(Effect.orDie(effect)))
  expect(exit._tag, defect).toBe("Failure")
  if (exit._tag === "Failure")
    expect(Cause.pretty(exit.cause)).toContain(defect)
}

describe("editQuote", () => {
  it("changes the client and the subject of a draft", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    const otherClientId = await run(
      addClient({
        company: "Boutique Tactical Lyon",
        contactLastName: null,
        contactFirstName: null,
        email: "commandes@tactical-lyon.fr",
        address: null
      })
    )

    expect(
      await runResult(
        editQuote(number, {
          clientId: otherClientId,
          subject: "Pièces de rechange"
        })
      )
    ).toEqual({ ok: true, value: undefined })

    expect(await run(getQuote(number))).toMatchObject({
      clientId: otherClientId,
      clientName: "Boutique Tactical Lyon",
      clientEmail: "commandes@tactical-lyon.fr",
      subject: "Pièces de rechange",
      totalCents: 17660
    })
  })

  it("refuses to change a quote that is no longer a draft, and changes nothing", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    setFakeQuoteStatus(1, "sent")

    expect(
      await runResult(editQuote(number, { clientId, subject: "Autre objet" }))
    ).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect((await run(getQuote(number)))?.subject).toBe("Supports de téléphone")
  })

  it("dies on a quote or a client the screen could not have sent", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")

    await expectDefect(
      editQuote("D-20261209-07", { clientId, subject: "Autre objet" }),
      "No quote"
    )
    await expectDefect(
      editQuote(number, { clientId: 99, subject: "Autre objet" }),
      "No client"
    )
  })
})

// A PLA spool at 50 € the kg, and a printer drawing 400 W, at 0,20 €/h of
// depreciation, without wear parts.
const otherSpool: Spool = {
  ...spool,
  id: 2,
  material: "PLA",
  colorName: "noir",
  color: "#000000",
  purchasePriceCents: 5000
}
const otherPrinter = { ...printer, model: "Bambu X1C", powerWatts: 400 }

describe("editQuoteLine", () => {
  const unchanged = {
    spoolId: 1,
    printerId: 1,
    otherCostsCents: 0,
    quantity: 10,
    realMarginPercent: 50
  }
  let number: string
  beforeEach(async () => {
    resetSpoolsFake([spool, otherSpool])
    resetPrintersFake([printer, otherPrinter], wearParts)
    number = await createAt("2026-12-09T09:00:00Z")
  })
  const line = async () => (await run(getQuote(number)))?.lines[0]
  const cost = async (item: string) =>
    (await line())?.costs.find((each) => each.item === item)?.amountCents

  it("recalculates the cost price and the price with another spool", async () => {
    expect(
      await runResult(editQuoteLine(number, 1, { ...unchanged, spoolId: 2 }))
    ).toEqual({ ok: true, value: { repriced: true } })

    // 200 g at 50 € the kg instead of 25 €.
    expect(await line()).toMatchObject({
      spoolId: 2,
      spoolName: "PLA Prusament noir",
      costPriceCents: 9330,
      salePriceCents: 18660,
      unitPriceCents: 1866
    })
    expect(await cost("filament")).toBe(1000)
    expect((await run(getQuote(number)))?.totalCents).toBe(18660)
  })

  it("recalculates the cost price and the price with another printer", async () => {
    await runResult(editQuoteLine(number, 1, { ...unchanged, printerId: 2 }))

    // 3 plates × 0,4 kW × 2 h at 0,20 €; 6 h × 0,20 € without wear parts.
    expect(await line()).toMatchObject({
      printerId: 2,
      printerModel: "Bambu X1C",
      costPriceCents: 8818,
      salePriceCents: 17636
    })
    expect(await cost("electricity")).toBe(48)
    expect(await cost("machineWear")).toBe(120)
  })

  it("adds the other costs to the cost price, and recalculates the price", async () => {
    await runResult(
      editQuoteLine(number, 1, { ...unchanged, otherCostsCents: 1250 })
    )

    expect(await line()).toMatchObject({
      otherCostsCents: 1250,
      costPriceCents: 10080,
      salePriceCents: 20160
    })
    expect(await cost("otherCosts")).toBe(1250)
  })

  it("recalculates a line with another spool or printer with the settings of the moment", async () => {
    resetSettingsFake({ ...savedSettings, laborRateSlicerCents: 9000 })

    await runResult(editQuoteLine(number, 1, { ...unchanged, spoolId: 2 }))

    // The slicer's 10 min at 90 €/h instead of 30 €/h.
    expect(await cost("labor")).toBe(8250)
  })

  it("keeps what the line was calculated with when only its other costs change", async () => {
    resetSettingsFake({
      ...savedSettings,
      laborRateSlicerCents: 9000,
      kwhPriceTenThousandths: 4000
    })

    await runResult(
      editQuoteLine(number, 1, { ...unchanged, otherCostsCents: 100 })
    )

    expect(await cost("labor")).toBe(7250)
    expect(await cost("electricity")).toBe(24)
    expect((await line())?.costPriceCents).toBe(8930)
  })

  it("prices another spool at the price per kg of the last spool bought of its reference", async () => {
    // Another PLA noir bought later, at 75 € the kg.
    resetSpoolsFake([
      spool,
      otherSpool,
      { ...otherSpool, id: 3, purchasePriceCents: 7500 }
    ])

    await runResult(editQuoteLine(number, 1, { ...unchanged, spoolId: 2 }))

    expect(await cost("filament")).toBe(1500)
  })

  it("fails with a typed error when the spool or the printer chosen is archived", async () => {
    resetSpoolsFake([spool, { ...otherSpool, archivedAt: new Date() }])
    expect(
      await runResult(editQuoteLine(number, 1, { ...unchanged, spoolId: 2 }))
    ).toEqual({ ok: false, error: "ArchivedSpool" })

    resetSpoolsFake([spool, otherSpool])
    await run(archivePrinter(2, new Date()))
    expect(
      await runResult(editQuoteLine(number, 1, { ...unchanged, printerId: 2 }))
    ).toEqual({ ok: false, error: "ArchivedPrinter" })
  })

  it("warns about the stock of the spool chosen instead", async () => {
    // 200 g counted, 150 g on the PLA spool.
    resetSpoolsFake([spool, { ...otherSpool, netWeightGrams: 150 }])
    expect((await run(getQuote(number)))?.stockShortages).toEqual([])

    await runResult(editQuoteLine(number, 1, { ...unchanged, spoolId: 2 }))

    expect((await run(getQuote(number)))?.stockShortages).toEqual([
      { spoolName: "PLA Prusament noir", neededGrams: 200, remainingGrams: 150 }
    ])
  })

  it("refuses to change a line of a quote that is no longer a draft, and changes nothing", async () => {
    setFakeQuoteStatus(1, "sent")

    expect(
      await runResult(
        editQuoteLine(number, 1, {
          spoolId: 2,
          printerId: 2,
          otherCostsCents: 1250,
          quantity: 20,
          realMarginPercent: 60
        })
      )
    ).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect(await line()).toMatchObject({
      spoolId: 1,
      printerId: 1,
      otherCostsCents: 0,
      quantity: 10,
      realMarginPercent: 50,
      costPriceCents: 8830
    })
  })

  it("recalculates the plates, the filament, the costs and the labor of another quantity", async () => {
    expect(
      await runResult(editQuoteLine(number, 1, { ...unchanged, quantity: 20 }))
    ).toEqual({ ok: true, value: { repriced: true } })

    // 5 plates of 2 h, 400 g; labor: 10 min of slicer, 5 min on each plate,
    // 3 + 5 min at 30 €/h and 2 min at 60 €/h on each of the 20 pieces.
    expect(await line()).toMatchObject({
      quantity: 20,
      plates: 5,
      filamentGrams: 400,
      printSeconds: 36000,
      costs: [
        { item: "filament", amountCents: 1000 },
        { item: "electricity", amountCents: 40 },
        { item: "machineWear", amountCents: 260 },
        { item: "failures", amountCents: 0 },
        { item: "consumables", amountCents: 100 },
        { item: "fixedCosts", amountCents: 1400 },
        { item: "labor", amountCents: 13750 },
        { item: "otherCosts", amountCents: 0 }
      ],
      costPriceCents: 16550,
      salePriceCents: 33100,
      unitPriceCents: 1655
    })
  })

  it("recalculates the price with another real margin, the cost price unchanged", async () => {
    await runResult(
      editQuoteLine(number, 1, { ...unchanged, realMarginPercent: 60 })
    )

    // 88,30 € / (1 − 60 %).
    expect(await line()).toMatchObject({
      realMarginPercent: 60,
      costPriceCents: 8830,
      salePriceCents: 22075
    })
    expect((await run(getQuote(number)))?.totalCents).toBe(22075)
  })

  it("keeps what the line was calculated with when only its real margin changes", async () => {
    resetSettingsFake({ ...savedSettings, laborRateSlicerCents: 9000 })

    expect(
      await runResult(
        editQuoteLine(number, 1, { ...unchanged, realMarginPercent: 60 })
      )
    ).toEqual({ ok: true, value: { repriced: false } })

    expect(await cost("labor")).toBe(7250)
    expect((await line())?.costPriceCents).toBe(8830)
  })

  it("recalculates another quantity with the settings of the moment", async () => {
    resetSettingsFake({
      ...savedSettings,
      kwhPriceTenThousandths: 4000,
      laborRateSlicerCents: 9000
    })

    expect(
      await runResult(editQuoteLine(number, 1, { ...unchanged, quantity: 20 }))
    ).toEqual({ ok: true, value: { repriced: true } })

    // 5 plates × 0,2 kW × 2 h at 0,40 € the kWh; the slicer's 10 min at 90 €/h.
    expect(await line()).toMatchObject({ quantity: 20, plates: 5 })
    expect(await cost("electricity")).toBe(80)
    expect(await cost("labor")).toBe(14750)
  })

  it("recalculates another quantity with the settings of the moment when the spool changes too", async () => {
    resetSettingsFake({ ...savedSettings, laborRateSlicerCents: 9000 })

    await runResult(
      editQuoteLine(number, 1, { ...unchanged, spoolId: 2, quantity: 20 })
    )

    // 400 g at 50 € the kg; the slicer's 10 min at 90 €/h.
    expect(await line()).toMatchObject({ quantity: 20, plates: 5 })
    expect(await cost("filament")).toBe(2000)
    expect(await cost("labor")).toBe(14750)
  })

  it("warns about the stock for the new quantity", async () => {
    // 200 g counted, then 1 200 g, on the 1 000 g of the spool.
    expect((await run(getQuote(number)))?.stockShortages).toEqual([])

    await runResult(editQuoteLine(number, 1, { ...unchanged, quantity: 60 }))

    expect((await run(getQuote(number)))?.stockShortages).toEqual([
      {
        spoolName: "PETG Prusament orange",
        neededGrams: 1200,
        remainingGrams: 1000
      }
    ])
  })

  it("fails with a typed error on a spool without a price per kg or a printer without a rate", async () => {
    resetSpoolsFake([spool, { ...otherSpool, netWeightGrams: 0 }])
    expect(
      await runResult(editQuoteLine(number, 1, { ...unchanged, spoolId: 2 }))
    ).toEqual({ ok: false, error: "MissingSpoolPrice" })

    resetPrintersFake([printer, { ...otherPrinter, lifetimeMinutes: 0 }])
    expect(
      await runResult(editQuoteLine(number, 1, { ...unchanged, printerId: 2 }))
    ).toEqual({ ok: false, error: "MissingPrinterRate" })
    expect((await line())?.costPriceCents).toBe(8830)
  })

  it("dies on a quote, a line, a spool or a printer the screen could not have sent", async () => {
    await expectDefect(editQuoteLine("D-20261209-07", 1, unchanged), "No quote")
    await expectDefect(editQuoteLine(number, 9, unchanged), "No line")
    await expectDefect(
      editQuoteLine(number, 1, { ...unchanged, spoolId: 9 }),
      "No spool"
    )
    await expectDefect(
      editQuoteLine(number, 1, { ...unchanged, printerId: 9 }),
      "No printer"
    )
  })
})

describe("setLineMinutes", () => {
  const minutes = {
    designMinutes: 30,
    slicerMinutes: 10,
    launchMinutes: 5,
    removalMinutes: 3,
    finishingMinutes: 10,
    qualityMinutes: 2
  }

  it("recalculates the labor of a one-off part with its new minutes", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")

    expect(await runResult(setLineMinutes(number, 1, minutes))).toEqual({
      ok: true,
      value: undefined
    })

    const line = (await run(getQuote(number)))?.lines[0]
    // + 30 min of design at 30 €/h, + 5 min of finishing on each of the 10
    // pieces at 30 €/h.
    expect(line?.costs).toContainEqual({ item: "labor", amountCents: 11250 })
    expect(line?.laborGroups[0]?.steps[0]).toEqual({
      step: "design",
      minutesPerUnit: 30,
      minutes: 30,
      rateCents: 3000,
      amountCents: 1500
    })
    expect(line).toMatchObject({
      laborMinutes: 205,
      costPriceCents: 12830,
      salePriceCents: 25660
    })
  })

  it("refuses to change the minutes of a quote that is no longer a draft", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    setFakeQuoteStatus(1, "sent")

    expect(await runResult(setLineMinutes(number, 1, minutes))).toEqual({
      ok: false,
      error: "QuoteNotDraft"
    })
    expect((await run(getQuote(number)))?.lines[0]?.laborMinutes).toBe(125)
  })

  it("dies on a quote or a line the screen could not have sent", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")

    await expectDefect(setLineMinutes("D-20261209-07", 1, minutes), "No quote")
    await expectDefect(setLineMinutes(number, 9, minutes), "No line")
  })
})

describe("listQuoteChoices", () => {
  it("offers the clients, spools and printers in service, never an archived one", async () => {
    const archivedClientId = await run(
      addClient({
        company: "Ancien client",
        contactLastName: null,
        contactFirstName: null,
        email: "ancien@example.fr",
        address: null
      })
    )
    await run(archiveClient(archivedClientId, new Date()))
    resetSpoolsFake([spool, { ...otherSpool, archivedAt: new Date() }])
    resetPrintersFake([printer, otherPrinter], wearParts)
    await run(archivePrinter(2, new Date()))

    expect(await run(listQuoteChoices)).toEqual({
      clients: [{ id: clientId, name: "Garage Moreau" }],
      spools: [{ id: 1, name: "PETG Prusament orange" }],
      printers: [{ id: 1, model: "Voron 2.4 350" }]
    })
  })
})

describe("a draft sent while it is being edited", () => {
  const minutes = {
    designMinutes: 30,
    slicerMinutes: 10,
    launchMinutes: 5,
    removalMinutes: 3,
    finishingMinutes: 10,
    qualityMinutes: 2
  }

  // Sends the quote between the status check and the update of its line.
  async function lineSentInBetween(
    edit: (number: string) => Effect.Effect<void, { _tag: string }, Database>
  ) {
    const number = await createAt("2026-12-09T09:00:00Z")
    const quotesFake = await import("@/data/quotes.repository.fake")
    const update = quotesFake.updateQuoteLine
    const spy = vi
      .spyOn(quotesFake, "updateQuoteLine")
      .mockImplementationOnce((id, changes) => {
        setFakeQuoteStatus(1, "sent")
        return update(id, changes)
      })
    const result = await runResult(edit(number))
    spy.mockRestore()
    return { number, result }
  }

  it("refuses another client and subject, and keeps the quote as sent", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    const quotesFake = await import("@/data/quotes.repository.fake")
    const update = quotesFake.updateQuoteDetails
    const spy = vi
      .spyOn(quotesFake, "updateQuoteDetails")
      .mockImplementationOnce((id, details) => {
        setFakeQuoteStatus(id, "sent")
        return update(id, details)
      })
    const result = await runResult(
      editQuote(number, { clientId, subject: "Autre objet" })
    )
    spy.mockRestore()

    expect(result).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect(await run(getQuote(number))).toMatchObject({
      status: "sent",
      subject: "Supports de téléphone"
    })
  })

  it("refuses the changes of a line, and keeps it as calculated", async () => {
    const { number, result } = await lineSentInBetween((each) =>
      editQuoteLine(each, 1, {
        spoolId: 1,
        printerId: 1,
        otherCostsCents: 500,
        quantity: 10,
        realMarginPercent: 50
      })
    )

    expect(result).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect((await run(getQuote(number)))?.lines[0]?.otherCostsCents).toBe(0)
  })

  it("refuses new minutes, and keeps the line's", async () => {
    const { number, result } = await lineSentInBetween((each) =>
      setLineMinutes(each, 1, minutes)
    )

    expect(result).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect((await run(getQuote(number)))?.lines[0]?.laborMinutes).toBe(125)
  })
})

describe("addQuoteLine", () => {
  // A second piece on the same plate: 4 pieces at 40 % of real margin.
  const piece = (
    more: Partial<NewQuoteLineFields> = {}
  ): NewQuoteLineFields => ({
    slicedFileId,
    spoolId: 1,
    printerId: 1,
    name: "cable-clip",
    quantity: 4,
    realMarginPercent: 40,
    ...more
  })
  let number: string
  beforeEach(async () => {
    number = await createAt("2026-12-09T09:00:00Z")
  })

  it("adds a one-off part to a draft, priced as on a new quote, and gives back its line", async () => {
    expect(await runResult(addQuoteLine(number, piece()))).toEqual({
      ok: true,
      value: 2
    })

    const quote = await run(getQuote(number))
    expect(quote?.lines.map((line) => line.name)).toEqual([
      "phone-stand",
      "cable-clip"
    ])
    // The same piece on a quote of its own: the same calculation.
    const alone = await createAt(
      "2026-12-09T10:00:00Z",
      input({ ...piece(), subject: "Clips" })
    )
    const created = (await run(getQuote(alone)))?.lines[0]
    expect(quote?.lines[1]).toEqual({ ...created, id: 2 })
    expect(quote?.lines[1]).toMatchObject({
      quantity: 4,
      realMarginPercent: 40,
      fromProduct: false,
      laborEditable: true,
      otherCostsCents: 0,
      plates: 1,
      filamentGrams: 80,
      costPriceCents: 3710,
      salePriceCents: 6183,
      unitPriceCents: 1546
    })
  })

  it("keeps the lines already there as they were calculated", async () => {
    const before = (await run(getQuote(number)))?.lines[0]
    resetSettingsFake({ ...savedSettings, kwhPriceTenThousandths: 4000 })

    await runResult(addQuoteLine(number, piece()))

    const quote = await run(getQuote(number))
    expect(quote?.lines[0]).toEqual(before)
    // The new piece with the settings of the moment: 1 plate × 0,2 kW × 2 h
    // at 0,40 €.
    expect(quote?.lines[1]?.costs[1]).toEqual({
      item: "electricity",
      amountCents: 16
    })
  })

  it("sums the prices of the lines into the total, before the adjustments", async () => {
    await runResult(addQuoteLine(number, piece()))

    // 176,60 € + 61,83 €; costs 88,30 € + 37,10 €.
    expect(await run(getQuote(number))).toMatchObject({
      subtotalCents: 23843,
      rushSurchargeCents: 0,
      discountCents: 0,
      minimumPriceApplied: false,
      totalCents: 23843,
      costPriceCents: 12540,
      netProfitCents: 11303,
      // 6 h + 2 h of printing, 125 + 55 min of labor.
      timeSpentMinutes: 660
    })
  })

  it("warns about the stock for the filament of every piece of the reference", async () => {
    // 200 g + 80 g needed, 250 g on the spool.
    resetSpoolsFake([{ ...spool, netWeightGrams: 250 }])
    expect((await run(getQuote(number)))?.stockShortages).toEqual([])

    await runResult(addQuoteLine(number, piece()))

    expect((await run(getQuote(number)))?.stockShortages).toEqual([
      {
        spoolName: "PETG Prusament orange",
        neededGrams: 280,
        remainingGrams: 250
      }
    ])
  })

  it("refuses a quote that is no longer a draft, and adds nothing", async () => {
    setFakeQuoteStatus(1, "sent")

    expect(await runResult(addQuoteLine(number, piece()))).toEqual({
      ok: false,
      error: "QuoteNotDraft"
    })
    expect((await run(getQuote(number)))?.lines).toHaveLength(1)
  })

  it("refuses a quote sent between the status check and the addition", async () => {
    const quotesFake = await import("@/data/quotes.repository.fake")
    const add = quotesFake.addQuoteLine
    const spy = vi
      .spyOn(quotesFake, "addQuoteLine")
      .mockImplementationOnce((quoteId, line) => {
        setFakeQuoteStatus(quoteId, "sent")
        return add(quoteId, line)
      })
    const result = await runResult(addQuoteLine(number, piece()))
    spy.mockRestore()

    expect(result).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect((await run(getQuote(number)))?.lines).toHaveLength(1)
  })

  it("fails with a typed error on a spool without a price per kg or a printer without a rate", async () => {
    resetSpoolsFake([{ ...spool, netWeightGrams: 0 }])
    expect(await runResult(addQuoteLine(number, piece()))).toEqual({
      ok: false,
      error: "MissingSpoolPrice"
    })

    resetSpoolsFake([spool])
    resetPrintersFake([{ ...printer, lifetimeMinutes: 0 }])
    expect(await runResult(addQuoteLine(number, piece()))).toEqual({
      ok: false,
      error: "MissingPrinterRate"
    })
    expect((await run(getQuote(number)))?.lines).toHaveLength(1)
  })

  it("dies on a quote, a file, a spool or a printer the screen could not have sent", async () => {
    await expectDefect(addQuoteLine("D-20261209-07", piece()), "No quote")
    await expectDefect(addQuoteLine("D-2026", piece()), "No quote")
    await expectDefect(
      addQuoteLine(number, piece({ slicedFileId: 99 })),
      "No sliced file"
    )
    await expectDefect(addQuoteLine(number, piece({ spoolId: 9 })), "No spool")
    await expectDefect(
      addQuoteLine(number, piece({ printerId: 9 })),
      "No printer"
    )
  })
})

describe("addProductQuoteLine", () => {
  // A product of the catalog on the same plate: 40 % of real margin, its own
  // minutes.
  let productId: number
  beforeEach(async () => {
    productId = await run(
      addProduct({
        name: "Silencieux",
        slicedFileId,
        designMinutes: 0,
        slicerMinutes: 15,
        launchMinutes: 5,
        removalMinutes: 6,
        finishingMinutes: 12,
        qualityMinutes: 5,
        realMarginPercent: 40
      })
    )
  })
  const productPiece = (
    more: Partial<NewProductQuoteLineFields> = {}
  ): NewProductQuoteLineFields => ({
    productId,
    spoolId: 1,
    printerId: 1,
    quantity: 10,
    ...more
  })

  it("adds a product of the catalog to a draft, with its G-code, name, minutes and real margin", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")

    expect(
      await runResult(addProductQuoteLine(number, productPiece()))
    ).toEqual({ ok: true, value: 2 })

    const line = (await run(getQuote(number)))?.lines[1]
    expect(line).toMatchObject({
      name: "Silencieux",
      quantity: 10,
      realMarginPercent: 40,
      filamentGrams: 200,
      plates: 3,
      fromProduct: true,
      laborEditable: false,
      // 15 + 15 + 60 + 120 + 50 min.
      laborMinutes: 260
    })
  })

  it("refuses a quote that is no longer a draft", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    setFakeQuoteStatus(1, "sent")

    expect(
      await runResult(addProductQuoteLine(number, productPiece()))
    ).toEqual({ ok: false, error: "QuoteNotDraft" })
  })

  it("dies on an archived or unknown product, never offered", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    await run(archiveProduct(productId, new Date("2026-12-10T09:00:00Z")))

    await expectDefect(
      addProductQuoteLine(number, productPiece()),
      "No product"
    )
    await expectDefect(
      addProductQuoteLine(number, productPiece({ productId: 9 })),
      "No product"
    )
  })
})

describe("reviseQuote", () => {
  const adjustments = {
    rushSurchargePercent: 20,
    discountPercent: 10,
    depositPercent: 30,
    leadTimeBusinessDays: 15,
    validityDays: 45
  }

  // Modifies a sent quote at this time.
  const reviseAt = (isoTime: string, number: string) =>
    runResult(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse(isoTime))
        return yield* reviseQuote(number)
      }).pipe(Effect.provide(TestClock.layer()))
    )

  // A quote adjusted, with a second piece, then sent; gives back its number
  // and what it showed before it was sent.
  async function sentQuote() {
    const number = await createAt("2026-12-09T09:00:00Z")
    await runResult(adjustQuote(number, adjustments))
    await runResult(
      addQuoteLine(number, {
        slicedFileId,
        spoolId: 1,
        printerId: 1,
        name: "cable-clip",
        quantity: 4,
        realMarginPercent: 40
      })
    )
    const before = await run(getQuote(number))
    if (!before) throw new Error("The quote was not created")
    setFakeQuoteStatus(1, "sent")
    return { number, before }
  }

  it("cancels a sent quote and copies it into a draft with the number of the day it is modified", async () => {
    const { number, before } = await sentQuote()
    await createAt("2026-12-10T08:00:00Z")

    expect(await reviseAt("2026-12-10T10:00:00Z", number)).toEqual({
      ok: true,
      value: "D-20261210-02"
    })

    const copy = await run(getQuote("D-20261210-02"))
    const {
      quoteNumber: _number,
      issuedOn: _issuedOn,
      validUntil: _validUntil,
      lines,
      ...copied
    } = before
    expect(copy).toEqual({
      ...copied,
      // A quote of its own.
      quoteId: expect.any(Number),
      quoteNumber: "D-20261210-02",
      status: "draft",
      issuedOn: "2026-12-10",
      validUntil: "2027-01-24",
      lines: lines.map((line) => ({ ...line, id: expect.any(Number) })),
      replacement: null
    })
    expect(copy?.quoteId).not.toBe(before?.quoteId)
    expect(copy?.lines.map((line) => line.id)).not.toContain(lines[0]?.id)
    expect(await run(getQuote(number))).toMatchObject({
      status: "cancelled",
      totalCents: before.totalCents
    })
  })

  it("copies the quote as it was calculated, even after a setting changed", async () => {
    const { number, before } = await sentQuote()
    resetSettingsFake({
      ...savedSettings,
      laborRateDesignCents: 9000,
      kwhPriceTenThousandths: 9000,
      minimumPriceCents: 9_999_999
    })

    const revised = await reviseAt("2026-12-10T10:00:00Z", number)
    const copy = await run(getQuote(revised.ok ? revised.value : ""))

    expect(copy).toMatchObject({
      costPriceCents: before.costPriceCents,
      totalCents: before.totalCents,
      minimumPriceCents: before.minimumPriceCents
    })
    expect(copy?.lines.map((line) => line.costs)).toEqual(
      before.lines.map((line) => line.costs)
    )
  })

  it("numbers the copy on the day of the settings' time zone", async () => {
    const { number } = await sentQuote()

    expect(await reviseAt("2026-12-10T23:30:00Z", number)).toEqual({
      ok: true,
      value: "D-20261211-01"
    })
  })

  it("refuses a quote that is not sent, and copies nothing", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")

    for (const status of [
      "draft",
      "accepted",
      "declined",
      "cancelled"
    ] as const) {
      setFakeQuoteStatus(1, status)
      expect(await reviseAt("2026-12-10T10:00:00Z", number), status).toEqual({
        ok: false,
        error: "QuoteNotSent"
      })
    }
    expect(fakeQuoteRows()).toHaveLength(1)
  })

  it("refuses a quote whose status changes during the copy, and keeps it", async () => {
    const { number } = await sentQuote()
    const quotesFake = await import("@/data/quotes.repository.fake")
    const replace = quotesFake.replaceSentQuote
    const spy = vi
      .spyOn(quotesFake, "replaceSentQuote")
      .mockImplementationOnce((id, issuedOn, cancelledAt) => {
        setFakeQuoteStatus(id, "accepted")
        return replace(id, issuedOn, cancelledAt)
      })

    const result = await reviseAt("2026-12-10T10:00:00Z", number)
    spy.mockRestore()

    expect(result).toEqual({ ok: false, error: "QuoteNotSent" })
    expect(fakeQuoteRows()).toHaveLength(1)
    expect((await run(getQuote(number)))?.status).toBe("accepted")
  })

  it("dies on a quote number the screen could not have sent", async () => {
    await expectDefect(reviseQuote("D-20261209-07"), "No quote")
    await expectDefect(reviseQuote("not-a-number"), "No quote")
  })
})

describe("getQuote of a replaced quote", () => {
  const reviseAt = (isoTime: string, number: string) =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse(isoTime))
        return yield* Effect.orDie(reviseQuote(number))
      }).pipe(Effect.provide(TestClock.layer()))
    )

  it("gives the day it was cancelled, in the settings' time zone, and the number of its new version", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    setFakeQuoteStatus(1, "sent")

    const copy = await reviseAt("2026-12-10T23:30:00Z", number)

    expect((await run(getQuote(number)))?.replacement).toEqual({
      cancelledOn: "2026-12-11",
      quoteNumber: copy
    })
    expect((await run(getQuote(copy)))?.replacement).toBeNull()
  })

  it("has no new version on a quote never replaced", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    expect((await run(getQuote(number)))?.replacement).toBeNull()

    setFakeQuoteStatus(1, "cancelled")
    expect((await run(getQuote(number)))?.replacement).toBeNull()
  })

  it("keeps the prices of the cancelled quote when its copy is modified", async () => {
    const number = await createAt("2026-12-09T09:00:00Z")
    setFakeQuoteStatus(1, "sent")
    const before = await run(getQuote(number))
    const copy = await reviseAt("2026-12-10T10:00:00Z", number)
    const copyLine = (await run(getQuote(copy)))?.lines[0]?.id ?? 0

    await runResult(
      adjustQuote(copy, {
        rushSurchargePercent: 50,
        discountPercent: 0,
        depositPercent: 30,
        leadTimeBusinessDays: 5,
        validityDays: 30
      })
    )
    await runResult(
      editQuoteLine(copy, copyLine, {
        spoolId: 1,
        printerId: 1,
        otherCostsCents: 500,
        quantity: 10,
        realMarginPercent: 50
      })
    )

    expect((await run(getQuote(copy)))?.totalCents).not.toBe(before?.totalCents)
    const cancelled = await run(getQuote(number))
    expect(cancelled?.totalCents).toBe(before?.totalCents)
    expect(cancelled?.lines).toEqual(
      before?.lines.map((line) => ({ ...line, laborEditable: false }))
    )
    expect(
      await runResult(
        adjustQuote(number, {
          rushSurchargePercent: 50,
          discountPercent: 0,
          depositPercent: 30,
          leadTimeBusinessDays: 5,
          validityDays: 30
        })
      )
    ).toEqual({ ok: false, error: "QuoteNotDraft" })
  })
})
