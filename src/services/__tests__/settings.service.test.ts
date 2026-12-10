import { Option } from "effect"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  currencyAndTimeZoneExample,
  electricityExample,
  failureRatesExample,
  laborRatesExample,
  quoteDefaultsExample,
  quoteHeaderExample,
  wearFactorsExample
} from "@/data/__tests__/settings-fixtures"
import {
  fakeSettingsRow,
  resetSettingsFake
} from "@/data/settings.repository.fake"
import {
  jpegLogoBytes,
  logoFile,
  pngLogoBytes,
  pngLogoDataUrl,
  pngOfSize,
  svgLogoBytes,
  unreadableJpegs,
  unreadablePngs
} from "@/services/__tests__/logo-fixtures"
import {
  currencyOptions,
  fixedCostPerHourCents,
  getCompanyLogo,
  LogoTooLarge,
  removeCompanyLogo,
  saveCompanyLogo,
  UnsupportedLogo,
  getCurrency,
  getFixedCosts,
  getProductionCosts,
  getQuoteSettings,
  saveCurrencyAndTimeZone,
  saveElectricity,
  saveFailureRates,
  saveFixedCosts,
  saveLaborRates,
  savePrintTimeRounding,
  saveQuoteDefaults,
  saveQuoteHeader,
  saveWearFactors,
  timeZoneOptions
} from "@/services/settings.service"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)

import {
  runOnFakes as run,
  runResultOnFakes as runResult
} from "@/services/__tests__/run-on-fakes"
import { logoMaxBytes } from "@/services/settings.validator"

const example = {
  rentCents: 15000,
  propertyTaxCents: 3000,
  chargesCents: 2500,
  insuranceCents: 2500,
  softwareCents: 1500,
  internetPhoneCents: 2000,
  equipmentCents: 1550,
  printMinutesPerMonth: 200 * 60
}

beforeEach(() => resetSettingsFake())

describe("fixedCostPerHourCents", () => {
  it("spreads 280,50 € over 200 h as 1,40 € per hour", () => {
    expect(fixedCostPerHourCents(example)).toEqual(Option.some(140))
  })

  it("counts the minutes of the monthly print time", () => {
    expect(
      fixedCostPerHourCents({ ...example, printMinutesPerMonth: 90 })
    ).toEqual(Option.some(18700))
  })
})

describe("settings service", () => {
  it("has no fixed costs before the first save", async () => {
    expect(await run(getFixedCosts)).toBeNull()
  })

  it("shows no cost per hour for a row without print time", async () => {
    resetSettingsFake({ ...example, printMinutesPerMonth: 0 })
    expect(await run(getFixedCosts)).toBeNull()
  })

  it("returns the saved fixed costs with their total and cost per hour", async () => {
    await run(saveFixedCosts(example))
    expect(await run(getFixedCosts)).toEqual({
      values: example,
      totalCents: 28050,
      perHourCents: 140
    })
  })
})

describe("production costs", () => {
  it("has empty groups, factors of 1 and the exact time before any save", async () => {
    expect(await run(getProductionCosts)).toEqual({
      laborRates: null,
      electricity: null,
      failureRates: null,
      wearFactors: {
        wearFactorNormalHundredths: 100,
        wearFactorTpuHundredths: 100,
        wearFactorAbrasiveHundredths: 100,
        wearFactorGlowHundredths: 100
      },
      roundPrintTimeUp: false
    })
  })

  it("gives a factor of 1 to a material without a factor entered", async () => {
    resetSettingsFake({ wearFactorAbrasiveHundredths: 500 })
    expect((await run(getProductionCosts)).wearFactors).toEqual({
      wearFactorNormalHundredths: 100,
      wearFactorTpuHundredths: 100,
      wearFactorAbrasiveHundredths: 500,
      wearFactorGlowHundredths: 100
    })
  })

  it("treats a group with a missing value as not saved", async () => {
    resetSettingsFake({
      ...electricityExample,
      consumablesCentsPerHour: null
    })
    expect((await run(getProductionCosts)).electricity).toBeNull()
  })

  it("returns every saved group", async () => {
    await run(saveLaborRates(laborRatesExample))
    await run(saveElectricity(electricityExample))
    await run(saveFailureRates(failureRatesExample))
    await run(saveWearFactors(wearFactorsExample))
    await run(savePrintTimeRounding({ roundPrintTimeUp: true }))
    expect(await run(getProductionCosts)).toEqual({
      laborRates: laborRatesExample,
      electricity: electricityExample,
      failureRates: failureRatesExample,
      wearFactors: wearFactorsExample,
      roundPrintTimeUp: true
    })
  })
})

