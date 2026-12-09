import { Link, useNavigate, useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { Button, buttonVariants } from "@/components/ui/button"
import { ClientFormDialog } from "@/routes/clients/-components/client-form-dialog"
import type { ClientRecord, NewClient } from "@/services/clients.service"

const unexpectedError = "Une erreur inattendue est survenue."

export function ClientDetailScreen({
  client,
  updateClient,
  archiveClient,
  restoreClient
}: {
  client: ClientRecord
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
          {/* The client's quotes come with the quote stories. */}
          <p className="border-t p-3.5 text-sm text-muted-foreground">
            Aucun devis pour ce client.
          </p>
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
