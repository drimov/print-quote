import { createMiddleware } from "@tanstack/react-start"

import { saveCompanyLogoFn } from "@/services/settings.functions"
import { logoMaxBytes } from "@/services/settings.validator"
import { importSlicedFileFn } from "@/services/sliced-file.functions"
import { gcodeMaxBytes } from "@/services/sliced-file.validator"
import { isUploadBodyTooLarge } from "@/services/upload.validator"

// The largest file of each upload server function, by its URL.
const uploadLimits = new Map([
  [saveCompanyLogoFn.url, logoMaxBytes],
  [importSlicedFileFn.url, gcodeMaxBytes]
])

// Global request middleware (src/start.ts): Start reads a server function's
// form into memory before its validator, so an upload is refused here, from
// its announced size, when it is well over its largest file (413). Neither
// Start nor Nitro has a limit per server function.
export const uploadSizeMiddleware = createMiddleware().server(
  ({ request, pathname, next }) => {
    const maxFileBytes = uploadLimits.get(pathname)
    if (
      maxFileBytes !== undefined &&
      request.method === "POST" &&
      isUploadBodyTooLarge(request.headers.get("content-length"), maxFileBytes)
    )
      return new Response("Payload Too Large", { status: 413 })
    return next()
  }
)
