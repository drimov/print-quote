import { createServerFn } from "@tanstack/react-start"

import { getQuotePdf } from "@/services/quote-pdf.service"
import { quoteNumberValidator } from "@/services/quotes.validator"
import { run } from "@/services/runtime"

// What the PDF of a quote shows, without any cost; null when there is no
// quote with this number.
export const getQuotePdfFn = createServerFn({ method: "GET" })
  .validator(quoteNumberValidator)
  .handler(async ({ data }) => (await run(getQuotePdf(data.number))) ?? null)
