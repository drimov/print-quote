import { useState } from "react"

import { formatCents, parseCents } from "@/lib/format"
import { useCurrency } from "@/routes/-components/currency"
import {
  DialogNote,
  FormDialog,
  FormField,
  type FormFieldData
} from "@/routes/-components/form-dialog"
import type { WearPartView } from "@/services/printers.service"
import {
  checkWearPartReplacement,
  type ReplacementFields
} from "@/services/printers.validator"

type Field = keyof ReplacementFields

const dateField: FormFieldData = { id: "f-rdate", label: "Date" }
const priceField: FormFieldData = { id: "f-rprice", label: "Prix payé" }

type Texts = Record<Field, string>
type Errors = Partial<Record<Field, string>>

// Today as "2026-12-09", in the workshop's time zone: Europe/Paris, the default
// of INTENT.md, until the time zone setting exists.
const isoDay = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Europe/Paris"
})

// Reads the typed price, then checks both fields against the schema shared
// with the server.
function readForm(texts: Texts, currency: string) {
  const priceCents = parseCents(texts.priceCents, currency)
  if (priceCents === undefined) {
    const errors: Errors = {
      priceCents: `Montant invalide, par exemple ${formatCents(2500, currency)}.`
    }
    return { ok: false as const, errors }
  }
  return checkWearPartReplacement({ replacedOn: texts.replacedOn, priceCents })
}

// The replacement of a wear part: the day (today by default) and the price
// paid (the part's price by default). `save` resolves true once saved, and the
// dialog closes.
export function ReplacementDialog({
  part,
  onOpenChange,
  save
}: {
  part: WearPartView | null
  onOpenChange: (open: boolean) => void
  save: (fields: ReplacementFields) => Promise<boolean>
}) {
  const currency = useCurrency()
  const [texts, setTexts] = useState<Texts>(() => ({
    replacedOn: isoDay.format(new Date()),
    priceCents: part ? formatCents(part.priceCents, currency) : ""
  }))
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
      open={part !== null}
      onOpenChange={onOpenChange}
      title={`Remplacement : ${part?.name ?? "pièce"}`}
      onSave={() => void submit()}
      saving={saving}
    >
      <FormField
        field={dateField}
        type="date"
        text={texts.replacedOn}
        onChange={(text) => setTexts({ ...texts, replacedOn: text })}
        error={errors.replacedOn}
      />
      <FormField
        field={priceField}
        text={texts.priceCents}
        onChange={(text) => setTexts({ ...texts, priceCents: text })}
        error={errors.priceCents}
      />
      <DialogNote>
        Le compteur de la pièce repart de 0 h. Sa durée de vie réelle est
        recalculée avec les heures imprimées depuis le remplacement précédent.
      </DialogNote>
    </FormDialog>
  )
}
