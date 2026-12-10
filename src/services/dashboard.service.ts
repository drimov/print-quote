import { DateTime, Effect } from "effect"

import { listMonthPrints } from "@/data/prints.repository"
import { listArchivedProducts, listProducts } from "@/data/products.repository"
import {
  listQuotes as readQuotes,
  type QuoteWithLines
} from "@/data/quotes.repository"
import { listArchivedSpools as readArchivedSpools } from "@/data/spool.repository"
import { listArchivedClients, listClients } from "@/services/clients.service"
import { listPrinters } from "@/services/printers.service"
import { monthFailedPrintsCostCents } from "@/services/prints.service"
import {
  addDays,
  cancelExpired,
  formatQuoteNumber,
  lineView,
  quoteFigures,
  revenueByClient,
  stockShortages,
  type LineNeed,
  type QuoteLineView
} from "@/services/quotes.service"
import { getQuoteSettings } from "@/services/settings.service"
import { listSpools, type SpoolView } from "@/services/spool.service"

// A month of the chart: its revenue and net profit in cents, and the height
// of each bar, in percent of the best revenue of the 12 months.
export type DashboardMonth = {
  month: string
  revenueCents: number
  netProfitCents: number
  revenueShare: number
  netProfitShare: number
}

// A product or a client that brings in: its amount in cents, and the length
// of its bar, in percent of the first one.
export type RankedItem = { name: string; amountCents: number; share: number }

export type Dashboard = {
  revenue: {
    cents: number
    previousCents: number
    // How much the revenue changed since the previous month: the size in
    // whole percent, its sign, and whether it rose; none without a previous
    // revenue.
    change: { percent: number; sign: "+" | "−"; rising: boolean } | null
  }
  netProfit: { cents: number; previousCents: number }
  realMargin: { percent: number | null; previousPercent: number | null }
  hourlyEarnings: { cents: number | null; previousCents: number | null }
  months: DashboardMonth[]
  topProducts: RankedItem[]
  topClients: RankedItem[]
  // The first quotes to follow, and how many there are in all.
  quotesToFollow: QuoteToFollow[]
  quotesToFollowCount: number
  workshop: Workshop
}

// A draft to send or a sent quote waiting for an answer: its total in cents;
// for a sent one, the day it left and the days since, and its end of
// validity when it is close; the names of the spools short of stock for it.
export type QuoteToFollow = {
  quoteNumber: string
  status: "draft" | "sent"
  totalCents: number
  sentOn: string | null
  daysWithoutAnswer: number | null
  expiresOn: string | null
  shortSpools: string[]
}

// A wear part at the end of its life (10 % of it left or less) or to change
// (lifetime reached), with its printer; negative minutes once passed.
export type WornPart = {
  printerModel: string
  partName: string
  status: "endOfLife" | "toChange"
  remainingMinutes: number
}

// The workshop this month: the prints' time in minutes and filament in
// grams, the failed prints and their cost in cents; the spools under their
// alert threshold; the wear parts to change.
export type Workshop = {
  printMinutes: number
  filamentGrams: number
  failedPrints: number
  failedPrintsCostCents: number
  spoolsToRebuy: number
  wornParts: WornPart[]
}

// The dashboard of a month ("2026-12"), compared to the previous one; no
// dashboard before the first quote.
export type DashboardView = {
  month: string
  previousMonth: string
  dashboard: Dashboard | null
}

const chartMonths = 12
const rankedItems = 5
const shownQuotesToFollow = 5

// "2026-12", -1 → "2026-11"; "2026-01", -1 → "2025-12".
function shiftMonth(month: string, by: number) {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1
  const shifted = index + by
  const year = Math.floor(shifted / 12)
  return `${year}-${String((shifted % 12) + 1).padStart(2, "0")}`
}

