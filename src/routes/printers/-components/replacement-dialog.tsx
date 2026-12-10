import { useState } from "react"

import { formatCents, parseCents } from "@/lib/format"
import {
  checkedOnSubmit,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import { useCurrency } from "@/routes/-components/currency"
import {
  DialogNote,
  FormDialog,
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
  // Today, read once when the dialog opens.
  const [today] = useState(() => isoDay.format(new Date()))
  const defaultValues: Texts = {
    replacedOn: today,
    priceCents: part ? formatCents(part.priceCents, currency) : ""
  }
  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit((value: typeof defaultValues) =>
      readForm(value, currency)
    ),
    onSubmit: async ({ value }) => {
      const result = readForm(value, currency)
      if (result.ok && (await save(result.value))) onOpenChange(false)
    }
  })

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(saving) => (
        <FormDialog
          open={part !== null}
          onOpenChange={onOpenChange}
          title={`Remplacement : ${part?.name ?? "pièce"}`}
          onSave={() => void saveForm(form)}
          saving={saving}
        >
          <form.AppField name="replacedOn">
            {(input) => <input.TextField data={dateField} type="date" />}
          </form.AppField>
          <form.AppField name="priceCents">
            {(input) => <input.TextField data={priceField} />}
          </form.AppField>
          <DialogNote>
            Le compteur de la pièce repart de 0 h. Sa durée de vie réelle est
            recalculée avec les heures imprimées depuis le remplacement
            précédent.
          </DialogNote>
        </FormDialog>
      )}
    </form.Subscribe>
  )
}
