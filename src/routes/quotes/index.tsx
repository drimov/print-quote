import { createFileRoute } from "@tanstack/react-router"

import { QuotesListScreen } from "@/routes/quotes/-components/quotes-list-screen"
import { listQuotesFn } from "@/services/quotes.functions"

export const Route = createFileRoute("/quotes/")({
  loader: () => listQuotesFn(),
  component: QuotesPage
})

function QuotesPage() {
  const data = Route.useLoaderData()
  return <QuotesListScreen {...data} />
}
