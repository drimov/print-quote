import { Effect } from "effect"

import {
  addProduct as insertProduct,
  listProducts as readProducts
} from "@/data/products.repository"
import type { NewProductFields } from "@/services/products.validator"

// A product as the form and its server function check it.
export type NewProduct = NewProductFields

// A product of the catalog, ready to show on its card.
export type ProductRow = {
  id: number
  name: string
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
  realMarginPercent: number
}

// The catalog, in the order the products were added.
export const listProducts = Effect.map(readProducts, (products) =>
  products.map(({ slicedFile: file, ...product }): ProductRow => ({
    id: product.id,
    name: product.name,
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
    realMarginPercent: product.realMarginPercent
  }))
)

// Adds a product to the catalog; gives back its id.
export const addProduct = (input: NewProduct) => insertProduct(input)
