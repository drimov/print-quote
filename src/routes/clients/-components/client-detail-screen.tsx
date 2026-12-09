import { Link } from "@tanstack/react-router"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { labels } from "@/lib/labels"
import type { ClientDetail } from "@/routes/clients/-components/client-detail.fixtures"

export function ClientDetailScreen({ client }: { client: ClientDetail }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          to="/clients"
          className={buttonVariants({
            variant: "ghost",
            className: "h-9 px-1.5 font-semibold"
          })}
        >
          Clients
        </Link>
        <span className="text-muted-foreground">/</span>
        <h1 className="min-w-0 font-heading text-2xl font-bold break-words">
          {client.name}
        </h1>
        <Button variant="ghost" className="ml-auto h-9 px-3.5 font-semibold">
          Archiver
        </Button>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
        <section className="flex min-w-0 flex-col gap-1 rounded-lg border bg-card p-4 text-sm">
          <span className="text-muted-foreground">Contact</span>
          <b>{client.contact}</b>
          <span className="break-all">{client.email}</span>
          <span>{client.address}</span>
        </section>
        <section className="flex min-w-0 flex-col rounded-lg border bg-card">
          <h2 className="p-3.5 font-heading text-base font-bold">
            Devis du client
          </h2>
          {client.quotes.map((quote) => (
            <Link
              key={quote.quoteNumber}
              to="/quotes/$number"
              params={{ number: quote.quoteNumber }}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-t p-3.5 text-[15px] [grid-template-areas:'ref_status'_'subject_subject'] hover:bg-muted/50 sm:[grid-template-areas:'ref_status'_'subject_subject'_'total_total'] lg:grid-cols-[100px_minmax(0,1fr)_auto_auto] lg:py-2.5 lg:[grid-template-areas:'ref_subject_total_status']"
            >
              <span className="font-semibold whitespace-nowrap tabular-nums [grid-area:ref]">
                {quote.quoteNumber}
              </span>
              <span className="min-w-0 text-muted-foreground [grid-area:subject]">
                {quote.subject}
              </span>
              <span className="hidden whitespace-nowrap tabular-nums [grid-area:total] sm:block">
                {quote.total}
              </span>
              <Badge
                variant={labels.status[quote.status].variant}
                className="justify-self-end font-semibold [grid-area:status]"
              >
                {labels.status[quote.status].label}
              </Badge>
            </Link>
          ))}
        </section>
      </div>
    </>
  )
}
