import { createFileRoute } from "@tanstack/react-router"

import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import { newQuoteFixture } from "@/routes/quotes/-components/new-quote.fixtures"

export const Route = createFileRoute("/quotes/new")({
  loader: () => newQuoteFixture,
  component: NewQuotePage
})

function NewQuotePage() {
  const data = Route.useLoaderData()
  return <NewQuoteScreen {...data} />
}
