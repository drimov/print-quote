import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { formatGrams, parseGrams } from "@/lib/format"
import { FormDialog, FormField } from "@/routes/-components/form-dialog"
import type { SpoolView, WeighingInput } from "@/services/spool.service"
import { checkWeighing, type WeighingFields } from "@/services/spool.validator"

const weighedId = "f-w"
const emptySpoolId = "f-t"

// The input of each field of the schema.
const fieldIds: Record<keyof WeighingFields, string> = {
  spoolId: weighedId,
  weighedGrams: weighedId,
  emptySpoolGrams: emptySpoolId
}

type Errors = Partial<Record<string, string>>

// Reads the typed weights: an empty or unreadable weight is refused here; the
// values are then checked against the schema shared with the server.
function readForm(form: FormData, spoolId: number) {
  const errors: Errors = {}
  const grams = (id: string) => {
    const value = form.get(id)
    const text = typeof value === "string" ? value.trim() : ""
    if (text === "") {
      errors[id] = "Poids obligatoire, par exemple 210 g."
      return undefined
    }
    const parsed = parseGrams(text)
    if (parsed === undefined) errors[id] = "Poids invalide, par exemple 210 g."
    return parsed
  }
  const weighedGrams = grams(weighedId)
  const emptySpoolGrams = grams(emptySpoolId)
  if (weighedGrams === undefined || emptySpoolGrams === undefined)
    return { ok: false as const, errors }

  const result = checkWeighing({ spoolId, weighedGrams, emptySpoolGrams })
  if (result.ok) return { ok: true as const, value: result.value }
  const byId: Errors = {}
  for (const [field, message] of Object.entries(result.errors))
    byId[fieldIds[field as keyof WeighingFields]] ??= message
  return { ok: false as const, errors: byId }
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
  const router = useRouter()
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  function changeOpen(next: boolean) {
    if (!next) setErrors({})
    onOpenChange(next)
  }

  async function save(form: FormData, spoolId: number) {
    const result = readForm(form, spoolId)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)
    try {
      await onSave(result.value)
      toast.success("Stock recalé : poids pesé moins poids à vide.")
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
      open={spool !== null}
      onOpenChange={changeOpen}
      title="Peser une bobine"
      saving={saving}
      onSubmit={(form) => {
        if (spool) void save(form, spool.id)
      }}
    >
      <FormField
        field={{
          id: weighedId,
          label: "Poids pesé (bobine comprise)",
          placeholder: "620 g"
        }}
        error={errors[weighedId]}
      />
      <FormField
        // A new spool opens its own last value.
        key={spool?.id}
        field={{
          id: emptySpoolId,
          label: "Poids de la bobine vide",
          placeholder: "210 g",
          value:
            spool && spool.emptySpoolGrams !== null
              ? formatGrams(spool.emptySpoolGrams)
              : undefined
        }}
        error={errors[emptySpoolId]}
      />
    </FormDialog>
  )
}
