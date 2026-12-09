import { createFileRoute } from "@tanstack/react-router"

import { quotePdfFile } from "@/services/quote-pdf.functions"

// The PDF file of a quote, downloaded from its preview; outside the quote
// screen's layout. A download named after the quote number; not found when
// there is no quote with this number.
export const Route = createFileRoute("/quotes/$number_/pdf")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const file = await quotePdfFile(params.number)
        if (!file) return new Response("Devis introuvable.", { status: 404 })
        return new Response(file.bytes, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${file.fileName}"`
          }
        })
      }
    }
  }
})
