import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatCents, formatGrams, parseCents, parseGrams } from "@/lib/format"
import { labels } from "@/lib/labels"
import { useCurrency } from "@/routes/-components/currency"
import {
  DialogNote,
  FormDialog,
  FormField
} from "@/routes/-components/form-dialog"
import type { FormFieldData } from "@/routes/-components/form-dialog"
import type { Result } from "@/services/result"
import type { SpoolInput } from "@/services/spool.service"
import {
  checkSpool,
  defaultAlertThresholdGrams,
  defaultNetWeightGrams,
  paletteColorName,
  type SpoolFields
} from "@/services/spool.validator"

export type Swatch = { hex: string; label: string }

// The palette of the spool form: a swatch's name, in lower case, is the color name.
export const spoolPalette: Swatch[] = [
  { hex: "#f4f4f0", label: "Blanc" },
  { hex: "#2b2b33", label: "Noir" },
  { hex: "#8b8f93", label: "Gris" },
  { hex: "#d32f2f", label: "Rouge" },
  { hex: "#ff7a1a", label: "Orange" },
  { hex: "#f5c518", label: "Jaune" },
  { hex: "#3bb54a", label: "Vert" },
  { hex: "#26a69a", label: "Turquoise" },
  { hex: "#1e66d0", label: "Bleu" },
  { hex: "#7e57c2", label: "Violet" },
  { hex: "#8d6e63", label: "Marron" },
  { hex: "#d8c3a5", label: "Beige" }
]

// Color picked when a new spool opens.
export const defaultSpoolColor = "#ff7a1a"

// The fields of the spool form, before the color, with their default values.
export const spoolFormFields: FormFieldData[] = [
  { id: "f-mat", label: "Matériau", maxLength: 80, placeholder: "PETG" },
  { id: "f-brand", label: "Marque", maxLength: 80, placeholder: "Prusament" },
  {
    id: "f-net",
    label: "Poids de filament",
    value: formatGrams(defaultNetWeightGrams)
  },
  { id: "f-price", label: "Prix d’achat", placeholder: "29,99 €" },
  {
    id: "f-th",
    label: "Seuil d’alerte",
    value: formatGrams(defaultAlertThresholdGrams)
  }
]

const colorNameId = "f-colname"

// The input of each field of the schema.
const fieldIds: Record<keyof SpoolFields, string> = {
  material: "f-mat",
  brand: "f-brand",
  colorName: colorNameId,
  color: "f-color",
  netWeightGrams: "f-net",
  purchasePriceCents: "f-price",
  alertThresholdGrams: "f-th"
}

type Errors = Partial<Record<string, string>>

// Reads the typed texts: a text that is not an amount or a weight is refused
// here; the values are then checked against the schema shared with the server.
// An empty weight or threshold is left to its default.
function readForm(
  form: FormData,
  color: string,
  picked: Swatch | undefined,
  currency: string
) {
  const text = (id: string) => {
    const value = form.get(id)
    return typeof value === "string" ? value.trim() : ""
  }
  const errors: Errors = {}
  const grams = (id: string) => {
    if (text(id) === "") return undefined
    const value = parseGrams(text(id))
    if (value === undefined) errors[id] = "Poids invalide, par exemple 1 000 g."
    return value
  }
  const netWeightGrams = grams(fieldIds.netWeightGrams)
  const alertThresholdGrams = grams(fieldIds.alertThresholdGrams)
  const purchasePriceCents = parseCents(
    text(fieldIds.purchasePriceCents),
    currency
  )
  if (purchasePriceCents === undefined)
    errors[fieldIds.purchasePriceCents] =
      `Montant invalide, par exemple ${formatCents(2999, currency)}.`
  if (purchasePriceCents === undefined || Object.keys(errors).length > 0)
    return { ok: false as const, errors }

  const input = {
    material: text(fieldIds.material),
    brand: text(fieldIds.brand),
    colorName: picked ? paletteColorName(picked.label) : text(colorNameId),
    color,
    ...(netWeightGrams === undefined ? {} : { netWeightGrams }),
    purchasePriceCents,
    ...(alertThresholdGrams === undefined ? {} : { alertThresholdGrams })
  }
  const result = checkSpool(input)
  if (result.ok) return { ok: true as const, value: result.value }
  const byId: Errors = {}
  for (const [field, message] of Object.entries(result.errors))
    byId[fieldIds[field as keyof SpoolFields]] = message
  return { ok: false as const, errors: byId }
}

