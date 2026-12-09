import { asc, eq } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { products, slicedFiles } from "@/data/schema"
import type { SlicedFile } from "@/data/sliced-file.repository"

export type Product = typeof products.$inferSelect
export type NewProduct = Omit<Product, "id">
// A product with the values read in its plate's G-code.
export type ProductWithFile = Product & { slicedFile: SlicedFile }

// Adds a product to the catalog; gives back its id.
export const addProduct = (
  product: NewProduct
): Effect.Effect<number, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    const [added] = yield* Effect.promise(() =>
      db.insert(products).values(product).returning({ id: products.id })
    )
    if (!added) return yield* Effect.die("The product was not added")
    return added.id
  })

// The products, each with its plate's sliced file, in the order they were added.
export const listProducts: Effect.Effect<ProductWithFile[], never, Database> =
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db
        .select({ product: products, slicedFile: slicedFiles })
        .from(products)
        .innerJoin(slicedFiles, eq(products.slicedFileId, slicedFiles.id))
        .orderBy(asc(products.id))
    )
    return rows.map(({ product, slicedFile }) => ({ ...product, slicedFile }))
  })
