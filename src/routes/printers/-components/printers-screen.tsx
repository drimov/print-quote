import { Pencil, RefreshCw, Trash2 } from "lucide-react"
import { useState } from "react"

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
  DialogNote,
  FormDialog,
  FormField,
  InlineField
} from "@/routes/-components/form-dialog"
import {
  EmptyPanel,
  ListPageHeader
} from "@/routes/-components/list-page-header"
import type {
  Printer,
  PrintersData,
  WearPart
} from "@/routes/printers/-components/printers.fixtures"

type OpenDialog = "part" | "replacement" | "printer" | null

export function PrintersScreen({
  printers,
  archived,
  printerForm,
  replacementDate
}: PrintersData) {
  const [dialog, setDialog] = useState<OpenDialog>(null)
  const [part, setPart] = useState<WearPart | null>(null)

  function open(kind: OpenDialog, wearPart: WearPart | null = null) {
    setPart(wearPart)
    setDialog(kind)
  }
  const onOpenChange = (isOpen: boolean) => {
    if (!isOpen) setDialog(null)
  }

  return (
    <>
      <ListPageHeader
        title="Imprimantes"
        archived={archived}
        addLabel="Ajouter une imprimante"
        onAdd={() => open("printer")}
      />
      {printers.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          {printers.map((printer) => (
            <PrinterCard
              key={printer.id}
              printer={printer}
              onAddPart={() => open("part")}
              onEditPart={(wearPart) => open("part", wearPart)}
              onReplacePart={(wearPart) => open("replacement", wearPart)}
            />
          ))}
        </div>
      ) : (
        <EmptyPanel>
          Aucune imprimante. Ajoutez la vôtre : son prix, sa durée de vie et ses
          pièces d’usure donnent le coût machine par heure.
        </EmptyPanel>
      )}
      <FormDialog
        open={dialog === "part"}
        onOpenChange={onOpenChange}
        title={part ? `Modifier : ${part.name}` : "Nouvelle pièce d’usure"}
      >
        <FormField
          field={{
            id: "f-part",
            label: "Pièce",
            value: part?.name,
            placeholder: "Buse acier trempé"
          }}
        />
        <FormField
          field={{
            id: "f-partprice",
            label: "Prix",
            value: part?.price,
            placeholder: "25 €"
          }}
        />
        <FormField
          field={{
            id: "f-partlife",
            label: "Durée de vie",
            value: part?.lifetime,
            placeholder: "2 000 h"
          }}
        />
        <FormField
          field={{
            id: "f-partused",
            label: "Heures déjà faites",
            value: part?.usedHours,
            placeholder: "0 h, pièce neuve"
          }}
        />
        <DialogNote>
          Pour une pièce déjà usée : saisissez les heures qu’elle a déjà faites
          (par exemple 444 h sur 480 h). L’alerte de remplacement part de là.
        </DialogNote>
      </FormDialog>
      <FormDialog
        open={dialog === "replacement"}
        onOpenChange={onOpenChange}
        title={`Remplacement : ${part?.name ?? "pièce"}`}
      >
        <FormField
          field={{ id: "f-rdate", label: "Date", value: replacementDate }}
        />
        <FormField
          field={{ id: "f-rprice", label: "Prix payé", value: part?.price }}
        />
        <DialogNote>
          Le compteur de la pièce repart de 0 h. Sa durée de vie réelle est
          recalculée avec les heures imprimées depuis le remplacement précédent.
        </DialogNote>
      </FormDialog>
      <FormDialog
        open={dialog === "printer"}
        onOpenChange={onOpenChange}
        title="Nouvelle imprimante"
      >
        {printerForm.map((field) => (
          <FormField key={field.id} field={field} />
        ))}
      </FormDialog>
    </>
  )
}

function PrinterCard({
  printer,
  onAddPart,
  onEditPart,
  onReplacePart
}: {
  printer: Printer
  onAddPart: () => void
  onEditPart: (part: WearPart) => void
  onReplacePart: (part: WearPart) => void
}) {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4 corner-cut">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 font-heading text-lg font-bold break-words">
          {printer.name}
        </h2>
        <Button variant="ghost" className="h-9 px-3.5 font-semibold">
          Archiver
        </Button>
      </div>
      {printer.fields.map((field) => (
        <InlineField key={field.id} field={field} />
      ))}
      {printer.alert && (
        <output className="block rounded-lg border border-status-declined px-2.5 py-2 text-[13px] font-semibold text-status-declined">
          {printer.alert}
        </output>
      )}
      <Table className="text-[13px] tabular-nums">
        <TableHeader>
          <TableRow className="border-0 hover:bg-transparent">
            <TableHead className="h-auto bg-muted px-2 py-2 text-xs font-semibold text-muted-foreground">
              Pièce d’usure
            </TableHead>
            <TableHead className="hidden h-auto bg-muted px-2 py-2 text-right text-xs font-semibold text-muted-foreground md:table-cell">
              Prix
            </TableHead>
            <TableHead className="h-auto bg-muted px-2 py-2 text-right text-xs font-semibold text-muted-foreground">
              Usage
            </TableHead>
            <TableHead className="h-auto bg-muted px-2 py-2 text-right text-xs font-semibold text-muted-foreground">
              <span className="hidden md:inline">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {printer.wearParts.map((part) => (
            <TableRow
              key={part.name}
              className="border-t border-b-0 hover:bg-transparent"
            >
              <TableCell className="px-2 py-2 whitespace-normal">
                {part.name}
              </TableCell>
              <TableCell className="hidden px-2 py-2 text-right md:table-cell">
                {part.price}
              </TableCell>
              <TableCell className="px-2 py-2 text-right">
                {part.usage}
              </TableCell>
              <TableCell className="px-2 py-2 text-right">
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
                >
                  <Trash2 className="size-3.75" aria-hidden />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Button
        variant="outline"
        className="h-9 self-start bg-card px-3.5 font-semibold"
        onClick={onAddPart}
      >
        Ajouter une pièce d’usure
      </Button>
      <p className="rounded-lg px-3 py-2.5 text-sm pei-plate">
        <b className="whitespace-nowrap tabular-nums">{printer.hourlyCost}</b> :
        amortissement {printer.hourlyDepreciation} + usure {printer.hourlyWear}
      </p>
    </article>
  )
}
