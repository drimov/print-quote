import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { formatCents, formatGrams } from "@/lib/format"
import type { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import { cn } from "@/lib/utils"
import { useCurrency } from "@/routes/-components/currency"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import {
  defaultSpoolColor,
  SpoolFormDialog,
  spoolFormFields,
  spoolPalette
} from "@/routes/-components/spool-form-dialog"
import { WeighSpoolDialog } from "@/routes/spools/-components/weigh-spool-dialog"
import type { Result } from "@/services/result"
import type {
  ArchivedSpoolView,
  SpoolInput,
  SpoolView,
  WeighingInput
} from "@/services/spool.service"

// Values the edit form opens with, by field id.
function editValues(
  spool: SpoolView,
  currency: string
): Record<string, string> {
  return {
    "f-mat": spool.material,
    "f-brand": spool.brand,
    "f-net": formatGrams(spool.netWeightGrams),
    "f-price": formatCents(spool.purchasePriceCents, currency),
    "f-th": formatGrams(spool.alertThresholdGrams)
  }
}

export function SpoolsScreen({
  spools,
  archived,
  addSpool,
  weighSpool,
  updateSpool,
  archiveSpool,
  restoreSpool
}: {
  spools: SpoolView[]
  archived: ArchivedSpoolView[]
  addSpool: (input: SpoolInput) => Promise<void>
  weighSpool: (input: WeighingInput) => Promise<void>
  updateSpool: (
    id: number,
    input: SpoolInput
  ) => Promise<Result<void, keyof typeof labels.errors>>
  archiveSpool: (id: number) => Promise<void>
  restoreSpool: (id: number) => Promise<void>
}) {
  const router = useRouter()
  const currency = useCurrency()
  const [spoolOpen, setSpoolOpen] = useState(false)
  const [editing, setEditing] = useState<SpoolView | null>(null)
  const [color, setColor] = useState(defaultSpoolColor)
  const [weighing, setWeighing] = useState<SpoolView | null>(null)

  function openSpool(spool: SpoolView | null) {
    setEditing(spool)
    setColor(spool?.color ?? defaultSpoolColor)
    setSpoolOpen(true)
  }

  async function mutate(change: () => Promise<void>, done: string) {
    try {
      await change()
      toast.success(done)
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    }
  }

  const values = editing ? editValues(editing, currency) : {}

  return (
    <>
      <ListPageHeader
        title="Bobines"
        archived={archived.map((spool) => ({
          id: spool.id,
          name: spool.name,
          note: `${spool.empty ? "vide, " : ""}archivée le ${spool.archivedOn}`,
          onRestore: () =>
            void mutate(
              () => restoreSpool(spool.id),
              `${spool.name} restaurée.`
            )
        }))}
        addLabel="Ajouter une bobine"
        onAdd={() => openSpool(null)}
      />
      {spools.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          {spools.map((spool) => (
            <SpoolCard
              key={spool.id}
              spool={spool}
              onEdit={() => openSpool(spool)}
              onArchive={() =>
                void mutate(
                  () => archiveSpool(spool.id),
                  `${spool.name} archivée : elle reste dans Archives, et peut revenir.`
                )
              }
              onWeigh={() => setWeighing(spool)}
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
        title={editing ? `Modifier : ${editing.name}` : "Nouvelle bobine"}
        fields={spoolFormFields.map((field) => ({
          ...field,
          value: values[field.id] ?? field.value
        }))}
        swatches={spoolPalette}
        color={color}
        onColorChange={setColor}
        colorName={editing?.colorName}
        onSave={editing ? (input) => updateSpool(editing.id, input) : addSpool}
        done={editing ? "Bobine modifiée." : "Bobine ajoutée."}
      />
      <WeighSpoolDialog
        spool={weighing}
        onOpenChange={(open) => {
          if (!open) setWeighing(null)
        }}
        onSave={weighSpool}
      />
    </>
  )
}
function SpoolCard({
  spool,
  onEdit,
  onArchive,
  onWeigh
}: {
  spool: SpoolView
  onEdit: () => void
  onArchive: () => void
  onWeigh: () => void
}) {
  const currency = useCurrency()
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
        <p className="min-w-0 font-bold break-words">{spool.name}</p>
      </div>
      <div className="flex justify-between gap-2 text-sm">
        <span>
          <span
            className={cn(
              "whitespace-nowrap tabular-nums",
              spool.belowThreshold
                ? "font-bold text-status-declined"
                : "font-semibold"
            )}
          >
            {formatGrams(spool.remainingGrams)} restants
          </span>
          {/* The red weight says it to the eye; this says it to screen readers. */}
          {spool.belowThreshold && <span className="sr-only">à racheter</span>}
        </span>
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          sur {formatGrams(spool.netWeightGrams)}
        </span>
      </div>
      <svg className="h-2 w-full rounded-xs bg-muted" aria-hidden>
        <rect
          width={`${spool.remainingPercent}%`}
          height="100%"
          className={
            spool.belowThreshold ? "fill-status-declined" : "fill-primary"
          }
        />
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[13px]">
        <span className="text-muted-foreground tabular-nums">
          {spool.pricePerKgCents === null
            ? "—"
            : formatCents(spool.pricePerKgCents, currency)}{" "}
          le kg, alerte sous {formatGrams(spool.alertThresholdGrams)}
        </span>
        <span className="ml-auto flex flex-wrap gap-0.5">
          <CardLink onClick={onEdit}>Modifier</CardLink>
          <CardLink onClick={onArchive}>Archiver</CardLink>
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
