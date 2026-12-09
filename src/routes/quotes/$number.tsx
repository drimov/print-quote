import { createFileRoute, notFound } from "@tanstack/react-router"

import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { getQuotePdfFn } from "@/services/quote-pdf.functions"
import { adjustQuoteFn, getQuoteFn } from "@/services/quotes.functions"
import type { QuoteAdjustmentsFields } from "@/services/quotes.validator"

export const Route = createFileRoute("/quotes/$number")({
  loader: async ({ params }) => {
    // A number is 20 characters at most: a longer one is no quote.
    if (params.number.length > 20) throw notFound()
    const data = { number: params.number }
    const [quote, pdf] = await Promise.all([
      getQuoteFn({ data }),
      getQuotePdfFn({ data })
    ])
    if (!quote || !pdf) throw notFound()
    return { quote, pdf }
  },
  component: QuoteDetail
})

function QuoteDetail() {
  const { quote, pdf } = Route.useLoaderData()
  return (
    <QuoteDetailScreen
      key={quote.quoteNumber}
      quote={quote}
      pdf={pdf}
      adjustQuote={adjustQuote}
    />
  )
}

const adjustQuote = (number: string, adjustments: QuoteAdjustmentsFields) =>
  adjustQuoteFn({ data: { number, ...adjustments } })
