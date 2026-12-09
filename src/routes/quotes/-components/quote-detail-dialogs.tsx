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
import {
  formatBusinessDays,
  formatCents,
  formatDay,
  formatPercent
} from "@/lib/format"
import { useCurrency } from "@/routes/-components/currency"
import { FieldInput, QuoteField } from "@/routes/quotes/-components/quote-field"
import type { QuoteView } from "@/services/quotes.service"

type DialogProps = {
  quote: QuoteView
  open: boolean
  onClose: () => void
}

const dialogPanel =
  "flex flex-col gap-2.5 rounded-lg bg-card p-5 ring-border sm:max-w-[520px]"
const dialogTitle = "font-heading text-xl font-bold leading-tight"

// The email of the quote, prefilled; sending it comes with story 25.
export function EmailDialog({ quote, open, onClose }: DialogProps) {
  const stacked = "grid-cols-[60px_minmax(0,1fr)] gap-2"
  const body = `Bonjour,\n\nVous trouverez ci-joint notre devis pour ${quote.subject}. Il est valable jusqu’au ${formatDay(quote.validUntil)}. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,`
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogPanel}>
        <DialogTitle className={dialogTitle}>
          Envoyer le devis {quote.quoteNumber}
        </DialogTitle>
        <QuoteField id="m-to" label="À" className={stacked}>
          <FieldInput
            id="m-to"
            defaultValue={quote.clientEmail}
            className="font-normal"
          />
        </QuoteField>
        <QuoteField id="m-sub" label="Objet" className={stacked}>
          <FieldInput
            id="m-sub"
            defaultValue={`Devis ${quote.quoteNumber} : ${quote.subject}`}
            className="font-normal"
          />
        </QuoteField>
        <Label htmlFor="m-body" className="font-normal text-muted-foreground">
          Message
        </Label>
        <Textarea
          id="m-body"
          defaultValue={body}
          className="field-sizing-fixed h-29 resize-y bg-card leading-normal"
        />
        <Badge variant="outline" className="h-6.5 text-muted-foreground">
          {quote.quoteNumber}.pdf joint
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
// The company header and the real PDF come with story 24.
export function PdfDialog({ quote, open, onClose }: DialogProps) {
  const currency = useCurrency()
  const money = (cents: number) => formatCents(cents, currency)
  const totals = [
    { label: "Total HT", value: money(quote.totalCents) },
    {
      label: `Acompte à la commande (${formatPercent(quote.depositPercent)})`,
      value: money(quote.depositCents)
    },
    { label: "Solde à la livraison", value: money(quote.balanceCents) }
  ]
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100%-2rem)] flex-col gap-2.5 overflow-y-auto rounded-none bg-transparent p-0 ring-0 sm:max-w-[560px]"
      >
        <article className="flex flex-col gap-3 bg-paper p-6.5 text-[12.5px] leading-[1.45] text-paper-foreground">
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
              <b>{quote.clientName}</b>
              <br />
              {quote.clientAddress}
            </p>
          </div>
          <div>
            <DialogTitle className="text-xl font-bold tabular-nums">
              Devis {quote.quoteNumber}
            </DialogTitle>
            <p>
              Émis le {formatDay(quote.issuedOn)}, valable jusqu’au{" "}
              {formatDay(quote.validUntil)}. Objet : {quote.subject}.
            </p>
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
                  key={line.id}
                  className="border-b border-paper-foreground/20 hover:bg-transparent"
                >
                  <TableCell className="px-0 py-1.25 whitespace-normal">
                    {line.name}
                  </TableCell>
                  <TableCell className="py-1.25 text-right">
                    {line.quantity}
                  </TableCell>
                  <TableCell className="py-1.25 text-right">
                    {money(line.unitPriceCents)}
                  </TableCell>
                  <TableCell className="py-1.25 pr-0 text-right">
                    {money(line.salePriceCents)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {totals.map((total) => (
            <p key={total.label} className="text-right tabular-nums">
              {total.label} <b className="whitespace-nowrap">{total.value}</b>
            </p>
          ))}
          <p>
            Délai de réalisation :{" "}
            {formatBusinessDays(quote.leadTimeBusinessDays)}. Conditions de
            paiement : acompte à la commande, solde à la livraison. [Mentions
            légales de votre atelier]
          </p>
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
