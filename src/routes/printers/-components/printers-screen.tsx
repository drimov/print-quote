import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import {
  formatCents,
  formatMinutes,
  formatRate,
  formatWholeNumber,
  parseCents,
  parseMinutes,
  parseWholeNumber
} from "@/lib/format"
import { useCurrency } from "@/routes/-components/currency"
import {
  FormDialog,
  FormField,
  InlineField,
  type FormFieldData
} from "@/routes/-components/form-dialog"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import type { PrinterInput, PrinterView } from "@/services/printers.service"
import { checkPrinter } from "@/services/printers.validator"

type Field = keyof PrinterInput

// The four fields of the prototype, then the optional ones (0 when left empty).
const formFields: (FormFieldData & { name: Field })[] = [
  {
    id: "f-prname",
    name: "model",
    label: "Modèle",
    maxLength: 80,
    placeholder: "Voron Trident 300"
  },
  {
    id: "f-buy",
    name: "purchasePriceCents",
    label: "Prix d’achat",
    placeholder: "1 200 €"
  },
  {
    id: "f-life",
    name: "lifetimeMinutes",
    label: "Durée de vie",
    placeholder: "8 000 h"
  },
  {
    id: "f-watt",
    name: "powerWatts",
    label: "Puissance moyenne",
    placeholder: "150 W"
  },
  {
    id: "f-up",
    name: "upgradesCents",
    label: "Améliorations",
    placeholder: "0 €"
  },
  {
    id: "f-resale",
    name: "resaleValueCents",
    label: "Valeur de revente",
    placeholder: "0 €"
  },
  {
    id: "f-pre",
    name: "preheatMinutes",
    label: "Préchauffage",
    placeholder: "0 min"
  }
]

type Texts = Record<Field, string>
type Errors = Partial<Record<Field, string>>

const emptyTexts = Object.fromEntries(
  formFields.map((field) => [field.name, ""])
) as Texts

const optional = (text: string) => (text.trim() === "" ? "0" : text)

// Reads the typed texts: a text that is not an amount, a duration or a number
// is refused here; the values are then checked against the schema shared with
// the server.
function readForm(texts: Texts, currency: string) {
  const errors: Errors = {}
  const read = (
    name: Field,
    value: number | undefined,
    message: string
  ): number => {
    if (value === undefined) errors[name] = message
    return value ?? 0
  }
  const amount = "Montant invalide, par exemple 1 200 €."
  const values = {
    model: texts.model.trim(),
    purchasePriceCents: read(
      "purchasePriceCents",
      parseCents(texts.purchasePriceCents, currency),
      amount
    ),
    upgradesCents: read(
      "upgradesCents",
      parseCents(optional(texts.upgradesCents), currency),
      amount
    ),
    resaleValueCents: read(
      "resaleValueCents",
      parseCents(optional(texts.resaleValueCents), currency),
      amount
    ),
    lifetimeMinutes: read(
      "lifetimeMinutes",
      parseMinutes(texts.lifetimeMinutes),
      "Durée invalide, par exemple 8 000 h."
    ),
    powerWatts: read(
      "powerWatts",
      parseWholeNumber(texts.powerWatts, "W"),
      "Puissance invalide, par exemple 150 W."
    ),
    preheatMinutes: read(
      "preheatMinutes",
      parseWholeNumber(optional(texts.preheatMinutes), "min"),
      "Durée invalide, par exemple 10 min."
    )
  }
  if (Object.keys(errors).length > 0) return { ok: false as const, errors }
  return checkPrinter(values)
}

export function PrintersScreen({
  printers,
  addPrinter
}: {
  printers: PrinterView[]
  addPrinter: (input: PrinterInput) => Promise<void>
}) {
  const router = useRouter()
  const currency = useCurrency()
  const [formOpen, setFormOpen] = useState(false)
  const [texts, setTexts] = useState(emptyTexts)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  function openForm() {
    setTexts(emptyTexts)
    setErrors({})
    setFormOpen(true)
  }

  async function save() {
    const result = readForm(texts, currency)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)
    try {
      await addPrinter(result.value)
      toast.success("Imprimante ajoutée.")
      setFormOpen(false)
      await router.invalidate()
    } catch {
      toast.error("Une erreur inattendue est survenue.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {/* Archiving comes with story 5: the archives stay empty until then. */}
      <ListPageHeader
        title="Imprimantes"
        archived={[]}
        addLabel="Ajouter une imprimante"
        onAdd={openForm}
      />
      {printers.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          {printers.map((printer) => (
            <PrinterCard key={printer.id} printer={printer} />
          ))}
        </div>
      ) : (
        <EmptyPanel>
          Aucune imprimante. Ajoutez la vôtre : son prix, sa durée de vie et ses
          pièces d’usure donnent le coût machine par heure.
        </EmptyPanel>
      )}
      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title="Nouvelle imprimante"
        onSave={() => void save()}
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
      </FormDialog>
    </>
  )
}

// The saved values, shown read-only until editing comes (story 5). The wear
// parts come with story 6: until then the hourly cost is the depreciation.
function PrinterCard({ printer }: { printer: PrinterView }) {
  const currency = useCurrency()
  const id = `p${printer.id}`
  const fields: FormFieldData[] = [
    ["buy", "Prix d’achat", formatCents(printer.purchasePriceCents, currency)],
    ["up", "Améliorations", formatCents(printer.upgradesCents, currency)],
    [
      "resale",
      "Valeur de revente",
      formatCents(printer.resaleValueCents, currency)
    ],
    ["life", "Durée de vie", formatMinutes(printer.lifetimeMinutes)],
    ["w", "Puissance moyenne", formatWholeNumber(printer.powerWatts, "W")],
    ["pre", "Préchauffage", formatWholeNumber(printer.preheatMinutes, "min")]
  ].map(([key, label, value]) => ({
    id: `${id}-${key}`,
    label: label ?? "",
    value,
    readOnly: true
  }))
  const depreciation =
    printer.hourlyDepreciationCents === null
      ? "—"
      : formatRate(printer.hourlyDepreciationCents, currency)

  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4 corner-cut">
      <h2 className="min-w-0 font-heading text-lg font-bold break-words">
        {printer.model}
      </h2>
      {fields.map((field) => (
        <InlineField key={field.id} field={field} />
      ))}
      <p className="rounded-lg px-3 py-2.5 text-sm pei-plate">
        <b className="whitespace-nowrap tabular-nums">{depreciation}</b> :
        amortissement {depreciation}
      </p>
    </article>
  )
}
