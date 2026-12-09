import { useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { FormDialog, FormField } from "@/routes/-components/form-dialog"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import { SpoolFormDialog } from "@/routes/-components/spool-form-dialog"
import type {
  Spool,
  SpoolsData
} from "@/routes/spools/-components/spools.fixtures"

export function SpoolsScreen({
  spools,
  archived,
  spoolForm,
  weighingForm,
  swatches,
  defaultColor
}: SpoolsData) {
  const [spoolOpen, setSpoolOpen] = useState(false)
  const [editing, setEditing] = useState<Spool | null>(null)
  const [color, setColor] = useState(defaultColor)
  const [weighingOpen, setWeighingOpen] = useState(false)

  function openSpool(spool: Spool | null) {
    setEditing(spool)
    setColor(spool?.color ?? defaultColor)
    setSpoolOpen(true)
  }

  return (
    <>
      <ListPageHeader
        title="Bobines"
        archived={archived}
        addLabel="Ajouter une bobine"
        onAdd={() => openSpool(null)}
      />
      {spools.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          {spools.map((spool) => (
            <SpoolCard
              key={spool.id}
              spool={spool}
              onEdit={() => openSpool(spool)}
              onWeigh={() => setWeighingOpen(true)}
            />
          ))}
        </div>
      ) : (
        <EmptyPanel>
          Aucune bobine. Ajoutez vos bobines pour que le prix du filament et le
          stock suivent vos achats.
        </EmptyPanel>
      )}
      <SpoolFormDialog
        open={spoolOpen}
        onOpenChange={setSpoolOpen}
        title={
          editing
            ? `Modifier : ${editing.filamentReference}`
            : "Nouvelle bobine"
        }
        fields={spoolForm.map((field) => ({
          ...field,
          value: editing?.formValues[field.id] ?? field.value
        }))}
        swatches={swatches}
        color={color}
        onColorChange={setColor}
      />
      <FormDialog
        open={weighingOpen}
        onOpenChange={setWeighingOpen}
        title="Peser une bobine"
      >
        {weighingForm.map((field) => (
          <FormField key={field.id} field={field} />
        ))}
      </FormDialog>
    </>
  )
}

function SpoolCard({
  spool,
  onEdit,
  onWeigh
}: {
  spool: Spool
  onEdit: () => void
  onWeigh: () => void
}) {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-3.5">
      <div className="flex items-center gap-2.5">
        <svg viewBox="0 0 34 34" className="size-8.5 shrink-0" aria-hidden>
          <circle cx="17" cy="17" r="17" fill={spool.color} />
          <circle
            cx="17"
            cy="17"
            r="14"
            fill="none"
            strokeWidth="6"
            className="stroke-foreground/20"
          />
        </svg>
        <div className="min-w-0">
          <p className="font-bold break-words">{spool.filamentReference}</p>
          <p className="text-[13px] text-muted-foreground">{spool.location}</p>
        </div>
      </div>
      <div className="flex justify-between gap-2 text-sm">
        <span
          className={cn(
            "whitespace-nowrap tabular-nums",
            spool.belowThreshold
              ? "font-bold text-status-declined"
              : "font-semibold"
          )}
        >
          {spool.remaining} restants
        </span>
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          sur {spool.netWeight}
        </span>
      </div>
      <svg className="h-2 w-full rounded-xs bg-muted" aria-hidden>
        <rect
          width={spool.remainingWidth}
          height="100%"
          className={
            spool.belowThreshold ? "fill-status-declined" : "fill-primary"
          }
        />
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[13px]">
        <span className="text-muted-foreground tabular-nums">
          {spool.pricePerKg} le kg, alerte sous {spool.alertThreshold}
        </span>
        <span className="ml-auto flex flex-wrap gap-0.5">
          <CardLink onClick={onEdit}>Modifier</CardLink>
          <CardLink>Archiver</CardLink>
          <CardLink onClick={onWeigh}>Peser</CardLink>
        </span>
      </div>
    </article>
  )
}

function CardLink({
  children,
  onClick
}: {
  children: React.ReactNode
  onClick?: () => void
}) {
  return (
    <Button
      variant="ghost"
      className="h-6.5 px-1.5 font-semibold underline"
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