// The calendar month of a moment in this time zone: "2026-12".
const monthIn = (moment: DateTime.DateTime, timeZone: string) =>
  DateTime.formatIsoDate(DateTime.setZoneNamedUnsafe(moment, timeZone)).slice(
    0,
    7
  )

// An accepted quote with its month, what it brings in and the time spent.
type AcceptedQuote = {
  quote: QuoteWithLines
  month: string
  totalCents: number
  subtotalCents: number
  netProfitCents: number
  timeSpentSeconds: number
  lines: (QuoteLineView & { productId: number | null })[]
}

function accepted(quote: QuoteWithLines, timeZone: string): AcceptedQuote[] {
  if (quote.status !== "accepted" || !quote.decidedAt) return []
  const lines = quote.lines.map((line) => ({
    productId: line.productId,
    ...lineView(line, quote.status)
  }))
  const figures = quoteFigures(lines, quote)
  return [
    {
      quote,
      month: monthIn(DateTime.fromDateUnsafe(quote.decidedAt), timeZone),
      totalCents: figures.totalCents,
      subtotalCents: figures.subtotalCents,
      netProfitCents: figures.netProfitCents,
      timeSpentSeconds: lines.reduce(
        (sum, line) => sum + line.printSeconds + line.laborMinutes * 60,
        0
      ),
      lines
    }
  ]
}

// What the quotes accepted in a month bring in: revenue and net profit, the
// real margin weighted by the revenue, the hourly earnings over the time
// spent.
function monthFigures(quotes: readonly AcceptedQuote[]) {
  const sum = (value: (quote: AcceptedQuote) => number) =>
    quotes.reduce((total, quote) => total + value(quote), 0)
  const revenueCents = sum((quote) => quote.totalCents)
  const netProfitCents = sum((quote) => quote.netProfitCents)
  const seconds = sum((quote) => quote.timeSpentSeconds)
  return {
    revenueCents,
    netProfitCents,
    realMarginPercent:
      revenueCents === 0
        ? null
        : Math.round((netProfitCents * 100) / revenueCents),
    hourlyEarningsCents:
      seconds === 0 ? null : Math.round((netProfitCents * 3600) / seconds)
  }
}

// Part of a whole, in whole percent; 0 for nothing or less.
const share = (part: number, whole: number) =>
  whole <= 0 || part <= 0 ? 0 : Math.round((part * 100) / whole)

// The change from the previous revenue to the current one, ready to show.
function revenueChange(current: number, previous: number) {
  if (previous === 0) return null
  const percent = Math.round(((current - previous) * 100) / previous)
  return {
    percent: Math.abs(percent),
    sign: percent < 0 ? ("−" as const) : ("+" as const),
    rising: percent > 0
  }
}

// The best of these products or clients by the amount of their id, at most
// 5, the largest first, by name when equal.
function ranking(
  named: readonly { id: number; name: string }[],
  amounts: Map<number, number>
): RankedItem[] {
  const sorted = named
    .map(({ id, name }): [string, number] => [name, amounts.get(id) ?? 0])
    .filter(([, amount]) => amount > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, "fr"))
    .slice(0, rankedItems)
  const best = sorted[0]?.[1] ?? 0
  return sorted.map(([name, amountCents]) => ({
    name,
    amountCents,
    share: share(amountCents, best)
  }))
}

const add = (amounts: Map<number, number>, id: number, cents: number) =>
  amounts.set(id, (amounts.get(id) ?? 0) + cents)

