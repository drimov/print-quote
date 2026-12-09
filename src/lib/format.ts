// Display and entry of amounts and durations, in French. Spaces stay plain
// spaces, as everywhere in the screens; amounts that must not wrap use nowrap.
// Amounts are in the currency of the settings (ISO 4217 code), the euro by
// default, always to the cent (INTENT.md, Contraintes).

const plainSpaces = (text: string) => text.replace(/[  ]/g, " ")

const moneyFormats = new Map<string, Intl.NumberFormat>()

// The format of an amount in this currency with this many decimals.
function money(currency: string, decimals: number) {
  const key = `${currency}/${decimals}`
  let format = moneyFormats.get(key)
  if (!format) {
    format = new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    })
    moneyFormats.set(key, format)
  }
  return format
}

// "€" for EUR, "CHF" for CHF, "$US" for USD.
function currencySymbol(currency: string) {
  return (
    money(currency, 2)
      .formatToParts(0)
      .find((part) => part.type === "currency")?.value ?? currency
  )
}

// Removes the symbol and the code of the currency, and every space.
function withoutCurrency(text: string, currency: string) {
  return text
    .split(currencySymbol(currency))
    .join("")
    .split(currency)
    .join("")
    .replace(/\s/g, "")
}

// 28050 → "280,50 €"; in Swiss francs, "280,50 CHF".
export function formatCents(cents: number, currency = "EUR") {
  return plainSpaces(money(currency, 2).format(cents / 100))
}

// "280,50 €", "280.5", "1 200" → 28050, 28050, 120000; undefined when it is
// not an amount, or typed with the symbol of another currency.
export function parseCents(text: string, currency = "EUR"): number | undefined {
  const cleaned = withoutCurrency(text, currency).replace(",", ".")
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return undefined
  return Math.round(Number(cleaned) * 100)
}

const wholeNumbers = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 0
})

// 12030 → "200 h 30", 12000 → "200 h", 480000 → "8 000 h"
export function formatMinutes(minutes: number) {
  const hours = plainSpaces(wholeNumbers.format(Math.floor(minutes / 60)))
  const rest = minutes % 60
  return rest === 0
    ? `${hours} h`
    : `${hours} h ${String(rest).padStart(2, "0")}`
}

// Hours done out of the lifetime: 26640, 28800 → "444 / 480 h";
// 26670, 28800 → "444 h 30 / 480 h".
export function formatUsage(usedMinutes: number, lifetimeMinutes: number) {
  const used = formatMinutes(usedMinutes)
  return `${usedMinutes % 60 === 0 ? used.slice(0, -2) : used} / ${formatMinutes(lifetimeMinutes)}`
}

// "200", "200 h", "200 h 30", "200h30", "0 h 45 min", "8 000 h" → minutes;
// undefined otherwise.
export function parseMinutes(text: string): number | undefined {
  const match =
    /^\s*(\d{1,3}(?:[   ]\d{3})+|\d+)\s*(?:h\s*(?:(\d{1,2})\s*(?:min)?)?)?\s*$/i.exec(
      text
    )
  if (!match?.[1]) return undefined
  const minutes = match[2] === undefined ? 0 : Number(match[2])
  if (minutes > 59) return undefined
  return Number(match[1].replace(/\D/g, "")) * 60 + minutes
}

// 1500, "W" → "1 500 W"
export function formatWholeNumber(value: number, unit: string) {
  return `${plainSpaces(wholeNumbers.format(value))} ${unit}`
}

// "1 500 W", "150w", "-5" → 1500, 150, -5; undefined when it is not a whole
// number followed, or not, by this unit.
export function parseWholeNumber(
  text: string,
  unit: string
): number | undefined {
  const cleaned = text.replace(/[\s  ]/g, "").toLowerCase()
  const number = cleaned.endsWith(unit.toLowerCase())
    ? cleaned.slice(0, -unit.length)
    : cleaned
  if (!/^-?\d+$/.test(number)) return undefined
  return Number(number)
}

const grams = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })

// 1000 → "1 000 g"
export function formatGrams(weight: number) {
  return `${plainSpaces(grams.format(weight))} g`
}

// "1 000 g", "750g", "150" → 1000, 750, 150; undefined when it is not whole grams.
export function parseGrams(text: string): number | undefined {
  const cleaned = text.replace(/[\s  ]/g, "").replace(/g$/i, "")
  if (!/^-?\d+$/.test(cleaned)) return undefined
  return Number(cleaned)
}

// Reads a decimal number with at most `decimals` decimals, scaled to an integer:
// "0,1948" with 4 decimals → 1948; undefined when it is not such a number.
function parseScaled(text: string, decimals: number): number | undefined {
  const cleaned = text.replace(/\s/g, "").replace(",", ".")
  const fraction = decimals > 0 ? `(\\.\\d{1,${decimals}})?` : ""
  if (!new RegExp(`^-?\\d+${fraction}$`).test(cleaned)) return undefined
  return Math.round(Number(cleaned) * 10 ** decimals)
}

// 3000 → "30,00 €/h"
export function formatRate(cents: number, currency = "EUR") {
  return `${formatCents(cents, currency)}/h`
}

// "30,00 €/h", "45" → 3000, 4500; undefined when it is not an amount.
export function parseRate(text: string, currency = "EUR"): number | undefined {
  return parseCents(text.replace(/\/\s*h\s*$/i, ""), currency)
}

// The kWh price is kept in ten-thousandths of the currency: 1948 → "0,1948 €"
export function formatKwhPrice(tenThousandths: number, currency = "EUR") {
  return plainSpaces(money(currency, 4).format(tenThousandths / 10000))
}

