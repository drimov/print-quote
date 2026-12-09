import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { labels } from "@/lib/labels"
import type { QuoteDetail } from "@/routes/quotes/-components/quote-detail.fixtures"
import {
  FieldInput,
  OptionSelect,
  QuoteField
} from "@/routes/quotes/-components/quote-field"

type DialogProps = {
  quote: QuoteDetail
  open: boolean
  onClose: () => void
}

const dialogPanel =
  "flex flex-col gap-2.5 rounded-lg bg-card p-5 ring-border sm:max-w-[520px]"
const dialogTitle = "font-heading text-xl font-bold leading-tight"

export function EmailDialog({ quote, open, onClose }: DialogProps) {
  const stacked = "grid-cols-1 gap-1 sm:grid-cols-[60px_minmax(0,1fr)] sm:gap-2"
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogPanel}>
        <DialogTitle className={dialogTitle}>
          Envoyer le devis {quote.quoteNumber}
        </DialogTitle>
        <QuoteField id="m-to" label="À" className={stacked}>
          <FieldInput
            id="m-to"
            defaultValue={quote.email.to}
            className="font-normal"
          />
        </QuoteField>
        <QuoteField id="m-sub" label="Objet" className={stacked}>
          <FieldInput
            id="m-sub"
            defaultValue={quote.email.subject}
            className="font-normal"
          />
        </QuoteField>
        <Label htmlFor="m-body" className="font-normal text-muted-foreground">
          Message
        </Label>
        <Textarea
          id="m-body"
          defaultValue={quote.email.body}
          className="field-sizing-fixed h-29 resize-y bg-card leading-normal"
        />
        <Badge variant="outline" className="h-6.5 text-muted-foreground">
          {quote.email.attachment}
        </Badge>
        <div className="flex justify-end gap-2">
          <DialogClose render={<Button variant="ghost" size="lg" />}>
            Annuler
          </DialogClose>
          <Button size="lg" onClick={onClose}>
            Envoyer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// White company document: what the client receives, without costs or margin.
export function PdfDialog({ quote, open, onClose }: DialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100%-2rem)] flex-col gap-2.5 overflow-y-auto rounded-none bg-transparent p-0 ring-0 sm:max-w-[560px]"
      >
        <article className="flex flex-col gap-3 bg-paper p-6.5 text-[12.5px] leading-snug text-paper-foreground">
          <div className="flex flex-wrap justify-between gap-4">
            <p>
              <b className="text-[15px]">[Nom de votre atelier]</b>
              <br />
              [Adresse]
              <br />
              SIRET [000 000 000 00000]
              <br />
              [email], [téléphone]
            </p>
            <p className="text-right">
              <b>{quote.pdf.clientName}</b>
              <br />
              {quote.pdf.clientAddress}
            </p>
          </div>
          <div>
            <DialogTitle className="text-xl font-bold tabular-nums">
              Devis {quote.quoteNumber}
            </DialogTitle>
            <p>{quote.pdf.issued}</p>
          </div>
          <Table className="text-[12.5px] tabular-nums">
            <TableHeader>
              <TableRow className="border-b border-paper-foreground hover:bg-transparent">
                <TableHead className="h-auto px-0 py-1 font-bold text-paper-foreground">
                  Désignation
                </TableHead>
                <TableHead className="h-auto py-1 text-right font-bold text-paper-foreground">
                  Qté
                </TableHead>
                <TableHead className="h-auto py-1 text-right font-bold text-paper-foreground">
                  PU HT
                </TableHead>
                <TableHead className="h-auto py-1 pr-0 text-right font-bold text-paper-foreground">
                  Total HT
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="[&_tr:last-child]:border-b">
              {quote.lines.map((line) => (
                <TableRow
                  key={line.name}
                  className="border-b border-paper-foreground/20 hover:bg-transparent"
                >
                  <TableCell className="px-0 py-1.25 whitespace-normal">
                    {line.name}
                  </TableCell>
                  <TableCell className="py-1.25 text-right">
                    {line.quantity}
                  </TableCell>
                  <TableCell className="py-1.25 text-right">
                    {line.unitPrice}
                  </TableCell>
                  <TableCell className="py-1.25 pr-0 text-right">
                    {line.salePrice}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {quote.pdf.totals.map((total) => (
            <p key={total.label} className="text-right tabular-nums">
              {total.label} <b className="whitespace-nowrap">{total.value}</b>
            </p>
          ))}
          <p>{quote.pdf.terms}</p>
          <div className="h-17.5 w-55 max-w-full self-end border border-paper-foreground p-1.5">
            Bon pour accord, date et signature :
          </div>
        </article>
        <div className="flex justify-end gap-2">
          <DialogClose render={<Button variant="outline" size="lg" />}>
            Fermer
          </DialogClose>
          <Button size="lg" onClick={onClose}>
            Télécharger le PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function PrintDialog({ quote, open, onClose }: DialogProps) {
  const [succeeded, setSucceeded] = useState(true)
  const stacked =
    "grid-cols-1 gap-1 sm:grid-cols-[minmax(0,1fr)_210px] sm:gap-2"
  const pieces = quote.lines.map((line) => line.name)
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={`${dialogPanel} sm:max-w-[460px]`}>
        <DialogTitle className={dialogTitle}>
          Enregistrer une impression
        </DialogTitle>
        <QuoteField id="pr-piece" label="Pièce" className={stacked}>
          <OptionSelect
            id="pr-piece"
            options={pieces}
            defaultValue={pieces[0] ?? ""}
          />
        </QuoteField>
        <QuoteField id="pr-spool" label="Bobine utilisée" className={stacked}>
          <OptionSelect
            id="pr-spool"
            options={quote.printForm.spools}
            defaultValue={quote.printForm.spools[0] ?? ""}
          />
        </QuoteField>
        <QuoteField id="pr-g" label="Filament utilisé" className={stacked}>
          <FieldInput id="pr-g" defaultValue={quote.printForm.filamentUsed} />
        </QuoteField>
        <div className="flex gap-1.5">
          <Button
            size="lg"
            variant={succeeded ? "default" : "outline"}
            aria-pressed={succeeded}
            onClick={() => setSucceeded(true)}
          >
            {labels.printOutcome.succeeded}
          </Button>
          <Button
            size="lg"
            variant={succeeded ? "outline" : "default"}
            aria-pressed={!succeeded}
            onClick={() => setSucceeded(false)}
          >
            {labels.printOutcome.failed}
          </Button>
        </div>
        <div className="flex justify-end gap-2">
          <DialogClose render={<Button variant="ghost" size="lg" />}>
            Annuler
          </DialogClose>
          <Button size="lg" onClick={onClose}>
            Enregistrer et déduire
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
