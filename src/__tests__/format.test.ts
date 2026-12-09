import { describe, expect, it } from "vite-plus/test"

import {
  formatCents,
  formatMinutes,
  formatWholeNumber,
  parseCents,
  parseMinutes,
  parseWholeNumber
} from "@/lib/format"

describe("amounts", () => {
  it("formats cents as euros with plain spaces", () => {
    expect(formatCents(28050)).toBe("280,50 €")
    expect(formatCents(139866)).toBe("1 398,66 €")
  })

  it("reads an amount typed with a comma, a dot, spaces or the euro sign", () => {
    expect(parseCents("280,50 €")).toBe(28050)
    expect(parseCents("280.5")).toBe(28050)
    expect(parseCents("1 200")).toBe(120000)
    expect(parseCents("-5")).toBe(-500)
    expect(parseCents("abc")).toBeUndefined()
    expect(parseCents("1,234")).toBeUndefined()
  })
})

describe("durations", () => {
  it("formats minutes as hours and minutes", () => {
    expect(formatMinutes(12000)).toBe("200 h")
    expect(formatMinutes(12005)).toBe("200 h 05")
  })

  it("reads hours, with or without minutes", () => {
    expect(parseMinutes("200")).toBe(12000)
    expect(parseMinutes("200 h")).toBe(12000)
    expect(parseMinutes("150 h 30")).toBe(9030)
    expect(parseMinutes("0 h 45 min")).toBe(45)
    expect(parseMinutes("2 h 75")).toBeUndefined()
    expect(parseMinutes("deux heures")).toBeUndefined()
  })

  it("groups the thousands of hours", () => {
    expect(formatMinutes(8000 * 60)).toBe("8 000 h")
    expect(parseMinutes("8 000 h")).toBe(8000 * 60)
    expect(parseMinutes("8 000")).toBe(8000 * 60)
    expect(parseMinutes("80 00 h")).toBeUndefined()
  })
})

describe("whole numbers with a unit", () => {
  it("formats a whole number with its unit", () => {
    expect(formatWholeNumber(150, "W")).toBe("150 W")
    expect(formatWholeNumber(1500, "W")).toBe("1 500 W")
    expect(formatWholeNumber(10, "min")).toBe("10 min")
  })

  it("reads a whole number, with or without its unit", () => {
    expect(parseWholeNumber("150 W", "W")).toBe(150)
    expect(parseWholeNumber("150w", "W")).toBe(150)
    expect(parseWholeNumber("1 500", "W")).toBe(1500)
    expect(parseWholeNumber("10 min", "min")).toBe(10)
    expect(parseWholeNumber("-5", "min")).toBe(-5)
    expect(parseWholeNumber("1,5", "W")).toBeUndefined()
    expect(parseWholeNumber("10 W", "min")).toBeUndefined()
    expect(parseWholeNumber("", "W")).toBeUndefined()
  })
})
