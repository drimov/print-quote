import { useRouter } from "@tanstack/react-router"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  formatPercent,
  formatPrintSettings,
  formatWholeNumber,
  parsePercent,
  parseWholeNumber
} from "@/lib/format"
import { marginMessage, unexpectedError } from "@/lib/messages"
import {
  checkedOnSubmit,
  messageOf,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import { DialogNote, FormDialog } from "@/routes/-components/form-dialog"
import {
  useGcodeImport,
  type ImportGcode
} from "@/routes/-components/gcode-import"
import type { NewProduct, ProductRow } from "@/services/products.service"
import { checkProduct, defaultMinutes } from "@/services/products.validator"
import type { SlicedFileView } from "@/services/sliced-file.service"

type MinutesField = keyof typeof defaultMinutes
type Errors = Partial<Record<keyof NewProduct, string>>
// The plate's G-code as the form shows it: its sliced file, its name and print
// settings.
type GcodeSummary = Pick<
  SlicedFileView,
  "id" | "fileName" | "layerHeightMicrons" | "infillPercent" | "wallLoops"
>

// The labor steps, with their counting unit (INTENT.md, Ligne de devis).
const laborSteps: { id: string; name: MinutesField; label: string }[] = [
  {
    id: "f-m1",
    name: "designMinutes",
    label: "Design et réparation (par lot), minutes"
  },
  {
    id: "f-m2",
    name: "slicerMinutes",
    label: "Préparation dans le slicer (par lot), minutes"
  },
  {
    id: "f-m3",
    name: "launchMinutes",
    label: "Lancement (par plateau), minutes"
  },
  {
    id: "f-m4",
    name: "removalMinutes",
    label: "Retrait et supports (par pièce), minutes"
  },
  {
    id: "f-m5",
    name: "finishingMinutes",
    label: "Finition (par pièce), minutes"
  },
  {
    id: "f-m6",
    name: "qualityMinutes",
    label: "Contrôle qualité (par pièce), minutes"
  }
]

type Texts = { name: string; realMarginPercent: string } & Record<
  MinutesField,
  string
>

// The form's texts: a product's values to edit it; for a new product, no name
// nor margin, the minutes prefilled.
function initialTexts(product: ProductRow | null): Texts {
  const values = product ?? defaultMinutes
  const minutes = (name: MinutesField) => formatWholeNumber(values[name], "min")
  return {
    name: product?.name ?? "",
    realMarginPercent: product ? formatPercent(product.realMarginPercent) : "",
    designMinutes: minutes("designMinutes"),
    slicerMinutes: minutes("slicerMinutes"),
    launchMinutes: minutes("launchMinutes"),
    removalMinutes: minutes("removalMinutes"),
    finishingMinutes: minutes("finishingMinutes"),
    qualityMinutes: minutes("qualityMinutes")
  }
}

const minutesMessage = "Les minutes valent 0 ou plus, en nombre entier."

// Reads the typed texts: a margin or minutes that are not whole numbers are
// refused here; the product is then checked against the schema shared with the
// server. Without a G-code read, the sliced file id 0 is refused by the schema.
function readForm(texts: Texts, slicedFile: GcodeSummary | null) {
  const errors: Errors = {}
  const read = (
    name: keyof NewProduct,
    value: number | undefined,
    message: string
  ) => {
    if (value === undefined) errors[name] = message
    return value ?? 0
  }
  const minutes = (name: MinutesField) =>
    read(name, parseWholeNumber(texts[name], "min"), minutesMessage)
  const result = checkProduct({
    name: texts.name.trim(),
    slicedFileId: slicedFile?.id ?? 0,
    designMinutes: minutes("designMinutes"),
    slicerMinutes: minutes("slicerMinutes"),
    launchMinutes: minutes("launchMinutes"),
    removalMinutes: minutes("removalMinutes"),
    finishingMinutes: minutes("finishingMinutes"),
    qualityMinutes: minutes("qualityMinutes"),
    realMarginPercent: read(
      "realMarginPercent",
      parsePercent(texts.realMarginPercent),
      marginMessage
    )
  })
  if (result.ok && Object.keys(errors).length === 0) return result
  return {
    ok: false as const,
    errors: { ...(result.ok ? {} : result.errors), ...errors }
  }
}

// The product form: "Nouveau produit", empty with its minutes prefilled, or
// "Modifier : <nom>", filled with the product's values. Render it with a new
// `key` at each opening. The plate's G-code is read on the server as soon as it
// is chosen, and replaces the product's one; once saved, the form confirms and
// closes.
export function ProductFormDialog({
  open,
  onOpenChange,
  product,
  save,
  importGcode
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  // The product to edit; null for a new product.
  product: ProductRow | null
  save: (input: NewProduct) => Promise<unknown>
  importGcode: ImportGcode
}) {
  const router = useRouter()
  const [slicedFile, setSlicedFile] = useState<GcodeSummary | null>(() =>
    product
      ? {
          id: product.slicedFileId,
          fileName: product.fileName,
          layerHeightMicrons: product.layerHeightMicrons,
          infillPercent: product.infillPercent,
          wallLoops: product.wallLoops
        }
      : null
  )
  const form = useAppForm({
    defaultValues: initialTexts(product),
    ...checkedOnSubmit((value: Texts) => readForm(value, slicedFile)),
    onSubmit: async ({ value }) => {
      const result = readForm(value, slicedFile)
      if (!result.ok) return
      try {
        await save(result.value)
        onOpenChange(false)
        toast.success(
          product
            ? "Produit modifié : les prochains devis reprennent ses nouvelles valeurs."
            : "Produit ajouté."
        )
        await router.invalidate()
      } catch {
        toast.error(unexpectedError)
      }
    }
  })

  const textField = (
    id: string,
    name: keyof Texts,
    label: string,
    options: { placeholder?: string; maxLength?: number } = {}
  ) => (
    <form.AppField key={id} name={name}>
      {(input) => <input.TextField data={{ id, label, ...options }} />}
    </form.AppField>
  )

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(saving) => (
        <FormDialog
          open={open}
          onOpenChange={(next) => {
            if (!saving) onOpenChange(next)
          }}
          title={product ? `Modifier : ${product.name}` : "Nouveau produit"}
          onSave={() => void saveForm(form)}
          saving={saving}
        >
          {textField("f-pname", "name", "Nom", {
            placeholder: "Silencieux long",
            maxLength: 80
          })}
          <form.Subscribe
            selector={(state) => messageOf(state.fieldMeta, "slicedFileId")}
          >
            {(gcodeError) => (
              <GcodeField
                slicedFile={slicedFile}
                importGcode={importGcode}
                onRead={setSlicedFile}
                error={gcodeError}
              />
            )}
          </form.Subscribe>
          {textField("f-pmargin", "realMarginPercent", "Marge réelle", {
            placeholder: "50 %"
          })}
          {laborSteps.map((step) => textField(step.id, step.name, step.label))}
          <DialogNote>
            Minutes de main-d’œuvre par étape : reprises par chaque devis de ce
            produit.
          </DialogNote>
        </FormDialog>
      )}
    </form.Subscribe>
  )
}

