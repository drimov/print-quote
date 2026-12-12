import { and, asc, desc, eq, getColumns, inArray, sql } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import {
  quoteDayCounters,
  quoteLines,
  quotes,
  type PdfLogo,
  type SentPdfHeader
} from "@/data/schema"

export type { PdfLogo, SentPdfHeader }
// A quote as read: without the bytes of the logo it was sent with, read on
// their own (getSentLogo).
export type Quote = Omit<
  typeof quotes.$inferSelect,
  "sentLogo" | "sentLogoMimeType"
>
const {
  sentLogo: _sentLogo,
  sentLogoMimeType: _sentLogoMimeType,
  ...quoteColumns
} = getColumns(quotes)
// A new quote: its rank of the day is given when it is added, its status is a
// draft, never sent, decided, cancelled or replaced.
export type NewQuote = Omit<
  Quote,
  | "id"
  | "dayNumber"
  | "status"
  | "sentAt"
  | "sentPdfHeader"
  | "decidedAt"
  | "cancelledAt"
  | "replacedById"
>
export type QuoteLine = typeof quoteLines.$inferSelect
// A new line, without the quote it is added to.
export type NewQuoteLine = Omit<QuoteLine, "id" | "quoteId">
// A quote with its lines, in the order they were added.
export type QuoteWithLines = Quote & { lines: QuoteLine[] }

// Adds a quote and its line, in one transaction: the quote takes the next rank
// of its day, never given before; gives back that rank.
export const addQuote = (
  quote: NewQuote,
  line: NewQuoteLine
): Effect.Effect<number, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.transaction(async (tx) => {
        const [counter] = await tx
          .insert(quoteDayCounters)
          .values({ day: quote.issuedOn, lastNumber: 1 })
          .onConflictDoUpdate({
            target: quoteDayCounters.day,
            set: { lastNumber: sql`${quoteDayCounters.lastNumber} + 1` }
          })
          .returning({ lastNumber: quoteDayCounters.lastNumber })
        if (!counter) throw new Error("No rank for the day")
        const [added] = await tx
          .insert(quotes)
          .values({ ...quote, dayNumber: counter.lastNumber })
          .returning({ id: quotes.id })
        if (!added) throw new Error("The quote was not added")
        await tx.insert(quoteLines).values({ ...line, quoteId: added.id })
        return counter.lastNumber
      })
    )
  })

// Adds a line to a quote, only while it is a draft, in one transaction; gives
// back the line's id, or undefined when the quote is no longer a draft.
export const addQuoteLine = (
  quoteId: number,
  line: NewQuoteLine
): Effect.Effect<number | undefined, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.transaction(async (tx) => {
        // The quote stays a draft until the line is added.
        const [draft] = await tx
          .select({ id: quotes.id })
          .from(quotes)
          .where(and(eq(quotes.id, quoteId), eq(quotes.status, "draft")))
          .for("update")
        if (!draft) return undefined
        const [added] = await tx
          .insert(quoteLines)
          .values({ ...line, quoteId })
          .returning({ id: quoteLines.id })
        return added?.id
      })
    )
  })

// The quote of this day and rank, with its lines; undefined when there is none.
export const getQuote = (
  issuedOn: string,
  dayNumber: number
): Effect.Effect<QuoteWithLines | undefined, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const [quote] = yield* Effect.promise(() =>
      db
        .select(quoteColumns)
        .from(quotes)
        .where(
          and(eq(quotes.issuedOn, issuedOn), eq(quotes.dayNumber, dayNumber))
        )
    )
    if (!quote) return undefined
    const lines = yield* Effect.promise(() =>
      db
        .select()
        .from(quoteLines)
        .where(eq(quoteLines.quoteId, quote.id))
        .orderBy(asc(quoteLines.id))
    )
    return { ...quote, lines }
  })

// What the printer adjusts on a quote (INTENT.md, Devis, Ajustements).
export type QuoteAdjustments = Pick<
  Quote,
  | "rushSurchargePercent"
  | "discountPercent"
  | "depositPercent"
  | "leadTimeBusinessDays"
  | "validityDays"
>

// Sets the adjustments of a quote, only while it is a draft, in one statement;
// says whether a quote was updated.
export const updateQuoteAdjustments = (
  id: number,
  adjustments: QuoteAdjustments
): Effect.Effect<boolean, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const updated = yield* Effect.promise(() =>
      db
        .update(quotes)
        .set(adjustments)
        .where(and(eq(quotes.id, id), eq(quotes.status, "draft")))
        .returning({ id: quotes.id })
    )
    return updated.length > 0
  })

// The client and the subject of a quote (INTENT.md, Devis).
export type QuoteDetails = Pick<Quote, "clientId" | "subject">

