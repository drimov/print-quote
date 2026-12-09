import { createFileRoute, notFound } from "@tanstack/react-router"

import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { getQuoteFn } from "@/services/quotes.functions"

export const Route = createFileRoute("/quotes/$number")({
  loader: async ({ params }) => {
    // A number is 20 characters at most: a longer one is no quote.
    if (params.number.length > 20) throw notFound()
    const quote = await getQuoteFn({ data: { number: params.number } })
    if (!quote) throw notFound()
    return { quote }
  },
  component: QuoteDetail
})

function QuoteDetail() {
  const { quote } = Route.useLoaderData()
  return <QuoteDetailScreen key={quote.quoteNumber} quote={quote} />
}
