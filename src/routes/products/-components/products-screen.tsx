import { useState } from "react"

import {
  formatHundredths,
  formatMinutes,
  formatPercent,
  formatPrintSettings
} from "@/lib/format"
import type { ImportGcode } from "@/routes/-components/gcode-import"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import { ProductFormDialog } from "@/routes/products/-components/product-form-dialog"
import type { NewProduct, ProductRow } from "@/services/products.service"

export function ProductsScreen({
  products,
  addProduct,
  importGcode
}: {
  products: ProductRow[]
  addProduct: (input: NewProduct) => Promise<number>
  importGcode: ImportGcode
}) {
  const [formOpen, setFormOpen] = useState(false)
  // A new key at each opening starts the form empty.
  const [formKey, setFormKey] = useState(0)

  function openForm() {
    setFormKey(formKey + 1)
    setFormOpen(true)
  }

  return (
    <>
      {/* Archiving a product comes with story 22. */}
      <ListPageHeader
        title="Produits"
        archived={[]}
        addLabel="Ajouter un produit"
        onAdd={openForm}
      />
      {products.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <EmptyPanel>
          Aucun produit. Ajoutez-en un avec le G-code de son plateau et sa marge
          réelle.
        </EmptyPanel>
      )}
      <ProductFormDialog
        key={formKey}
        open={formOpen}
        onOpenChange={setFormOpen}
        save={addProduct}
        importGcode={importGcode}
      />
    </>
  )
}

// A product's card. The price of a piece needs a quote's computation (stories
// 15 and 16): its line comes with them.
function ProductCard({ product }: { product: ProductRow }) {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4 corner-cut">
      <h2 className="min-w-0 font-heading text-lg font-bold break-words">
        {product.name}
      </h2>
      <p className="text-[13px] text-muted-foreground tabular-nums">
        {product.filament},{" "}
        {formatHundredths(product.gramsPerPieceHundredths, "g")} par pièce
      </p>
      <p className="text-[13px] text-muted-foreground tabular-nums">
        {product.printerModel ?? "Imprimante non indiquée"}, plateau de{" "}
        {formatMinutes(product.plateMinutes)} pour {product.copiesPerPlate}{" "}
        pièce(s)
      </p>
      <p className="text-[13px] text-muted-foreground">
        Réglages d’impression : {formatPrintSettings(product)}
      </p>
      <div className="flex justify-between gap-2 border-t pt-2 text-sm">
        <span className="text-muted-foreground">Marge réelle</span>
        <span className="font-bold whitespace-nowrap tabular-nums">
          {formatPercent(product.realMarginPercent)}
        </span>
      </div>
    </article>
  )
}
