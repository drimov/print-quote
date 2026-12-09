import { createFileRoute } from "@tanstack/react-router"

import { QuotesListScreen } from "@/routes/quotes/-components/quotes-list-screen"
import { quotesListFixture } from "@/routes/quotes/-components/quotes-list.fixtures"

export const Route = createFileRoute("/quotes/")({
  loader: () => quotesListFixture,
  component: QuotesPage
})

function QuotesPage() {
  const data = Route.useLoaderData()
  return <QuotesListScreen {...data} />
}
