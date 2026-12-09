import { createFileRoute, notFound } from "@tanstack/react-router"

import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import { addClientFn, listClientsFn } from "@/services/clients.functions"
import type { NewClient } from "@/services/clients.service"
import {
  listProductsFn,
  productSlicedFileFn
} from "@/services/products.functions"
import {
  addProductQuoteLineFn,
  addQuoteLineFn,
  createProductQuoteFn,
  createQuoteFn,
  getQuoteFn
} from "@/services/quotes.functions"
import {
  newQuoteSearch,
  type NewProductQuoteFields,
  type NewProductQuoteLineFields,
  type NewQuoteFields,
  type NewQuoteLineFields
} from "@/services/quotes.validator"
import {
  addSpoolFromSlicedFileFn,
  findSpoolFn,
  importSlicedFileFn
} from "@/services/sliced-file.functions"
import type { SpoolInput } from "@/services/spool.service"

// The clients and the products of the catalog to choose from; the sliced file
// and its spool are read from the G-code sent to the server, or from the
// product's. With a quote number, the piece is added to that quote.
export const Route = createFileRoute("/quotes/new")({
  validateSearch: newQuoteSearch,
  loaderDeps: ({ search }) => ({ quote: search.quote }),
  loader: async ({ deps }) => {
    const [clients, products, quote] = await Promise.all([
      listClientsFn(),
      listProductsFn(),
      deps.quote === undefined
        ? null
        : getQuoteFn({ data: { number: deps.quote } })
    ])
    if (deps.quote !== undefined && !quote) throw notFound()
    return { clients, products, quote }
  },
  component: NewQuotePage
})

const importGcode = (form: FormData) => importSlicedFileFn({ data: form })

const createSpool = (
  slicedFileId: number,
  spool: SpoolInput,
  quantity: number
) => addSpoolFromSlicedFileFn({ data: { slicedFileId, spool, quantity } })

const findSpool = (slicedFileId: number, quantity: number) =>
  findSpoolFn({ data: { slicedFileId, quantity } })

const createQuote = (input: NewQuoteFields) => createQuoteFn({ data: input })

const createProductQuote = (input: NewProductQuoteFields) =>
  createProductQuoteFn({ data: input })

const productSlicedFile = (id: number) => productSlicedFileFn({ data: { id } })

const addClient = (input: NewClient) => addClientFn({ data: input })

const addQuoteLine = (number: string, input: NewQuoteLineFields) =>
  addQuoteLineFn({ data: { number, ...input } })

const addProductQuoteLine = (
  number: string,
  input: NewProductQuoteLineFields
) => addProductQuoteLineFn({ data: { number, ...input } })

function NewQuotePage() {
  const { clients, products, quote } = Route.useLoaderData()
  return (
    <NewQuoteScreen
      key={quote?.quoteNumber ?? "new"}
      addTo={
        quote
          ? {
              quoteNumber: quote.quoteNumber,
              clientName: quote.clientName,
              subject: quote.subject,
              addQuoteLine,
              addProductQuoteLine
            }
          : undefined
      }
      clients={clients}
      products={products}
      importGcode={importGcode}
      productSlicedFile={productSlicedFile}
      createSpool={createSpool}
      findSpool={findSpool}
      createQuote={createQuote}
      createProductQuote={createProductQuote}
      addClient={addClient}
    />
  )
}
