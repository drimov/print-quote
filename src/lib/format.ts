// Display and entry of amounts and durations, in French. Spaces stay plain
// spaces, as everywhere in the screens; amounts that must not wrap use nowrap.

const euros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR"
})

const plainSpaces = (text: string) => text.replace(/[  ]/g, " ")

// 28050 → "280,50 €"
export function formatCents(cents: number) {
  return plainSpaces(euros.format(cents / 100))
}

// "280,50 €", "280.5", "1 200" → 28050, 28050, 120000; undefined when it is not an amount.
export function parseCents(text: string): number | undefined {
  const cleaned = text.replace(/[\s  €]/g, "").replace(",", ".")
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
