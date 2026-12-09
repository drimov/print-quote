import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  DialogNote,
  FormDialog,
  FormField
} from "@/routes/-components/form-dialog"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import type {
  Product,
  ProductsData
} from "@/routes/products/-components/products.fixtures"

export function ProductsScreen({
  products,
  archived,
  productForm
}: ProductsData) {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)

  function openForm(product: Product | null) {
    setEditing(product)
    setFormOpen(true)
  }

  return (
    <>
      <ListPageHeader
        title="Produits"
        archived={archived}
        addLabel="Ajouter un produit"
        onAdd={() => openForm(null)}
      />
      {products.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onEdit={() => openForm(product)}
            />
          ))}
        </div>
      ) : (
        <EmptyPanel>
          Aucun produit. Un produit se crée à partir d’une pièce déjà chiffrée,
          avec sa marge réelle.
        </EmptyPanel>
      )}
      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? `Modifier : ${editing.name}` : "Nouveau produit"}
      >
        {(editing?.form ?? productForm).map((field) => (
          <FormField
            key={`${editing?.id ?? "new"}-${field.id}`}
            field={field}
          />
        ))}
        <DialogNote>
          Minutes de main-d’œuvre par étape : reprises par chaque devis de ce
          produit.
        </DialogNote>
      </FormDialog>
    </>
  )
}

function ProductCard({
  product,
  onEdit
}: {
  product: Product
  onEdit: () => void
}) {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4 corner-cut">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 font-heading text-lg font-bold break-words">
          {product.name}
        </h2>
        <span className="flex gap-0.5">
          <Button
            variant="ghost"
            className="h-9 px-3.5 font-semibold"
            onClick={onEdit}
          >
            Modifier
          </Button>
          <Button variant="ghost" className="h-9 px-3.5 font-semibold">
            Archiver
          </Button>
        </span>
      </div>
      <p className="text-[13px] text-muted-foreground tabular-nums">
        {product.filamentReference}, {product.grams} par pièce
      </p>
      <p className="text-[13px] text-muted-foreground tabular-nums">
        {product.printer}, plateau de {product.plateTime} pour{" "}
        {product.copiesPerPlate} pièce(s)
      </p>
      <p className="text-[13px] text-muted-foreground">
        Réglages d’impression : {product.printSettings}
      </p>
      <div className="flex justify-between gap-2 border-t pt-2 text-sm">
        <span className="text-muted-foreground">Marge réelle</span>
        <span className="font-bold whitespace-nowrap tabular-nums">
          {product.realMargin}
        </span>
      </div>
      <div className="flex justify-between gap-2 text-sm">
        <span className="text-muted-foreground">Prix d’une pièce</span>
        <span className="whitespace-nowrap tabular-nums">
          {product.unitPrice}
        </span>
      </div>
    </article>
  )
}
