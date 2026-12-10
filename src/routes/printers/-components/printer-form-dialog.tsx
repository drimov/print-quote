import {
  checkedOnSubmit,
  messageOf,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import { useCurrency } from "@/routes/-components/currency"
import { FormDialog } from "@/routes/-components/form-dialog"
import {
  emptyPrinterTexts,
  printerFormFields,
  printerTexts,
  readPrinterForm,
  type PrinterTexts
} from "@/routes/printers/-components/printer-form-fields"
import {
  initialUsualParts,
  readUsualParts,
  usualPartName,
  UsualWearParts,
  type UsualPartTexts
} from "@/routes/printers/-components/usual-wear-parts"
import type { PrinterInput, PrinterView } from "@/services/printers.service"
import type { WearPartFields } from "@/services/printers.validator"

type Texts = PrinterTexts & { usualParts: UsualPartTexts[] }

// What the form saves: the printer, and for a new one its usual wear parts.
export type PrinterSaved = {
  printer: PrinterInput
  wearParts: WearPartFields[] | null
}

// Reads the printer and, for a new one, the usual wear parts kept: their
// values, or the message of each refused field.
function readForm(texts: Texts, isNew: boolean, currency: string) {
  const printer = readPrinterForm(texts, currency)
  const parts = isNew ? readUsualParts(texts.usualParts, currency) : null
  if (printer.ok && (!parts || parts.ok))
    return {
      ok: true as const,
      value: { printer: printer.value, wearParts: parts ? parts.parts : null }
    }
  return {
    ok: false as const,
    errors: {
      ...(printer.ok ? {} : printer.errors),
      ...(parts && !parts.ok ? parts.errors : {})
    }
  }
}

// The printer form: a new printer with the usual wear parts it keeps, or the
// printer to edit (its wear parts are edited on its card). Render it with a
// new `key` at each opening. `save` resolves true once saved, and it closes.
export function PrinterFormDialog({
  open,
  onOpenChange,
  printer,
  save
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  printer: PrinterView | null
  save: (saved: PrinterSaved) => Promise<boolean>
}) {
  const currency = useCurrency()
  const defaultValues: Texts = {
    ...(printer ? printerTexts(printer, currency) : emptyPrinterTexts),
    usualParts: initialUsualParts(currency)
  }
  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit((value: typeof defaultValues) =>
      readForm(value, printer === null, currency)
    ),
    onSubmit: async ({ value }) => {
      const result = readForm(value, printer === null, currency)
      if (result.ok && (await save(result.value))) onOpenChange(false)
    }
  })

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(saving) => (
        <FormDialog
          open={open}
          onOpenChange={onOpenChange}
          title={
            printer ? `Modifier : ${printer.model}` : "Nouvelle imprimante"
          }
          onSave={() => void saveForm(form)}
          saving={saving}
        >
          {printerFormFields.map((field) => (
            <form.AppField key={field.id} name={field.name}>
              {(input) => <input.TextField data={field} />}
            </form.AppField>
          ))}
          {printer === null && (
            <form.Subscribe selector={(state) => state.fieldMeta}>
              {(fieldMeta) => (
                <form.Field name="usualParts">
                  {(field) => (
                    <UsualWearParts
                      rows={field.state.value}
                      onChange={field.handleChange}
                      errorsOf={(index) => ({
                        price: messageOf(
                          fieldMeta,
                          usualPartName(index, "price")
                        ),
                        lifetime: messageOf(
                          fieldMeta,
                          usualPartName(index, "lifetime")
                        )
                      })}
                    />
                  )}
                </form.Field>
              )}
            </form.Subscribe>
          )}
        </FormDialog>
      )}
    </form.Subscribe>
  )
}
