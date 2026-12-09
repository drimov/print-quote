import { Link, useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { formatCents } from "@/lib/format"
import { useCurrency } from "@/routes/-components/currency"
import {
  DialogNote,
  FormDialog,
  FormField
} from "@/routes/-components/form-dialog"
import {
  EmptyPanel,
  ListPageHeader,
  type ArchivedItem
} from "@/routes/-components/list-page-header"
import type { ClientRow, NewClient } from "@/services/clients.service"
import { checkClient } from "@/services/clients.validator"

type Field = keyof NewClient

// The fields of the new client form; the lengths come from INTENT.md.
const fields: {
  id: string
  name: Field
  label: string
  placeholder: string
  maxLength: number
  type?: "email"
}[] = [
  {
    id: "f-ccompany",
    name: "company",
    label: "Société",
    placeholder: "Airsoft Club des Monts d’Or",
    maxLength: 100
  },
  {
    id: "f-clast",
    name: "contactLastName",
    label: "Nom du contact",
    placeholder: "Faure",
    maxLength: 20
  },
  {
    id: "f-cfirst",
    name: "contactFirstName",
    label: "Prénom du contact",
    placeholder: "Julien",
    maxLength: 20
  },
  {
    id: "f-cmail",
    name: "email",
    label: "Email",
    placeholder: "contact@exemple.fr",
    maxLength: 254,
    type: "email"
  },
  {
    id: "f-caddr",
    name: "address",
    label: "Adresse",
    placeholder: "1 rue de la Paix, 69001 Lyon",
    maxLength: 200
  }
]

type Texts = Record<Field, string>

const emptyTexts: Texts = {
  company: "",
  contactLastName: "",
  contactFirstName: "",
  email: "",
  address: ""
}

// Reads the typed texts without their outer spaces: an optional field left
// empty is absent (null), then the client is checked against the schema
// shared with the server.
function readForm(texts: Texts) {
  const optional = (text: string) => text.trim() || null
  return checkClient({
    company: optional(texts.company),
    contactLastName: optional(texts.contactLastName),
    contactFirstName: optional(texts.contactFirstName),
    email: texts.email.trim(),
    address: optional(texts.address)
  })
}

export function ClientsScreen({
  clients,
  archived,
  addClient
}: {
  clients: ClientRow[]
  archived: ArchivedItem[]
  addClient: (input: NewClient) => Promise<number>
}) {
  const currency = useCurrency()
  const router = useRouter()
  const [formOpen, setFormOpen] = useState(false)
  const [texts, setTexts] = useState(emptyTexts)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [saving, setSaving] = useState(false)

  function openForm() {
    setTexts(emptyTexts)
    setErrors({})
    setFormOpen(true)
  }

  async function save() {
    const result = readForm(texts)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)
    try {
      await addClient(result.value)
      setFormOpen(false)
      toast.success("Client ajouté.")
      await router.invalidate()
    } catch {
      toast.error("Une erreur inattendue est survenue.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <ListPageHeader
        title="Clients"
        archived={archived}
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
      <FormDialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!saving) setFormOpen(open)
        }}
        title="Nouveau client"
        onSave={() => void save()}
        saving={saving}
      >
        {fields.map((field) => (
          <FormField
            key={field.id}
            field={{ ...field, value: texts[field.name] }}
            type={field.type}
            error={errors[field.name]}
            onChange={(value) => setTexts({ ...texts, [field.name]: value })}
          />
        ))}
        <DialogNote>
          Société ou nom du contact : au moins l’un des deux.
        </DialogNote>
      </FormDialog>
    </>
  )
}
