import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  formatHundredths,
  formatMinutes,
  formatPercent,
  formatPrintSettings
} from "@/lib/format"
import { unexpectedError } from "@/lib/messages"
import type { ImportGcode } from "@/routes/-components/gcode-import"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import { ProductFormDialog } from "@/routes/products/-components/product-form-dialog"
import type {
  ArchivedProductRow,
  NewProduct,
  ProductRow,
  ProductUpdate
} from "@/services/products.service"

export function ProductsScreen({
  products,
  archived,
  addProduct,
  updateProduct,
  archiveProduct,
  restoreProduct,
  importGcode
}: {
  products: ProductRow[]
  archived: ArchivedProductRow[]
  addProduct: (input: NewProduct) => Promise<number>
  updateProduct: (input: ProductUpdate) => Promise<void>
  archiveProduct: (input: { id: number }) => Promise<void>
  restoreProduct: (input: { id: number }) => Promise<void>
  importGcode: ImportGcode
}) {
  const router = useRouter()
  const [formOpen, setFormOpen] = useState(false)
  // A new key at each opening starts the form from its values.
  const [formKey, setFormKey] = useState(0)
  // The product being edited; null for a new product.
  const [editing, setEditing] = useState<ProductRow | null>(null)

  function openForm(product: ProductRow | null) {
    setEditing(product)
    setFormKey(formKey + 1)
    setFormOpen(true)
  }

  // Runs an archiving or a restoring: confirms it and reloads the products, or
  // shows the generic message.
  async function mutate(action: () => Promise<void>, done: string) {
    try {
      await action()
      toast.success(done)
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    }
  }

  function archive(product: ProductRow) {
    void mutate(
      () => archiveProduct({ id: product.id }),
      `${product.name} archivé : retiré du catalogue, les devis qui l’utilisent ne changent pas.`
    )
  }

  function restore(product: ArchivedProductRow) {
    void mutate(
      () => restoreProduct({ id: product.id }),
      `${product.name} restauré.`
    )
  }

  return (
    <>
      <ListPageHeader
        title="Produits"
        archived={archived.map((product) => ({
          id: product.id,
          name: product.name,
          note: `archivé le ${product.archivedOn}`,
          onRestore: () => restore(product)
        }))}
        addLabel="Ajouter un produit"
        onAdd={() => openForm(null)}
      />
      {products.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onEdit={() => openForm(product)}
              onArchive={() => archive(product)}
            />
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
        product={editing}
        save={
          editing
            ? (input) => updateProduct({ id: editing.id, ...input })
            : addProduct
        }
        importGcode={importGcode}
      />
    </>
  )
}

// A product's card. The price of a piece needs a quote's computation (stories
// 15 and 16): its line comes with them.
function ProductCard({
  product,
  onEdit,
  onArchive
}: {
  product: ProductRow
  onEdit: () => void
  onArchive: () => void
}) {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4 corner-cut">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 font-heading text-lg font-bold break-words">
          {product.name}
        </h2>
        <span className="flex shrink-0 gap-0.5">
          <Button
            variant="ghost"
            className="h-9 px-3.5 font-semibold"
            onClick={onEdit}
          >
            Modifier
          </Button>
          <Button
            variant="ghost"
            className="h-9 px-3.5 font-semibold"
            onClick={onArchive}
          >
            Archiver
          </Button>
        </span>
      </div>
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
