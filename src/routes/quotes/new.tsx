import { createFileRoute } from "@tanstack/react-router"

import { NewQuoteScreen } from "@/routes/quotes/-components/new-quote-screen"
import { addClientFn, listClientsFn } from "@/services/clients.functions"
import type { NewClient } from "@/services/clients.service"
import {
  listProductsFn,
  productSlicedFileFn
} from "@/services/products.functions"
import {
  createProductQuoteFn,
  createQuoteFn
} from "@/services/quotes.functions"
import type {
  NewProductQuoteFields,
  NewQuoteFields
} from "@/services/quotes.validator"
import {
  addSpoolFromSlicedFileFn,
  findSpoolFn,
  importSlicedFileFn
} from "@/services/sliced-file.functions"
import type { SpoolInput } from "@/services/spool.service"

// The clients and the products of the catalog to choose from; the sliced file
// and its spool are read from the G-code sent to the server, or from the
// product's.
export const Route = createFileRoute("/quotes/new")({
  loader: async () => {
    const [clients, products] = await Promise.all([
      listClientsFn(),
      listProductsFn()
    ])
    return { clients, products }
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

function NewQuotePage() {
  const { clients, products } = Route.useLoaderData()
  return (
    <NewQuoteScreen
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
