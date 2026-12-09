import { describe, expect, it } from "vite-plus/test"

import {
  formatCents,
  formatFactor,
  formatKwhPrice,
  formatMinutes,
  formatPercent,
  formatRate,
  parseCents,
  parseFactor,
  parseKwhPrice,
  parseMinutes,
  parsePercent,
  parseRate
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
})

describe("hourly rates", () => {
  it("formats a rate in euros per hour", () => {
    expect(formatRate(3000)).toBe("30,00 €/h")
  })

  it("reads a rate with or without its unit", () => {
    expect(parseRate("30,00 €/h")).toBe(3000)
    expect(parseRate("45")).toBe(4500)
    expect(parseRate("-5 €/h")).toBe(-500)
    expect(parseRate("abc")).toBeUndefined()
  })
})

describe("kWh prices", () => {
  it("formats a kWh price with its 4 decimals", () => {
    expect(formatKwhPrice(1948)).toBe("0,1948 €")
    expect(formatKwhPrice(2000)).toBe("0,2000 €")
  })

  it("reads a kWh price with up to 4 decimals", () => {
    expect(parseKwhPrice("0,1948")).toBe(1948)
    expect(parseKwhPrice("0,1948 €")).toBe(1948)
    expect(parseKwhPrice("0.2")).toBe(2000)
    expect(parseKwhPrice("-0,1")).toBe(-1000)
    expect(parseKwhPrice("0,19485")).toBeUndefined()
    expect(parseKwhPrice("abc")).toBeUndefined()
  })
})

describe("percentages", () => {
  it("formats a whole percentage", () => {
    expect(formatPercent(3)).toBe("3 %")
  })

  it("reads a whole percentage, with or without its sign", () => {
    expect(parsePercent("3 %")).toBe(3)
    expect(parsePercent("10")).toBe(10)
    expect(parsePercent("-1")).toBe(-1)
    expect(parsePercent("3,5")).toBeUndefined()
  })
})

describe("factors", () => {
  it("formats a factor kept in hundredths", () => {
    expect(formatFactor(100)).toBe("× 1")
    expect(formatFactor(120)).toBe("× 1,2")
    expect(formatFactor(125)).toBe("× 1,25")
  })

  it("reads a factor with up to 2 decimals", () => {
    expect(parseFactor("× 1,2")).toBe(120)
    expect(parseFactor("5")).toBe(500)
    expect(parseFactor("x 4")).toBe(400)
    expect(parseFactor("-1")).toBe(-100)
    expect(parseFactor("1,234")).toBeUndefined()
  })
})
