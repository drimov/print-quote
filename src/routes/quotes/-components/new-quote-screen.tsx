import { Link, useRouter } from "@tanstack/react-router"
import { Layers, TriangleAlert } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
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
  formatPrintSettings,
  parsePercent,
  parseWholeNumber
} from "@/lib/format"
import { labels } from "@/lib/labels"
import { marginMessage, quantityMessage, unexpectedError } from "@/lib/messages"
import { cn } from "@/lib/utils"
import {
  checkedOnSubmit,
  messageOf,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import { ClientFormDialog } from "@/routes/-components/client-form-dialog"
import {
  useGcodeImport,
  type ImportGcode
} from "@/routes/-components/gcode-import"
import {
  SpoolFormDialog,
  spoolFormFields,
  spoolPalette
} from "@/routes/-components/spool-form-dialog"
import type { ActiveClient, NewClient } from "@/services/clients.service"
import type { ProductRow } from "@/services/products.service"
import type {
  NewProductQuoteFields,
  NewProductQuoteLineFields,
  NewQuoteFields,
  NewQuoteLineFields
} from "@/services/quotes.validator"
import {
  checkNewProductQuote,
  checkNewProductQuoteLine,
  checkNewQuote,
  checkNewQuoteLine,
  isQuoteQuantity
} from "@/services/quotes.validator"
import type { Result } from "@/services/result"
import type {
  PrinterChoice,
  SlicedFileView,
  SpoolChoice,
  SpoolMatch
} from "@/services/sliced-file.service"
import type { SpoolInput } from "@/services/spool.service"

// Creates the spool the sliced file asks for: the file's spool, found again,
// its stock checked for the quantity.
export type CreateSpool = (
  slicedFileId: number,
  spool: SpoolInput,
  quantity: number
) => Promise<SpoolMatch>

// The spool of the sliced file, its stock checked for the quantity (findSpoolFn).
export type FindSpool = (
  slicedFileId: number,
  quantity: number
) => Promise<SpoolMatch>

// Creates the quote (createQuoteFn); gives back its number, or the tag of the
// missing rate that stops the calculation.
export type CreateQuote = (
  input: NewQuoteFields
) => Promise<Result<string, keyof typeof labels.errors>>

// Creates the quote of a product of the catalog (createProductQuoteFn); gives
// back its number, or the tag of the missing rate that stops the calculation.
export type CreateProductQuote = (
  input: NewProductQuoteFields
) => Promise<Result<string, keyof typeof labels.errors>>

// The G-code of a product of the catalog, its spool and printer recognized
// (productSlicedFileFn).
export type ProductSlicedFile = (productId: number) => Promise<SlicedFileView>

// Adds a one-off part to the draft of this number (addQuoteLineFn); gives back
// the line's id, or the tag of the error that stops it.
export type AddQuoteLine = (
  number: string,
  input: NewQuoteLineFields
) => Promise<Result<number, keyof typeof labels.errors>>

// Adds a product of the catalog to the draft of this number
// (addProductQuoteLineFn).
export type AddProductQuoteLine = (
  number: string,
  input: NewProductQuoteLineFields
) => Promise<Result<number, keyof typeof labels.errors>>

// The draft a piece is added to (story 19): its client and subject are the
// quote's, not asked again.
export type AddTo = {
  quoteNumber: string
  clientName: string
  subject: string
  addQuoteLine: AddQuoteLine
  addProductQuoteLine: AddProductQuoteLine
}

// Adds a client (addClientFn); gives back its id.
export type AddClient = (input: NewClient) => Promise<number>

// What the piece of the new quote is.
type PieceKind = "product" | "oneOff"

const pieceKinds: readonly [PieceKind, string][] = [
  ["product", "Un produit du catalogue"],
  ["oneOff", "Une pièce ponctuelle"]
]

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
  addTo,
  clients,
  products,
  importGcode,
  productSlicedFile,
  createSpool,
  findSpool,
  createQuote,
  createProductQuote,
  addClient
}: {
  // The draft a piece is added to; none for a new quote.
  addTo?: AddTo
  clients: ActiveClient[]
  // The products of the catalog: never an archived one.
  products: ProductRow[]
  importGcode: ImportGcode
  productSlicedFile: ProductSlicedFile
  createSpool: CreateSpool
  findSpool: FindSpool
  createQuote: CreateQuote
  createProductQuote: CreateProductQuote
  addClient: AddClient
}) {
  const [kind, setKind] = useState<PieceKind>("oneOff")
  const [productId, setProductId] = useState<number | null>(null)
  const [slicedFile, setSlicedFile] = useState<SlicedFileView | null>(null)
  // The spool chosen among those of the G-code's material and brand, and the
  // printer chosen when its model is not recognized.
  const [chosenSpoolId, setChosenSpoolId] = useState<number | null>(null)
  const [chosenPrinterId, setChosenPrinterId] = useState<number | null>(null)
  const match = slicedFile?.spool
  const spoolId =
    match?.status === "recognized"
      ? match.spool.id
      : match?.status === "choose"
        ? chosenSpoolId
        : null
  const printerId = slicedFile?.printer?.id ?? chosenPrinterId
  // The quantity of the form, once valid: the spool's stock is checked for it.
  const [quantity, setQuantity] = useState(1)
  // Only the answer to the latest check is shown.
  const lastCheck = useRef(0)
  const showSpool = (spool: SpoolMatch) =>
    setSlicedFile((file) => file && { ...file, spool })

  async function checkStock(slicedFileId: number, typed: number) {
    setQuantity(typed)
    const check = ++lastCheck.current
    try {
      const spool = await findSpool(slicedFileId, typed)
      if (check === lastCheck.current) showSpool(spool)
    } catch {
      toast.error(unexpectedError)
    }
  }

  // Another sliced file: its spool and printer are chosen again.
  function showFile(file: SlicedFileView | null) {
    setSlicedFile(file)
    setChosenSpoolId(null)
    setChosenPrinterId(null)
  }

  // Another kind of piece starts from an empty form, of 1 piece.
  function chooseKind(next: PieceKind) {
    if (next === kind) return
    setKind(next)
    setProductId(null)
    showFile(null)
    setQuantity(1)
  }

  // The product's G-code, its spool's stock checked for the quantity typed.
  async function chooseProduct(id: number) {
    setProductId(id)
    showFile(null)
    try {
      const file = await productSlicedFile(id)
      showFile(file)
      if (quantity !== 1) await checkStock(file.id, quantity)
    } catch {
      toast.error(unexpectedError)
    }
  }

  return (
    <>
      {addTo ? (
        <header className="flex flex-col gap-1">
          <h1 className="text-[30px] leading-[1.45] font-bold">
            Ajouter une pièce
          </h1>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="min-w-0 break-words text-muted-foreground">
              Au devis {addTo.quoteNumber} : {addTo.clientName}, {addTo.subject}
              .
            </p>
            <Link
              to="/quotes/$number"
              params={{ number: addTo.quoteNumber }}
              className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Retour au devis
            </Link>
          </div>
        </header>
      ) : (
        <h1 className="text-[30px] leading-[1.45] font-bold">Nouveau devis</h1>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="text-sm text-muted-foreground">Cette pièce est</span>
        <div className="flex flex-wrap gap-1.5">
          {pieceKinds.map(([value, label]) => (
            <Button
              key={value}
              variant={kind === value ? "default" : "outline"}
              aria-pressed={kind === value}
              className={cn(
                "h-9 px-3.5 font-semibold",
                kind === value ? null : "bg-card"
              )}
              onClick={() => chooseKind(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        {slicedFile ? (
          <FileSummary
            slicedFile={slicedFile}
            chosenSpoolId={chosenSpoolId}
            onChooseSpool={setChosenSpoolId}
            onChoosePrinter={setChosenPrinterId}
            createSpool={(spool) => createSpool(slicedFile.id, spool, quantity)}
            onSpoolMatch={showSpool}
          />
        ) : kind === "oneOff" ? (
          <GcodeDropZone importGcode={importGcode} onRead={showFile} />
        ) : (
          <p className={cn(panel, "p-4 text-sm text-muted-foreground")}>
            Choisissez un produit du catalogue : son G-code, ses minutes de
            main-d’œuvre et sa marge réelle sont repris.
          </p>
        )}
        {kind === "product" || slicedFile ? (
          <QuoteForm
            key={kind}
            addTo={addTo}
            clients={clients}
            slicedFileId={slicedFile?.id ?? null}
            partName={kind === "oneOff" ? (slicedFile?.partName ?? "") : ""}
            spoolId={spoolId}
            printerId={printerId}
            createQuote={createQuote}
            addClient={addClient}
            onQuantity={(typed) =>
              slicedFile
                ? void checkStock(slicedFile.id, typed)
                : setQuantity(typed)
            }
            product={
              kind === "product"
                ? {
                    products,
                    productId,
                    onChoose: (id) => void chooseProduct(id),
                    createProductQuote
                  }
                : null
            }
          />
        ) : null}
      </div>
    </>
  )
}

// Where the G-code is chosen or dropped.
function GcodeDropZone({
  importGcode,
  onRead
}: {
  importGcode: ImportGcode
  onRead: (slicedFile: SlicedFileView) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const { reading, read } = useGcodeImport(importGcode, onRead)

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
  chosenSpoolId: chosenId,
  onChooseSpool,
  onChoosePrinter,
  createSpool,
  onSpoolMatch
}: {
  slicedFile: SlicedFileView
  chosenSpoolId: number | null
  onChooseSpool: (id: number) => void
  onChoosePrinter: (id: number) => void
  createSpool: (spool: SpoolInput) => Promise<SpoolMatch>
  onSpoolMatch: (spool: SpoolMatch) => void
}) {
  const match = slicedFile.spool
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
        onChoose={onChooseSpool}
      />
    ],
    [
      "Imprimante",
      slicedFile.printer ? (
        slicedFile.printer.model
      ) : (
        <PrinterChoiceSelect
          key="printer"
          printers={slicedFile.printers}
          onChoose={onChoosePrinter}
        />
      )
    ],
    ["Pièces sur le plateau", String(slicedFile.copies)],
    ["Réglages d’impression", formatPrintSettings(slicedFile)]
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
      {match.status === "recognized" && slicedFile.printer ? (
        <p className="text-[13px] text-muted-foreground">
          Bobine et imprimante reconnues d’après le G-code (matériau, marque,
          couleur ; modèle).
        </p>
      ) : null}
      {match.status === "recognized" ? null : (
        <SpoolToCreate
          slicedFile={slicedFile}
          unknown={match.status === "unknown"}
          createSpool={createSpool}
          onSpoolMatch={onSpoolMatch}
        />
      )}
    </div>
  )
}

// The printer to choose when its model is not recognized: the quote line's.
function PrinterChoiceSelect({
  printers,
  onChoose
}: {
  printers: PrinterChoice[]
  onChoose: (id: number) => void
}) {
  const items = printers.map((printer) => ({
    value: String(printer.id),
    label: printer.model
  }))
  return (
    <Select items={items} onValueChange={(value) => onChoose(Number(value))}>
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
  createSpool,
  onSpoolMatch
}: {
  slicedFile: SlicedFileView
  // No spool of this material and brand at all.
  unknown: boolean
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
        swatches={spoolPalette}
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

type Texts = {
  subject: string
  name: string
  realMarginPercent: string
  quantity: string
}
type Errors = Partial<
  Record<keyof NewQuoteFields | keyof NewProductQuoteFields, string>
>
// The form of a piece: its typed texts and its client.
type Values = Texts & { clientId: number | null }
// Every field that can be refused, for its message.
const errorNames = [
  "clientId",
  "subject",
  "name",
  "realMarginPercent",
  "quantity",
  "productId",
  "slicedFileId",
  "spoolId",
  "printerId"
] as const satisfies (keyof Errors)[]

// Reads the typed texts: a quantity or a margin that is not a whole number is
// refused here; the piece is then checked against the schema shared with the
// server. A client, spool or printer not chosen is sent as 0, which it refuses.
function readForm(
  texts: Texts,
  picked: {
    clientId: number | null
    slicedFileId: number
    spoolId: number | null
    printerId: number | null
  }
) {
  const errors: Errors = {}
  const read = (
    name: keyof NewQuoteFields,
    value: number | undefined,
    message: string
  ) => {
    if (value === undefined) errors[name] = message
    return value ?? 0
  }
  const input = {
    clientId: picked.clientId ?? 0,
    subject: texts.subject.trim(),
    slicedFileId: picked.slicedFileId,
    spoolId: picked.spoolId ?? 0,
    printerId: picked.printerId ?? 0,
    name: texts.name.trim(),
    quantity: read(
      "quantity",
      parseWholeNumber(texts.quantity, "pièces"),
      quantityMessage
    ),
    realMarginPercent: read(
      "realMarginPercent",
      parsePercent(texts.realMarginPercent),
      marginMessage
    )
  }
  return { input, errors }
}

// Reads the form of a product of the catalog: its quantity typed, the rest
// chosen; then checked against the schema shared with the server.
function readProductForm(
  texts: Texts,
  picked: {
    clientId: number | null
    productId: number | null
    spoolId: number | null
    printerId: number | null
  }
) {
  const quantity = parseWholeNumber(texts.quantity, "pièces")
  const errors: Errors = {}
  if (quantity === undefined) errors.quantity = quantityMessage
  const input = {
    clientId: picked.clientId ?? 0,
    subject: texts.subject.trim(),
    productId: picked.productId ?? 0,
    spoolId: picked.spoolId ?? 0,
    printerId: picked.printerId ?? 0,
    quantity: quantity ?? 0
  }
  return { input, errors }
}

// Where the screen goes once the piece is calculated: the quote, opened on
// the line added to it.
type Opened = { number: string; line?: number; done: string }

type Sent = Promise<Result<Opened, keyof typeof labels.errors>>

// The answer of a server function, turned into where it opens.
async function opening<A>(
  sent: Promise<Result<A, keyof typeof labels.errors>>,
  open: (value: A) => Opened
): Sent {
  const result = await sent
  return result.ok ? { ok: true, value: open(result.value) } : result
}

const newClient = "new"

// The quote form of a one-off part: its client (or a new one), its subject and
// designation filled with the part name, its real margin and quantity. Of a
// product of the catalog: its client, its subject filled with the product's
// name, the product and the quantity. The spool and printer are those of the
// sliced file; each valid quantity typed is given to `onQuantity`, for the
// spool's stock.
function QuoteForm({
  addTo,
  clients,
  slicedFileId,
  partName,
  spoolId,
  printerId,
  createQuote,
  addClient,
  product,
  onQuantity
}: {
  // The draft the piece is added to: no client nor subject asked.
  addTo: AddTo | undefined
  clients: ActiveClient[]
  // Null until the product is chosen.
  slicedFileId: number | null
  partName: string
  spoolId: number | null
  printerId: number | null
  createQuote: CreateQuote
  addClient: AddClient
  // The products to choose from, for a product of the catalog; null for a
  // one-off part.
  product: {
    products: ProductRow[]
    productId: number | null
    onChoose: (id: number) => void
    createProductQuote: CreateProductQuote
  } | null
  onQuantity: (quantity: number) => void
}) {
  const router = useRouter()
  const [clientFormOpen, setClientFormOpen] = useState(false)
  // A new key at each opening starts the client form empty.
  const [clientFormKey, setClientFormKey] = useState(0)
  const clientItems = [
    ...clients.map((client) => ({
      value: String(client.id),
      label: client.name
    })),
    { value: newClient, label: "Nouveau client…" }
  ]

  const productItems = (product?.products ?? []).map((each) => ({
    value: String(each.id),
    label: each.name
  }))
  const productName = (id: number | null) =>
    product?.products.find((each) => each.id === id)?.name ?? ""

  // The subject follows the product chosen until it is typed.
  function chooseProduct(id: number) {
    if (!product) return
    const previous = productName(product.productId)
    if (form.getFieldValue("subject") === previous)
      form.setFieldValue("subject", productName(id))
    product.onChoose(id)
  }

  // The quote opened once a new one is created.
  const newQuote = (number: string): Opened => ({
    number,
    done: "Devis calculé."
  })
  // The draft opened on the piece added to it.
  const addedTo =
    (quote: AddTo) =>
    (line: number): Opened => ({
      number: quote.quoteNumber,
      line,
      done: "Pièce ajoutée."
    })

  // The sending of the checked piece; or the message of each refused field.
  function prepare({ clientId, ...texts }: Values): (() => Sent) | Errors {
    if (product) {
      const { input, errors } = readProductForm(texts, {
        clientId,
        productId: product.productId,
        spoolId,
        printerId
      })
      const valid = Object.keys(errors).length === 0
      if (addTo) {
        const result = checkNewProductQuoteLine(input)
        if (result.ok && valid)
          return () =>
            opening(
              addTo.addProductQuoteLine(addTo.quoteNumber, result.value),
              addedTo(addTo)
            )
        return { ...(result.ok ? {} : result.errors), ...errors }
      }
      const result = checkNewProductQuote(input)
      if (result.ok && valid)
        return () => opening(product.createProductQuote(result.value), newQuote)
      return { ...(result.ok ? {} : result.errors), ...errors }
    }
    const { input, errors } = readForm(texts, {
      clientId,
      slicedFileId: slicedFileId ?? 0,
      spoolId,
      printerId
    })
    const valid = Object.keys(errors).length === 0
    if (addTo) {
      const result = checkNewQuoteLine(input)
      if (result.ok && valid)
        return () =>
          opening(
            addTo.addQuoteLine(addTo.quoteNumber, result.value),
            addedTo(addTo)
          )
      return { ...(result.ok ? {} : result.errors), ...errors }
    }
    const result = checkNewQuote(input)
    if (result.ok && valid)
      return () => opening(createQuote(result.value), newQuote)
    return { ...(result.ok ? {} : result.errors), ...errors }
  }

  // The prepared sending, or the message of each refused field.
  const checked = (values: Values) => {
    const send = prepare(values)
    return typeof send === "function"
      ? { ok: true as const, value: send }
      : { ok: false as const, errors: send }
  }

  const defaultValues: Values = {
    clientId: null,
    subject: partName,
    name: partName,
    realMarginPercent: "",
    quantity: "1"
  }
  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit(checked),
    onSubmit: async ({ value }) => {
      const send = prepare(value)
      if (typeof send !== "function") return
      try {
        const sent = await send()
        if (!sent.ok) {
          toast.error(labels.errors[sent.error])
          return
        }
        const { number, line, done } = sent.value
        toast.success(done)
        await router.navigate({
          to: "/quotes/$number",
          params: { number },
          search: line === undefined ? {} : { line }
        })
      } catch {
        toast.error(unexpectedError)
      }
    }
  })

  // A valid quantity checks the spool's stock again; another one waits for
  // the next.
  function typedQuantity(text: string) {
    const quantity = parseWholeNumber(text, "pièces")
    if (quantity !== undefined && isQuoteQuantity(quantity))
      onQuantity(quantity)
  }

  // The panel, with the values, the messages and the saving of the form.
  const panelOf = (values: Values, fieldMeta: object, saving: boolean) => {
    const errors = Object.fromEntries(
      errorNames.map((name) => [name, messageOf(fieldMeta, name)])
    ) as Errors
    const textField = (
      id: string,
      name: keyof Texts,
      label: string,
      className: string,
      options: {
        maxLength?: number
        placeholder?: string
        numeric?: boolean
      } = {}
    ) => (
      <div className={className}>
        <Label htmlFor={id} className={fieldLabel}>
          {label}
        </Label>
        <Input
          id={id}
          value={values[name]}
          maxLength={options.maxLength}
          placeholder={options.placeholder}
          className={options.numeric ? "tabular-nums" : undefined}
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={errors[name] ? `${id}-error` : undefined}
          onChange={(event) => {
            form.setFieldValue(name, event.target.value)
            if (name === "quantity") typedQuantity(event.target.value)
          }}
        />
        <FieldError
          id={`${id}-error`}
          error={errors[name]}
          className="col-span-full"
        />
      </div>
    )
    // The choices made in the sliced file's summary.
    // The spool and printer wait for the product to be chosen.
    const choiceErrors = errors.productId
      ? []
      : [errors.spoolId, errors.printerId, errors.slicedFileId]

    return (
      <div className={cn(panel, "flex min-w-0 flex-col gap-2.5 p-4")}>
        {addTo ? null : (
          <>
            <div className={clientField}>
              <Label htmlFor="n-client" className={fieldLabel}>
                Client
              </Label>
              <Select
                items={clientItems}
                value={
                  values.clientId === null ? null : String(values.clientId)
                }
                onValueChange={(value) => {
                  if (value === newClient) {
                    setClientFormKey((key) => key + 1)
                    setClientFormOpen(true)
                  } else form.setFieldValue("clientId", Number(value))
                }}
              >
                <SelectTrigger
                  id="n-client"
                  className="w-full min-w-0"
                  aria-invalid={errors.clientId ? true : undefined}
                >
                  <SelectValue placeholder="Choisir" />
                </SelectTrigger>
                <SelectContent>
                  {clientItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError
                id="n-client-error"
                error={errors.clientId}
                className="col-start-2"
              />
            </div>
          </>
        )}
        {/* The product first: the subject takes its name. */}
        {product && (
          <div className={stackedField}>
            <Label htmlFor="n-prod" className={fieldLabel}>
              Produit
            </Label>
            <Select
              items={productItems}
              value={
                product.productId === null ? null : String(product.productId)
              }
              onValueChange={(value) => chooseProduct(Number(value))}
            >
              <SelectTrigger
                id="n-prod"
                className="w-full min-w-0"
                aria-invalid={errors.productId ? true : undefined}
              >
                <SelectValue placeholder="Choisir" />
              </SelectTrigger>
              <SelectContent>
                {productItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError id="n-prod-error" error={errors.productId} />
          </div>
        )}
        {addTo
          ? null
          : textField("n-title", "subject", "Objet", stackedField, {
              maxLength: 80
            })}
        {product ? null : (
          <>
            <div className={stackedField}>
              <Label htmlFor="n-name" className={fieldLabel}>
                Désignation
              </Label>
              <Input
                id="n-name"
                value={values.name}
                maxLength={80}
                aria-invalid={errors.name ? true : undefined}
                onChange={(event) =>
                  form.setFieldValue("name", event.target.value)
                }
              />
              <span className="text-xs text-muted-foreground">
                Repris du nom du fichier STL, à corriger au besoin.
              </span>
              <FieldError id="n-name-error" error={errors.name} />
            </div>
            {textField("n-margin", "realMarginPercent", "Marge réelle", field, {
              placeholder: "55 %",
              numeric: true
            })}
          </>
        )}
        {textField("n-qty", "quantity", "Quantité", field, { numeric: true })}
        {choiceErrors.map((error) =>
          error ? (
            <p key={error} className="text-[13px] text-destructive">
              {error}
            </p>
          ) : null
        )}
        <Button
          className="h-9 w-full px-3.5 font-semibold"
          disabled={saving}
          onClick={() => void saveForm(form)}
        >
          {addTo
            ? saving
              ? "Ajout de la pièce…"
              : "Ajouter la pièce"
            : saving
              ? "Calcul du devis…"
              : "Calculer le devis"}
        </Button>
        <ClientFormDialog
          key={clientFormKey}
          open={clientFormOpen}
          onOpenChange={setClientFormOpen}
          title="Nouveau client"
          save={async (input) =>
            form.setFieldValue("clientId", await addClient(input))
          }
          done="Client ajouté."
        />
      </div>
    )
  }

  return (
    <form.Subscribe
      selector={(state) => ({
        values: state.values,
        fieldMeta: state.fieldMeta,
        saving: state.isSubmitting
      })}
    >
      {({ values, fieldMeta, saving }) => panelOf(values, fieldMeta, saving)}
    </form.Subscribe>
  )
}

// The message of a refused field, under it.
function FieldError({
  id,
  error,
  className
}: {
  id: string
  error: string | undefined
  className?: string
}) {
  if (!error) return null
  return (
    <p id={id} className={cn("text-[13px] text-destructive", className)}>
      {error}
    </p>
  )
}
