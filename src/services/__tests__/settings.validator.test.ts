import { describe, expect, it } from "vite-plus/test"

import {
  electricityExample,
  failureRatesExample,
  laborRatesExample,
  wearFactorsExample
} from "@/data/__tests__/settings-fixtures"
import {
  checkElectricity,
  checkFailureRates,
  checkFixedCosts,
  checkLaborRates,
  checkWearFactors
} from "@/services/settings.validator"

const valid = {
  rentCents: 15000,
  propertyTaxCents: 3000,
  chargesCents: 2500,
  insuranceCents: 2500,
  softwareCents: 1500,
  internetPhoneCents: 2000,
  equipmentCents: 1550,
  printMinutesPerMonth: 12000
}

describe("checkFixedCosts", () => {
  it("accepts fixed costs of 0 or more and at least 1 h a month", () => {
    expect(checkFixedCosts({ ...valid, rentCents: 0 })).toEqual({
      ok: true,
      value: { ...valid, rentCents: 0 }
    })
  })

  it("refuses a negative fixed cost", () => {
    expect(checkFixedCosts({ ...valid, chargesCents: -100 })).toEqual({
      ok: false,
      errors: { chargesCents: "Un frais fixe vaut 0 ou plus." }
    })
  })

  it("refuses less than 1 hour of printing a month", () => {
    expect(checkFixedCosts({ ...valid, printMinutesPerMonth: 59 })).toEqual({
      ok: false,
      errors: {
        printMinutesPerMonth: "Au moins 1 heure d’impression par mois."
      }
    })
  })
})

describe("checkLaborRates", () => {
  it("accepts hourly rates of 0 or more", () => {
    const rates = { ...laborRatesExample, laborRateDesignCents: 0 }
    expect(checkLaborRates(rates)).toEqual({ ok: true, value: rates })
  })

  it("refuses a negative hourly rate", () => {
    expect(
      checkLaborRates({ ...laborRatesExample, laborRateFinishingCents: -1 })
    ).toEqual({
      ok: false,
      errors: { laborRateFinishingCents: "Un taux horaire vaut 0 ou plus." }
    })
  })

  it("requires every rate of the group", () => {
    expect(
      checkLaborRates({ ...laborRatesExample, laborRateQualityCents: null }).ok
    ).toBe(false)
  })
})

describe("checkElectricity", () => {
  it("keeps the 4 decimals of the kWh price", () => {
    expect(checkElectricity(electricityExample)).toEqual({
      ok: true,
      value: electricityExample
    })
  })

  it("refuses a negative kWh price", () => {
    expect(
      checkElectricity({ ...electricityExample, kwhPriceTenThousandths: -1 })
    ).toEqual({
      ok: false,
      errors: { kwhPriceTenThousandths: "Le prix du kWh vaut 0 ou plus." }
    })
  })

  it("refuses negative consumables", () => {
    expect(
      checkElectricity({ ...electricityExample, consumablesCentsPerHour: -1 })
    ).toEqual({
      ok: false,
      errors: { consumablesCentsPerHour: "Les consommables valent 0 ou plus." }
    })
  })
})

describe("checkFailureRates", () => {
  it("accepts failure rates from 0 to 99 %", () => {
    const rates = {
      ...failureRatesExample,
      failurePercentPla: 0,
      failurePercentTpu: 99
    }
    expect(checkFailureRates(rates)).toEqual({ ok: true, value: rates })
  })

  it("refuses a failure rate below 0 or above 99 %", () => {
    const refused = {
      ok: false,
      errors: { failurePercentPetg: "Un taux d’échec va de 0 à 99 %." }
    }
    expect(
      checkFailureRates({ ...failureRatesExample, failurePercentPetg: -1 })
    ).toEqual(refused)
    expect(
      checkFailureRates({ ...failureRatesExample, failurePercentPetg: 100 })
    ).toEqual(refused)
  })
})

describe("checkWearFactors", () => {
  it("accepts factors of 0 or more", () => {
    expect(checkWearFactors(wearFactorsExample)).toEqual({
      ok: true,
      value: wearFactorsExample
    })
  })

  it("refuses a negative factor", () => {
    expect(
      checkWearFactors({ ...wearFactorsExample, wearFactorTpuHundredths: -10 })
    ).toEqual({
      ok: false,
      errors: {
        wearFactorTpuHundredths: "Un coefficient d’usure vaut 0 ou plus."
      }
    })
  })
})
