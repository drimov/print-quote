import { Link } from "@tanstack/react-router"
import { Layers } from "lucide-react"
import { useState } from "react"

import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { labels } from "@/lib/labels"
import { cn } from "@/lib/utils"
import type {
  NewQuoteData,
  NewQuoteForm,
  SlicedFile
} from "@/routes/quotes/-components/new-quote.fixtures"

const panel = "rounded-lg border border-border bg-card"
// Label on the left, control on the right (prototype .field).
const field =
  "grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_128px]"
const fieldLabel = "font-normal leading-normal text-muted-foreground"

export function NewQuoteScreen({
  slicedFile,
  form,
  draftQuoteNumber
}: NewQuoteData) {
  const [fileRead, setFileRead] = useState(false)

  return (
    <>
      <h1 className="text-3xl font-bold">Nouveau devis</h1>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
        {fileRead ? (
          <>
            <FileSummary slicedFile={slicedFile} />
            <QuoteForm form={form} draftQuoteNumber={draftQuoteNumber} />
          </>
        ) : (
          <div className="flex flex-col items-center gap-2.5 rounded-lg border-2 border-dashed border-input px-5 py-9 text-center">
            <p className="font-heading text-lg font-bold">
              Déposez le G-code exporté d’OrcaSlicer
            </p>
            <p className="text-sm text-muted-foreground">
              Un fichier par plateau. Le poids, le temps, le filament et
              l’imprimante sont lus dans le fichier.
            </p>
            <Button
              variant="outline"
              className="h-9 bg-card px-3.5 font-semibold"
              onClick={() => setFileRead(true)}
            >
              Choisir un fichier
            </Button>
          </div>
        )}
      </div>
    </>
  )
}

function FileSummary({ slicedFile }: { slicedFile: SlicedFile }) {
  const values = [
    ["Filament", slicedFile.filament],
    ["Temps d’impression", slicedFile.printTime],
    ["Profil de filament", slicedFile.filamentProfile],
    ["Imprimante", slicedFile.printer],
    ["Pièces sur le plateau", slicedFile.copiesPerPlate]
  ] as const

  return (
    <div className={cn(panel, "flex min-w-0 flex-col gap-2.5 p-4")}>
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-16 flex-none place-items-center rounded-lg pei-plate"
        >
          <Layers className="size-8.5" strokeWidth={1.6} />
        </span>
        <div className="min-w-0">
          <p className="font-bold [overflow-wrap:anywhere]">
            {slicedFile.fileName}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {slicedFile.slicer}
          </p>
        </div>
      </div>
      <Table className="tabular-nums">
        <TableBody className="[&_tr:last-child]:border-t">
          {values.map(([label, value]) => (
            <TableRow
              key={label}
              className="border-t border-b-0 hover:bg-transparent"
            >
              <TableCell className="px-3 py-2 whitespace-normal text-muted-foreground">
                {label}
              </TableCell>
              <TableCell className="px-3 py-2 text-right whitespace-normal">
                {value}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-[13px] font-semibold text-success">
        {slicedFile.match}
      </p>
    </div>
  )
}

function QuoteForm({
  form,
  draftQuoteNumber
}: {
  form: NewQuoteForm
  draftQuoteNumber: string
}) {
  const [kind, setKind] = useState<"product" | "oneOffPart">("oneOffPart")
  const kinds = [
    ["product", labels.quoteKind.product],
    ["oneOffPart", labels.quoteKind.oneOffPart]
  ] as const

  return (
    <div className={cn(panel, "flex min-w-0 flex-col gap-2.5 p-4")}>
      <div className="grid gap-1 text-sm">
        <Label htmlFor="n-title" className={fieldLabel}>
          Objet
        </Label>
        <Input id="n-title" defaultValue={form.subject} maxLength={80} />
      </div>
      <div className={field}>
        <Label htmlFor="n-client" className={fieldLabel}>
          Client
        </Label>
        <FixtureSelect
          id="n-client"
          defaultValue={form.client}
          options={form.clients}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm text-muted-foreground">Cette pièce est</span>
        <div className="flex flex-wrap gap-1.5">
          {kinds.map(([value, label]) => (
            <Button
              key={value}
              variant={kind === value ? "default" : "outline"}
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
              className={cn(
                "h-9 px-3.5 font-semibold",
                kind !== value && "bg-card"
              )}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {kind === "product" ? (
        <div className={field}>
          <Label htmlFor="n-prod" className={fieldLabel}>
            Produit
          </Label>
          <FixtureSelect
            id="n-prod"
            defaultValue={form.product}
            options={form.products}
          />
        </div>
      ) : (
        <>
          <div className={field}>
            <Label htmlFor="n-name" className={fieldLabel}>
              Désignation
            </Label>
            <Input
              id="n-name"
              defaultValue={form.oneOffPartName}
              maxLength={80}
            />
          </div>
          <div className={field}>
            <Label htmlFor="n-margin" className={fieldLabel}>
              Marge réelle de la pièce
            </Label>
            <Input
              id="n-margin"
              defaultValue={form.realMargin}
              className="tabular-nums"
            />
          </div>
        </>
      )}
      <div className={field}>
        <Label htmlFor="n-qty" className={fieldLabel}>
          Quantité
        </Label>
        <Input
          id="n-qty"
          defaultValue={form.quantity}
          className="tabular-nums"
        />
      </div>
      <Link
        to="/quotes/$number"
        params={{ number: draftQuoteNumber }}
        className={buttonVariants({
          className: "h-9 w-full px-3.5 font-semibold"
        })}
      >
        Calculer le devis
      </Link>
    </div>
  )
}

function FixtureSelect({
  id,
  defaultValue,
  options
}: {
  id: string
  defaultValue: string
  options: string[]
}) {
  return (
    <Select defaultValue={defaultValue}>
      <SelectTrigger id={id} className="w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
