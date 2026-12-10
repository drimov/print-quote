import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"

import { unexpectedError } from "@/lib/messages"
import {
  checkedOnSubmit,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import { DialogNote, FormDialog } from "@/routes/-components/form-dialog"
import type { NewClient } from "@/services/clients.service"
import { checkClient } from "@/services/clients.validator"

type Field = keyof NewClient

// The fields of the client form; the lengths come from INTENT.md.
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

// The texts of a form, empty or from the edited client.
function textsOf(client?: NewClient): Texts {
  return {
    company: client?.company ?? "",
    contactLastName: client?.contactLastName ?? "",
    contactFirstName: client?.contactFirstName ?? "",
    email: client?.email ?? "",
    address: client?.address ?? ""
  }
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

// The client form, new or edited. Render it with a new `key` at each opening:
// its texts start from `client` (empty without one). Once saved, it confirms
// with `done` and closes.
export function ClientFormDialog({
  open,
  onOpenChange,
  title,
  client,
  save,
  done
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  client?: NewClient
  save: (input: NewClient) => Promise<unknown>
  done: string
}) {
  const router = useRouter()
  const form = useAppForm({
    defaultValues: textsOf(client),
    ...checkedOnSubmit((value: Texts) => readForm(value)),
    onSubmit: async ({ value }) => {
      const result = readForm(value)
      if (!result.ok) return
      try {
        await save(result.value)
        onOpenChange(false)
        toast.success(done)
        await router.invalidate()
      } catch {
        toast.error(unexpectedError)
      }
    }
  })

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(saving) => (
        <FormDialog
          open={open}
          onOpenChange={(next) => {
            if (!saving) onOpenChange(next)
          }}
          title={title}
          onSave={() => void saveForm(form)}
          saving={saving}
        >
          {fields.map((field) => (
            <form.AppField key={field.id} name={field.name}>
              {(input) => <input.TextField data={field} type={field.type} />}
            </form.AppField>
          ))}
          <DialogNote>
            Société ou nom du contact : au moins l’un des deux.
          </DialogNote>
        </FormDialog>
      )}
    </form.Subscribe>
  )
}
