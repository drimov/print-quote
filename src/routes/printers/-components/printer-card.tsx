import { Pencil, RefreshCw, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table"
import {
  formatCents,
  formatMinutes,
  formatRate,
  formatUsage,
  formatWholeNumber
} from "@/lib/format"
import { cn } from "@/lib/utils"
import { useCurrency } from "@/routes/-components/currency"
import {
  InlineField,
  type FormFieldData
} from "@/routes/-components/form-dialog"
import type { PrinterView, WearPartView } from "@/services/printers.service"

const perHour = (cents: number | null, currency: string) =>
  cents === null ? "—" : formatRate(cents, currency)

// Alert of a wear part close to its end of life or to change, null otherwise.
function alertOf(part: WearPartView) {
  const usage = `${formatMinutes(part.usedMinutes)} sur ${formatMinutes(part.shownLifetimeMinutes)}`
  if (part.status === "endOfLife")
    return `${part.name} à changer dans environ ${formatMinutes(part.remainingMinutes)} (${usage}).`
  if (part.status === "toChange")
    return `${part.name} à changer : ${usage}, durée de vie dépassée.`
  return null
}

const headClass =
  "h-auto bg-muted px-2 py-2 text-xs font-semibold text-muted-foreground"

// The saved values, shown read-only (edited in the dialog "Modifier"); the
// wear parts with their alerts; the hourly cost, depreciation plus wear.
export function PrinterCard({
  printer,
  onEdit,
  onArchive,
  onAddPart,
  onEditPart,
  onReplacePart,
  onDeletePart
}: {
  printer: PrinterView
  onEdit: () => void
  onArchive: () => void
  onAddPart: () => void
  onEditPart: (part: WearPartView) => void
  onReplacePart: (part: WearPartView) => void
  onDeletePart: (part: WearPartView) => void
}) {
  const currency = useCurrency()
  const id = `p${printer.id}`
  const fields: FormFieldData[] = [
    ["buy", "Prix d’achat", formatCents(printer.purchasePriceCents, currency)],
    ["up", "Améliorations", formatCents(printer.upgradesCents, currency)],
    [
      "resale",
      "Valeur de revente",
      formatCents(printer.resaleValueCents, currency)
    ],
    ["life", "Durée de vie", formatMinutes(printer.lifetimeMinutes)],
    ["w", "Puissance moyenne", formatWholeNumber(printer.powerWatts, "W")],
    ["pre", "Préchauffage", formatWholeNumber(printer.preheatMinutes, "min")]
  ].map(([key, label, value]) => ({
    id: `${id}-${key}`,
    label: label ?? "",
    value,
    readOnly: true
  }))
  const alerts = printer.wearParts.flatMap((part) => {
    const alert = alertOf(part)
    return alert ? [{ id: part.id, alert }] : []
  })

  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4 corner-cut">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 font-heading text-lg font-bold break-words">
          {printer.model}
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
      {fields.map((field) => (
        <InlineField key={field.id} field={field} />
      ))}
      {alerts.map(({ id: partId, alert }) => (
        <output
          key={partId}
          className="block rounded-lg border border-status-declined px-2.5 py-2 text-[13px] font-semibold text-status-declined"
        >
          {alert}
        </output>
      ))}
      {printer.wearParts.length > 0 && (
        <div className="overflow-x-auto">
          <Table className="text-[13px] tabular-nums">
            <TableHeader>
              <TableRow className="border-0 hover:bg-transparent">
                <TableHead className={headClass}>Pièce d’usure</TableHead>
                <TableHead
                  className={cn(headClass, "hidden text-right md:table-cell")}
                >
                  Prix
                </TableHead>
                <TableHead className={cn(headClass, "text-right")}>
                  Usage
                </TableHead>
                <TableHead className={cn(headClass, "text-right")}>
                  <span className="hidden md:inline">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {printer.wearParts.map((part) => (
                <TableRow
                  key={part.id}
                  className="border-t border-b-0 hover:bg-transparent"
                >
                  <TableCell className="px-2 py-2 break-words whitespace-normal">
                    {part.name}
                  </TableCell>
                  <TableCell className="hidden px-2 py-2 text-right whitespace-nowrap md:table-cell">
                    {formatCents(part.priceCents, currency)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "px-2 py-2 text-right whitespace-nowrap",
                      part.status !== "ok" &&
                        "font-semibold text-status-declined"
                    )}
                  >
                    {formatUsage(part.usedMinutes, part.shownLifetimeMinutes)}
                  </TableCell>
                  <TableCell className="px-2 py-2 text-right whitespace-nowrap">
                    <Button
                      variant="ghost"
                      className="h-6.5 w-7 p-0"
                      aria-label={`Modifier ${part.name}`}
                      title="Modifier"
                      onClick={() => onEditPart(part)}
                    >
                      <Pencil className="size-3.75" aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-6.5 w-7 p-0"
                      aria-label={`Noter le remplacement de ${part.name}`}
                      title="Noter un remplacement"
                      onClick={() => onReplacePart(part)}
                    >
                      <RefreshCw className="size-3.75" aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-6.5 w-7 p-0 text-destructive hover:text-destructive"
                      aria-label={`Supprimer ${part.name}`}
                      title="Supprimer"
                      onClick={() => onDeletePart(part)}
                    >
                      <Trash2 className="size-3.75" aria-hidden />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Button
        variant="outline"
        className="h-9 self-start bg-card px-3.5 font-semibold"
        onClick={onAddPart}
      >
        Ajouter une pièce d’usure
      </Button>
      <p className="rounded-lg px-3 py-2.5 text-sm pei-plate">
        <b className="whitespace-nowrap tabular-nums">
          {perHour(printer.hourlyCostCents, currency)}
        </b>{" "}
        : amortissement {perHour(printer.hourlyDepreciationCents, currency)} +
        usure {perHour(printer.hourlyWearCents, currency)}
      </p>
    </article>
  )
}
