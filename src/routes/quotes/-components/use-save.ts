import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import type { Result } from "@/services/result"

// What saving a part of a draft gives back: nothing (or what the save says),
// or a business error's tag.
export type SaveResult<A = void> = Promise<
  Result<A, keyof typeof labels.errors>
>

// Sends a checked form of the quote, then shows its confirmation or the label
// of its error, and reads the quote again.
export function useSave() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)

  // The confirmation may depend on what the save gives back.
  async function save<A>(
    send: () => SaveResult<A>,
    confirmation: string | ((value: A) => string)
  ) {
    setSaving(true)
    try {
      const saved = await send()
      if (saved.ok)
        toast.success(
          typeof confirmation === "string"
            ? confirmation
            : confirmation(saved.value)
        )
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
