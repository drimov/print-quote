import { Effect } from "effect"

import type * as Real from "@/data/quotes.repository"

// In-memory quotes, lines and day counters, for the tests only. Ids start at
// 1, as in the database.
let quoteRows: Real.Quote[] = []
let lineRows: Real.QuoteLine[] = []
let counters = new Map<string, number>()

export function resetQuotesFake() {
  quoteRows = []
  lineRows = []
  counters = new Map()
}

export function fakeQuoteRows() {
  return quoteRows.map((row) => ({ ...row }))
}

// Sets a quote's status, as the later stories will (sent, accepted…).
export function setFakeQuoteStatus(id: number, status: Real.Quote["status"]) {
  quoteRows = quoteRows.map((row) => (row.id === id ? { ...row, status } : row))
}

export const addQuote: typeof Real.addQuote = (quote, line) =>
  Effect.sync(() => {
    const dayNumber = (counters.get(quote.issuedOn) ?? 0) + 1
    counters.set(quote.issuedOn, dayNumber)
    const id = quoteRows.length + 1
    quoteRows.push({ id, ...quote, dayNumber, status: "draft" })
    lineRows.push({ id: lineRows.length + 1, quoteId: id, ...line })
    return dayNumber
  })

export const getQuote: typeof Real.getQuote = (issuedOn, dayNumber) =>
  Effect.sync(() => {
    const quote = quoteRows.find(
      (row) => row.issuedOn === issuedOn && row.dayNumber === dayNumber
    )
    if (!quote) return undefined
    const lines = lineRows
      .filter((line) => line.quoteId === quote.id)
      .map((line) => ({ ...line }))
    return { ...quote, lines }
  })

// The quotes kept by this test, with their lines, the latest first.
function latestFirst(keep: (quote: Real.Quote) => boolean) {
  return quoteRows
    .filter(keep)
    .sort(
      (a, b) =>
        b.issuedOn.localeCompare(a.issuedOn) || b.dayNumber - a.dayNumber
    )
    .map((quote) => ({
      ...quote,
      lines: lineRows
        .filter((line) => line.quoteId === quote.id)
        .map((line) => ({ ...line }))
    }))
}

export const listQuotes: typeof Real.listQuotes = Effect.sync(() =>
  latestFirst(() => true)
)

export const listClientQuotes: typeof Real.listClientQuotes = (clientId) =>
  Effect.sync(() => latestFirst((quote) => quote.clientId === clientId))
