import { DateTime, Effect } from "effect"

import { listArchivedProducts, listProducts } from "@/data/products.repository"
import {
  listQuotes as readQuotes,
  type QuoteWithLines
} from "@/data/quotes.repository"
import { listArchivedClients, listClients } from "@/services/clients.service"
import {
  lineView,
  quoteFigures,
  type QuoteLineView
} from "@/services/quotes.service"
import { getQuoteSettings } from "@/services/settings.service"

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
  const { timeZone } = (yield* getQuoteSettings).currencyAndTimeZone
  const month = monthIn(yield* DateTime.now, timeZone)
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
  const productAmounts = new Map<number, number>()
  const clientAmounts = new Map<number, number>()
  for (const quote of acceptedQuotes) {
    if (!monthKeys.includes(quote.month)) continue
    add(clientAmounts, quote.quote.clientId, quote.totalCents)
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
      topClients: ranking([...clients, ...archivedClients], clientAmounts)
    }
  }
  return view
})
