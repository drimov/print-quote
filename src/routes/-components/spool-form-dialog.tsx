import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  DialogNote,
  FormDialog,
  FormField
} from "@/routes/-components/form-dialog"
import type { FormFieldData } from "@/routes/-components/form-dialog"

export type Swatch = { hex: string; label: string }

// New or edited spool, opened from the spools page or from a G-code whose
// spool is not in stock.
export function SpoolFormDialog({
  open,
  onOpenChange,
  title,
  fields,
  swatches,
  color,
  onColorChange,
  colorName = "",
  note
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
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={title}>
      {fields.map((field) => (
        <FormField key={field.id} field={field} />
      ))}
      <ColorPicker
        swatches={swatches}
        color={color}
        colorName={colorName}
        onChange={onColorChange}
      />
      {note ? <DialogNote>{note}</DialogNote> : null}
    </FormDialog>
  )
}

function ColorPicker({
  swatches,
  color,
  colorName,
  onChange
}: {
  swatches: Swatch[]
  color: string
  colorName: string
  onChange: (color: string) => void
}) {
  const picked = swatches.find((swatch) => swatch.hex === color)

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
      {picked ? (
        <p className="text-[13px] text-muted-foreground">
          Choisie : {picked.label}
        </p>
      ) : (
        <FormField
          field={{
            id: "f-colname",
            label: "Nom de la couleur",
            value: colorName,
            maxLength: 80,
            placeholder: "noir galaxie"
          }}
        />
      )}
    </fieldset>
  )
}
