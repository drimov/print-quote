import { Link } from "@tanstack/react-router"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { labels } from "@/lib/labels"
import { cn } from "@/lib/utils"
import type {
  Dashboard,
  DashboardData,
  DashboardMonth,
  Indicator,
  QuoteToFollow,
  RankedItem
} from "@/routes/(dashboard)/-components/dashboard.fixtures"

const panel = "rounded-lg border border-border bg-card"

export function DashboardScreen({ period, dashboard }: DashboardData) {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{period}</p>
          <h1 className="text-[30px] leading-[1.45] font-bold">
            Tableau de bord
          </h1>
        </div>
        <NewQuoteButton />
      </div>
      {dashboard ? <Overview dashboard={dashboard} /> : <EmptyDashboard />}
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

function Overview({ dashboard }: { dashboard: Dashboard }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        <IndicatorTile
          label="Chiffre d’affaires accepté"
          indicator={dashboard.revenue}
          previousClassName="text-success"
        />
        <div className="min-w-0 p-3.5 pei-plate corner-cut">
          <p className="text-[13px] font-semibold">Bénéfice net</p>
          <IndicatorValue value={dashboard.netProfit.value} />
          <p className="text-[13px]">{dashboard.netProfit.previous}</p>
        </div>
        <IndicatorTile label="Marge réelle" indicator={dashboard.realMargin} />
        <IndicatorTile
          label="Gain horaire réel"
          indicator={dashboard.hourlyEarnings}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <MonthsChart months={dashboard.months} />
        <div className="flex min-w-0 flex-col gap-4">
          <Ranking
            title="Produits qui rapportent le plus"
            items={dashboard.topProducts}
            barClassName="bg-primary"
          />
          <Ranking
            title="Meilleurs clients"
            items={dashboard.topClients}
            barClassName="bg-chart-2"
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <QuotesToFollow quotes={dashboard.quotesToFollow} />
        <WorkshopPanel workshop={dashboard.workshop} />
      </div>
    </>
  )
}

function IndicatorTile({
  label,
  indicator,
  previousClassName = "text-muted-foreground"
}: {
  label: string
  indicator: Indicator
  previousClassName?: string
}) {
  return (
    <div className={cn(panel, "min-w-0 p-3.5")}>
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <IndicatorValue value={indicator.value} />
      <p className={cn("text-[13px]", previousClassName)}>
        {indicator.previous}
      </p>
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

const tooltipAlign = {
  start: "left-0",
  center: "left-1/2 -translate-x-1/2",
  end: "right-0"
} as const

function MonthsChart({ months }: { months: DashboardMonth[] }) {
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
            <span className="mr-1.5 inline-block size-2.5 bg-primary" />
            Bénéfice net
          </span>
        </span>
      </div>
      <figure
        aria-label="Chiffre d’affaires et bénéfice net par mois, de janvier à décembre 2026"
        className="group/bars flex min-h-[190px] flex-1 items-end gap-1.5 border-b border-border"
      >
        {months.map((month) => (
          <div
            key={month.full}
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focus shows the month's tooltip, as hover does
            tabIndex={0}
            aria-label={`${month.full} : chiffre d’affaires ${month.revenue}, bénéfice net ${month.netProfit}`}
            className="group/month relative flex h-full flex-1 items-end gap-0.5 outline-none group-focus-within/bars:opacity-45 group-hover/bars:opacity-45 hover:opacity-100! focus:opacity-100!"
          >
            <span className={cn("flex-1 bg-chart-5", month.revenueBar)} />
            <span className={cn("flex-1 bg-primary", month.netProfitBar)} />
            <span
              aria-hidden
              className={cn(
                "absolute top-0 z-10 hidden min-w-[190px] flex-col gap-1 rounded-lg border border-border bg-popover px-2.5 py-2 text-[13px] whitespace-nowrap text-popover-foreground shadow-lg group-hover/month:flex group-focus/month:flex",
                tooltipAlign[month.tooltipAlign]
              )}
            >
              <b>{month.full}</b>
              <TooltipRow
                label="Chiffre d’affaires"
                value={month.revenue}
                swatch="bg-chart-5"
              />
              <TooltipRow
                label="Bénéfice net"
                value={month.netProfit}
                swatch="bg-primary"
              />
            </span>
          </div>
        ))}
      </figure>
      <div className="flex gap-1.5 text-xs text-muted-foreground">
        {months.map((month) => (
          <span key={month.full} className="flex-1 text-center">
            <span className="hidden md:inline">{month.label}</span>
            <span className="md:hidden">{month.short}</span>
          </span>
        ))}
      </div>
    </div>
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
  barClassName
}: {
  title: string
  items: RankedItem[]
  barClassName: string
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
            {item.amount}
          </span>
          <span
            className={cn("col-span-full h-[5px]", barClassName, item.bar)}
          />
        </div>
      ))}
    </div>
  )
}

