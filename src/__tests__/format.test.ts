import { describe, expect, it } from "vite-plus/test"

import {
  formatCents,
  formatGrams,
  formatMinutes,
  formatUsage,
  formatWholeNumber,
  parseCents,
  parseGrams,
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

describe("usage of a wear part", () => {
  it("shows the hours done out of the lifetime", () => {
    expect(formatUsage(444 * 60, 480 * 60)).toBe("444 / 480 h")
    expect(formatUsage(1840 * 60, 3000 * 60)).toBe("1 840 / 3 000 h")
  })

  it("keeps the minutes of the hours done", () => {
    expect(formatUsage(444 * 60 + 30, 480 * 60)).toBe("444 h 30 / 480 h")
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

describe("weights", () => {
  it("formats grams with plain spaces", () => {
    expect(formatGrams(1000)).toBe("1 000 g")
    expect(formatGrams(150)).toBe("150 g")
  })

  it("reads whole grams, with or without spaces and unit", () => {
    expect(parseGrams("1 000 g")).toBe(1000)
    expect(parseGrams("750g")).toBe(750)
    expect(parseGrams("150")).toBe(150)
    expect(parseGrams("0")).toBe(0)
    expect(parseGrams("12,5 g")).toBeUndefined()
    expect(parseGrams("un kilo")).toBeUndefined()
  })
})
