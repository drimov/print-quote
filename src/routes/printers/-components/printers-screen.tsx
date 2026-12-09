import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import {
  formatCents,
  parseCents,
  parseMinutes,
  parseWholeNumber
} from "@/lib/format"
import { useCurrency } from "@/routes/-components/currency"
import {
  FormDialog,
  FormField,
  type FormFieldData
} from "@/routes/-components/form-dialog"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import { PrinterCard } from "@/routes/printers/-components/printer-card"
import {
  initialUsualParts,
  readUsualParts,
  UsualWearParts
} from "@/routes/printers/-components/usual-wear-parts"
import { WearPartDialog } from "@/routes/printers/-components/wear-part-dialog"
import type {
  NewPrinterInput,
  PrinterInput,
  PrinterView,
  WearPartInput,
  WearPartUpdate,
  WearPartView
} from "@/services/printers.service"
import {
  checkPrinter,
  type WearPartFields
} from "@/services/printers.validator"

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
  const amount = `Montant invalide, par exemple ${formatCents(120000, currency)}.`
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

// The wear part dialog: a new part for a printer, or the part to edit.
type PartDialog =
  | { printerId: number; part: null }
  | { printerId: number; part: WearPartView }

export function PrintersScreen({
  printers,
  addPrinter,
  addWearPart,
  updateWearPart,
  deleteWearPart
}: {
  printers: PrinterView[]
  addPrinter: (input: NewPrinterInput) => Promise<void>
  addWearPart: (input: WearPartInput) => Promise<void>
  updateWearPart: (input: WearPartUpdate) => Promise<void>
  deleteWearPart: (input: { id: number }) => Promise<void>
}) {
  const router = useRouter()
  const currency = useCurrency()
  const [formOpen, setFormOpen] = useState(false)
  const [texts, setTexts] = useState(emptyTexts)
  const [errors, setErrors] = useState<Errors>({})
  const [usualParts, setUsualParts] = useState(() =>
    initialUsualParts(currency)
  )
  const [saving, setSaving] = useState(false)
  const [partDialog, setPartDialog] = useState<PartDialog | null>(null)
  // Remounts the wear part form each time it opens, with its own values.
  const [partDialogKey, setPartDialogKey] = useState(0)

  // Runs a mutation: confirms it and reloads the printers, or shows the
  // generic message. True once done.
  async function mutate(action: () => Promise<void>, done: string) {
    try {
      await action()
      toast.success(done)
      await router.invalidate()
      return true
    } catch {
      toast.error("Une erreur inattendue est survenue.")
      return false
    }
  }

  function openForm() {
    setTexts(emptyTexts)
    setErrors({})
    setUsualParts(initialUsualParts(currency))
    setFormOpen(true)
  }

  async function save() {
    const result = readForm(texts, currency)
    const parts = readUsualParts(usualParts, currency)
    setErrors(result.ok ? {} : result.errors)
    if (!parts.ok) setUsualParts(parts.rows)
    if (!result.ok || !parts.ok) return
    setSaving(true)
    try {
      const saved = await mutate(
        () => addPrinter({ ...result.value, wearParts: parts.parts }),
        "Imprimante ajoutée."
      )
      if (saved) setFormOpen(false)
    } finally {
      setSaving(false)
    }
  }

  function openPartDialog(dialog: PartDialog) {
    setPartDialogKey((key) => key + 1)
    setPartDialog(dialog)
  }

  function savePart(fields: WearPartFields) {
    if (!partDialog) return Promise.resolve(false)
    const { printerId, part } = partDialog
    return part
      ? mutate(
          () => updateWearPart({ id: part.id, ...fields }),
          "Pièce d’usure modifiée."
        )
      : mutate(
          () => addWearPart({ printerId, ...fields }),
          "Pièce d’usure ajoutée."
        )
  }

  function deletePart(part: WearPartView) {
    void mutate(
      () => deleteWearPart({ id: part.id }),
      `${part.name} supprimée de la liste des pièces d’usure.`
    )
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
            <PrinterCard
              key={printer.id}
              printer={printer}
              onAddPart={() =>
                openPartDialog({ printerId: printer.id, part: null })
              }
              onEditPart={(part) =>
                openPartDialog({ printerId: printer.id, part })
              }
              onDeletePart={deletePart}
            />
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
        <UsualWearParts rows={usualParts} onChange={setUsualParts} />
      </FormDialog>
      <WearPartDialog
        key={partDialogKey}
        open={partDialog !== null}
        part={partDialog?.part ?? null}
        onOpenChange={(open) => {
          if (!open) setPartDialog(null)
        }}
        save={savePart}
      />
    </>
  )
}
