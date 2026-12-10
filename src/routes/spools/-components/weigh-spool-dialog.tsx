import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"

import { formatGrams, parseGrams } from "@/lib/format"
import { unexpectedError } from "@/lib/messages"
import {
  checkedOnSubmit,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import {
  FormDialog,
  type FormFieldData
} from "@/routes/-components/form-dialog"
import type { SpoolView, WeighingInput } from "@/services/spool.service"
import { checkWeighing } from "@/services/spool.validator"

const weighedField: FormFieldData = {
  id: "f-w",
  label: "Poids pesé (bobine comprise)",
  placeholder: "620 g"
}
const emptySpoolField: FormFieldData = {
  id: "f-t",
  label: "Poids de la bobine vide",
  placeholder: "210 g"
}

type Texts = { weighedGrams: string; emptySpoolGrams: string }
type Errors = Partial<Record<keyof Texts, string>>

// Reads the typed weights: an empty or unreadable weight is refused here; the
// values are then checked against the schema shared with the server, its
// message on the weight typed.
function readForm(texts: Texts, spoolId: number) {
  const errors: Errors = {}
  const grams = (name: keyof Texts) => {
    const text = texts[name].trim()
    if (text === "") {
      errors[name] = "Poids obligatoire, par exemple 210 g."
      return undefined
    }
    const parsed = parseGrams(text)
    if (parsed === undefined)
      errors[name] = "Poids invalide, par exemple 210 g."
    return parsed
  }
  const weighedGrams = grams("weighedGrams")
  const emptySpoolGrams = grams("emptySpoolGrams")
  if (weighedGrams === undefined || emptySpoolGrams === undefined)
    return { ok: false as const, errors }

  const result = checkWeighing({ spoolId, weighedGrams, emptySpoolGrams })
  if (result.ok) return { ok: true as const, value: result.value }
  return {
    ok: false as const,
    errors: {
      weighedGrams: result.errors.weighedGrams ?? result.errors.spoolId,
      emptySpoolGrams: result.errors.emptySpoolGrams
    }
  }
}

// Weighs a spool: its empty spool weight opens with the last one kept, empty
// at its first weighing.
export function WeighSpoolDialog({
  spool,
  onOpenChange,
  onSave
}: {
  spool: SpoolView | null
  onOpenChange: (open: boolean) => void
  onSave: (input: WeighingInput) => Promise<void>
}) {
  // Each spool opens its own form: its last empty weight, no message left.
  return (
    <WeighSpoolForm
      key={spool?.id ?? "closed"}
      spool={spool}
      onOpenChange={onOpenChange}
      onSave={onSave}
    />
  )
}

function WeighSpoolForm({
  spool,
  onOpenChange,
  onSave
}: {
  spool: SpoolView | null
  onOpenChange: (open: boolean) => void
  onSave: (input: WeighingInput) => Promise<void>
}) {
  const router = useRouter()
  const spoolId = spool?.id ?? 0
  const defaultValues: Texts = {
    weighedGrams: "",
    emptySpoolGrams:
      spool && spool.emptySpoolGrams !== null
        ? formatGrams(spool.emptySpoolGrams)
        : ""
  }
  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit((value: typeof defaultValues) =>
      readForm(value, spoolId)
    ),
    onSubmit: async ({ value }) => {
      const result = readForm(value, spoolId)
      if (!result.ok) return
      try {
        await onSave(result.value)
        toast.success("Stock recalé : poids pesé moins poids à vide.")
        onOpenChange(false)
        await router.invalidate()
      } catch {
        toast.error(unexpectedError)
      }
    }
  })

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(saving) => (
        <FormDialog
          open={spool !== null}
          onOpenChange={onOpenChange}
          title="Peser une bobine"
          saving={saving}
          onSave={() => void saveForm(form)}
        >
          <form.AppField name="weighedGrams">
            {(input) => <input.TextField data={weighedField} />}
          </form.AppField>
          <form.AppField name="emptySpoolGrams">
            {(input) => <input.TextField data={emptySpoolField} />}
          </form.AppField>
        </FormDialog>
      )}
    </form.Subscribe>
  )
}
