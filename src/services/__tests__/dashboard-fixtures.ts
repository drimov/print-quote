import { Effect } from "effect"
import { TestClock } from "effect/testing"

import {
  laborRatesExample,
  quoteDefaultsExample
} from "@/data/__tests__/settings-fixtures"
import type { NewQuote, NewQuoteLine } from "@/data/quotes.repository"
import {
  addQuote,
  addQuoteLine,
  fakeQuoteRows,
  markQuoteDecided,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import type { QuoteStatus } from "@/data/schema"
import {
  clientQuote,
  clientQuoteLine
} from "@/services/__tests__/quotes-list-fixtures"
import { runOnFakes } from "@/services/__tests__/run-on-fakes"
import { getDashboard } from "@/services/dashboard.service"

// The settings of the dashboard tests: the euro, in this time zone.
export const dashboardSettings = (timeZone = "Europe/Paris") => ({
  ...laborRatesExample,
  ...quoteDefaultsExample,
  currency: "EUR",
  timeZone
})

// A line costing `costCents` of filament, sold at `margin` % of real margin,
// printed in one plate of `hours` hours.
export const line = (
  costCents: number,
  margin: number,
  { hours = 1, productId = null as number | null } = {}
): NewQuoteLine => ({
  ...clientQuoteLine(),
  productId,
  filamentCents: costCents,
  realMarginPercent: margin,
  plateSeconds: hours * 3600
})

// Adds a quote of this client with these lines (one of 10 € sold 20 € by
// default), sends it, then marks it `decision` at this moment; another
// status is set afterwards. Gives back its id.
export async function decidedQuote(
  clientId: number,
  decidedAt: string,
  {
    lines = [line(1000, 50)],
    adjustments = {},
    decision = "accepted",
    status
  }: {
    lines?: NewQuoteLine[]
    adjustments?: Partial<NewQuote>
    decision?: "accepted" | "declined"
    status?: QuoteStatus
  } = {}
) {
  const [first, ...others] = lines
  if (!first) throw new Error("A quote has a line")
  await runOnFakes(
    addQuote(
      { ...clientQuote(clientId, decidedAt.slice(0, 10)), ...adjustments },
      first
    )
  )
  const id = fakeQuoteRows().length
  for (const other of others) await runOnFakes(addQuoteLine(id, other))
  setFakeQuoteStatus(id, "sent")
  await runOnFakes(markQuoteDecided(id, decision, new Date(decidedAt)))
  if (status) setFakeQuoteStatus(id, status)
  return id
}

// A quote marked accepted without any decision date, as a broken row would be.
export async function acceptedWithoutDate(clientId: number, issuedOn: string) {
  await runOnFakes(addQuote(clientQuote(clientId, issuedOn), line(1000, 50)))
  const id = fakeQuoteRows().length
  setFakeQuoteStatus(id, "accepted")
  return id
}

// The dashboard at this moment.
export const dashboardAt = (now: string) =>
  runOnFakes(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse(now))
      return yield* getDashboard
    }).pipe(Effect.provide(TestClock.layer()))
  )