// The plate's G-code: chosen, then read on the server; its file name and print
// settings show once read.
function GcodeField({
  slicedFile,
  importGcode,
  onRead,
  error
}: {
  slicedFile: GcodeSummary | null
  importGcode: ImportGcode
  onRead: (slicedFile: SlicedFileView) => void
  error?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const { reading, read } = useGcodeImport(importGcode, onRead)
  const errorId = "f-gcode-error"

  return (
    <div className="grid gap-1 text-sm md:grid-cols-[minmax(0,1fr)_190px] md:items-center md:gap-2">
      <Label
        htmlFor="f-gcode"
        className="leading-[1.45] font-normal text-muted-foreground"
      >
        G-code du plateau
      </Label>
      <Input
        ref={input}
        id="f-gcode"
        type="file"
        accept=".gcode"
        className="sr-only"
        tabIndex={-1}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          void read(file)
        }}
      />
      <Button
        variant="outline"
        className="h-9 bg-card px-3.5 font-semibold"
        disabled={reading}
        onClick={() => input.current?.click()}
      >
        {reading ? "Lecture du fichier…" : "Choisir un fichier"}
      </Button>
      {slicedFile && (
        <div className="min-w-0 text-[13px] md:col-span-2">
          <p className="font-semibold [overflow-wrap:anywhere]">
            {slicedFile.fileName}
          </p>
          <p className="text-muted-foreground">
            {formatPrintSettings(slicedFile)}
          </p>
        </div>
      )}
      {error && (
        <p id={errorId} className="text-[13px] text-destructive md:col-start-2">
          {error}
        </p>
      )}
    </div>
  )
}
