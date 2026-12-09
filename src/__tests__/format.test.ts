import { describe, expect, it } from "vite-plus/test"

import {
  formatBusinessDays,
  formatCents,
  formatDay,
  formatDays,
  formatDuration,
  formatFactor,
  formatGrams,
  formatHundredths,
  formatKwhPrice,
  formatLayerHeight,
  formatMinutes,
  formatMonth,
  formatMonthInitial,
  formatMonthSpan,
  formatMonthYear,
  formatShortMonth,
  formatPercent,
  formatPlates,
  formatPrintSettings,
  formatRate,
  formatShortDay,
  formatUsage,
  formatWholeNumber,
  parseBusinessDays,
  parseCents,
  parseDays,
  parseFactor,
  parseGrams,
  parseKwhPrice,
  parseMinutes,
  parsePercent,
  parseRate,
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

describe("values read in a G-code", () => {
  it("formats a value kept in hundredths with its two decimals", () => {
    expect(formatHundredths(1665, "g")).toBe("16,65 g")
    expect(formatHundredths(120000, "g")).toBe("1 200,00 g")
    expect(formatHundredths(5, "g")).toBe("0,05 g")
  })

  it("formats a print time in hours, minutes and seconds", () => {
    expect(formatDuration(4375)).toBe("1 h 12 min 55 s")
    expect(formatDuration(725)).toBe("12 min 5 s")
    expect(formatDuration(3600)).toBe("1 h")
    expect(formatDuration(3605)).toBe("1 h 5 s")
    expect(formatDuration(93784)).toBe("26 h 3 min 4 s")
    expect(formatDuration(0)).toBe("0 s")
  })

  it("formats a layer height kept in micrometers", () => {
    expect(formatLayerHeight(200)).toBe("0,20 mm")
    expect(formatLayerHeight(80)).toBe("0,08 mm")
    expect(formatLayerHeight(75)).toBe("0,075 mm")
  })
})

describe("amounts in the currency of the settings", () => {
  it("formats cents in another currency, to the cent", () => {
    expect(formatCents(28050, "CHF")).toBe("280,50 CHF")
    expect(formatCents(28050, "USD")).toBe("280,50 $US")
    expect(formatCents(28050, "JPY")).toMatch(/^280,50 /)
  })

  it("formats a rate and a kWh price in another currency", () => {
    expect(formatRate(3000, "CHF")).toBe("30,00 CHF/h")
    expect(formatKwhPrice(1948, "CHF")).toBe("0,1948 CHF")
  })

  it("reads an amount typed with the symbol of the currency", () => {
    expect(parseCents("280,50 CHF", "CHF")).toBe(28050)
    expect(parseCents("280,50 $US", "USD")).toBe(28050)
    expect(parseRate("30,00 CHF/h", "CHF")).toBe(3000)
    expect(parseKwhPrice("0,1948 CHF", "CHF")).toBe(1948)
    expect(parseCents("280,50 €", "CHF")).toBeUndefined()
  })
})

describe("days", () => {
  it("formats days and business days", () => {
    expect(formatDays(30)).toBe("30 jours")
    expect(formatDays(1)).toBe("1 jour")
    expect(formatBusinessDays(10)).toBe("10 jours ouvrés")
    expect(formatBusinessDays(1)).toBe("1 jour ouvré")
  })

  it("reads whole days with or without their unit", () => {
    expect(parseDays("30 jours")).toBe(30)
    expect(parseDays("1 jour")).toBe(1)
    expect(parseDays("45")).toBe(45)
    expect(parseDays("-1")).toBe(-1)
    expect(parseDays("2,5")).toBeUndefined()
    expect(parseBusinessDays("10 jours ouvrés")).toBe(10)
    expect(parseBusinessDays("1 jour ouvré")).toBe(1)
    expect(parseBusinessDays("0")).toBe(0)
    expect(parseBusinessDays("abc")).toBeUndefined()
  })
})

describe("print settings", () => {
  it("shows the layer height, the infill and the walls", () => {
    expect(
      formatPrintSettings({
        layerHeightMicrons: 200,
        infillPercent: 25,
        wallLoops: 4
      })
    ).toBe("0,20 mm · 25 % · 4 parois")
    expect(
      formatPrintSettings({
        layerHeightMicrons: 160,
        infillPercent: 40,
        wallLoops: 1
      })
    ).toBe("0,16 mm · 40 % · 1 paroi")
  })
})

describe("quote dates", () => {
  it("shows a day without its year, as the issue date of a quote", () => {
    expect(formatShortDay("2026-12-09")).toBe("9 déc.")
  })

  it("shows a day with its year, as the end of validity of a quote", () => {
    expect(formatDay("2027-01-08")).toBe("8 janv. 2027")
  })
})

describe("formatPlates", () => {
  it("shows the plates of a line with the time of one plate", () => {
    expect(formatPlates(1, 73)).toBe("1 plateau de 1 h 13")
    expect(formatPlates(3, 120)).toBe("3 plateaux de 2 h")
    expect(formatPlates(2, 36)).toBe("2 plateaux de 36 min")
  })
})

describe("months", () => {
  it("names the month of a calendar month, in French", () => {
    expect(formatMonth("2026-12")).toBe("décembre")
    expect(formatMonth("2027-01")).toBe("janvier")
    expect(formatMonth("2027-08")).toBe("août")
  })
})

describe("months of the dashboard", () => {
  it("names a month with its year, its short name and its initial", () => {
    expect(formatMonthYear("2026-11")).toBe("Novembre 2026")
    expect(formatMonthYear("2027-08")).toBe("Août 2027")
    expect(formatShortMonth("2026-01")).toBe("janv.")
    expect(formatShortMonth("2026-05")).toBe("mai")
    expect(formatMonthInitial("2026-01")).toBe("J")
    expect(formatMonthInitial("2026-08")).toBe("A")
  })

  it("names a span of months, with the year once when it does not change", () => {
    expect(formatMonthSpan("2026-01", "2026-12")).toBe(
      "janvier à décembre 2026"
    )
    expect(formatMonthSpan("2026-02", "2027-01")).toBe(
      "février 2026 à janvier 2027"
    )
  })
})
