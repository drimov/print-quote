import { Effect } from "effect"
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
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import { addProduct, resetProductsFake } from "@/data/products.repository.fake"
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
import type { Spool } from "@/data/spool.repository"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import {
  addProductQuoteLine,
  addQuoteLine,
  createQuote,
  editQuoteLine,
  getQuote,
  recalculateQuote,
  setLineMinutes
} from "@/services/quotes.service"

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
  runOnFakes as run,
  runResultOnFakes as runResult
} from "@/services/__tests__/run-on-fakes"

const number = "D-20261209-01"

// A printer at 20 c/h of depreciation and 6 c/h of wear, drawing 200 W.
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

// A spool at 25 € the kg.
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

// Labor at 30 €/h, quality control at 60 €/h; 0,2000 € the kWh, 0,10 € of
// consumables and 1,40 € of fixed costs per print hour; 5 % of failures on
// PETG, a normal wear factor of 1.
const savedSettings = {
  ...laborRatesExample,
  ...electricityExample,
  kwhPriceTenThousandths: 2000,
  ...fixedCostsExample,
  ...failureRatesExample,
  failurePercentPetg: 0,
  ...wearFactorsExample,
  roundPrintTimeUp: false,
  ...quoteDefaultsExample,
  currency: "EUR",
  timeZone: "Europe/Paris"
}

let clientId: number
let slicedFileId: number

// A draft of 10 phone stands (4 copies of 20 g on a plate of 2 h), created on
// 9 December 2026: 88,30 € of cost price, 72,50 € of it labor.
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
      address: null
    })
  )
  slicedFileId = (
    await run(
      addSlicedFile({
        ...sampleValues,
        copies: 4,
        filamentHundredthsGrams: 8000,
        printSeconds: 2 * 3600
      })
    )
  ).id
  await run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-12-09T09:00:00Z"))
      return yield* Effect.orDie(
        createQuote({
          clientId,
          subject: "Supports de téléphone",
          slicedFileId,
          spoolId: 1,
          printerId: 1,
          name: "phone-stand",
          quantity: 10,
          realMarginPercent: 50
        })
      )
    }).pipe(Effect.provide(TestClock.layer()))
  )
})

