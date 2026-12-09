import { Link, useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { formatCents } from "@/lib/format"
import { unexpectedError } from "@/lib/messages"
import { useCurrency } from "@/routes/-components/currency"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import { ClientFormDialog } from "@/routes/clients/-components/client-form-dialog"
import type {
  ArchivedClientRow,
  ClientRow,
  NewClient
} from "@/services/clients.service"

export function ClientsScreen({
  clients,
  archived,
  addClient,
  restoreClient
}: {
  clients: ClientRow[]
  archived: ArchivedClientRow[]
  addClient: (input: NewClient) => Promise<number>
  restoreClient: (id: number) => Promise<void>
}) {
  const currency = useCurrency()
  const router = useRouter()
  const [formOpen, setFormOpen] = useState(false)
  // A new key at each opening starts the form empty.
  const [formKey, setFormKey] = useState(0)

  function openForm() {
    setFormKey(formKey + 1)
    setFormOpen(true)
  }

  async function restore(client: ArchivedClientRow) {
    try {
      await restoreClient(client.id)
      toast.success(`${client.name} restauré.`)
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    }
  }

  return (
    <>
      <ListPageHeader
        title="Clients"
        archived={archived.map((client) => ({
          id: client.id,
          name: client.name,
          note: `archivé le ${client.archivedOn}`,
          onRestore: () => void restore(client)
        }))}
        addLabel="Ajouter un client"
        onAdd={openForm}
      />
      {clients.length > 0 ? (
        <div className="flex flex-col rounded-lg border bg-card">
          {clients.map((client) => (
            <Link
              key={client.id}
              to="/clients/$id"
              params={{ id: String(client.id) }}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-t px-3.5 py-2.5 text-[15px] leading-[normal] first:border-t-0 hover:bg-muted/50 md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_120px]"
            >
              <span className="min-w-0 font-semibold break-words">
                {client.name}
              </span>
              <span className="hidden min-w-0 [overflow-wrap:anywhere] text-muted-foreground md:block">
                {client.email}
              </span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {formatCents(client.revenueCents, currency)}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyPanel>
          Aucun client. Un client se crée aussi depuis un nouveau devis.
        </EmptyPanel>
      )}
      <ClientFormDialog
        key={formKey}
        open={formOpen}
        onOpenChange={setFormOpen}
        title="Nouveau client"
        save={addClient}
        done="Client ajouté."
      />
    </>
  )
}
