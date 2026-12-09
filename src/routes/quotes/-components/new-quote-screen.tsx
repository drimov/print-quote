import { Link } from "@tanstack/react-router"
import { Layers, TriangleAlert } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import {
  formatDuration,
  formatGrams,
  formatHundredths,
  formatLayerHeight,
  formatPercent
} from "@/lib/format"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import { cn } from "@/lib/utils"
import {
  SpoolFormDialog,
  spoolFormFields
} from "@/routes/-components/spool-form-dialog"
import type { Swatch } from "@/routes/-components/spool-form-dialog"
import type {
  NewQuoteData,
  NewQuoteForm
} from "@/routes/quotes/-components/new-quote.fixtures"
import type { Result } from "@/services/result"
import type {
  PrinterChoice,
  SlicedFileView,
  SpoolChoice,
  SpoolMatch
} from "@/services/sliced-file.service"
import { gcodeField, isGcodeTooLarge } from "@/services/sliced-file.validator"
import type { SpoolInput } from "@/services/spool.service"

export type ImportGcode = (
  form: FormData
) => Promise<Result<SlicedFileView, keyof typeof labels.errors>>

// Creates the spool the sliced file asks for: the file's spool, found again.
export type CreateSpool = (
  slicedFileId: number,
  spool: SpoolInput
) => Promise<SpoolMatch>

const panel = "rounded-lg border border-border bg-card"
// Label on the left, control on the right (prototype .field).
const field =
  "grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 text-sm md:grid-cols-[minmax(0,1fr)_128px]"
// Label above, control full width (prototype .field-stack).
const stackedField = "grid gap-1 text-sm"
// Label on the left, wider control on the right (client).
const clientField =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)] items-center gap-2 text-sm"
const fieldLabel = "font-normal leading-[1.45] text-muted-foreground"

export function NewQuoteScreen({
  form,
  swatches,
  draftQuoteNumber,
  importGcode,
  createSpool
}: NewQuoteData & { importGcode: ImportGcode; createSpool: CreateSpool }) {
  const [slicedFile, setSlicedFile] = useState<SlicedFileView | null>(null)

  return (
    <>
      <h1 className="text-[30px] leading-[1.45] font-bold">Nouveau devis</h1>
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        {slicedFile ? (
          <>
            <FileSummary
              slicedFile={slicedFile}
              swatches={swatches}
              createSpool={(spool) => createSpool(slicedFile.id, spool)}
              onSpoolMatch={(spool) => setSlicedFile({ ...slicedFile, spool })}
            />
            <QuoteForm
              form={form}
              partName={slicedFile.partName}
              draftQuoteNumber={draftQuoteNumber}
            />
          </>
        ) : (
          <GcodeDropZone importGcode={importGcode} onRead={setSlicedFile} />
        )}
      </div>
    </>
  )
}

// Where the G-code is chosen or dropped. A file over 50 Mo is refused before
// sending; the server checks it again.
function GcodeDropZone({
  importGcode,
  onRead
}: {
  importGcode: ImportGcode
  onRead: (slicedFile: SlicedFileView) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)

  async function read(file: File | undefined) {
    if (!file) return
    if (isGcodeTooLarge(file.size)) {
      toast.error(labels.errors.GcodeTooLarge)
      return
    }
    const form = new FormData()
    form.set(gcodeField, file)
    setReading(true)
    try {
      const result = await importGcode(form)
      if (result.ok) onRead(result.value)
      else toast.error(labels.errors[result.error])
    } catch {
      toast.error(unexpectedError)
    } finally {
      setReading(false)
    }
  }

  return (
    <div
      className="flex flex-col items-center gap-2.5 rounded-lg border-2 border-dashed border-input px-5 py-9 text-center"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        void read(event.dataTransfer.files[0])
      }}
    >
      <p className="font-heading text-lg font-bold">
        Déposez le G-code exporté d’OrcaSlicer
      </p>
      <p className="text-sm text-muted-foreground">
        Un fichier par plateau. Le poids, le temps, le filament et l’imprimante
        sont lus dans le fichier.
      </p>
      <Input
        ref={input}
        type="file"
        accept=".gcode"
        aria-label="Fichier G-code"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          void read(file)
        }}
      />
      <Button
        variant="outline"
        className="h-9 bg-card px-3.5 font-semibold"
        disabled={reading}
        onClick={() => input.current?.click()}
      >
        {reading ? "Lecture du fichier…" : "Choisir un fichier"}
      </Button>
    </div>
  )
}

// "Oui, arborescents (auto)", "Non".
function supportsText({ supportsEnabled, supportType }: SlicedFileView) {
  if (!supportsEnabled) return "Non"
  const types: Partial<Record<string, string>> = labels.supportType
  const type = types[supportType]
  return type ? `Oui, ${type}` : "Oui"
}

