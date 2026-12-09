import { Option } from "effect"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  electricityExample,
  failureRatesExample,
  laborRatesExample,
  wearFactorsExample
} from "@/data/__tests__/settings-fixtures"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  fixedCostPerHourCents,
  getFixedCosts,
  getProductionCosts,
  saveElectricity,
  saveFailureRates,
  saveFixedCosts,
  saveLaborRates,
  savePrintTimeRounding,
  saveWearFactors
} from "@/services/settings.service"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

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
