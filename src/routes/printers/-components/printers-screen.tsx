import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { useCurrency } from "@/routes/-components/currency"
import { FormDialog } from "@/routes/-components/form-dialog"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import { PrinterCard } from "@/routes/printers/-components/printer-card"
import {
  emptyPrinterTexts,
  PrinterFormFields,
  printerTexts,
  readPrinterForm,
  type PrinterErrors
} from "@/routes/printers/-components/printer-form-fields"
import { ReplacementDialog } from "@/routes/printers/-components/replacement-dialog"
import {
  initialUsualParts,
  readUsualParts,
  UsualWearParts
} from "@/routes/printers/-components/usual-wear-parts"
import { WearPartDialog } from "@/routes/printers/-components/wear-part-dialog"
import type {
  ArchivedPrinterRow,
  NewPrinterInput,
  PrinterUpdate,
  PrinterView,
  ReplacementInput,
  WearPartInput,
  WearPartUpdate,
  WearPartView
} from "@/services/printers.service"
import type {
  ReplacementFields,
  WearPartFields
} from "@/services/printers.validator"

// The wear part dialog: a new part for a printer, or the part to edit.
type PartDialog =
  | { printerId: number; part: null }
  | { printerId: number; part: WearPartView }

export function PrintersScreen({
  printers,
  archived,
  addPrinter,
  updatePrinter,
  archivePrinter,
  restorePrinter,
  addWearPart,
  updateWearPart,
  deleteWearPart,
  replaceWearPart
}: {
  printers: PrinterView[]
  archived: ArchivedPrinterRow[]
  addPrinter: (input: NewPrinterInput) => Promise<void>
  updatePrinter: (input: PrinterUpdate) => Promise<void>
  archivePrinter: (input: { id: number }) => Promise<void>
  restorePrinter: (input: { id: number }) => Promise<void>
  addWearPart: (input: WearPartInput) => Promise<void>
  updateWearPart: (input: WearPartUpdate) => Promise<void>
  deleteWearPart: (input: { id: number }) => Promise<void>
  replaceWearPart: (input: ReplacementInput) => Promise<void>
}) {
  const router = useRouter()
  const currency = useCurrency()
  const [formOpen, setFormOpen] = useState(false)
  // The printer being edited; null for a new printer.
  const [editing, setEditing] = useState<PrinterView | null>(null)
  const [texts, setTexts] = useState(emptyPrinterTexts)
  const [errors, setErrors] = useState<PrinterErrors>({})
  const [usualParts, setUsualParts] = useState(() =>
    initialUsualParts(currency)
  )
  const [saving, setSaving] = useState(false)
  const [partDialog, setPartDialog] = useState<PartDialog | null>(null)
  // Remounts the wear part form each time it opens, with its own values.
  const [partDialogKey, setPartDialogKey] = useState(0)
  // The wear part whose replacement is being noted.
  const [replacing, setReplacing] = useState<WearPartView | null>(null)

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

  function openForm(printer: PrinterView | null) {
    setEditing(printer)
    setTexts(printer ? printerTexts(printer, currency) : emptyPrinterTexts)
    setErrors({})
    setUsualParts(initialUsualParts(currency))
    setFormOpen(true)
  }

  // Saves the edited printer, or the new one with its usual wear parts.
  async function save() {
    const result = readPrinterForm(texts, currency)
    const parts = editing ? null : readUsualParts(usualParts, currency)
    setErrors(result.ok ? {} : result.errors)
    if (parts && !parts.ok) setUsualParts(parts.rows)
    if (!result.ok || (parts && !parts.ok)) return
    setSaving(true)
    try {
      const saved = editing
        ? await mutate(
            () => updatePrinter({ id: editing.id, ...result.value }),
            "Imprimante modifiée."
          )
        : await mutate(
            () =>
              addPrinter({ ...result.value, wearParts: parts?.parts ?? [] }),
            "Imprimante ajoutée."
          )
      if (saved) setFormOpen(false)
    } finally {
      setSaving(false)
    }
  }

  function archive(printer: PrinterView) {
    void mutate(
      () => archivePrinter({ id: printer.id }),
      `${printer.model} archivée : elle n’est plus proposée pour un nouveau devis.`
    )
  }

  function restore(printer: ArchivedPrinterRow) {
    void mutate(
      () => restorePrinter({ id: printer.id }),
      `${printer.model} restaurée.`
    )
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

  function openReplacement(part: WearPartView) {
    setPartDialogKey((key) => key + 1)
    setReplacing(part)
  }

  function saveReplacement(fields: ReplacementFields) {
    if (!replacing) return Promise.resolve(false)
    const wearPartId = replacing.id
    return mutate(
      () => replaceWearPart({ wearPartId, ...fields }),
      "Remplacement noté : compteur remis à 0 h."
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
      <ListPageHeader
        title="Imprimantes"
        archived={archived.map((printer) => ({
          id: printer.id,
          name: printer.model,
          note: `archivée le ${printer.archivedOn}`,
          onRestore: () => restore(printer)
        }))}
        addLabel="Ajouter une imprimante"
        onAdd={() => openForm(null)}
      />
      {printers.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fill,minmax(400px,1fr))]">
          {printers.map((printer) => (
            <PrinterCard
              key={printer.id}
              printer={printer}
              onEdit={() => openForm(printer)}
              onArchive={() => archive(printer)}
              onAddPart={() =>
                openPartDialog({ printerId: printer.id, part: null })
              }
              onEditPart={(part) =>
                openPartDialog({ printerId: printer.id, part })
              }
              onReplacePart={openReplacement}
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
        title={editing ? `Modifier : ${editing.model}` : "Nouvelle imprimante"}
        onSave={() => void save()}
        saving={saving}
      >
        <PrinterFormFields texts={texts} errors={errors} onChange={setTexts} />
        {/* The wear parts of a saved printer are edited on its card. */}
        {!editing && (
          <UsualWearParts rows={usualParts} onChange={setUsualParts} />
        )}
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
      <ReplacementDialog
        key={`replacement-${partDialogKey}`}
        part={replacing}
        onOpenChange={(open) => {
          if (!open) setReplacing(null)
        }}
        save={saveReplacement}
      />
    </>
  )
}
