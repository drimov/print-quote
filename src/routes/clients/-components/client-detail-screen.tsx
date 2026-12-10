import { Link, useNavigate, useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatCents } from "@/lib/format"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import { ClientFormDialog } from "@/routes/-components/client-form-dialog"
import { useCurrency } from "@/routes/-components/currency"
import type { ClientRecord, NewClient } from "@/services/clients.service"
import type { ClientQuoteRow } from "@/services/quotes.service"

export function ClientDetailScreen({
  client,
  quotes,
  updateClient,
  archiveClient,
  restoreClient
}: {
  client: ClientRecord
  quotes: ClientQuoteRow[]
  updateClient: (input: NewClient) => Promise<void>
  archiveClient: () => Promise<void>
  restoreClient: () => Promise<void>
}) {
  const router = useRouter()
  const navigate = useNavigate()
  const [formOpen, setFormOpen] = useState(false)
  // A new key at each opening starts the form from the saved client.
  const [formKey, setFormKey] = useState(0)
  const [busy, setBusy] = useState(false)

  function openForm() {
    setFormKey(formKey + 1)
    setFormOpen(true)
  }

  async function archive() {
    setBusy(true)
    try {
      await archiveClient()
      toast.success(
        `${client.name} archivé : masqué des listes, ses devis restent.`
      )
      await navigate({ to: "/clients" })
    } catch {
      toast.error(unexpectedError)
    } finally {
      setBusy(false)
    }
  }

  async function restore() {
    setBusy(true)
    try {
      await restoreClient()
      toast.success(`${client.name} restauré.`)
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    } finally {
      setBusy(false)
    }
  }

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
        <h1 className="min-w-0 font-heading text-2xl leading-[1.45] font-bold break-words">
          {client.name}
        </h1>
        <span className="ml-auto flex flex-wrap gap-0.5">
          <Button
            variant="ghost"
            className="h-9 px-3.5 font-semibold"
            onClick={openForm}
          >
            Modifier
          </Button>
          {client.archivedOn === null ? (
            <Button
              variant="ghost"
              className="h-9 px-3.5 font-semibold"
              disabled={busy}
              onClick={() => void archive()}
            >
              Archiver
            </Button>
          ) : (
            <Button
              variant="outline"
              className="h-9 bg-card px-3.5 font-semibold"
              disabled={busy}
              onClick={() => void restore()}
            >
              Restaurer
            </Button>
          )}
        </span>
      </div>
      {client.archivedOn !== null && (
        <p className="text-sm text-muted-foreground">
          Archivé le {client.archivedOn} : masqué des listes, ses devis restent.
        </p>
      )}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-1 rounded-lg border bg-card p-4 text-sm">
          <span className="text-muted-foreground">Contact</span>
          {client.contact && <b className="break-words">{client.contact}</b>}
          <span className="[overflow-wrap:anywhere]">{client.email}</span>
          {client.address && (
            <span className="break-words">{client.address}</span>
          )}
        </section>
        <section className="flex min-w-0 flex-col rounded-lg border bg-card">
          <h2 className="p-3.5 font-heading text-base font-bold">
            Devis du client
          </h2>
          {quotes.length === 0 ? (
            <p className="border-t p-3.5 text-sm text-muted-foreground">
              Aucun devis pour ce client.
            </p>
          ) : (
            quotes.map((quote) => (
              <ClientQuote key={quote.quoteNumber} quote={quote} />
            ))
          )}
        </section>
      </div>
      <ClientFormDialog
        key={formKey}
        open={formOpen}
        onOpenChange={setFormOpen}
        title={`Modifier : ${client.name}`}
        client={client.fields}
        save={updateClient}
        done="Client modifié."
      />
    </>
  )
}

// A quote of the client: number, subject, total (hidden on a phone) and status
// badge, opening the quote (prototype).
function ClientQuote({ quote }: { quote: ClientQuoteRow }) {
  const currency = useCurrency()
  const status = labels.status[quote.status]
  return (
    <Link
      to="/quotes/$number"
      params={{ number: quote.quoteNumber }}
      className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)_auto] items-center gap-3 border-t px-3.5 py-2.5 text-sm hover:bg-muted/50 md:grid-cols-[minmax(0,auto)_minmax(0,1fr)_auto_auto]"
    >
      <span className="font-semibold whitespace-nowrap tabular-nums">
        {quote.quoteNumber}
      </span>
      <span className="min-w-0 break-words text-muted-foreground">
        {quote.subject}
      </span>
      <span className="hidden whitespace-nowrap tabular-nums md:inline">
        {formatCents(quote.totalCents, currency)}
      </span>
      <Badge variant={status.variant}>{status.label}</Badge>
    </Link>
  )
}
