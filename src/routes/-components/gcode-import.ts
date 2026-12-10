import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import type { Result } from "@/services/result"
import type { SlicedFileView } from "@/services/sliced-file.service"
import {
  gcodeComments,
  gcodeField,
  isGcodeTooLarge
} from "@/services/sliced-file.validator"

// The server function that reads a G-code (importSlicedFileFn).
export type ImportGcode = (
  form: FormData
) => Promise<Result<SlicedFileView, keyof typeof labels.errors>>

// Reads a chosen G-code on the server (new quote, new product). A file over
// 50 Mo is refused before sending; only its comment lines are sent. A refused file
// shows its error in a toast; a read one is passed to `onRead`, announced, and
// the page data reloaded.
export function useGcodeImport(
  importGcode: ImportGcode,
  onRead: (slicedFile: SlicedFileView) => void
) {
  const router = useRouter()
  const [reading, setReading] = useState(false)

  async function read(file: File | undefined) {
    if (!file) return
    if (isGcodeTooLarge(file.size)) {
      toast.error(labels.errors.GcodeTooLarge)
      return
    }
    setReading(true)
    try {
      // Only its comments leave: the server reads nothing else, and a whole
      // G-code may be too large for the host to accept. The whole text is read
      // in memory, accepted for the 50 Mo limit (a few hundred Mo at worst).
      const comments = gcodeComments(await file.text())
      const form = new FormData()
      form.set(gcodeField, new File([comments], file.name, { type: file.type }))
      const result = await importGcode(form)
      if (result.ok) {
        onRead(result.value)
        toast.success("G-code importé.")
        await router.invalidate()
      } else toast.error(labels.errors[result.error])
    } catch {
      toast.error(unexpectedError)
    } finally {
      setReading(false)
    }
  }

  return { reading, read }
}
