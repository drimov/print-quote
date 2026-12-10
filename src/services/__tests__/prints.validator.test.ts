import { describe, expect, it } from "vite-plus/test"

import {
  checkPrint,
  deletePrintValidator,
  recordPrintValidator
} from "@/services/prints.validator"

const valid = {
  quoteLineId: 1,
  spoolId: 2,
  printedOn: "2026-12-10",
  grams: 95,
  failed: false
}

const errorsOf = (input: unknown) => {
  const result = checkPrint(input)
  return result.ok ? {} : result.errors
}

describe("checkPrint", () => {
  it("accepts a succeeded or a failed print", () => {
    expect(checkPrint(valid)).toEqual({ ok: true, value: valid })
    expect(checkPrint({ ...valid, failed: true })).toEqual({
      ok: true,
      value: { ...valid, failed: true }
    })
  })

  it("refuses a weight of 0 or less, or not in whole grams", () => {
    expect(errorsOf({ ...valid, grams: 0 })).toEqual({
      grams: "Le poids réel doit être supérieur à 0."
    })
    expect(errorsOf({ ...valid, grams: -5 })).toEqual({
      grams: "Le poids réel doit être supérieur à 0."
    })
    expect(errorsOf({ ...valid, grams: 9.5 })).toEqual({
      grams: "Poids en grammes entiers."
    })
  })

  it("refuses a weight beyond the integer column", () => {
    expect(errorsOf({ ...valid, grams: 2147483648 })).toEqual({
      grams: "Le poids réel est trop élevé."
    })
  })

  it("refuses a day that is not a real date of the calendar", () => {
    for (const printedOn of ["2026-02-30", "2026-13-01", "10/12/2026", ""])
      expect(errorsOf({ ...valid, printedOn })).toEqual({
        printedOn: "Date invalide."
      })
    expect(checkPrint({ ...valid, printedOn: "2028-02-29" }).ok).toBe(true)
  })

  it("refuses a line or a spool that is not an id", () => {
    expect(Object.keys(errorsOf({ ...valid, quoteLineId: 0 }))).toEqual([
      "quoteLineId"
    ])
    expect(Object.keys(errorsOf({ ...valid, spoolId: 1.5 }))).toEqual([
      "spoolId"
    ])
  })
})

describe("recordPrintValidator", () => {
  const validate = (input: unknown) =>
    recordPrintValidator["~standard"].validate(input)

  it("takes the quote number with the print", () => {
    expect(validate({ number: "D-20261209-01", ...valid })).toEqual({
      value: { number: "D-20261209-01", ...valid }
    })
  })

  it("refuses a quote number of more than 20 characters", () => {
    const result = validate({ number: "D".repeat(21), ...valid })
    expect("issues" in result && result.issues?.length).toBeTruthy()
  })
})

describe("deletePrintValidator", () => {
  const validate = (input: unknown) =>
    deletePrintValidator["~standard"].validate(input)
  const refused = (input: unknown) => {
    const result = validate(input)
    return "issues" in result && Boolean(result.issues?.length)
  }

  it("takes the quote number and the id of the print", () => {
    expect(validate({ number: "D-20261209-01", printId: 3 })).toEqual({
      value: { number: "D-20261209-01", printId: 3 }
    })
  })

  it("refuses a print id that is not an id, or a quote number of more than 20 characters", () => {
    expect(refused({ number: "D-20261209-01", printId: 0 })).toBe(true)
    expect(refused({ number: "D-20261209-01", printId: 1.5 })).toBe(true)
    expect(refused({ number: "D".repeat(21), printId: 3 })).toBe(true)
  })
})
