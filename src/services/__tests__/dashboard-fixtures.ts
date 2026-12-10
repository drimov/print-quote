import { Effect } from "effect"
import { TestClock } from "effect/testing"

import {
  laborRatesExample,
  quoteDefaultsExample
} from "@/data/__tests__/settings-fixtures"
import type { NewPrinter, NewWearPart } from "@/data/printers.repository"
import type { Print } from "@/data/prints.repository"
import type { NewQuote, NewQuoteLine } from "@/data/quotes.repository"
import {
  addQuote,
  addQuoteLine,
  fakeQuoteRows,
  markQuoteDecided,
  markQuoteSent,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import type { QuoteStatus } from "@/data/schema"
import type { Spool } from "@/data/spool.repository"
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

// A spool of the stock: "PETG Prusament orange", 1 000 g at 25 €, alerted
// under 150 g; the lines of the dashboard tests use spool 1.
export const dashboardSpool = (fields: Partial<Spool> = {}): Spool => ({
  id: 1,
  material: "PETG",
  brand: "Prusament",
  colorName: "orange",
  color: "#F2701D",
  netWeightGrams: 1000,
  purchasePriceCents: 2500,
  alertThresholdGrams: 150,
  densityThousandths: null,
  archivedAt: null,
  ...fields
})

// Adds a draft of this client issued that day, with these lines (one of
// 10 € sold 20 € by default); gives back its id.
export async function draftQuote(
  clientId: number,
  issuedOn: string,
  { lines = [line(1000, 50)] }: { lines?: NewQuoteLine[] } = {}
) {
  const [first, ...others] = lines
  if (!first) throw new Error("A quote has a line")
  await runOnFakes(addQuote(clientQuote(clientId, issuedOn), first))
  const id = fakeQuoteRows().length
  for (const other of others) await runOnFakes(addQuoteLine(id, other))
  return id
}

// Adds a quote of this client issued that day (valid 30 days), sent at this
// moment; gives back its id.
export async function sentQuote(
  clientId: number,
  issuedOn: string,
  sentAt: string,
  options: { lines?: NewQuoteLine[] } = {}
) {
  const id = await draftQuote(clientId, issuedOn, options)
  await runOnFakes(
    markQuoteSent(
      id,
      new Date(sentAt),
      {
        header: {
          companyName: null,
          companyAddress: null,
          companySiret: null,
          senderEmail: null,
          companyPhone: null
        },
        legalNotice: null
      },
      null
    )
  )
  return id
}

// A print of line 1 on spool 1 that day: its minutes, grams, outcome and cost.
export const monthPrint = (
  printedOn: string,
  fields: Partial<Print> = {}
): Print => ({
  id: 0,
  quoteLineId: 1,
  spoolId: 1,
  printedOn,
  grams: 100,
  failed: false,
  minutes: 60,
  costCents: 300,
  recordedAt: new Date(`${printedOn}T12:00:00Z`),
  ...fields
})

// A printer of this model, 1 600 € over 8 000 h.
export const dashboardPrinter = (model: string): NewPrinter => ({
  model,
  purchasePriceCents: 160000,
  upgradesCents: 0,
  resaleValueCents: 0,
  lifetimeMinutes: 480000,
  powerWatts: 200,
  preheatMinutes: 0
})

// A wear part of this printer, `usedHours` done out of `lifetimeHours`.
export const dashboardWearPart = (
  printerId: number,
  name: string,
  usedHours: number,
  lifetimeHours: number
): NewWearPart => ({
  printerId,
  name,
  priceCents: 1200,
  lifetimeMinutes: lifetimeHours * 60,
  usedMinutes: usedHours * 60
})
