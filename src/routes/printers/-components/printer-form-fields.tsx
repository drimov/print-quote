import {
  formatCents,
  formatMinutes,
  formatWholeNumber,
  parseCents,
  parseMinutes,
  parseWholeNumber
} from "@/lib/format"
import { FormField, type FormFieldData } from "@/routes/-components/form-dialog"
import type { PrinterInput } from "@/services/printers.service"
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

export type PrinterTexts = Record<Field, string>
export type PrinterErrors = Partial<Record<Field, string>>

export const emptyPrinterTexts = Object.fromEntries(
  formFields.map((field) => [field.name, ""])
) as PrinterTexts

// The texts of a saved printer, to edit it, its amounts in this currency.
export function printerTexts(
  printer: PrinterInput,
  currency: string
): PrinterTexts {
  return {
    model: printer.model,
    purchasePriceCents: formatCents(printer.purchasePriceCents, currency),
    upgradesCents: formatCents(printer.upgradesCents, currency),
    resaleValueCents: formatCents(printer.resaleValueCents, currency),
    lifetimeMinutes: formatMinutes(printer.lifetimeMinutes),
    powerWatts: formatWholeNumber(printer.powerWatts, "W"),
    preheatMinutes: formatWholeNumber(printer.preheatMinutes, "min")
  }
}

const optional = (text: string) => (text.trim() === "" ? "0" : text)

// Reads the typed texts: a text that is not an amount, a duration or a number
// is refused here; the values are then checked against the schema shared with
// the server. Amounts are read in this currency.
export function readPrinterForm(texts: PrinterTexts, currency: string) {
  const errors: PrinterErrors = {}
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

// The fields of the printer form, shared by the new printer and edit dialogs.
export function PrinterFormFields({
  texts,
  errors,
  onChange
}: {
  texts: PrinterTexts
  errors: PrinterErrors
  onChange: (texts: PrinterTexts) => void
}) {
  return formFields.map((field) => (
    <FormField
      key={field.id}
      field={field}
      text={texts[field.name]}
      onChange={(text) => onChange({ ...texts, [field.name]: text })}
      error={errors[field.name]}
    />
  ))
}