describe("quote settings", () => {
  it("has an empty header and defaults, a 30-day validity, the euro and Europe/Paris before any save", async () => {
    const quoteSettings = await run(getQuoteSettings)
    expect(quoteSettings.header).toEqual({
      companyName: null,
      companyAddress: null,
      companySiret: null,
      senderEmail: null,
      companyPhone: null
    })
    expect(quoteSettings.defaults).toEqual({
      minimumPriceCents: null,
      depositPercent: null,
      validityDays: 30,
      leadTimeBusinessDays: null,
      legalNotice: null
    })
    expect(quoteSettings.currencyAndTimeZone).toEqual({
      currency: "EUR",
      timeZone: "Europe/Paris"
    })
  })

  it("offers the full lists of currencies and time zones", async () => {
    const { currencies, timeZones } = await run(getQuoteSettings)
    expect(currencies).toEqual(currencyOptions())
    expect(timeZones).toEqual(timeZoneOptions())
  })

  it("returns every saved group", async () => {
    await run(saveQuoteHeader(quoteHeaderExample))
    await run(saveQuoteDefaults(quoteDefaultsExample))
    await run(saveCurrencyAndTimeZone(currencyAndTimeZoneExample))
    const quoteSettings = await run(getQuoteSettings)
    expect(quoteSettings.header).toEqual(quoteHeaderExample)
    expect(quoteSettings.defaults).toEqual(quoteDefaultsExample)
    expect(quoteSettings.currencyAndTimeZone).toEqual(
      currencyAndTimeZoneExample
    )
  })
})

describe("currency", () => {
  it("is the euro until another currency is saved", async () => {
    expect(await run(getCurrency)).toBe("EUR")
    await run(saveCurrencyAndTimeZone(currencyAndTimeZoneExample))
    expect(await run(getCurrency)).toBe("CHF")
  })

  it("lists every supported currency by its French name and symbol, sorted", () => {
    const options = currencyOptions()
    expect(options).toHaveLength(Intl.supportedValuesOf("currency").length)
    expect(options).toContainEqual({ value: "EUR", label: "Euro (€)" })
    expect(options).toContainEqual({
      value: "CHF",
      label: "Franc suisse (CHF)"
    })
    const labels = options.map((option) => option.label)
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, "fr")))
  })

  it("lists every supported time zone by its identifier", () => {
    const options = timeZoneOptions()
    expect(options).toHaveLength(Intl.supportedValuesOf("timeZone").length)
    expect(options).toContainEqual({
      value: "Europe/Paris",
      label: "Europe/Paris"
    })
  })
})

describe("company logo", () => {
  it("has no logo before the first upload", async () => {
    expect(await run(getCompanyLogo)).toBeNull()
  })

  it("saves a PNG, then shows it as a data URL", async () => {
    const result = await runResult(
      saveCompanyLogo(logoFile(pngLogoBytes, "logo.png", "image/png"))
    )

    expect(result).toEqual({ ok: true, value: undefined })
    expect(await run(getCompanyLogo)).toBe(pngLogoDataUrl)
  })

  it("takes the type from the bytes, not from the name or the type sent", async () => {
    await runResult(
      saveCompanyLogo(logoFile(jpegLogoBytes, "logo.png", "image/png"))
    )

    expect(fakeSettingsRow()?.companyLogoMimeType).toBe("image/jpeg")
    expect(await run(getCompanyLogo)).toMatch(/^data:image\/jpeg;base64,/)
  })

  it("refuses an SVG, even sent as a PNG, without saving it", async () => {
    const result = await runResult(
      saveCompanyLogo(logoFile(svgLogoBytes, "logo.png", "image/png"))
    )

    expect(result).toEqual({ ok: false, error: "UnsupportedLogo" })
    expect(new UnsupportedLogo()._tag).toBe("UnsupportedLogo")
    expect(await run(getCompanyLogo)).toBeNull()
  })

  it("refuses a PNG or a JPEG whose body does not decode, without saving it", async () => {
    for (const [name, bytes] of [
      ...Object.entries(unreadablePngs).map(
        ([why, png]) => [`${why}.png`, png] as const
      ),
      ...Object.entries(unreadableJpegs).map(
        ([why, jpeg]) => [`${why}.jpg`, jpeg] as const
      )
    ])
      expect(await runResult(saveCompanyLogo(logoFile(bytes, name)))).toEqual({
        ok: false,
        error: "UnsupportedLogo"
      })

    expect(await run(getCompanyLogo)).toBeNull()
  })

  it("refuses a logo over 1 Mo without saving it, and accepts one of 1 Mo", async () => {
    const tooLarge = await runResult(
      saveCompanyLogo(pngOfSize(logoMaxBytes + 1))
    )

    expect(tooLarge).toEqual({ ok: false, error: "LogoTooLarge" })
    expect(new LogoTooLarge()._tag).toBe("LogoTooLarge")
    expect(await run(getCompanyLogo)).toBeNull()

    const largest = await runResult(saveCompanyLogo(pngOfSize(logoMaxBytes)))
    expect(largest.ok).toBe(true)
  })

  it("replaces the logo, then removes it", async () => {
    await runResult(saveCompanyLogo(logoFile(pngLogoBytes, "a.png")))
    await runResult(saveCompanyLogo(logoFile(jpegLogoBytes, "b.jpg")))
    expect(fakeSettingsRow()?.companyLogoMimeType).toBe("image/jpeg")

    await run(removeCompanyLogo)

    expect(await run(getCompanyLogo)).toBeNull()
  })
})
