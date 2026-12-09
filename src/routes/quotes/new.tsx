import { createFileRoute } from "@tanstack/react-router"

import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import { addClientFn, listClientsFn } from "@/services/clients.functions"
import type { NewClient } from "@/services/clients.service"
import { createQuoteFn } from "@/services/quotes.functions"
import type { NewQuoteFields } from "@/services/quotes.validator"
import {
  addSpoolFromSlicedFileFn,
  importSlicedFileFn
} from "@/services/sliced-file.functions"
import type { SpoolInput } from "@/services/spool.service"

// The clients to choose from; the sliced file and its spool are read from the
// G-code sent to the server.
export const Route = createFileRoute("/quotes/new")({
  loader: async () => ({ clients: await listClientsFn() }),
  component: NewQuotePage
})

const importGcode = (form: FormData) => importSlicedFileFn({ data: form })

const createSpool = (slicedFileId: number, spool: SpoolInput) =>
  addSpoolFromSlicedFileFn({ data: { slicedFileId, spool } })

const createQuote = (input: NewQuoteFields) => createQuoteFn({ data: input })

const addClient = (input: NewClient) => addClientFn({ data: input })

function NewQuotePage() {
  const { clients } = Route.useLoaderData()
  return (
    <NewQuoteScreen
      clients={clients}
      importGcode={importGcode}
      createSpool={createSpool}
      createQuote={createQuote}
      addClient={addClient}
    />
  )
}
