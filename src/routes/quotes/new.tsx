import { createFileRoute } from "@tanstack/react-router"

import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import { newQuoteFixture } from "@/routes/quotes/-components/new-quote.fixtures"
import { importSlicedFileFn } from "@/services/sliced-file.functions"

// The spool (story 14) and the quote form (story 15) stay on fixtures; the
// sliced file is read from the G-code sent to the server.
export const Route = createFileRoute("/quotes/new")({
  loader: () => newQuoteFixture,
  component: NewQuotePage
})

const importGcode = (form: FormData) => importSlicedFileFn({ data: form })

function NewQuotePage() {
  const data = Route.useLoaderData()
  return <NewQuoteScreen {...data} importGcode={importGcode} />
}
