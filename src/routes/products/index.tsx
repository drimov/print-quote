import { createFileRoute } from "@tanstack/react-router"

import { ProductsScreen } from "@/routes/products/-components/products-screen"
import {
  addProductFn,
  archiveProductFn,
  listArchivedProductsFn,
  listProductsFn,
  restoreProductFn,
  updateProductFn
} from "@/services/products.functions"
import type { NewProduct, ProductUpdate } from "@/services/products.service"
import { importSlicedFileFn } from "@/services/sliced-file.functions"

export const Route = createFileRoute("/products/")({
  loader: async () => {
    const [products, archived] = await Promise.all([
      listProductsFn(),
      listArchivedProductsFn()
    ])
    return { products, archived }
  },
  component: Products
})

const addProduct = (input: NewProduct) => addProductFn({ data: input })
const updateProduct = (input: ProductUpdate) => updateProductFn({ data: input })
const archiveProduct = (input: { id: number }) =>
  archiveProductFn({ data: input })
const restoreProduct = (input: { id: number }) =>
  restoreProductFn({ data: input })
const importGcode = (form: FormData) => importSlicedFileFn({ data: form })

function Products() {
  const data = Route.useLoaderData()
  return (
    <ProductsScreen
      {...data}
      addProduct={addProduct}
      updateProduct={updateProduct}
      archiveProduct={archiveProduct}
      restoreProduct={restoreProduct}
      importGcode={importGcode}
    />
  )
}
