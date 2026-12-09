import { createServerFn } from "@tanstack/react-start"

import { toResult } from "@/services/result"
import { run } from "@/services/runtime"
import {
  addSpoolFromSlicedFile,
  findSpool,
  importSlicedFile
} from "@/services/sliced-file.service"
import {
  gcodeUploadValidator,
  spoolFromSlicedFileValidator,
  spoolMatchValidator
} from "@/services/sliced-file.validator"

// The G-code comes as a form (multipart): the value read, or the tag of the
// business error (file over 50 Mo, unreadable G-code).
export const importSlicedFileFn = createServerFn({ method: "POST" })
  .validator(gcodeUploadValidator)
  .handler(({ data }) => run(toResult(importSlicedFile(data))))

// Creates the spool a sliced file asks for: the file's spool, found again,
// its stock checked for the quantity of the quote form.
export const addSpoolFromSlicedFileFn = createServerFn({ method: "POST" })
  .validator(spoolFromSlicedFileValidator)
  .handler(({ data }) =>
    run(addSpoolFromSlicedFile(data.slicedFileId, data.spool, data.quantity))
  )

// The spool of a sliced file, its stock checked for the quantity typed.
export const findSpoolFn = createServerFn({ method: "GET" })
  .validator(spoolMatchValidator)
  .handler(({ data }) => run(findSpool(data.slicedFileId, data.quantity)))
