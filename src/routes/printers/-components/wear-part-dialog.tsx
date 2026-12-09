import { useState } from "react"

import {
  formatCents,
  formatMinutes,
  parseCents,
  parseMinutes
} from "@/lib/format"
import { useCurrency } from "@/routes/-components/currency"
import {
  DialogNote,
  FormDialog,
  FormField,
  type FormFieldData
} from "@/routes/-components/form-dialog"
import type { WearPartView } from "@/services/printers.service"
import {
  checkWearPart,
  type WearPartFields
} from "@/services/printers.validator"

type Field = keyof WearPartFields

const formFields: (FormFieldData & { name: Field })[] = [
  {
    id: "f-part",
    name: "name",
    label: "Pièce",
    maxLength: 80,
    placeholder: "Buse acier trempé"
  },
  { id: "f-partprice", name: "priceCents", label: "Prix", placeholder: "25 €" },
  {
    id: "f-partlife",
    name: "lifetimeMinutes",
    label: "Durée de vie",
    placeholder: "2 000 h"
  },
  {
    id: "f-partused",
    name: "usedMinutes",
    label: "Heures déjà faites",
    placeholder: "0 h, pièce neuve"
  }
]

type Texts = Record<Field, string>
type Errors = Partial<Record<Field, string>>

function textsOf(part: WearPartView | null, currency: string): Texts {
  if (!part)
    return { name: "", priceCents: "", lifetimeMinutes: "", usedMinutes: "" }
  return {
    name: part.name,
    priceCents: formatCents(part.priceCents, currency),
    lifetimeMinutes: formatMinutes(part.lifetimeMinutes),
    usedMinutes: formatMinutes(part.usedMinutes)
  }
}

// Reads the typed texts (hours done left empty: a new part, 0 h), then checks
// them against the schema shared with the server.
function readForm(texts: Texts, currency: string) {
  const errors: Errors = {}
  const read = (name: Field, value: number | undefined, message: string) => {
    if (value === undefined) errors[name] = message
    return value ?? 0
  }
  const duration = "Durée invalide, par exemple 2 000 h."
  const values = {
    name: texts.name.trim(),
    priceCents: read(
      "priceCents",
      parseCents(texts.priceCents, currency),
      `Montant invalide, par exemple ${formatCents(2500, currency)}.`
    ),
    lifetimeMinutes: read(
      "lifetimeMinutes",
      parseMinutes(texts.lifetimeMinutes),
      duration
    ),
    usedMinutes: read(
      "usedMinutes",
      parseMinutes(texts.usedMinutes.trim() === "" ? "0" : texts.usedMinutes),
      duration
    )
  }
  if (Object.keys(errors).length > 0) return { ok: false as const, errors }
  return checkWearPart(values)
}

// The wear part form: a new part (part null) or the one to edit. `save`
// resolves true once saved, and the dialog closes.
export function WearPartDialog({
  open,
  part,
  onOpenChange,
  save
}: {
  open: boolean
  part: WearPartView | null
  onOpenChange: (open: boolean) => void
  save: (fields: WearPartFields) => Promise<boolean>
}) {
  const currency = useCurrency()
  const [texts, setTexts] = useState(() => textsOf(part, currency))
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  async function submit() {
    const result = readForm(texts, currency)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)
    try {
      if (await save(result.value)) onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={part ? `Modifier : ${part.name}` : "Nouvelle pièce d’usure"}
      onSave={() => void submit()}
      saving={saving}
    >
      {formFields.map((field) => (
        <FormField
          key={field.id}
          field={field}
          text={texts[field.name]}
          onChange={(text) => setTexts({ ...texts, [field.name]: text })}
          error={errors[field.name]}
        />
      ))}
      <DialogNote>
        Pour une pièce déjà usée : saisissez les heures qu’elle a déjà faites
        (par exemple 444 h sur 480 h). L’alerte de remplacement part de là.
      </DialogNote>
    </FormDialog>
  )
}
