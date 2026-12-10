import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatCents, formatGrams, parseCents, parseGrams } from "@/lib/format"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import {
  checkedOnSubmit,
  messageOf,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import { useCurrency } from "@/routes/-components/currency"
import {
  DialogNote,
  FormDialog,
  type FormFieldData
} from "@/routes/-components/form-dialog"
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
// The typed text of each field, by its input's id.
type Texts = Record<string, string>

// Reads the typed texts: a text that is not an amount or a weight is refused
// here; the values are then checked against the schema shared with the server.
// An empty weight or threshold is left to its default.
function readForm(
  texts: Texts,
  color: string,
  picked: Swatch | undefined,
  currency: string
) {
  const text = (id: string) => (texts[id] ?? "").trim()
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
  // Each opening starts from the fields given, with no message left.
  return (
    <SpoolForm
      key={String(open)}
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      fields={fields}
      swatches={swatches}
      color={color}
      onColorChange={onColorChange}
      colorName={colorName}
      note={note}
      onSave={onSave}
      done={done}
    />
  )
}

function SpoolForm({
  open,
  onOpenChange,
  title,
  fields,
  swatches,
  color,
  onColorChange,
  colorName,
  note,
  onSave,
  done
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  fields: FormFieldData[]
  swatches: Swatch[]
  color: string
  onColorChange: (color: string) => void
  colorName: string
  note?: string
  onSave?: (input: SpoolInput) => Promise<SpoolSaved>
  done: string
}) {
  const router = useRouter()
  const currency = useCurrency()
  const picked = swatches.find((swatch) => swatch.hex === color)
  const defaultValues: Texts = {
    ...Object.fromEntries(fields.map((field) => [field.id, field.value ?? ""])),
    [colorNameId]: colorName
  }
  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit((value: typeof defaultValues) =>
      readForm(value, color, picked, currency)
    ),
    onSubmit: async ({ value }) => {
      const result = readForm(value, color, picked, currency)
      if (!result.ok || !onSave) return
      try {
        const sent = await onSave(result.value)
        if (sent && !sent.ok) {
          toast.error(labels.errors[sent.error])
          return
        }
        toast.success(done)
        onOpenChange(false)
        await router.invalidate()
      } catch {
        toast.error(unexpectedError)
      }
    }
  })

  return (
    <form.AppForm>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(saving) => (
          <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            saving={saving}
            onSave={onSave && (() => void saveForm(form))}
          >
            {fields.map((field) => (
              <form.AppField key={field.id} name={field.id}>
                {(input) => <input.TextField data={field} />}
              </form.AppField>
            ))}
            <fieldset className="flex min-w-0 flex-col gap-2">
              <legend className="pb-2 text-sm text-muted-foreground">
                Couleur du filament
              </legend>
              <ColorPicker
                swatches={swatches}
                color={color}
                onChange={onColorChange}
              />
              <form.Subscribe
                selector={(state) => messageOf(state.fieldMeta, fieldIds.color)}
              >
                {(colorError) =>
                  colorError ? (
                    <p className="text-[13px] text-destructive">{colorError}</p>
                  ) : null
                }
              </form.Subscribe>
              {picked ? (
                <p className="text-[13px] text-muted-foreground">
                  Choisie : {picked.label}
                </p>
              ) : (
                <form.AppField name={colorNameId}>
                  {(input) => (
                    <input.TextField
                      data={{
                        id: colorNameId,
                        label: "Nom de la couleur",
                        maxLength: 80,
                        placeholder: "noir galaxie"
                      }}
                    />
                  )}
                </form.AppField>
              )}
            </fieldset>
            {note ? <DialogNote>{note}</DialogNote> : null}
          </FormDialog>
        )}
      </form.Subscribe>
    </form.AppForm>
  )
}

// The swatches of the palette, then any other color.
function ColorPicker({
  swatches,
  color,
  onChange
}: {
  swatches: Swatch[]
  color: string
  onChange: (color: string) => void
}) {
  return (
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
  )
}
