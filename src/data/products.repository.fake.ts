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
    rows.push({ id, ...product, archivedAt: null })
    return id
  })

export const listProducts: typeof Real.listProducts = Effect.suspend(() =>
  Effect.forEach(
    rows.filter((row) => row.archivedAt === null),
    (product) =>
      Effect.map(getSlicedFile(product.slicedFileId), (slicedFile) =>
        slicedFile ? [{ ...product, slicedFile }] : []
      )
  )
).pipe(Effect.map((products) => products.flat()))

export const listArchivedProducts: typeof Real.listArchivedProducts =
  Effect.sync(() =>
    rows
      .flatMap((row) =>
        row.archivedAt ? [{ ...row, archivedAt: row.archivedAt }] : []
      )
      .sort(
        (a, b) => b.archivedAt.getTime() - a.archivedAt.getTime() || b.id - a.id
      )
  )

function setProduct(id: number, values: Partial<Real.Product>) {
  rows = rows.map((row) => (row.id === id ? { ...row, ...values } : row))
}

export const updateProduct: typeof Real.updateProduct = (id, fields) =>
  Effect.sync(() => setProduct(id, fields))

export const archiveProduct: typeof Real.archiveProduct = (id, at) =>
  Effect.sync(() => setProduct(id, { archivedAt: at }))

export const restoreProduct: typeof Real.restoreProduct = (id) =>
  Effect.sync(() => setProduct(id, { archivedAt: null }))
