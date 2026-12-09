import { Link } from "@tanstack/react-router"

import { buttonVariants } from "@/components/ui/button"
import {
  formatCents,
  formatMonth,
  formatMonthInitial,
  formatMonthSpan,
  formatMonthYear,
  formatPercent,
  formatRate,
  formatShortMonth
} from "@/lib/format"
import { cn } from "@/lib/utils"
import { useCurrency } from "@/routes/-components/currency"
import type {
  Dashboard,
  DashboardMonth,
  DashboardView,
  RankedItem
} from "@/services/dashboard.service"

const panel = "rounded-lg border border-border bg-card"

export function DashboardScreen({
  month,
  previousMonth,
  dashboard
}: DashboardView) {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            {formatMonthYear(month)}, comparé à {formatMonth(previousMonth)}
          </p>
          <h1 className="text-[30px] leading-[1.45] font-bold">
            Tableau de bord
          </h1>
        </div>
        <NewQuoteButton />
      </div>
      {dashboard ? (
        <Overview dashboard={dashboard} previousMonth={previousMonth} />
      ) : (
        <EmptyDashboard />
      )}
    </>
  )
}

function NewQuoteButton() {
  return (
    <Link
      to="/quotes/new"
      className={buttonVariants({ className: "h-9 px-3.5 font-semibold" })}
    >
      Nouveau devis
    </Link>
  )
}

const noValue = "—"

function Overview({
  dashboard,
  previousMonth
}: {
  dashboard: Dashboard
  previousMonth: string
}) {
  const currency = useCurrency()
  const money = (cents: number) => formatCents(cents, currency)
  const rate = (cents: number | null) =>
    cents === null ? noValue : formatRate(cents, currency)
  const percent = (value: number | null) =>
    value === null ? noValue : formatPercent(value)
  const inPrevious = (value: string) =>
    `${value} en ${formatMonth(previousMonth)}`
  const { revenue, netProfit, realMargin, hourlyEarnings } = dashboard
  const change = revenue.changePercent
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        <IndicatorTile
          label="Chiffre d’affaires accepté"
          value={money(revenue.cents)}
          previous={
            change === null
              ? inPrevious(money(revenue.previousCents))
              : `${change < 0 ? "−" : "+"} ${formatPercent(Math.abs(change))} (${inPrevious(money(revenue.previousCents))})`
          }
          previousClassName={
            change !== null && change > 0 ? "text-success" : undefined
          }
        />
        <div className="min-w-0 p-3.5 pei-plate corner-cut">
          <p className="text-[13px] font-semibold">Bénéfice net</p>
          <IndicatorValue value={money(netProfit.cents)} />
          <p className="text-[13px]">
            {inPrevious(money(netProfit.previousCents))}
          </p>
        </div>
        <IndicatorTile
          label="Marge réelle"
          value={percent(realMargin.percent)}
          previous={inPrevious(percent(realMargin.previousPercent))}
        />
        <IndicatorTile
          label="Gain horaire réel"
          value={rate(hourlyEarnings.cents)}
          previous={inPrevious(rate(hourlyEarnings.previousCents))}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <MonthsChart months={dashboard.months} money={money} />
        <div className="flex min-w-0 flex-col gap-4">
          <Ranking
            title="Produits qui rapportent le plus"
            items={dashboard.topProducts}
            barClassName="fill-chart-1"
            money={money}
          />
          <Ranking
            title="Meilleurs clients"
            items={dashboard.topClients}
            barClassName="fill-chart-2"
            money={money}
          />
        </div>
      </div>
    </>
  )
}

function IndicatorTile({
  label,
  value,
  previous,
  previousClassName = "text-muted-foreground"
}: {
  label: string
  value: string
  previous: string
  previousClassName?: string
}) {
  return (
    <div className={cn(panel, "min-w-0 p-3.5")}>
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <IndicatorValue value={value} />
      <p className={cn("text-[13px]", previousClassName)}>{previous}</p>
    </div>
  )
}

function IndicatorValue({ value }: { value: string }) {
  return (
    <p className="font-heading text-[clamp(18px,2.4vw,26px)] font-bold whitespace-nowrap tabular-nums">
      {value}
    </p>
  )
}

// The tooltip of the first months opens to the right, of the last ones to the
// left, so that it stays inside the chart.
const tooltipAlign = (index: number, count: number) =>
  index < 2
    ? "left-0"
    : index >= count - 2
      ? "right-0"
      : "left-1/2 -translate-x-1/2"

