import { createServerFn } from "@tanstack/react-start"

import {
  addProduct,
  archiveProduct,
  getProductsPage,
  productSlicedFile,
  restoreProduct,
  updateProduct
} from "@/services/products.service"
import {
  newProductValidator,
  productIdValidator,
  updateProductValidator
} from "@/services/products.validator"
import { run } from "@/services/runtime"

// The plate's G-code is read by importSlicedFileFn (sliced-file.functions.ts):
// the product keeps the id of the sliced file it gives back.

// The products page, in one request.
export const getProductsPageFn = createServerFn({ method: "GET" }).handler(() =>
  run(getProductsPage)
)

// The G-code of a product of the catalog, its spool and printer recognized,
// for a new quote.
export const productSlicedFileFn = createServerFn({ method: "GET" })
  .validator(productIdValidator)
  .handler(({ data }) => run(productSlicedFile(data.id)))

export const addProductFn = createServerFn({ method: "POST" })
  .validator(newProductValidator)
  .handler(({ data }) => run(addProduct(data)))

export const updateProductFn = createServerFn({ method: "POST" })
  .validator(updateProductValidator)
  .handler(({ data }) => run(updateProduct(data)))

export const archiveProductFn = createServerFn({ method: "POST" })
  .validator(productIdValidator)
  .handler(({ data }) => run(archiveProduct(data)))

export const restoreProductFn = createServerFn({ method: "POST" })
  .validator(productIdValidator)
  .handler(({ data }) => run(restoreProduct(data)))
