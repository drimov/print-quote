import { createServerOnlyFn } from "@tanstack/react-start"

import { getQuotePdfFile } from "@/services/quote-pdf.service"
import { run } from "@/services/runtime"

// The PDF file of a quote; undefined when there is no quote with this number.
// Server only: the PDF renderer never reaches the browser.
export const quotePdfFile = createServerOnlyFn((number: string) =>
  run(getQuotePdfFile(number))
)