function MonthsChart({
  months,
  money
}: {
  months: DashboardMonth[]
  money: (cents: number) => string
}) {
  const first = months[0]?.month ?? ""
  const last = months.at(-1)?.month ?? ""
  return (
    <div
      className={cn(panel, "flex min-w-0 flex-col gap-2.5 p-4.5 corner-cut")}
    >
      <div className="flex flex-wrap justify-between gap-3">
        <h2 className="text-lg font-bold">12 derniers mois</h2>
        <span className="flex gap-3.5 text-[13px]">
          <span>
            <span className="mr-1.5 inline-block size-2.5 bg-chart-5" />
            Chiffre d’affaires
          </span>
          <span>
            <span className="mr-1.5 inline-block size-2.5 bg-chart-1" />
            Bénéfice net
          </span>
        </span>
      </div>
      <figure
        aria-label={`Chiffre d’affaires et bénéfice net par mois, de ${formatMonthSpan(first, last)}`}
        className="group/bars flex min-h-[190px] flex-1 items-end gap-1.5 border-b border-border"
      >
        {months.map((month, index) => {
          const name = formatMonthYear(month.month)
          const revenue = money(month.revenueCents)
          const netProfit = money(month.netProfitCents)
          return (
            <div
              key={month.month}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focus shows the month's tooltip, as hover does
              tabIndex={0}
              aria-label={`${name} : chiffre d’affaires ${revenue}, bénéfice net ${netProfit}`}
              className="group/month relative flex h-full flex-1 items-end gap-0.5 outline-none group-focus-within/bars:opacity-45 group-hover/bars:opacity-45 hover:opacity-100! focus:opacity-100!"
            >
              <Bar share={month.revenueShare} className="fill-chart-5" />
              <Bar share={month.netProfitShare} className="fill-chart-1" />
              <span
                aria-hidden
                className={cn(
                  "absolute top-0 z-10 hidden min-w-[190px] flex-col gap-1 rounded-lg border border-border bg-popover px-2.5 py-2 text-[13px] whitespace-nowrap text-popover-foreground shadow-lg group-hover/month:flex group-focus/month:flex",
                  tooltipAlign(index, months.length)
                )}
              >
                <b>{name}</b>
                <TooltipRow
                  label="Chiffre d’affaires"
                  value={revenue}
                  swatch="bg-chart-5"
                />
                <TooltipRow
                  label="Bénéfice net"
                  value={netProfit}
                  swatch="bg-chart-1"
                />
              </span>
            </div>
          )
        })}
      </figure>
      <div className="flex gap-1.5 text-xs text-muted-foreground">
        {months.map((month) => (
          <span key={month.month} className="flex-1 text-center">
            <span className="hidden md:inline">
              {formatShortMonth(month.month)}
            </span>
            <span className="md:hidden">{formatMonthInitial(month.month)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

// A bar of the chart, as high as its share of the best month. Drawn in SVG:
// its height is an attribute, where a computed class would not be generated
// and inline styles are forbidden.
function Bar({ share, className }: { share: number; className: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1 100"
      preserveAspectRatio="none"
      className="h-full flex-1"
    >
      <rect y={100 - share} width="1" height={share} className={className} />
    </svg>
  )
}

function TooltipRow({
  label,
  value,
  swatch
}: {
  label: string
  value: string
  swatch: string
}) {
  return (
    <span className="flex items-center gap-1.5">
      <i className={cn("size-2 flex-none", swatch)} />
      {label}
      <b className="ml-auto pl-3 tabular-nums">{value}</b>
    </span>
  )
}

function Ranking({
  title,
  items,
  barClassName,
  money
}: {
  title: string
  items: RankedItem[]
  barClassName: string
  money: (cents: number) => string
}) {
  return (
    <div className={cn(panel, "flex flex-col gap-2 p-3.5")}>
      <h2 className="text-base font-bold">{title}</h2>
      {items.map((item) => (
        <div
          key={item.name}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-1 text-sm"
        >
          <span className="break-words">{item.name}</span>
          <span className="font-semibold whitespace-nowrap tabular-nums">
            {money(item.amountCents)}
          </span>
          <svg
            aria-hidden
            viewBox="0 0 100 1"
            preserveAspectRatio="none"
            className="col-span-full h-[5px] w-full"
          >
            <rect width={item.share} height="1" className={barClassName} />
          </svg>
        </div>
      ))}
    </div>
  )
}

function EmptyDashboard() {
  return (
    <div
      className={cn(
        panel,
        "flex flex-col items-center gap-3 px-6 py-10 text-center corner-cut"
      )}
    >
      <h2 className="text-[22px] font-bold">Aucun devis pour l’instant</h2>
      <p className="max-w-[440px] text-muted-foreground">
        Importez le G-code d’une pièce tranchée dans OrcaSlicer : filament,
        temps et coûts se remplissent seuls. L’évolution de vos chiffres
        apparaîtra ici.
      </p>
      <NewQuoteButton />
    </div>
  )
}
