import { createServerFn, createServerOnlyFn } from "@tanstack/react-start"

import { renderQuotePdf } from "@/lib/quote-pdf-document"
import { getQuotePdf } from "@/services/quote-pdf.service"
import { quoteNumberValidator } from "@/services/quotes.validator"
import { run } from "@/services/runtime"

// What the PDF of a quote shows, without any cost; null when there is no
// quote with this number.
export const getQuotePdfFn = createServerFn({ method: "GET" })
  .validator(quoteNumberValidator)
  .handler(async ({ data }) => (await run(getQuotePdf(data.number))) ?? null)

// The PDF file of a quote, as a download named after its number; not found
// when there is no quote with this number. Server only: the PDF renderer never
// reaches the browser.
export const quotePdfResponse = createServerOnlyFn(async (number: string) => {
  // A number is 20 characters at most: a longer one is no quote.
  const pdf = number.length > 20 ? undefined : await run(getQuotePdf(number))
  if (!pdf) return new Response("Devis introuvable.", { status: 404 })
  return new Response(await renderQuotePdf(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${pdf.fileName}"`
    }
  })
})