// Sets the client and the subject of a quote, only while it is a draft, in
// one statement; says whether a quote was updated.
export const updateQuoteDetails = (
  id: number,
  details: QuoteDetails
): Effect.Effect<boolean, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const updated = yield* Effect.promise(() =>
      db
        .update(quotes)
        .set(details)
        .where(and(eq(quotes.id, id), eq(quotes.status, "draft")))
        .returning({ id: quotes.id })
    )
    return updated.length > 0
  })

// Sets the given columns of a line, only while its quote is a draft, in one
// statement; says whether a line was updated.
export const updateQuoteLine = (
  id: number,
  changes: Partial<NewQuoteLine>
): Effect.Effect<boolean, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const updated = yield* Effect.promise(() =>
      db
        .update(quoteLines)
        .set(changes)
        .where(
          and(
            eq(quoteLines.id, id),
            inArray(
              quoteLines.quoteId,
              db
                .select({ id: quotes.id })
                .from(quotes)
                .where(eq(quotes.status, "draft"))
            )
          )
        )
        .returning({ id: quoteLines.id })
    )
    return updated.length > 0
  })

// These quotes with their lines, read in one query, in the order given.
const withLines = (
  rows: Quote[]
): Effect.Effect<QuoteWithLines[], never, Database> =>
  Effect.gen(function* () {
    if (rows.length === 0) return []
    const db = yield* Database
    const lines = yield* Effect.promise(() =>
      db
        .select()
        .from(quoteLines)
        .where(
          inArray(
            quoteLines.quoteId,
            rows.map((row) => row.id)
          )
        )
        .orderBy(asc(quoteLines.id))
    )
    // Grouped once by quote, each group still in the order of the lines.
    const byQuote = new Map<number, QuoteLine[]>()
    for (const line of lines) {
      const group = byQuote.get(line.quoteId)
      if (group) group.push(line)
      else byQuote.set(line.quoteId, [line])
    }
    return rows.map((row) => ({ ...row, lines: byQuote.get(row.id) ?? [] }))
  })

// Some quotes, the latest first: by issue day, then by rank of the day.
const latestFirst = (clientId?: number) =>
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db
        .select(quoteColumns)
        .from(quotes)
        .where(
          clientId === undefined ? undefined : eq(quotes.clientId, clientId)
        )
        .orderBy(desc(quotes.issuedOn), desc(quotes.dayNumber))
    )
    return yield* withLines(rows)
  })

// Every quote with its lines, the latest first.
export const listQuotes: Effect.Effect<QuoteWithLines[], never, Database> =
  latestFirst()

// A client's quotes with their lines, the latest first.
export const listClientQuotes = (
  clientId: number
): Effect.Effect<QuoteWithLines[], never, Database> => latestFirst(clientId)

// Marks a draft sent at this time with the header, the legal notices and the
// logo of the PDF sent (null without one), in one statement; says whether a
// quote was updated: a quote that is no longer a draft is kept.
export const markQuoteSent = (
  id: number,
  sentAt: Date,
  sentPdfHeader: SentPdfHeader,
  sentLogo: PdfLogo | null
): Effect.Effect<boolean, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const updated = yield* Effect.promise(() =>
      db
        .update(quotes)
        .set({
          status: "sent",
          sentAt,
          sentPdfHeader,
          sentLogo: sentLogo?.bytes ?? null,
          sentLogoMimeType: sentLogo?.mimeType ?? null
        })
        .where(and(eq(quotes.id, id), eq(quotes.status, "draft")))
        .returning({ id: quotes.id })
    )
    return updated.length > 0
  })

// The logo of the PDF a quote was sent with; undefined without one.
export const getSentLogo = (
  id: number
): Effect.Effect<PdfLogo | undefined, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const [row] = yield* Effect.promise(() =>
      db
        .select({
          bytes: quotes.sentLogo,
          mimeType: quotes.sentLogoMimeType
        })
        .from(quotes)
        .where(eq(quotes.id, id))
    )
    return row?.bytes && row.mimeType
      ? { bytes: row.bytes, mimeType: row.mimeType }
      : undefined
  })