function QuotesToFollow({ quotes }: { quotes: QuoteToFollow[] }) {
  return (
    <div className={cn(panel, "flex min-w-0 flex-col")}>
      <h2 className="p-3.5 text-base font-bold">Devis à suivre</h2>
      {quotes.map((quote) => {
        const status = labels.status[quote.status]
        return (
          <Link
            key={quote.quoteNumber}
            to="/quotes/$number"
            params={{ number: quote.quoteNumber }}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-t border-border p-3.5 leading-[normal] [grid-template-areas:'ref_status'_'note_note'_'total_total'] hover:bg-muted/50 lg:grid-cols-[100px_minmax(0,1fr)_auto_auto] lg:gap-y-0 lg:px-3.5 lg:py-2.5 lg:[grid-template-areas:'ref_note_total_status']"
          >
            <span className="font-semibold whitespace-nowrap tabular-nums [grid-area:ref]">
              {quote.quoteNumber}
            </span>
            <span className="min-w-0 text-muted-foreground [grid-area:note]">
              {quote.note}
            </span>
            <span className="whitespace-nowrap tabular-nums [grid-area:total]">
              {quote.total}
            </span>
            <Badge
              variant={status.variant}
              className="justify-self-end [grid-area:status]"
            >
              {status.label}
            </Badge>
          </Link>
        )
      })}
    </div>
  )
}

// Rows of label and figure; side by side on a tablet (prototype .ws-rows).
const workshopRow =
  "flex items-baseline justify-between gap-3 border-t border-border py-1.75 text-sm first:border-t-0 first:pt-0 md:max-lg:flex-col md:max-lg:justify-start md:max-lg:gap-0.5 md:max-lg:border-t-0 md:max-lg:p-0"
const workshopLabel = "text-muted-foreground md:max-lg:text-[13px]"
const workshopValue =
  "text-[15px] font-bold whitespace-nowrap tabular-nums md:max-lg:font-heading md:max-lg:text-xl"

function WorkshopPanel({ workshop }: { workshop: Dashboard["workshop"] }) {
  return (
    <div className={cn(panel, "flex min-w-0 flex-col gap-3 p-3.5")}>
      <h2 className="text-base font-bold">Atelier ce mois-ci</h2>
      <div className="flex flex-col md:max-lg:grid md:max-lg:grid-cols-4 md:max-lg:gap-3">
        <div className={workshopRow}>
          <span className={workshopLabel}>Heures d’impression</span>
          <span className={workshopValue}>{workshop.printTime}</span>
        </div>
        <div className={workshopRow}>
          <span className={workshopLabel}>Filament consommé</span>
          <span className={workshopValue}>{workshop.filament}</span>
        </div>
        <div className={workshopRow}>
          <span className={workshopLabel}>Impressions ratées</span>
          <span className={workshopValue}>{workshop.failedPrints}</span>
        </div>
        <Link to="/spools" className={workshopRow}>
          <span className={workshopLabel}>Bobines à racheter</span>
          <span className={cn(workshopValue, "text-status-declined")}>
            {workshop.spoolsBelowThreshold}
          </span>
        </Link>
      </div>
      {workshop.wearPartAlert && (
        <Link
          to="/printers"
          className="rounded-lg border border-status-declined px-2.5 py-2 text-sm font-semibold text-status-declined hover:bg-status-declined/10"
        >
          {workshop.wearPartAlert}
        </Link>
      )}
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
