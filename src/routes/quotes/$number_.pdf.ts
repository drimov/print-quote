import { createFileRoute } from "@tanstack/react-router"

import { quotePdfResponse } from "@/services/quote-pdf.functions"

// The PDF file of a quote, downloaded from its preview; outside the quote
// screen's layout.
export const Route = createFileRoute("/quotes/$number_/pdf")({
  server: {
    handlers: {
      GET: ({ params }) => quotePdfResponse(params.number)
    }
  }
})