// Replaces a sent quote with a draft copy, in one transaction, only while it
// is sent (INTENT.md, Cycle de vie): the copy takes the next rank of this day,
// with the client, subject, validity, adjustments and minimum price of the
// quote, and its lines as they were calculated; the quote is cancelled at this
// time and points to its copy. The copy is a draft: it keeps no header nor
// logo of a sent PDF. Gives back the copy's rank of the day, or undefined when the
// quote is no longer sent.
export const replaceSentQuote = (
  id: number,
  issuedOn: string,
  cancelledAt: Date
): Effect.Effect<number | undefined, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.transaction(async (tx) => {
        // The quote stays sent until it is copied and cancelled.
        const [sent] = await tx
          .select(quoteColumns)
          .from(quotes)
          .where(and(eq(quotes.id, id), eq(quotes.status, "sent")))
          .for("update")
        if (!sent) return undefined
        const [counter] = await tx
          .insert(quoteDayCounters)
          .values({ day: issuedOn, lastNumber: 1 })
          .onConflictDoUpdate({
            target: quoteDayCounters.day,
            set: { lastNumber: sql`${quoteDayCounters.lastNumber} + 1` }
          })
          .returning({ lastNumber: quoteDayCounters.lastNumber })
        if (!counter) throw new Error("No rank for the day")
        const {
          id: _id,
          issuedOn: _issuedOn,
          dayNumber: _dayNumber,
          status: _status,
          sentAt: _sentAt,
          sentPdfHeader: _sentPdfHeader,
          cancelledAt: _cancelledAt,
          replacedById: _replacedById,
          ...copied
        } = sent
        const [copy] = await tx
          .insert(quotes)
          .values({ ...copied, issuedOn, dayNumber: counter.lastNumber })
          .returning({ id: quotes.id })
        if (!copy) throw new Error("The copy was not added")
        const lines = await tx
          .select()
          .from(quoteLines)
          .where(eq(quoteLines.quoteId, id))
          .orderBy(asc(quoteLines.id))
        if (lines.length > 0)
          await tx.insert(quoteLines).values(
            lines.map(({ id: _lineId, ...line }) => ({
              ...line,
              quoteId: copy.id
            }))
          )
        await tx
          .update(quotes)
          .set({ status: "cancelled", cancelledAt, replacedById: copy.id })
          .where(eq(quotes.id, id))
        return counter.lastNumber
      })
    )
  })

// The day and the rank of a quote, its number; undefined when there is none.
export const getQuoteDay = (
  id: number
): Effect.Effect<
  Pick<Quote, "issuedOn" | "dayNumber"> | undefined,
  never,
  Database
> =>
  Effect.gen(function* () {
    const db = yield* Database
    const [found] = yield* Effect.promise(() =>
      db
        .select({ issuedOn: quotes.issuedOn, dayNumber: quotes.dayNumber })
        .from(quotes)
        .where(eq(quotes.id, id))
    )
    return found
  })

// What the client answered to a sent quote (INTENT.md, Cycle de vie).
export type QuoteDecision = "accepted" | "declined"

// Marks a sent quote accepted or declined at this time, in one statement;
// says whether a quote was updated: a quote that is no longer sent is kept.
export const markQuoteDecided = (
  id: number,
  decision: QuoteDecision,
  decidedAt: Date
): Effect.Effect<boolean, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const updated = yield* Effect.promise(() =>
      db
        .update(quotes)
        .set({ status: decision, decidedAt })
        .where(and(eq(quotes.id, id), eq(quotes.status, "sent")))
        .returning({ id: quotes.id })
    )
    return updated.length > 0
  })

// Cancels every sent quote whose end of validity (its day of issue plus its
// validity) is before this day (INTENT.md, Cycle de vie), at this moment, in
// one statement; gives back how many were cancelled.
export const cancelExpiredQuotes = (
  today: string,
  cancelledAt: Date
): Effect.Effect<number, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const cancelled = yield* Effect.promise(() =>
      db
        .update(quotes)
        .set({ status: "cancelled", cancelledAt })
        .where(
          and(
            eq(quotes.status, "sent"),
            sql`${quotes.issuedOn} + ${quotes.validityDays} < ${today}::date`
          )
        )
        .returning({ id: quotes.id })
    )
    return cancelled.length
  })

// Deletes a quote, only while it is a draft (INTENT.md, Cycle de vie), in one
// statement; says whether a quote was deleted. Its lines go with it, and a
// cancelled quote it replaced no longer points to it (both by the database).
// Its rank of the day is never given again: the day counter keeps it.
export const deleteDraftQuote = (
  id: number
): Effect.Effect<boolean, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const deleted = yield* Effect.promise(() =>
      db
        .delete(quotes)
        .where(and(eq(quotes.id, id), eq(quotes.status, "draft")))
        .returning({ id: quotes.id })
    )
    return deleted.length > 0
  })

// The columns of a line a recalculation sets, with the line's id.
export type RepricedLine = { id: number } & Partial<NewQuoteLine>

// Sets the given columns of the lines of a quote, only while it is a draft,
// in one transaction; says whether the quote was still a draft.
export const repriceQuoteLines = (
  quoteId: number,
  lines: readonly RepricedLine[]
): Effect.Effect<boolean, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    return yield* Effect.promise(() =>
      db.transaction(async (tx) => {
        // The quote stays a draft until its lines are set.
        const [draft] = await tx
          .select({ id: quotes.id })
          .from(quotes)
          .where(and(eq(quotes.id, quoteId), eq(quotes.status, "draft")))
          .for("update")
        if (!draft) return false
        for (const { id, ...changes } of lines)
          await tx
            .update(quoteLines)
            .set(changes)
            .where(and(eq(quoteLines.id, id), eq(quoteLines.quoteId, quoteId)))
        return true
      })
    )
  })
