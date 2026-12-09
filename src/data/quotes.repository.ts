import { and, asc, desc, eq, inArray, sql } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { quoteDayCounters, quoteLines, quotes } from "@/data/schema"

export type Quote = typeof quotes.$inferSelect
// A new quote: its rank of the day is given when it is added, its status is a
// draft, never sent nor decided.
export type NewQuote = Omit<
  Quote,
  "id" | "dayNumber" | "status" | "sentAt" | "decidedAt"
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
        .select()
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
    return rows.map((row) => ({
      ...row,
      lines: lines.filter((line) => line.quoteId === row.id)
    }))
  })

// Some quotes, the latest first: by issue day, then by rank of the day.
const latestFirst = (clientId?: number) =>
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db
        .select()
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

// Marks a draft sent at this time, in one statement; says whether a quote was
// updated: a quote that is no longer a draft is kept.
export const markQuoteSent = (
  id: number,
  sentAt: Date
): Effect.Effect<boolean, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const updated = yield* Effect.promise(() =>
      db
        .update(quotes)
        .set({ status: "sent", sentAt })
        .where(and(eq(quotes.id, id), eq(quotes.status, "draft")))
        .returning({ id: quotes.id })
    )
    return updated.length > 0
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
// validity) is before this day (INTENT.md, Cycle de vie), in one statement;
// gives back how many were cancelled.
export const cancelExpiredQuotes = (
  today: string
): Effect.Effect<number, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const cancelled = yield* Effect.promise(() =>
      db
        .update(quotes)
        .set({ status: "cancelled" })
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
