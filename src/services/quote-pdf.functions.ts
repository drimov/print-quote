import { createServerFn, createServerOnlyFn } from "@tanstack/react-start"

import { getQuotePdf, getQuotePdfFile } from "@/services/quote-pdf.service"
import { quoteNumberValidator } from "@/services/quotes.validator"
import { run } from "@/services/runtime"

// What the PDF of a quote shows, without any cost; null when there is no
// quote with this number.
export const getQuotePdfFn = createServerFn({ method: "GET" })
  .validator(quoteNumberValidator)
  .handler(async ({ data }) => (await run(getQuotePdf(data.number))) ?? null)

// The PDF file of a quote; undefined when there is no quote with this number.
// Server only: the PDF renderer never reaches the browser.
export const quotePdfFile = createServerOnlyFn((number: string) =>
  run(getQuotePdfFile(number))
)