const readQuote = async () => {
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

const changeSettings = (changes: Partial<typeof savedSettings>) =>
  resetSettingsFake({ ...savedSettings, ...changes })

const cost = (
  line: { costs: { item: string; amountCents: number }[] } | undefined,
  item: string
) => line?.costs.find((each) => each.item === item)?.amountCents

const closedStatuses: QuoteStatus[] = [
  "sent",
  "accepted",
  "declined",
  "cancelled"
]

describe("getQuote, a setting changed since the calculation", () => {
  it("does not warn right after the calculation", async () => {
    expect((await readQuote()).settingsChanged).toBe(false)
  })

  it.each([
    ["a labor rate", { laborRateSlicerCents: 9000 }],
    ["the kWh price", { kwhPriceTenThousandths: 4000 }],
    ["the consumables", { consumablesCentsPerHour: 50 }],
    ["the fixed costs", { rentCents: 30000 }],
    ["a failure rate", { failurePercentPetg: 10 }],
    ["a wear factor", { wearFactorNormalHundredths: 300 }]
  ])("warns after a change of %s, its prices unchanged", async (_, changes) => {
    changeSettings(changes)

    const quote = await readQuote()
    expect(quote.settingsChanged).toBe(true)
    expect(quote.lines[0]?.costPriceCents).toBe(8830)
    expect(quote.totalCents).toBe(17660)
  })

  it("warns after the print time rounding is turned on", async () => {
    await run(
      Effect.orDie(
        addQuoteLine(number, {
          slicedFileId: (
            await run(addSlicedFile({ ...sampleValues, printSeconds: 4380 }))
          ).id,
          spoolId: 1,
          printerId: 1,
          name: "clip",
          quantity: 2,
          realMarginPercent: 50
        })
      )
    )
    changeSettings({ roundPrintTimeUp: true })

    expect((await readQuote()).settingsChanged).toBe(true)
  })

  it("warns when the price per kg of the reference changed too", async () => {
    // Another orange PETG Prusament spool bought later, at 40 € the kg.
    resetSpoolsFake([spool, { ...spool, id: 2, purchasePriceCents: 4000 }])

    expect((await readQuote()).settingsChanged).toBe(true)
  })

  it("no longer warns once the setting is set back", async () => {
    changeSettings({ laborRateSlicerCents: 9000 })
    changeSettings({})

    expect((await readQuote()).settingsChanged).toBe(false)
  })

  it("does not warn on a line that can no longer be priced", async () => {
    resetSpoolsFake([{ ...spool, archivedAt: new Date() }])
    changeSettings({ laborRateSlicerCents: 9000 })

    expect((await readQuote()).settingsChanged).toBe(false)
  })

  it.each(closedStatuses)(
    "never warns on a %s quote, whose prices stay",
    async (status) => {
      setFakeQuoteStatus(1, status)
      changeSettings({ laborRateSlicerCents: 9000, kwhPriceTenThousandths: 0 })

      const quote = await readQuote()
      expect(quote.settingsChanged).toBe(false)
      expect(quote.lines[0]?.costPriceCents).toBe(8830)
      expect(quote.totalCents).toBe(17660)
    }
  )
})

describe("recalculateQuote", () => {
  it("prices every line with the settings of the moment, and the warning goes", async () => {
    await run(
      Effect.orDie(
        addQuoteLine(number, {
          slicedFileId,
          spoolId: 1,
          printerId: 1,
          name: "clip",
          quantity: 4,
          realMarginPercent: 40
        })
      )
    )
    const before = await readQuote()
    changeSettings({ laborRateSlicerCents: 9000 })

    expect(await runResult(recalculateQuote(number))).toEqual({
      ok: true,
      value: undefined
    })

    // The slicer's 10 min at 90 €/h instead of 30 €/h on each line.
    const quote = await readQuote()
    expect(quote.settingsChanged).toBe(false)
    expect(quote.lines[0]).toMatchObject({
      costPriceCents: 9830,
      salePriceCents: 19660
    })
    expect(cost(quote.lines[0], "labor")).toBe(8250)
    expect(cost(quote.lines[1], "labor")).toBe(
      (cost(before.lines[1], "labor") ?? 0) + 1000
    )
    expect(quote.lines[1]?.costPriceCents).toBe(
      (before.lines[1]?.costPriceCents ?? 0) + 1000
    )
    expect(quote.totalCents).toBeGreaterThan(before.totalCents)
  })

  it("takes the electricity of the moment into the line", async () => {
    changeSettings({ kwhPriceTenThousandths: 4000 })

    await runResult(recalculateQuote(number))

    // 3 plates × 0,2 kW × 2 h at 0,40 € instead of 0,20 €.
    expect(cost((await readQuote()).lines[0], "electricity")).toBe(48)
  })

  it("keeps the quantity, minutes, real margin, other costs and product of each line", async () => {
    await runResult(
      setLineMinutes(number, 1, {
        designMinutes: 30,
        slicerMinutes: 10,
        launchMinutes: 5,
        removalMinutes: 3,
        finishingMinutes: 10,
        qualityMinutes: 2
      })
    )
    await runResult(
      editQuoteLine(number, 1, {
        spoolId: 1,
        printerId: 1,
        otherCostsCents: 1250,
        quantity: 10,
        realMarginPercent: 50
      })
    )
    const productId = await run(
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
    await runResult(
      addProductQuoteLine(number, {
        productId,
        spoolId: 1,
        printerId: 1,
        quantity: 3
      })
    )
    const before = await readQuote()
    changeSettings({ laborRateSlicerCents: 9000 })

    await runResult(recalculateQuote(number))

    const keep = ({
      quantity,
      realMarginPercent,
      otherCostsCents,
      fromProduct,
      laborEditable,
      laborMinutes,
      name
    }: (typeof before.lines)[number]) => ({
      quantity,
      realMarginPercent,
      otherCostsCents,
      fromProduct,
      laborEditable,
      laborMinutes,
      name
    })
    expect((await readQuote()).lines.map(keep)).toEqual(before.lines.map(keep))
  })

  it.each(closedStatuses)(
    "refuses a %s quote, and changes nothing",
    async (status) => {
      setFakeQuoteStatus(1, status)
      changeSettings({ laborRateSlicerCents: 9000 })

      expect(await runResult(recalculateQuote(number))).toEqual({
        ok: false,
        error: "QuoteNotDraft"
      })
      expect((await readQuote()).lines[0]?.costPriceCents).toBe(8830)
    }
  )

  it("refuses a draft sent during the recalculation, and keeps its prices", async () => {
    changeSettings({ laborRateSlicerCents: 9000 })
    const quotesFake = await import("@/data/quotes.repository.fake")
    const reprice = quotesFake.repriceQuoteLines
    const spy = vi
      .spyOn(quotesFake, "repriceQuoteLines")
      .mockImplementationOnce((id, lines) => {
        setFakeQuoteStatus(id, "sent")
        return reprice(id, lines)
      })

    const result = await runResult(recalculateQuote(number))
    spy.mockRestore()

    expect(result).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect(await readQuote()).toMatchObject({ status: "sent" })
    expect((await readQuote()).lines[0]?.costPriceCents).toBe(8830)
  })

  it("fails with the typed error of a line that can no longer be priced, and changes nothing", async () => {
    resetSpoolsFake([{ ...spool, archivedAt: new Date() }])
    changeSettings({ laborRateSlicerCents: 9000 })

    expect(await runResult(recalculateQuote(number))).toEqual({
      ok: false,
      error: "ArchivedSpool"
    })
    expect((await readQuote()).lines[0]?.costPriceCents).toBe(8830)
  })
})
