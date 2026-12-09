import { createFileRoute, notFound } from "@tanstack/react-router"

import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { quoteDetails } from "@/routes/quotes/-components/quote-detail.fixtures"

export const Route = createFileRoute("/quotes/$number")({
  loader: ({ params }) => {
    const quote = quoteDetails[params.number]
    if (!quote) throw notFound()
    return { quote }
  },
  component: QuoteDetail
})

function QuoteDetail() {
  const { quote } = Route.useLoaderData()
  return <QuoteDetailScreen key={quote.quoteNumber} quote={quote} />
}
