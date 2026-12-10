import { asc, desc, eq, isNotNull, isNull } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { products, slicedFiles } from "@/data/schema"
import type { SlicedFile } from "@/data/sliced-file.repository"

export type Product = typeof products.$inferSelect
// A product's own values: every field but its id and archiving time.
export type NewProduct = Omit<Product, "id" | "archivedAt">
// A product with the values read in its plate's G-code.
export type ProductWithFile = Product & { slicedFile: SlicedFile }
export type ArchivedProduct = Product & { archivedAt: Date }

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

// The products of the catalog (not archived), each with its plate's sliced
// file, in the order they were added.
export const listProducts: Effect.Effect<ProductWithFile[], never, Database> =
  Effect.gen(function* () {
    const db = yield* Database
    const rows = yield* Effect.promise(() =>
      db
        .select({ product: products, slicedFile: slicedFiles })
        .from(products)
        .innerJoin(slicedFiles, eq(products.slicedFileId, slicedFiles.id))
        .where(isNull(products.archivedAt))
        .orderBy(asc(products.id))
    )
    return rows.map(({ product, slicedFile }) => ({ ...product, slicedFile }))
  })

// The archived products, the latest archived first.
export const listArchivedProducts: Effect.Effect<
  ArchivedProduct[],
  never,
  Database
> = Effect.gen(function* () {
  const db = yield* Database
  const rows = yield* Effect.promise(() =>
    db
      .select()
      .from(products)
      .where(isNotNull(products.archivedAt))
      .orderBy(desc(products.archivedAt), desc(products.id))
  )
  return rows.flatMap((row) =>
    row.archivedAt ? [{ ...row, archivedAt: row.archivedAt }] : []
  )
})

// Replaces a product's values, its G-code included; its archiving time does
// not change.
export const updateProduct = (
  id: number,
  fields: NewProduct
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db
        .update(products)
        .set({
          name: fields.name,
          slicedFileId: fields.slicedFileId,
          designMinutes: fields.designMinutes,
          slicerMinutes: fields.slicerMinutes,
          launchMinutes: fields.launchMinutes,
          removalMinutes: fields.removalMinutes,
          finishingMinutes: fields.finishingMinutes,
          qualityMinutes: fields.qualityMinutes,
          realMarginPercent: fields.realMarginPercent
        })
        .where(eq(products.id, id))
    )
  })

// Takes a product out of the catalog at this time; its row stays.
export const archiveProduct = (
  id: number,
  at: Date
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(products).set({ archivedAt: at }).where(eq(products.id, id))
    )
  })

// Brings an archived product back to the catalog.
export const restoreProduct = (
  id: number
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db.update(products).set({ archivedAt: null }).where(eq(products.id, id))
    )
  })
