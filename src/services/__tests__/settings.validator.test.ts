import { describe, expect, it } from "vite-plus/test"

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
  jpegLogoBytes,
  pngLogoBytes,
  svgLogoBytes
} from "@/services/__tests__/logo-fixtures"
import {
  checkCurrencyAndTimeZone,
  checkElectricity,
  checkFailureRates,
  checkFixedCosts,
  checkLaborRates,
  checkQuoteDefaults,
  checkQuoteHeader,
  checkWearFactors,
  isLogoTooLarge,
  logoMaxBytes,
  logoMimeType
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

describe("checkQuoteDefaults", () => {
  const accepts = (changes: Partial<typeof quoteDefaultsExample>) => {
    const defaults = { ...quoteDefaultsExample, ...changes }
    expect(checkQuoteDefaults(defaults)).toEqual({ ok: true, value: defaults })
  }

  it("accepts a validity from 1 to 365 days", () => {
    accepts({ validityDays: 1 })
    accepts({ validityDays: 365 })
  })

  it("refuses a validity outside 1 to 365 days", () => {
    const refused = {
      ok: false,
      errors: { validityDays: "La validité va de 1 à 365 jours." }
    }
    for (const validityDays of [0, 366])
      expect(
        checkQuoteDefaults({ ...quoteDefaultsExample, validityDays })
      ).toEqual(refused)
  })

  it("accepts a lead time from 0 to 365 business days", () => {
    accepts({ leadTimeBusinessDays: 0 })
    accepts({ leadTimeBusinessDays: 365 })
  })

  it("refuses a lead time outside 0 to 365 business days", () => {
    const refused = {
      ok: false,
      errors: {
        leadTimeBusinessDays:
          "Le délai de réalisation va de 0 à 365 jours ouvrés."
      }
    }
    for (const leadTimeBusinessDays of [-1, 366])
      expect(
        checkQuoteDefaults({ ...quoteDefaultsExample, leadTimeBusinessDays })
      ).toEqual(refused)
  })

  it("accepts legal notices of up to 2 000 characters, or none", () => {
    accepts({ legalNotice: "a".repeat(2000) })
    accepts({ legalNotice: null })
  })

  it("refuses legal notices of more than 2 000 characters", () => {
    expect(
      checkQuoteDefaults({
        ...quoteDefaultsExample,
        legalNotice: "a".repeat(2001)
      })
    ).toEqual({
      ok: false,
      errors: {
        legalNotice: "Les mentions légales font 2 000 caractères au plus."
      }
    })
  })

  it("accepts a minimum price of 0 and refuses a negative one", () => {
    accepts({ minimumPriceCents: 0 })
    expect(
      checkQuoteDefaults({ ...quoteDefaultsExample, minimumPriceCents: -1 })
    ).toEqual({
      ok: false,
      errors: { minimumPriceCents: "Le prix minimum vaut 0 ou plus." }
    })
  })

  it("accepts a deposit from 0 to 100 % and refuses one outside", () => {
    accepts({ depositPercent: 0 })
    accepts({ depositPercent: 100 })
    expect(
      checkQuoteDefaults({ ...quoteDefaultsExample, depositPercent: 101 })
    ).toEqual({
      ok: false,
      errors: { depositPercent: "L’acompte va de 0 à 100 %." }
    })
  })

  it("requires the minimum price, the deposit, the validity and the lead time", () => {
    expect(
      checkQuoteDefaults({ ...quoteDefaultsExample, depositPercent: null }).ok
    ).toBe(false)
  })
})

describe("checkQuoteHeader", () => {
  const empty = {
    companyName: null,
    companyAddress: null,
    companySiret: null,
    senderEmail: null,
    companyPhone: null
  }

  it("accepts a full header, or an empty one", () => {
    expect(checkQuoteHeader(quoteHeaderExample)).toEqual({
      ok: true,
      value: quoteHeaderExample
    })
    expect(checkQuoteHeader(empty)).toEqual({ ok: true, value: empty })
  })

  it("refuses a SIRET that is not 14 digits", () => {
    expect(
      checkQuoteHeader({ ...quoteHeaderExample, companySiret: "123 456" })
    ).toEqual({
      ok: false,
      errors: { companySiret: "Le SIRET compte 14 chiffres." }
    })
  })

  it("refuses an email that is not in the email format", () => {
    expect(
      checkQuoteHeader({ ...quoteHeaderExample, senderEmail: "devis" })
    ).toEqual({
      ok: false,
      errors: {
        senderEmail: "Email invalide, par exemple contact@exemple.fr."
      }
    })
  })

  it("refuses a name of more than 100 characters", () => {
    expect(
      checkQuoteHeader({ ...quoteHeaderExample, companyName: "a".repeat(101) })
    ).toEqual({
      ok: false,
      errors: { companyName: "Le nom fait 100 caractères au plus." }
    })
  })
})

describe("checkCurrencyAndTimeZone", () => {
  it("accepts a currency and a time zone of the lists", () => {
    expect(checkCurrencyAndTimeZone(currencyAndTimeZoneExample)).toEqual({
      ok: true,
      value: currencyAndTimeZoneExample
    })
  })

  it("refuses an unknown currency or time zone", () => {
    expect(
      checkCurrencyAndTimeZone({ currency: "ZZZ", timeZone: "Mars/Olympus" })
    ).toEqual({
      ok: false,
      errors: {
        currency: "Choisissez une devise de la liste.",
        timeZone: "Choisissez un fuseau horaire de la liste."
      }
    })
  })
})

describe("logoMimeType", () => {
  it("reads a PNG or a JPEG from its first bytes", () => {
    expect(logoMimeType(pngLogoBytes)).toBe("image/png")
    expect(logoMimeType(jpegLogoBytes)).toBe("image/jpeg")
  })

  it("refuses an SVG, an empty file and a file cut inside the signature", () => {
    expect(logoMimeType(svgLogoBytes)).toBeUndefined()
    expect(logoMimeType(new Uint8Array())).toBeUndefined()
    expect(logoMimeType(pngLogoBytes.subarray(0, 7))).toBeUndefined()
    expect(logoMimeType(jpegLogoBytes.subarray(0, 2))).toBeUndefined()
  })
})

describe("isLogoTooLarge", () => {
  it("accepts a logo of 1 Mo and refuses one byte more", () => {
    expect(logoMaxBytes).toBe(1024 * 1024)
    expect(isLogoTooLarge(logoMaxBytes)).toBe(false)
    expect(isLogoTooLarge(logoMaxBytes + 1)).toBe(true)
  })
})
