import { Link } from "@tanstack/react-router"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  formatCents,
  formatGrams,
  formatMinutes,
  formatMonth,
  formatMonthInitial,
  formatMonthSpan,
  formatMonthYear,
  formatPercent,
  formatRate,
  formatShortDay,
  formatShortMonth
} from "@/lib/format"
import { labels } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { useCurrency } from "@/routes/-components/currency"
import type {
  Dashboard,
  DashboardMonth,
  DashboardView,
  QuoteToFollow,
  RankedItem,
  WornPart,
  Workshop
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
  const { change } = revenue
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <IndicatorTile
          label="Chiffre d’affaires accepté"
          value={money(revenue.cents)}
          previous={
            change === null
              ? inPrevious(money(revenue.previousCents))
              : `${change.sign} ${formatPercent(change.percent)} (${inPrevious(money(revenue.previousCents))})`
          }
          previousClassName={change?.rising ? "text-success" : undefined}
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

      {/* Each panel keeps its own height: the workshop never stretches to
          the list of quotes. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <QuotesToFollow
          quotes={dashboard.quotesToFollow}
          count={dashboard.quotesToFollowCount}
          money={money}
        />
        <WorkshopPanel workshop={dashboard.workshop} money={money} />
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
        className="relative min-h-[190px] flex-1 border-b border-border"
      >
        {/* Out of the flow, the bars take the height the panel gives them:
            in the flow, their 1:100 SVG would set it (about 2 000 px). */}
        <div className="group/bars absolute inset-0 flex items-end gap-1.5">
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
        </div>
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

// "de PETG Prusament orange", "d’ABS Artillery turquoise": "d’" before a vowel.
const ofSpool = (spoolName: string) =>
  /^[aeiouyàâäéèêëîïôöûüù]/i.test(spoolName)
    ? `d’${spoolName}`
    : `de ${spoolName}`

// What to do with a quote to follow (prototype): "Brouillon à terminer et
// envoyer", "Sans réponse depuis 28 jours, expire le 10 déc.", "Envoyé le 1
// déc.", then the spools short of stock.
function followNote(quote: QuoteToFollow) {
  const days = quote.daysWithoutAnswer ?? 0
  const waiting =
    days === 0
      ? "Sans réponse depuis aujourd’hui"
      : `Sans réponse depuis ${days} ${days === 1 ? "jour" : "jours"}`
  const note =
    quote.status === "draft"
      ? "Brouillon à terminer et envoyer"
      : quote.expiresOn
        ? `${waiting}, expire le ${formatShortDay(quote.expiresOn)}`
        : `Envoyé le ${formatShortDay(quote.sentOn ?? "")}`
  return [
    note,
    ...quote.shortSpools.map((name) => `stock ${ofSpool(name)} insuffisant`)
  ].join(", ")
}

function QuotesToFollow({
  quotes,
  count,
  money
}: {
  quotes: QuoteToFollow[]
  count: number
  money: (cents: number) => string
}) {
  return (
    <div className={cn(panel, "flex min-w-0 flex-col")}>
      <h2 className="p-3.5 text-base font-bold">Devis à suivre</h2>
      {quotes.length === 0 && (
        <p className="border-t border-border p-3.5 text-sm text-muted-foreground">
          Aucun devis à suivre.
        </p>
      )}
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
              {followNote(quote)}
            </span>
            <span className="whitespace-nowrap tabular-nums [grid-area:total]">
              {money(quote.totalCents)}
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
      {count > quotes.length && (
        <Link
          to="/quotes"
          className="border-t border-border p-3.5 text-sm font-semibold underline hover:bg-muted/50"
        >
          Voir les {count} devis à suivre
        </Link>
      )}
    </div>
  )
}

// Rows of label and figure; side by side on a tablet (prototype .ws-rows).
const workshopRow =
  "flex items-baseline justify-between gap-3 border-t border-border py-1.75 text-sm first:border-t-0 first:pt-0 md:max-lg:flex-col md:max-lg:justify-start md:max-lg:gap-0.5 md:max-lg:border-t-0 md:max-lg:p-0"
const workshopLabel = "text-muted-foreground md:max-lg:text-[13px]"
const workshopValue =
  "text-[15px] font-bold whitespace-nowrap tabular-nums md:max-lg:font-heading md:max-lg:text-xl"

// "Voron 2.4 350 : Buse à changer dans environ 25 h" (prototype).
const wornPartAlert = (part: WornPart) =>
  part.status === "toChange"
    ? `${part.printerModel} : ${part.partName} à changer, durée de vie dépassée`
    : `${part.printerModel} : ${part.partName} à changer dans environ ${formatMinutes(part.remainingMinutes)}`

function WorkshopPanel({
  workshop,
  money
}: {
  workshop: Workshop
  money: (cents: number) => string
}) {
  return (
    <div className={cn(panel, "flex min-w-0 flex-col gap-3 p-3.5")}>
      <h2 className="text-base font-bold">Atelier ce mois-ci</h2>
      <div className="flex flex-col md:max-lg:grid md:max-lg:grid-cols-4 md:max-lg:gap-3">
        <div className={workshopRow}>
          <span className={workshopLabel}>Heures d’impression</span>
          <span className={workshopValue}>
            {formatMinutes(workshop.printMinutes)}
          </span>
        </div>
        <div className={workshopRow}>
          <span className={workshopLabel}>Filament consommé</span>
          <span className={workshopValue}>
            {formatGrams(workshop.filamentGrams)}
          </span>
        </div>
        <div className={workshopRow}>
          <span className={workshopLabel}>Impressions ratées</span>
          <span className={workshopValue}>
            {workshop.failedPrints} · {money(workshop.failedPrintsCostCents)}
          </span>
        </div>
        <Link to="/spools" className={workshopRow}>
          <span className={workshopLabel}>Bobines à racheter</span>
          <span className={cn(workshopValue, "text-status-declined")}>
            {workshop.spoolsToRebuy}
          </span>
        </Link>
      </div>
      {workshop.wornParts.map((part) => (
        <Link
          key={`${part.printerModel} ${part.partName}`}
          to="/printers"
          className="rounded-lg border border-status-declined px-2.5 py-2 text-sm font-semibold break-words text-status-declined hover:bg-status-declined/10"
        >
          {wornPartAlert(part)}
        </Link>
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
