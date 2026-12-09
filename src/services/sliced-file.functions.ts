import { createServerFn } from "@tanstack/react-start"

import { toResult } from "@/services/result"
import { run } from "@/services/runtime"
import { importSlicedFile } from "@/services/sliced-file.service"
import { gcodeUploadValidator } from "@/services/sliced-file.validator"

// The G-code comes as a form (multipart): the value read, or the tag of the
// business error (file over 50 Mo, unreadable G-code).
export const importSlicedFileFn = createServerFn({ method: "POST" })
  .validator(gcodeUploadValidator)
  .handler(({ data }) => run(toResult(importSlicedFile(data))))