// The dashboard at this moment, in the time zone of the settings: the month
// and the previous one, the last 12 months, the products and the clients
// that brought in the most over them. A quote counts in the month it was
// accepted; a declined or cancelled one never counts (INTENT.md, Cycle de
// vie).
export const getDashboard = Effect.gen(function* () {
  // An expired quote is cancelled first: it is never followed as sent.
  yield* cancelExpired
  const { timeZone } = (yield* getQuoteSettings).currencyAndTimeZone
  const moment = yield* DateTime.now
  const month = monthIn(moment, timeZone)
  const previousMonth = shiftMonth(month, -1)
  const quotes = yield* readQuotes
  if (quotes.length === 0) {
    const view: DashboardView = { month, previousMonth, dashboard: null }
    return view
  }
  const [products, archivedProducts, clients, archivedClients] =
    yield* Effect.all([
      listProducts,
      listArchivedProducts,
      listClients,
      listArchivedClients
    ])
  const acceptedQuotes = quotes.flatMap((quote) => accepted(quote, timeZone))
  const ofMonth = (wanted: string) =>
    monthFigures(acceptedQuotes.filter((quote) => quote.month === wanted))
  const current = ofMonth(month)
  const previous = ofMonth(previousMonth)

  const monthKeys = Array.from({ length: chartMonths }, (_, index) =>
    shiftMonth(month, index - chartMonths + 1)
  )
  const figures = monthKeys.map((key) => ({ month: key, ...ofMonth(key) }))
  const best = Math.max(...figures.map((each) => each.revenueCents))
  const months = figures.map((each): DashboardMonth => ({
    month: each.month,
    revenueCents: each.revenueCents,
    netProfitCents: each.netProfitCents,
    revenueShare: share(each.revenueCents, best),
    netProfitShare: share(each.netProfitCents, best)
  }))

  // A product brings in its lines' part of each total: the rush surcharge,
  // the discount and the minimum price count as in the revenue.
  const ofChart = acceptedQuotes.filter((quote) =>
    monthKeys.includes(quote.month)
  )
  const productAmounts = new Map<number, number>()
  const clientAmounts = revenueByClient(ofChart.map((quote) => quote.quote))
  for (const quote of ofChart) {
    for (const line of quote.lines) {
      if (line.productId === null) continue
      add(
        productAmounts,
        line.productId,
        quote.subtotalCents === 0
          ? 0
          : Math.round(
              (line.salePriceCents * quote.totalCents) / quote.subtotalCents
            )
      )
    }
  }

  const followed = yield* quotesToFollow(
    quotes,
    dayIn(moment, timeZone),
    timeZone
  )

  const view: DashboardView = {
    month,
    previousMonth,
    dashboard: {
      revenue: {
        cents: current.revenueCents,
        previousCents: previous.revenueCents,
        change: revenueChange(current.revenueCents, previous.revenueCents)
      },
      netProfit: {
        cents: current.netProfitCents,
        previousCents: previous.netProfitCents
      },
      realMargin: {
        percent: current.realMarginPercent,
        previousPercent: previous.realMarginPercent
      },
      hourlyEarnings: {
        cents: current.hourlyEarningsCents,
        previousCents: previous.hourlyEarningsCents
      },
      months,
      topProducts: ranking([...products, ...archivedProducts], productAmounts),
      topClients: ranking([...clients, ...archivedClients], clientAmounts),
      quotesToFollow: followed.slice(0, shownQuotesToFollow),
      quotesToFollowCount: followed.length,
      workshop: yield* workshop(month)
    }
  }
  return view
})

// The calendar day of a moment in this time zone: "2026-12-09".
const dayIn = (moment: DateTime.DateTime, timeZone: string) =>
  DateTime.formatIsoDate(DateTime.setZoneNamedUnsafe(moment, timeZone))

// Days from one calendar day to a later one.
const daysBetween = (from: string, to: string) =>
  Math.round(
    (DateTime.toEpochMillis(DateTime.makeUnsafe(`${to}T00:00:00Z`)) -
      DateTime.toEpochMillis(DateTime.makeUnsafe(`${from}T00:00:00Z`))) /
      86_400_000
  )

// A sent quote is close to its expiry this many days or fewer before its end
// of validity, its last day included (plan of story 35, decision 2).
const expiryNoticeDays = 7

