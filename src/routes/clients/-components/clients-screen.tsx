import { Link } from "@tanstack/react-router"
import { useState } from "react"

import {
  DialogNote,
  FormDialog,
  FormField
} from "@/routes/-components/form-dialog"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import type { ClientsData } from "@/routes/clients/-components/clients.fixtures"

export function ClientsScreen({ clients, archived, clientForm }: ClientsData) {
  const [formOpen, setFormOpen] = useState(false)

  return (
    <>
      <ListPageHeader
        title="Clients"
        archived={archived}
        addLabel="Ajouter un client"
        onAdd={() => setFormOpen(true)}
      />
      {clients.length > 0 ? (
        <div className="flex flex-col rounded-lg border bg-card">
          {clients.map((client) => (
            <Link
              key={client.id}
              to="/clients/$id"
              params={{ id: client.id }}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-t px-3.5 py-2.5 text-[15px] leading-[normal] first:border-t-0 hover:bg-muted/50 md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_120px]"
            >
              <span className="min-w-0 font-semibold break-words">
                {client.name}
              </span>
              <span className="hidden min-w-0 [overflow-wrap:anywhere] text-muted-foreground md:block">
                {client.email}
              </span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {client.revenue}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyPanel>
          Aucun client. Un client se crée aussi depuis un nouveau devis.
        </EmptyPanel>
      )}
      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title="Nouveau client"
      >
        {clientForm.map((field) => (
          <FormField key={field.id} field={field} />
        ))}
        <DialogNote>
          Société ou nom du contact : au moins l’un des deux.
        </DialogNote>
      </FormDialog>
    </>
  )
}
