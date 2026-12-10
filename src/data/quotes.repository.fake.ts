import { Effect } from "effect"

import type * as Real from "@/data/quotes.repository"
import type { QuoteStatus } from "@/data/schema"

// In-memory quotes, lines and day counters, for the tests only. Ids start at
// 1, as in the database.
let quoteRows: Real.Quote[] = []
let lineRows: Real.QuoteLine[] = []
let counters = new Map<string, number>()
// The last ids given, as identity columns: a deleted row's id is never given
// again.
let lastQuoteId = 0
let lastLineId = 0
// The logo each sent quote was sent with, by quote id; kept apart, as the
// real one reads it on its own.
let sentLogos = new Map<number, Real.PdfLogo>()

export function resetQuotesFake() {
  quoteRows = []
  lineRows = []
  counters = new Map()
  lastQuoteId = 0
  lastLineId = 0
  sentLogos = new Map()
}

export function fakeQuoteRows() {
  return quoteRows.map((row) => ({ ...row }))
}

export const addQuote: typeof Real.addQuote = (quote, line) =>
  Effect.sync(() => {
    const dayNumber = (counters.get(quote.issuedOn) ?? 0) + 1
    counters.set(quote.issuedOn, dayNumber)
    const id = ++lastQuoteId
    quoteRows.push({
      id,
      ...quote,
      dayNumber,
      status: "draft",
      sentAt: null,
      sentPdfHeader: null,
      cancelledAt: null,
      replacedById: null,
      decidedAt: null
    })
    lineRows.push({ id: ++lastLineId, quoteId: id, ...line })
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

export const updateQuoteAdjustments: typeof Real.updateQuoteAdjustments = (
  id,
  adjustments
) =>
  Effect.sync(() => {
    const draft = quoteRows.some(
      (row) => row.id === id && row.status === "draft"
    )
    if (draft) {
      quoteRows = quoteRows.map((row) =>
        row.id === id ? { ...row, ...adjustments } : row
      )
    }
    return draft
  })

const isDraft = (quoteId: number) =>
  quoteRows.some((row) => row.id === quoteId && row.status === "draft")

export const addQuoteLine: typeof Real.addQuoteLine = (quoteId, line) =>
  Effect.sync(() => {
    if (!isDraft(quoteId)) return undefined
    const id = ++lastLineId
    lineRows.push({ id, quoteId, ...line })
    return id
  })

export const updateQuoteDetails: typeof Real.updateQuoteDetails = (
  id,
  details
) =>
  Effect.sync(() => {
    const draft = isDraft(id)
    if (draft)
      quoteRows = quoteRows.map((row) =>
        row.id === id ? { ...row, ...details } : row
      )
    return draft
  })

export const updateQuoteLine: typeof Real.updateQuoteLine = (id, changes) =>
  Effect.sync(() => {
    const line = lineRows.find((row) => row.id === id)
    const draft = line !== undefined && isDraft(line.quoteId)
    if (draft)
      lineRows = lineRows.map((row) =>
        row.id === id ? { ...row, ...changes } : row
      )
    return draft
  })

// Moves a quote on in its life cycle, for the tests of a quote that is no
// longer a draft.
export function setFakeQuoteStatus(id: number, status: QuoteStatus) {
  quoteRows = quoteRows.map((row) => (row.id === id ? { ...row, status } : row))
}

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

export const markQuoteSent: typeof Real.markQuoteSent = (
  id,
  sentAt,
  sentPdfHeader,
  sentLogo
) =>
  Effect.sync(() => {
    const draft = isDraft(id)
    if (draft) {
      quoteRows = quoteRows.map((row) =>
        row.id === id ? { ...row, status: "sent", sentAt, sentPdfHeader } : row
      )
      if (sentLogo) sentLogos.set(id, sentLogo)
    }
    return draft
  })

export const getSentLogo: typeof Real.getSentLogo = (id) =>
  Effect.sync(() => sentLogos.get(id))

export const replaceSentQuote: typeof Real.replaceSentQuote = (
  id,
  issuedOn,
  cancelledAt
) =>
  Effect.sync(() => {
    const sent = quoteRows.find((row) => row.id === id && row.status === "sent")
    if (!sent) return undefined
    const dayNumber = (counters.get(issuedOn) ?? 0) + 1
    counters.set(issuedOn, dayNumber)
    const copyId = ++lastQuoteId
    quoteRows.push({
      ...sent,
      id: copyId,
      issuedOn,
      dayNumber,
      status: "draft",
      sentAt: null,
      sentPdfHeader: null,
      cancelledAt: null,
      replacedById: null
    })
    for (const line of lineRows.filter((row) => row.quoteId === id))
      lineRows.push({ ...line, id: ++lastLineId, quoteId: copyId })
    quoteRows = quoteRows.map((row) =>
      row.id === id
        ? { ...row, status: "cancelled", cancelledAt, replacedById: copyId }
        : row
    )
    return dayNumber
  })

export const getQuoteDay: typeof Real.getQuoteDay = (id) =>
  Effect.sync(() => {
    const quote = quoteRows.find((row) => row.id === id)
    return quote && { issuedOn: quote.issuedOn, dayNumber: quote.dayNumber }
  })

export const markQuoteDecided: typeof Real.markQuoteDecided = (
  id,
  decision,
  decidedAt
) =>
  Effect.sync(() => {
    const sent = quoteRows.some((row) => row.id === id && row.status === "sent")
    if (sent)
      quoteRows = quoteRows.map((row) =>
        row.id === id ? { ...row, status: decision, decidedAt } : row
      )
    return sent
  })

// "2026-12-09" + 30 days → "2027-01-08".
const endOfValidity = ({ issuedOn, validityDays }: Real.Quote) => {
  const day = new Date(`${issuedOn}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + validityDays)
  return day.toISOString().slice(0, 10)
}

export const cancelExpiredQuotes: typeof Real.cancelExpiredQuotes = (
  today,
  cancelledAt
) =>
  Effect.sync(() => {
    let cancelled = 0
    quoteRows = quoteRows.map((row) => {
      if (row.status !== "sent" || endOfValidity(row) >= today) return row
      cancelled++
      return { ...row, status: "cancelled", cancelledAt }
    })
    return cancelled
  })

export const deleteDraftQuote: typeof Real.deleteDraftQuote = (id) =>
  Effect.sync(() => {
    const draft = isDraft(id)
    if (draft) {
      quoteRows = quoteRows
        .filter((row) => row.id !== id)
        .map((row) =>
          row.replacedById === id ? { ...row, replacedById: null } : row
        )
      lineRows = lineRows.filter((line) => line.quoteId !== id)
    }
    return draft
  })

export const repriceQuoteLines: typeof Real.repriceQuoteLines = (
  quoteId,
  lines
) =>
  Effect.sync(() => {
    const draft = isDraft(quoteId)
    if (draft)
      lineRows = lineRows.map((row) => {
        const repriced = lines.find((line) => line.id === row.id)
        if (!repriced || row.quoteId !== quoteId) return row
        const { id: _id, ...changes } = repriced
        return { ...row, ...changes }
      })
    return draft
  })