// A spool of a line, read in the stock or the archives: an unknown one is a
// bug, not a user error.
const spoolOf = (spools: readonly SpoolLike[], id: number) => {
  const spool = spools.find((each) => each.id === id)
  return spool === undefined ? Effect.die("No spool") : Effect.succeed(spool)
}

type SpoolLike = Pick<SpoolView, "id" | "material" | "brand" | "color">

// The drafts to send, the oldest first, then the sent quotes waiting for an
// answer, the closest end of validity first (INTENT.md, Tableau de bord):
// their total, when a sent one left and its end of validity once close, the
// spools short of stock for each, on the stock read once.
function quotesToFollow(
  quotes: readonly QuoteWithLines[],
  today: string,
  timeZone: string
) {
  return Effect.gen(function* () {
    const followed = quotes.filter(
      (quote) => quote.status === "draft" || quote.status === "sent"
    )
    const stock = yield* listSpools
    const spools: SpoolLike[] = [...stock, ...(yield* readArchivedSpools)]
    const rows: (QuoteToFollow & { order: string })[] = []
    for (const quote of followed) {
      const lines = yield* Effect.forEach(quote.lines, (line) =>
        Effect.map(spoolOf(spools, line.spoolId), (spool): LineNeed => ({
          ...line,
          spool
        }))
      )
      const quoteNumber = formatQuoteNumber(quote.issuedOn, quote.dayNumber)
      const totalCents = quoteFigures(
        quote.lines.map((line) => lineView(line, quote.status)),
        quote
      ).totalCents
      const shortSpools = stockShortages(lines, stock).map(
        (shortage) => shortage.spoolName
      )
      if (quote.status === "draft") {
        rows.push({
          quoteNumber,
          status: "draft",
          totalCents,
          sentOn: null,
          daysWithoutAnswer: null,
          expiresOn: null,
          shortSpools,
          order: `0 ${quoteNumber}`
        })
        continue
      }
      const sentOn = quote.sentAt
        ? dayIn(DateTime.fromDateUnsafe(quote.sentAt), timeZone)
        : quote.issuedOn
      const validUntil = addDays(quote.issuedOn, quote.validityDays)
      rows.push({
        quoteNumber,
        status: "sent",
        totalCents,
        sentOn,
        daysWithoutAnswer: daysBetween(sentOn, today),
        expiresOn:
          daysBetween(today, validUntil) <= expiryNoticeDays
            ? validUntil
            : null,
        shortSpools,
        order: `1 ${validUntil} ${quoteNumber}`
      })
    }
    return rows
      .sort((a, b) => a.order.localeCompare(b.order))
      .map(({ order: _order, ...row }): QuoteToFollow => row)
  })
}

// The workshop of a month ("2026-12"): its prints by the day they were
// printed, succeeded or failed; the spools of the stock under their alert
// threshold; the wear parts of the printers in service at the end of their
// life or to change, the fewest minutes left first.
function workshop(month: string) {
  return Effect.gen(function* () {
    const prints = yield* listMonthPrints(month)
    const spools = yield* listSpools
    const printers = yield* listPrinters
    const wornParts = printers
      .flatMap((printer) =>
        printer.wearParts.flatMap((part): WornPart[] =>
          part.status === "ok"
            ? []
            : [
                {
                  printerModel: printer.model,
                  partName: part.name,
                  status: part.status,
                  remainingMinutes: part.remainingMinutes
                }
              ]
        )
      )
      .sort((a, b) => a.remainingMinutes - b.remainingMinutes)
    const view: Workshop = {
      printMinutes: prints.reduce((sum, print) => sum + print.minutes, 0),
      filamentGrams: prints.reduce((sum, print) => sum + print.grams, 0),
      failedPrints: prints.filter((print) => print.failed).length,
      failedPrintsCostCents: yield* monthFailedPrintsCostCents(month),
      spoolsToRebuy: spools.filter((spool) => spool.belowThreshold).length,
      wornParts
    }
    return view
  })
}
