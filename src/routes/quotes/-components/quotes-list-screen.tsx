import { Link } from "@tanstack/react-router"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { labels } from "@/lib/labels"
import type {
  QuoteRow,
  QuotesListData,
  QuoteTab
} from "@/routes/quotes/-components/quotes-list.fixtures"

const tabs = [
  ["all", "Tous"],
  ["draft", "Brouillons"],
  ["sent", "Envoyés"],
  ["accepted", "Acceptés"],
  ["declined", "Refusés"],
  ["cancelled", "Annulés"]
] as const satisfies readonly (readonly [QuoteTab, string])[]

// Desktop: one line of columns; below lg: stacked blocks (prototype .quote-row).
const rowGrid =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 p-3.5 leading-[normal] [grid-template-areas:'ref_status'_'client_client'_'subject_subject'_'total_net'] lg:grid-cols-[100px_minmax(0,1.3fr)_minmax(0,1.8fr)_100px_100px_84px] lg:gap-y-0 lg:px-3.5 lg:py-2.5 lg:[grid-template-areas:'ref_client_subject_total_net_status']"

export function QuotesListScreen({ quotesByTab }: QuotesListData) {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[30px] leading-[1.45] font-bold">Devis</h1>
        <Link
          to="/quotes/new"
          className={buttonVariants({ className: "h-9 px-3.5 font-semibold" })}
        >
          Nouveau devis
        </Link>
      </div>
      <Tabs defaultValue="all" className="gap-4.5">
        <TabsList
          variant="line"
          className="h-auto w-full flex-wrap justify-start gap-1 rounded-none border-b border-border p-0 group-data-horizontal/tabs:h-auto"
        >
          {tabs.map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-8 flex-none rounded-none px-3 font-semibold text-muted-foreground after:bg-primary group-data-horizontal/tabs:after:-bottom-px group-data-horizontal/tabs:after:h-0.5"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(([value]) => (
          <TabsContent key={value} value={value}>
            <QuoteRows rows={quotesByTab[value]} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  )
}

function QuoteRows({ rows }: { rows: QuoteRow[] }) {
  if (rows.length === 0)
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
        Aucun devis ici.
      </div>
    )

  return (
    <div className="flex flex-col rounded-lg border border-border bg-card text-[15px]">
      <div
        aria-hidden
        className={`${rowGrid} hidden text-xs leading-[normal] font-semibold text-muted-foreground lg:grid`}
      >
        <span className="[grid-area:ref]">Devis</span>
        <span className="[grid-area:client]">Client</span>
        <span className="[grid-area:subject]">Objet</span>
        <span className="text-right [grid-area:total]">Total HT</span>
        <span className="text-right [grid-area:net]">Bénéfice net</span>
        <span className="[grid-area:status]">Statut</span>
      </div>
      {rows.map((row, index) => {
        const status = labels.status[row.status]
        return (
          <Link
            key={row.quoteNumber}
            to="/quotes/$number"
            params={{ number: row.quoteNumber }}
            className={`${rowGrid} hover:bg-muted/50 ${index > 0 ? "border-t" : "lg:border-t"} border-border`}
          >
            <span className="flex flex-wrap items-baseline gap-x-2 [grid-area:ref]">
              <span className="font-semibold whitespace-nowrap tabular-nums">
                {row.quoteNumber}
              </span>
              <span className="text-xs leading-[normal] whitespace-nowrap text-muted-foreground">
                {row.date}
              </span>
            </span>
            <span className="min-w-0 font-semibold break-words [grid-area:client] lg:font-normal">
              {row.clientName}
            </span>
            <span className="min-w-0 text-muted-foreground [grid-area:subject]">
              {row.subject}
            </span>
            <span className="pt-1 whitespace-nowrap tabular-nums [grid-area:total] lg:pt-0 lg:text-right">
              {row.total}
            </span>
            <span className="pt-1 text-right whitespace-nowrap tabular-nums [grid-area:net] lg:pt-0">
              {row.netProfit}
              <span className="text-muted-foreground lg:hidden">
                {" "}
                de bénéfice
              </span>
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
