import { createServerFn } from "@tanstack/react-start"

import { addProduct, listProducts } from "@/services/products.service"
import { newProductValidator } from "@/services/products.validator"
import { run } from "@/services/runtime"

// The plate's G-code is read by importSlicedFileFn (sliced-file.functions.ts):
// the product keeps the id of the sliced file it gives back.

export const listProductsFn = createServerFn({ method: "GET" }).handler(() =>
  run(listProducts)
)

export const addProductFn = createServerFn({ method: "POST" })
  .validator(newProductValidator)
  .handler(({ data }) => run(addProduct(data)))
