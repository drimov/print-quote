import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

export const panel =
  "mb-4 flex break-inside-avoid flex-col gap-2 rounded-lg border bg-card p-4"

// The save sequence shared by every settings panel: save, toast, reload the
// route data; a failure shows the generic error toast.
export function useSavePanel(savedMessage: string) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)

  async function run(save: () => Promise<unknown>) {
    setSaving(true)
    try {
      await save()
      toast.success(savedMessage)
      await router.invalidate()
    } catch {
      toast.error("Une erreur inattendue est survenue.")
    } finally {
      setSaving(false)
    }
  }

  return { saving, run }
}