// What saving a spool gives back: nothing, or a result for an edit.
export type SpoolSaved = void | Result<void, keyof typeof labels.errors>

// New or edited spool, opened from the spools page or from a G-code whose
// spool is not in stock. Without onSave, "Enregistrer" only closes it.
export function SpoolFormDialog({
  open,
  onOpenChange,
  title,
  fields,
  swatches,
  color,
  onColorChange,
  colorName = "",
  note,
  onSave,
  done = "Bobine ajoutée."
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  fields: FormFieldData[]
  swatches: Swatch[]
  color: string
  onColorChange: (color: string) => void
  // Name of a color out of the palette, when editing a spool.
  colorName?: string
  note?: string
  // A business error it gives back keeps the form open, with its label.
  onSave?: (input: SpoolInput) => Promise<SpoolSaved>
  // The confirmation once saved.
  done?: string
}) {
  const router = useRouter()
  const currency = useCurrency()
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  function changeOpen(next: boolean) {
    if (!next) setErrors({})
    onOpenChange(next)
  }

  async function save(
    form: FormData,
    send: (input: SpoolInput) => Promise<SpoolSaved>
  ) {
    const picked = swatches.find((swatch) => swatch.hex === color)
    const result = readForm(form, color, picked, currency)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)
    try {
      const sent = await send(result.value)
      if (sent && !sent.ok) {
        toast.error(labels.errors[sent.error])
        return
      }
      toast.success(done)
      changeOpen(false)
      await router.invalidate()
    } catch {
      toast.error("Une erreur inattendue est survenue.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={changeOpen}
      title={title}
      saving={saving}
      onSubmit={onSave && ((form) => void save(form, onSave))}
    >
      {fields.map((field) => (
        <FormField key={field.id} field={field} error={errors[field.id]} />
      ))}
      <ColorPicker
        swatches={swatches}
        color={color}
        colorName={colorName}
        onChange={onColorChange}
        errors={errors}
      />
      {note ? <DialogNote>{note}</DialogNote> : null}
    </FormDialog>
  )
}

function ColorPicker({
  swatches,
  color,
  colorName,
  onChange,
  errors
}: {
  swatches: Swatch[]
  color: string
  colorName: string
  onChange: (color: string) => void
  errors: Errors
}) {
  const picked = swatches.find((swatch) => swatch.hex === color)
  const colorError = errors[fieldIds.color]

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="pb-2 text-sm text-muted-foreground">
        Couleur du filament
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((swatch) => (
          <Button
            key={swatch.hex}
            variant="outline"
            aria-pressed={swatch.hex === color}
            aria-label={swatch.label}
            title={swatch.label}
            onClick={() => onChange(swatch.hex)}
            className="size-7.5 overflow-hidden rounded-full p-0 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-primary aria-pressed:outline-solid"
          >
            <svg viewBox="0 0 30 30" className="size-full!" aria-hidden>
              <circle cx="15" cy="15" r="15" fill={swatch.hex} />
            </svg>
          </Button>
        ))}
        <Label className="h-7.5 cursor-pointer gap-1.5 rounded-lg border bg-card px-3.5 text-[13px] font-semibold">
          Autre
          <Input
            type="color"
            value={color}
            onChange={(event) => onChange(event.target.value)}
            aria-label="Choisir une autre couleur"
            className="size-5.5 cursor-pointer rounded-none border-0 bg-transparent p-0 dark:bg-transparent"
          />
        </Label>
      </div>
      {colorError && (
        <p className="text-[13px] text-destructive">{colorError}</p>
      )}
      {picked ? (
        <p className="text-[13px] text-muted-foreground">
          Choisie : {picked.label}
        </p>
      ) : (
        <FormField
          field={{
            id: colorNameId,
            label: "Nom de la couleur",
            value: colorName,
            maxLength: 80,
            placeholder: "noir galaxie"
          }}
          error={errors[colorNameId]}
        />
      )}
    </fieldset>
  )
}
