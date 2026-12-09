import { describe, expect, it } from "vite-plus/test"

import { checkFixedCosts } from "@/services/settings.validator"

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
