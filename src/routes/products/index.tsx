import { createFileRoute } from "@tanstack/react-router"

import { ProductsScreen } from "@/routes/products/-components/products-screen"
import { addProductFn, listProductsFn } from "@/services/products.functions"
import type { NewProduct } from "@/services/products.service"
import { importSlicedFileFn } from "@/services/sliced-file.functions"

export const Route = createFileRoute("/products/")({
  loader: async () => ({ products: await listProductsFn() }),
  component: Products
})

const addProduct = (input: NewProduct) => addProductFn({ data: input })
const importGcode = (form: FormData) => importSlicedFileFn({ data: form })

function Products() {
  const data = Route.useLoaderData()
  return (
    <ProductsScreen
      {...data}
      addProduct={addProduct}
      importGcode={importGcode}
    />
  )
}
