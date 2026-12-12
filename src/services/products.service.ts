import { DateTime, Effect } from "effect"

import {
  addProduct as insertProduct,
  archiveProduct as archiveProductRow,
  listArchivedProducts as readArchivedProducts,
  listProducts as readProducts,
  restoreProduct as restoreProductRow,
  updateProduct as writeProduct
} from "@/data/products.repository"
import type { NewProductFields } from "@/services/products.validator"
import { shownDay } from "@/services/settings.service"
import { slicedFileView } from "@/services/sliced-file.service"

// A product as the form and its server function check it.
export type NewProduct = NewProductFields
// An existing product, with its new values.
export type ProductUpdate = NewProduct & { id: number }

export type ArchivedProductRow = {
  id: number
  name: string
  // The day it was archived, as "12 oct.".
  archivedOn: string
}

// A product of the catalog, ready to show on its card.
export type ProductRow = {
  id: number
  name: string
  // The sliced file of its plate's G-code, and the name of the file read: the
  // edit form starts from them.
  slicedFileId: number
  fileName: string
  // Material and brand of the G-code's filament ("PETG Prusament"): the spool
  // is chosen on the quote line.
  filament: string
  // Weight of a piece: the plate's filament / the copies on it, in hundredths
  // of a gram.
  gramsPerPieceHundredths: number
  // The printer model of the G-code; null when it gives none.
  printerModel: string | null
  // Print time of a plate, to the minute.
  plateMinutes: number
  copiesPerPlate: number
  layerHeightMicrons: number
  infillPercent: number
  wallLoops: number
  // The labor minutes of each step, as saved.
  designMinutes: number
  slicerMinutes: number
  launchMinutes: number
  removalMinutes: number
  finishingMinutes: number
  qualityMinutes: number
  realMarginPercent: number
}

// The catalog, without the archived products, in the order they were added.
export const listProducts = Effect.map(readProducts, (products) =>
  products.map(({ slicedFile: file, ...product }): ProductRow => ({
    id: product.id,
    name: product.name,
    slicedFileId: product.slicedFileId,
    fileName: file.fileName,
    filament: `${file.material} ${file.brand}`,
    gramsPerPieceHundredths: Math.round(
      file.filamentHundredthsGrams / file.copies
    ),
    printerModel: file.printerModel === "" ? null : file.printerModel,
    plateMinutes: Math.round(file.printSeconds / 60),
    copiesPerPlate: file.copies,
    layerHeightMicrons: file.layerHeightMicrons,
    infillPercent: file.infillPercent,
    wallLoops: file.wallLoops,
    designMinutes: product.designMinutes,
    slicerMinutes: product.slicerMinutes,
    launchMinutes: product.launchMinutes,
    removalMinutes: product.removalMinutes,
    finishingMinutes: product.finishingMinutes,
    qualityMinutes: product.qualityMinutes,
    realMarginPercent: product.realMarginPercent
  }))
)

// Adds a product to the catalog; gives back its id.
export const addProduct = (input: NewProduct) => insertProduct(input)

// Replaces a product's name, G-code, minutes and margin: the next quotes take
// the new values (story 23: a quote keeps the values it was made with).
export const updateProduct = ({ id, ...fields }: ProductUpdate) =>
  writeProduct(id, fields)

// Takes a product out of the catalog now: it is archived, its row stays.
export const archiveProduct = ({ id }: { id: number }) =>
  Effect.flatMap(DateTime.now, (now) =>
    archiveProductRow(id, DateTime.toDateUtc(now))
  )

export const restoreProduct = ({ id }: { id: number }) => restoreProductRow(id)

// The archives, the latest archived product first.
export const listArchivedProducts = Effect.gen(function* () {
  const day = yield* shownDay
  return (yield* readArchivedProducts).map((product): ArchivedProductRow => ({
    id: product.id,
    name: product.name,
    archivedOn: day(product.archivedAt)
  }))
})

// The G-code of a product of the catalog, ready for a new quote: its spool
// and printer recognized as for an imported G-code. Only a product of the
// catalog is offered: an archived or unknown one is a bug.
export const productSlicedFile = (id: number) =>
  Effect.gen(function* () {
    const product = (yield* readProducts).find((each) => each.id === id)
    if (!product) return yield* Effect.die(`No product ${id}`)
    return yield* slicedFileView(product.slicedFile)
  })

// The products page: the catalog and the archived products, read
// concurrently, so that the page loads in one request.
export const getProductsPage = Effect.all(
  { products: listProducts, archived: listArchivedProducts },
  { concurrency: "unbounded" }
)
