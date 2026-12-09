import { sql } from "drizzle-orm"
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
import { jpegLogoBytes, pngLogoBytes } from "@/services/__tests__/logo-fixtures"

import {
  currencyAndTimeZoneExample,
  electricityExample,
  failureRatesExample,
  fixedCostsExample,
  laborRatesExample,
  quoteDefaultsExample,
  quoteHeaderExample,
  wearFactorsExample
} from "./settings-fixtures"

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

// The test database (TEST_DATABASE_URL), migrated once by the globalSetup and emptied before each test.
let db: Db
beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  db = openDatabase(url)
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

    it("has no production costs before the first save", async () => {
      expect(await run(repository.getProductionCosts)).toBeUndefined()
    })

    it("saves each production cost group and reads it back", async () => {
      await run(repository.saveLaborRates(laborRatesExample))
      await run(repository.saveElectricity(electricityExample))
      await run(repository.saveFailureRates(failureRatesExample))
      await run(repository.saveWearFactors(wearFactorsExample))
      await run(repository.savePrintTimeRounding({ roundPrintTimeUp: true }))
      expect(await run(repository.getProductionCosts)).toEqual({
        ...laborRatesExample,
        ...electricityExample,
        ...failureRatesExample,
        ...wearFactorsExample,
        roundPrintTimeUp: true
      })
    })

    it("keeps the 4 decimals of the kWh price", async () => {
      await run(
        repository.saveElectricity({
          kwhPriceTenThousandths: 1948,
          consumablesCentsPerHour: 10
        })
      )
      expect(
        (await run(repository.getProductionCosts))?.kwhPriceTenThousandths
      ).toBe(1948)
    })

    it("leaves the unsaved groups empty", async () => {
      await run(repository.saveElectricity(electricityExample))
      expect(await run(repository.getProductionCosts)).toEqual({
        laborRateDesignCents: null,
        laborRateSlicerCents: null,
        laborRateLaunchCents: null,
        laborRateRemovalCents: null,
        laborRateFinishingCents: null,
        laborRateQualityCents: null,
        ...electricityExample,
        failurePercentPla: null,
        failurePercentPetg: null,
        failurePercentAbsAsa: null,
        failurePercentTpu: null,
        wearFactorNormalHundredths: null,
        wearFactorTpuHundredths: null,
        wearFactorAbrasiveHundredths: null,
        wearFactorGlowHundredths: null,
        roundPrintTimeUp: null
      })
    })

    it("has no fixed costs when only another group was saved", async () => {
      await run(repository.saveLaborRates(laborRatesExample))
      expect(await run(repository.getFixedCosts)).toBeUndefined()
    })

    it("saves a group without touching the columns of the other groups", async () => {
      await run(repository.saveFixedCosts(fixedCostsExample))
      await run(repository.saveLaborRates(laborRatesExample))
      await run(repository.saveElectricity(electricityExample))
      await run(repository.saveFailureRates(failureRatesExample))
      await run(repository.saveWearFactors(wearFactorsExample))
      await run(repository.savePrintTimeRounding({ roundPrintTimeUp: true }))

      const before = await run(repository.getProductionCosts)
      await run(
        repository.saveFixedCosts({ ...fixedCostsExample, rentCents: 99900 })
      )
      expect(await run(repository.getProductionCosts)).toEqual(before)

      // Each group in turn: after each save, only its own columns changed.
      const changes = [
        {
          save: repository.saveLaborRates({
            ...laborRatesExample,
            laborRateDesignCents: 4500
          }),
          changed: { laborRateDesignCents: 4500 }
        },
        {
          save: repository.saveElectricity({
            ...electricityExample,
            kwhPriceTenThousandths: 2500
          }),
          changed: { kwhPriceTenThousandths: 2500 }
        },
        {
          save: repository.saveFailureRates({
            ...failureRatesExample,
            failurePercentPla: 7
          }),
          changed: { failurePercentPla: 7 }
        },
        {
          save: repository.saveWearFactors({
            ...wearFactorsExample,
            wearFactorGlowHundredths: 300
          }),
          changed: { wearFactorGlowHundredths: 300 }
        },
        {
          save: repository.savePrintTimeRounding({ roundPrintTimeUp: false }),
          changed: { roundPrintTimeUp: false }
        }
      ]
      let expected = before
      for (const { save, changed } of changes) {
        await run(save)
        expected = { ...expected, ...changed } as typeof before
        expect(await run(repository.getProductionCosts)).toEqual(expected)
        expect(await run(repository.getFixedCosts)).toEqual({
          ...fixedCostsExample,
          rentCents: 99900
        })
      }
    })

    it("has no quote settings before the first save", async () => {
      expect(await run(repository.getQuoteSettings)).toBeUndefined()
    })

    it("saves each quote settings group and reads it back", async () => {
      await run(repository.saveQuoteHeader(quoteHeaderExample))
      await run(repository.saveQuoteDefaults(quoteDefaultsExample))
      await run(repository.saveCurrencyAndTimeZone(currencyAndTimeZoneExample))
      expect(await run(repository.getQuoteSettings)).toEqual({
        ...quoteHeaderExample,
        ...quoteDefaultsExample,
        ...currencyAndTimeZoneExample
      })
    })

    it("keeps an empty header field and empty legal notices as null", async () => {
      await run(
        repository.saveQuoteHeader({
          ...quoteHeaderExample,
          companyPhone: null
        })
      )
      await run(
        repository.saveQuoteDefaults({
          ...quoteDefaultsExample,
          legalNotice: null
        })
      )
      const saved = await run(repository.getQuoteSettings)
      expect(saved?.companyPhone).toBeNull()
      expect(saved?.legalNotice).toBeNull()
    })

    it("saves a quote settings group without touching the columns of the other groups", async () => {
      await run(repository.saveFixedCosts(fixedCostsExample))
      await run(repository.saveLaborRates(laborRatesExample))
      await run(repository.saveElectricity(electricityExample))
      await run(repository.saveFailureRates(failureRatesExample))
      await run(repository.saveWearFactors(wearFactorsExample))
      await run(repository.savePrintTimeRounding({ roundPrintTimeUp: true }))
      await run(repository.saveQuoteHeader(quoteHeaderExample))
      await run(repository.saveQuoteDefaults(quoteDefaultsExample))
      await run(repository.saveCurrencyAndTimeZone(currencyAndTimeZoneExample))

      const fixedCosts = await run(repository.getFixedCosts)
      const productionCosts = await run(repository.getProductionCosts)
      let expected = await run(repository.getQuoteSettings)

      // Each quote settings group in turn: only its own columns change.
      const changes = [
        {
          save: repository.saveQuoteHeader({
            ...quoteHeaderExample,
            companyName: "Autre atelier"
          }),
          changed: { companyName: "Autre atelier" }
        },
        {
          save: repository.saveQuoteDefaults({
            ...quoteDefaultsExample,
            validityDays: 45
          }),
          changed: { validityDays: 45 }
        },
        {
          save: repository.saveCurrencyAndTimeZone({
            currency: "USD",
            timeZone: "America/Montreal"
          }),
          changed: { currency: "USD", timeZone: "America/Montreal" }
        }
      ]
      for (const { save, changed } of changes) {
        await run(save)
        expected = { ...expected, ...changed } as typeof expected
        expect(await run(repository.getQuoteSettings)).toEqual(expected)
        expect(await run(repository.getFixedCosts)).toEqual(fixedCosts)
        expect(await run(repository.getProductionCosts)).toEqual(
          productionCosts
        )
      }

      // And the other groups leave the quote settings as they are.
      await run(
        repository.saveFixedCosts({ ...fixedCostsExample, rentCents: 1 })
      )
      await run(
        repository.saveLaborRates({
          ...laborRatesExample,
          laborRateDesignCents: 1
        })
      )
      expect(await run(repository.getQuoteSettings)).toEqual(expected)
    })

    it("has no logo before the first save", async () => {
      expect(await run(repository.getCompanyLogo)).toBeUndefined()
      await run(repository.saveQuoteHeader(quoteHeaderExample))
      expect(await run(repository.getCompanyLogo)).toBeUndefined()
    })

    it("saves the logo with its type, replaces it, then removes it", async () => {
      const png = { bytes: pngLogoBytes, mimeType: "image/png" }
      const jpeg = { bytes: jpegLogoBytes, mimeType: "image/jpeg" }

      await run(repository.saveCompanyLogo(png))
      expect(await run(repository.getCompanyLogo)).toEqual(png)

      await run(repository.saveCompanyLogo(jpeg))
      expect(await run(repository.getCompanyLogo)).toEqual(jpeg)

      await run(repository.removeCompanyLogo)
      expect(await run(repository.getCompanyLogo)).toBeUndefined()
    })

    it("keeps the logo and the header apart", async () => {
      const png = { bytes: pngLogoBytes, mimeType: "image/png" }
      await run(repository.saveQuoteHeader(quoteHeaderExample))
      await run(repository.saveCompanyLogo(png))
      await run(
        repository.saveQuoteHeader({ ...quoteHeaderExample, companyName: "B" })
      )

      expect(await run(repository.getCompanyLogo)).toEqual(png)
      await run(repository.removeCompanyLogo)
      expect((await run(repository.getQuoteSettings))?.companyName).toBe("B")
    })

    it("has no fixed costs nor production costs when only quote settings were saved", async () => {
      await run(repository.saveCurrencyAndTimeZone(currencyAndTimeZoneExample))
      expect(await run(repository.getFixedCosts)).toBeUndefined()
      expect(
        (await run(repository.getProductionCosts))?.laborRateDesignCents
      ).toBeNull()
    })
  }
)
