import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import type { Result } from "@/services/result"

// What saving a part of a draft gives back: nothing, or a business error's tag.
export type SaveResult = Promise<Result<void, keyof typeof labels.errors>>

// Sends a checked form of the quote, then shows its confirmation or the label
// of its error, and reads the quote again.
export function useSave() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)

  async function save(send: () => SaveResult, confirmation: string) {
    setSaving(true)
    try {
      const saved = await send()
      if (saved.ok) toast.success(confirmation)
      else toast.error(labels.errors[saved.error])
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    } finally {
      setSaving(false)
    }
  }

  return { saving, save }
}
