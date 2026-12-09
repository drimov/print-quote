import { createFileRoute } from "@tanstack/react-router"

import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import { newQuoteFixture } from "@/routes/quotes/-components/new-quote.fixtures"
import {
  addSpoolFromSlicedFileFn,
  importSlicedFileFn
} from "@/services/sliced-file.functions"
import type { SpoolInput } from "@/services/spool.service"

// The quote form (story 15) stays on fixtures; the sliced file and its spool
// are read from the G-code sent to the server.
export const Route = createFileRoute("/quotes/new")({
  loader: () => newQuoteFixture,
  component: NewQuotePage
})

const importGcode = (form: FormData) => importSlicedFileFn({ data: form })

const createSpool = (slicedFileId: number, spool: SpoolInput) =>
  addSpoolFromSlicedFileFn({ data: { slicedFileId, spool } })

function NewQuotePage() {
  const data = Route.useLoaderData()
  return (
    <NewQuoteScreen
      {...data}
      importGcode={importGcode}
      createSpool={createSpool}
    />
  )
}
