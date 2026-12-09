import { useState } from "react"
import { toast } from "sonner"

import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import type { Result } from "@/services/result"
import type { SlicedFileView } from "@/services/sliced-file.service"
import { gcodeField, isGcodeTooLarge } from "@/services/sliced-file.validator"

// The server function that reads a G-code (importSlicedFileFn).
export type ImportGcode = (
  form: FormData
) => Promise<Result<SlicedFileView, keyof typeof labels.errors>>

// Reads a chosen G-code on the server (new quote, new product). A file over
// 50 Mo is refused before sending; the server checks it again. A refused file
// shows its error in a toast; a read one is passed to `onRead`.
export function useGcodeImport(
  importGcode: ImportGcode,
  onRead: (slicedFile: SlicedFileView) => void
) {
  const [reading, setReading] = useState(false)

  async function read(file: File | undefined) {
    if (!file) return
    if (isGcodeTooLarge(file.size)) {
      toast.error(labels.errors.GcodeTooLarge)
      return
    }
    const form = new FormData()
    form.set(gcodeField, file)
    setReading(true)
    try {
      const result = await importGcode(form)
      if (result.ok) onRead(result.value)
      else toast.error(labels.errors[result.error])
    } catch {
      toast.error(unexpectedError)
    } finally {
      setReading(false)
    }
  }

  return { reading, read }
}