// "0,1948 €", "0.2" → 1948, 2000; undefined beyond 4 decimals.
export function parseKwhPrice(
  text: string,
  currency = "EUR"
): number | undefined {
  return parseScaled(withoutCurrency(text, currency), 4)
}

// 3 → "3 %"
export function formatPercent(percent: number) {
  return `${percent} %`
}

// "3 %", "10" → 3, 10; undefined when it is not a whole percentage.
export function parsePercent(text: string): number | undefined {
  return parseScaled(text.replace(/%/g, ""), 0)
}

const factors = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 })

// A factor is kept in hundredths: 120 → "× 1,2"
export function formatFactor(hundredths: number) {
  return `× ${plainSpaces(factors.format(hundredths / 100))}`
}

// "× 1,2", "x 4", "5" → 120, 400, 500; undefined beyond 2 decimals.
export function parseFactor(text: string): number | undefined {
  return parseScaled(text.replace(/^\s*[×x]/i, ""), 2)
}

const twoDecimals = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

// A value read in a G-code, kept in hundredths: 1665, "g" → "16,65 g"
export function formatHundredths(hundredths: number, unit: string) {
  return `${plainSpaces(twoDecimals.format(hundredths / 100))} ${unit}`
}

// A print time in seconds: 4375 → "1 h 12 min 55 s", 725 → "12 min 5 s"
export function formatDuration(seconds: number) {
  const parts = [
    [Math.floor(seconds / 3600), "h"],
    [Math.floor((seconds % 3600) / 60), "min"],
    [seconds % 60, "s"]
  ] as const
  const shown = parts
    .filter(([value]) => value > 0)
    .map(
      ([value, unit]) => `${plainSpaces(wholeNumbers.format(value))} ${unit}`
    )
  return shown.length === 0 ? "0 s" : shown.join(" ")
}

const layerHeights = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 3
})

// A layer height in micrometers: 200 → "0,20 mm", 75 → "0,075 mm"
export function formatLayerHeight(microns: number) {
  return `${layerHeights.format(microns / 1000)} mm`
}

// 30 → "30 jours", 1 → "1 jour"
export function formatDays(days: number) {
  return `${days} ${Math.abs(days) < 2 ? "jour" : "jours"}`
}

// 10 → "10 jours ouvrés", 1 → "1 jour ouvré"
export function formatBusinessDays(days: number) {
  return `${days} ${Math.abs(days) < 2 ? "jour ouvré" : "jours ouvrés"}`
}

// "30 jours", "1 jour", "45" → 30, 1, 45; undefined when it is not whole days.
export function parseDays(text: string): number | undefined {
  return parseScaled(text.replace(/\s*jours?\s*$/i, ""), 0)
}

// "10 jours ouvrés", "1 jour ouvré", "0" → 10, 1, 0; undefined otherwise.
export function parseBusinessDays(text: string): number | undefined {
  return parseScaled(text.replace(/\s*jours?(\s+ouvrés?)?\s*$/i, ""), 0)
}

// The print settings read in a G-code: "0,20 mm · 25 % · 4 parois".
export function formatPrintSettings(settings: {
  layerHeightMicrons: number
  infillPercent: number
  wallLoops: number
}) {
  const walls = settings.wallLoops < 2 ? "paroi" : "parois"
  return `${formatLayerHeight(settings.layerHeightMicrons)} · ${formatPercent(settings.infillPercent)} · ${settings.wallLoops} ${walls}`
}

const shortDays = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC"
})
const days = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC"
})

// A calendar day without its year, as a quote's issue date: "2026-12-09" → "9 déc."
export function formatShortDay(isoDay: string) {
  return shortDays.format(new Date(`${isoDay}T00:00:00Z`))
}

// A calendar day with its year, as a quote's end of validity: "2027-01-08" →
// "8 janv. 2027"
export function formatDay(isoDay: string) {
  return days.format(new Date(`${isoDay}T00:00:00Z`))
}

// The plates of a line and the time of one: 3, 120 → "3 plateaux de 2 h";
// 2, 36 → "2 plateaux de 36 min".
export function formatPlates(plates: number, plateMinutes: number) {
  const time =
    plateMinutes < 60 ? `${plateMinutes} min` : formatMinutes(plateMinutes)
  return `${plates} ${plates < 2 ? "plateau" : "plateaux"} de ${time}`
}

const months = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  timeZone: "UTC"
})

// The name of a calendar month: "2026-12" → "décembre"
export function formatMonth(isoMonth: string) {
  return months.format(new Date(`${isoMonth}-01T00:00:00Z`))
}

const shortMonths = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  timeZone: "UTC"
})

const monthYear = (isoMonth: string) =>
  `${formatMonth(isoMonth)} ${isoMonth.slice(0, 4)}`

// A calendar month with its year, as a title: "2026-11" → "Novembre 2026"
export function formatMonthYear(isoMonth: string) {
  const name = monthYear(isoMonth)
  return name.charAt(0).toUpperCase() + name.slice(1)
}

// The short name of a month, under a bar of a chart: "2026-01" → "janv."
export function formatShortMonth(isoMonth: string) {
  return shortMonths.format(new Date(`${isoMonth}-01T00:00:00Z`))
}

// The initial of a month, under a bar of a narrow chart: "2026-01" → "J"
export function formatMonthInitial(isoMonth: string) {
  return formatMonth(isoMonth).charAt(0).toUpperCase()
}

// A span of months: "2026-01", "2026-12" → "janvier à décembre 2026";
// "2026-02", "2027-01" → "février 2026 à janvier 2027"
export function formatMonthSpan(first: string, last: string) {
  const start =
    first.slice(0, 4) === last.slice(0, 4)
      ? formatMonth(first)
      : monthYear(first)
  return `${start} à ${monthYear(last)}`
}
