import { Effect } from "effect"

import type * as Real from "@/data/products.repository"
import { getSlicedFile } from "@/data/sliced-file.repository"

// In-memory products table, for the tests only. Ids start at 1, as in the
// database. Each product reads its sliced file through the sliced files
// repository: its fake in the service and screen tests, which mock both.
let rows: Real.Product[] = []

export function resetProductsFake() {
  rows = []
}

export const addProduct: typeof Real.addProduct = (product) =>
  Effect.sync(() => {
    const id = rows.length + 1
    rows.push({ id, ...product })
    return id
  })

export const listProducts: typeof Real.listProducts = Effect.suspend(() =>
  Effect.forEach(rows, (product) =>
    Effect.map(getSlicedFile(product.slicedFileId), (slicedFile) =>
      slicedFile ? [{ ...product, slicedFile }] : []
    )
  )
).pipe(Effect.map((products) => products.flat()))