function FileSummary({
  slicedFile,
  swatches,
  createSpool,
  onSpoolMatch
}: {
  slicedFile: SlicedFileView
  swatches: Swatch[]
  createSpool: (spool: SpoolInput) => Promise<SpoolMatch>
  onSpoolMatch: (spool: SpoolMatch) => void
}) {
  const match = slicedFile.spool
  // The spool chosen among those of the G-code's material and brand.
  const [chosenId, setChosenId] = useState<number | null>(null)
  const spool =
    match.status === "recognized"
      ? match.spool
      : match.status === "choose"
        ? (match.spools.find((choice) => choice.id === chosenId) ?? null)
        : null
  const values = [
    [
      "Filament",
      `${formatHundredths(spool?.filamentHundredthsGrams ?? slicedFile.filamentHundredthsGrams, "g")} · ${slicedFile.material}`
    ],
    ["Supports", supportsText(slicedFile)],
    ["Temps d’impression", formatDuration(slicedFile.printSeconds)],
    [
      "Bobine",
      <SpoolValue
        key="spool"
        match={match}
        spool={spool}
        onChoose={setChosenId}
      />
    ],
    [
      "Imprimante",
      slicedFile.printer ? (
        slicedFile.printer.model
      ) : (
        <PrinterChoiceSelect key="printer" printers={slicedFile.printers} />
      )
    ],
    ["Pièces sur le plateau", String(slicedFile.copies)],
    [
      "Réglages d’impression",
      `${formatLayerHeight(slicedFile.layerHeightMicrons)} · ${formatPercent(slicedFile.infillPercent)} · ${slicedFile.wallLoops} parois`
    ]
  ] as const

  return (
    <div className={cn(panel, "flex min-w-0 flex-col gap-2.5 p-4")}>
      <div className="flex items-center gap-3">
        {slicedFile.thumbnail ? (
          <img
            src={slicedFile.thumbnail}
            alt={`Miniature de ${slicedFile.fileName}`}
            className="size-16 flex-none rounded-lg object-contain pei-plate"
          />
        ) : (
          <span
            aria-hidden
            className="grid size-16 flex-none place-items-center rounded-lg pei-plate"
          >
            <Layers className="size-8.5" strokeWidth={1.6} />
          </span>
        )}
        <div className="min-w-0">
          <p className="font-bold [overflow-wrap:anywhere]">
            {slicedFile.fileName}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {slicedFile.thumbnail
              ? `${slicedFile.slicer}, miniature lue`
              : slicedFile.slicer}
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
              <TableCell className="px-3 py-2 align-top text-muted-foreground">
                {label}
              </TableCell>
              <TableCell className="px-3 py-2 text-right align-top [overflow-wrap:anywhere] whitespace-normal">
                {value}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {spool?.recalculated ? (
        <p className="text-[13px] text-muted-foreground">
          Poids recalculé depuis le volume, à la densité de la bobine.
        </p>
      ) : null}
      {slicedFile.printer ? null : (
        <p className="text-[13px] text-muted-foreground">
          {slicedFile.printerModel === ""
            ? "Imprimante non indiquée dans le G-code. Choisissez l’imprimante."
            : `Modèle du G-code : ${slicedFile.printerModel}, non reconnu. Choisissez l’imprimante.`}
        </p>
      )}
      {match.status === "recognized" ? (
        slicedFile.printer ? (
          <p className="text-[13px] text-muted-foreground">
            Bobine et imprimante reconnues d’après le G-code (matériau, marque,
            couleur ; modèle).
          </p>
        ) : null
      ) : (
        <SpoolToCreate
          slicedFile={slicedFile}
          unknown={match.status === "unknown"}
          swatches={swatches}
          createSpool={createSpool}
          onSpoolMatch={onSpoolMatch}
        />
      )}
    </div>
  )
}

