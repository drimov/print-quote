import { useState } from "react"

import { Button } from "@/components/ui/button"

// An archived item; `id` keys it when two share a name, `onRestore` is called
// by its "Restaurer" button (which does nothing without it).
export type ArchivedItem = {
  id?: number
  name: string
  note: string
  onRestore?: () => void
}

// Title of a catalog page (products, spools, clients, printers), its archives
// toggle with the panel it opens, and its add button.
export function ListPageHeader({
  title,
  archived,
  addLabel,
  onAdd
}: {
  title: string
  archived: ArchivedItem[]
  addLabel: string
  onAdd: () => void
}) {
  const [archivesOpen, setArchivesOpen] = useState(false)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-heading text-[30px] leading-[1.45] font-bold">
          {title}
        </h1>
        <span className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            className="h-9 px-3.5 font-semibold"
            aria-pressed={archivesOpen}
            onClick={() => setArchivesOpen(!archivesOpen)}
          >
            {archivesOpen
              ? "Masquer les archives"
              : `Archives (${archived.length})`}
          </Button>
          <Button
            variant="outline"
            className="h-9 bg-card px-3.5 font-semibold"
            onClick={onAdd}
          >
            {addLabel}
          </Button>
        </span>
      </div>
      {archivesOpen && (
        <section className="flex flex-col gap-2 rounded-lg border bg-card p-3.5">
          <h2 className="font-heading text-[15px] font-bold">Archives</h2>
          {archived.map((item) => (
            <div
              key={item.id ?? item.name}
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"
            >
              <span className="min-w-0 break-words">
                <b>{item.name}</b>{" "}
                <span className="text-[13px] text-muted-foreground">
                  {item.note}
                </span>
              </span>
              <Button
                variant="outline"
                className="h-9 bg-card px-3.5 font-semibold"
                onClick={item.onRestore}
              >
                Restaurer
              </Button>
            </div>
          ))}
        </section>
      )}
    </>
  )
}

export function EmptyPanel({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border bg-card p-8 text-center text-muted-foreground">
      {children}
    </p>
  )
}