// The printer to choose when its model is not recognized. The choice belongs to
// the quote line (story 15): it stays on the screen.
function PrinterChoiceSelect({ printers }: { printers: PrinterChoice[] }) {
  const items = printers.map((printer) => ({
    value: String(printer.id),
    label: printer.model
  }))
  return (
    <Select items={items}>
      <SelectTrigger
        aria-label="Imprimante"
        className="ml-auto w-full max-w-56 min-w-0 bg-card"
      >
        <SelectValue placeholder="Choisir" />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// The spool of the sliced file: recognized, to choose among those of the
// G-code's material and brand, or none in stock.
function SpoolValue({
  match,
  spool,
  onChoose
}: {
  match: SpoolMatch
  spool: SpoolChoice | null
  onChoose: (id: number) => void
}) {
  if (match.status === "unknown") {
    return (
      <span className="font-semibold text-status-declined">
        Aucune bobine en stock
      </span>
    )
  }
  if (match.status === "choose") {
    const items = match.spools.map((choice) => ({
      value: String(choice.id),
      label: choice.name
    }))
    return (
      <span className="inline-flex w-full items-center justify-end">
        <Select
          items={items}
          onValueChange={(value) => onChoose(Number(value))}
        >
          <SelectTrigger
            aria-label="Bobine"
            className="w-full max-w-56 min-w-0 bg-card"
          >
            <SelectValue placeholder="Choisir" />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {spool ? <ShortageWarning spool={spool} /> : null}
      </span>
    )
  }
  return (
    <>
      <span className="inline-flex items-start gap-1.5">
        <SpoolDot color={match.spool.color} className="mt-0.75" />
        {match.spool.name}
      </span>
      <ShortageWarning spool={match.spool} />
    </>
  )
}

// The warning of a spool whose stock is short for the quantity, its detail on
// hover or touch.
function ShortageWarning({ spool }: { spool: SpoolChoice }) {
  if (!spool.shortage) return null
  const warning = `Attention : filament insuffisant, ${formatHundredths(spool.shortage.neededHundredthsGrams, "g")} nécessaires pour ${formatGrams(spool.shortage.remainingGrams)} en stock`
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        aria-label={warning}
        className="ml-1.5 inline-flex flex-none cursor-help align-[-3px] text-status-declined"
      >
        <TriangleAlert
          aria-hidden="true"
          className="size-4.25"
          strokeWidth={2.2}
        />
      </PopoverTrigger>
      <PopoverContent>{warning}</PopoverContent>
    </Popover>
  )
}

const spoolNote =
  "Matériau, marque et teinte repris du G-code : les prochains fichiers avec ce profil retrouveront cette bobine."

// No spool of the G-code's color: the spool to create, its form filled with
// the G-code's material, brand and color; only the color name is left to type.
function SpoolToCreate({
  slicedFile,
  unknown,
  swatches,
  createSpool,
  onSpoolMatch
}: {
  slicedFile: SlicedFileView
  // No spool of this material and brand at all.
  unknown: boolean
  swatches: Swatch[]
  createSpool: (spool: SpoolInput) => Promise<SpoolMatch>
  onSpoolMatch: (spool: SpoolMatch) => void
}) {
  // The color input only takes a lower case hex code.
  const tint = slicedFile.colorCode.toLowerCase()
  const [open, setOpen] = useState(false)
  const [color, setColor] = useState(tint)
  const fields = spoolFormFields.map((field) =>
    field.id === "f-mat"
      ? { ...field, value: slicedFile.material }
      : field.id === "f-brand"
        ? { ...field, value: slicedFile.brand }
        : field
  )

  return (
    <>
      <output
        className={cn(
          "flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border px-3 py-2.5 text-sm",
          unknown ? "border-status-declined" : "border-border"
        )}
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <SpoolDot color={tint} />
          <span>
            Le G-code demande{" "}
            <b>
              {slicedFile.material} {slicedFile.brand}
            </b>
            , couleur {slicedFile.colorCode} :{" "}
            {unknown
              ? "aucune bobine ne correspond."
              : "aucune bobine de cette couleur. Choisissez la bobine ou créez-la."}
          </span>
        </span>
        <Button
          variant="outline"
          className="h-9 bg-card px-3.5 font-semibold"
          onClick={() => {
            setColor(tint)
            setOpen(true)
          }}
        >
          Créer la bobine
        </Button>
      </output>
      <SpoolFormDialog
        open={open}
        onOpenChange={setOpen}
        title="Nouvelle bobine"
        fields={fields}
        swatches={swatches}
        color={color}
        onColorChange={setColor}
        note={spoolNote}
        onSave={async (spool) => onSpoolMatch(await createSpool(spool))}
      />
    </>
  )
}

// The spool's tint, as a small round dot.
function SpoolDot({ color, className }: { color: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 14 14"
      className={cn("size-3.5 flex-none", className)}
      aria-hidden
    >
      <circle cx="7" cy="7" r="7" fill={color} />
    </svg>
  )
}

// The quote form, on fixtures until story 15, except the designation: the part
// name read in the G-code.
function QuoteForm({
  form,
  partName,
  draftQuoteNumber
}: {
  form: NewQuoteForm
  partName: string
  draftQuoteNumber: string
}) {
  const [kind, setKind] = useState<"product" | "oneOffPart">("oneOffPart")
  const kinds = [
    ["product", labels.quoteKind.product],
    ["oneOffPart", labels.quoteKind.oneOffPart]
  ] as const

  return (
    <div className={cn(panel, "flex min-w-0 flex-col gap-2.5 p-4")}>
      <div className={clientField}>
        <Label htmlFor="n-client" className={fieldLabel}>
          Client
        </Label>
        <FixtureSelect
          id="n-client"
          defaultValue={form.client}
          options={form.clients}
        />
      </div>
      <div className={stackedField}>
        <Label htmlFor="n-title" className={fieldLabel}>
          Objet
        </Label>
        <Input id="n-title" defaultValue={form.subject} maxLength={80} />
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
        <div className={stackedField}>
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
          <div className={stackedField}>
            <Label htmlFor="n-name" className={fieldLabel}>
              Désignation
            </Label>
            <Input id="n-name" defaultValue={partName} maxLength={80} />
            <span className="text-xs text-muted-foreground">
              Repris du nom du fichier STL, à corriger au besoin.
            </span>
          </div>
          <div className={field}>
            <Label htmlFor="n-margin" className={fieldLabel}>
              Marge réelle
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
