import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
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
import { formatDay } from "@/lib/format"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import {
  checkedOnSubmit,
  firstError,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import {
  FieldError,
  FieldInput,
  QuoteField
} from "@/routes/quotes/-components/quote-field"
import {
  checkQuoteEmail,
  EMAIL_MESSAGE_MAX_LENGTH,
  EMAIL_SUBJECT_MAX_LENGTH,
  type QuoteEmailFields
} from "@/services/quote-email.validator"
import type { QuotePdf } from "@/services/quote-pdf.service"
import type { QuoteView } from "@/services/quotes.service"
import type { Result } from "@/services/result"

type DialogProps = {
  quote: QuoteView
  open: boolean
  onClose: () => void
}

const dialogPanel =
  "flex flex-col gap-2.5 rounded-lg bg-card p-5 ring-border sm:max-w-[520px]"
const dialogTitle = "font-heading text-xl font-bold leading-tight"

// Sends the email of a draft (sendQuoteFn): where it went, or the tag of its
// error.
export type SendQuote = (
  number: string,
  email: QuoteEmailFields
) => Promise<Result<{ to: string }, keyof typeof labels.errors>>

// The email of the quote to its client, with its subject and message
// prefilled and editable, and its PDF attached. A failed email keeps the
// dialog open, to try again.
export function EmailDialog({
  quote,
  open,
  onClose,
  sendQuote
}: DialogProps & { sendQuote: SendQuote }) {
  const stacked = "grid-cols-[60px_minmax(0,1fr)] gap-2"
  const router = useRouter()
  const defaultValues: QuoteEmailFields = {
    subject: `Devis ${quote.quoteNumber} : ${quote.subject}`,
    message: `Bonjour,\n\nVous trouverez ci-joint notre devis pour ${quote.subject}. Il est valable jusqu’au ${formatDay(quote.validUntil)}. Pour l’accepter, renvoyez-le daté et signé.\n\nBien à vous,`
  }
  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit(checkQuoteEmail),
    onSubmit: async ({ value }) => {
      const result = checkQuoteEmail(value)
      if (!result.ok) return
      try {
        const sent = await sendQuote(quote.quoteNumber, result.value)
        if (sent.ok) {
          toast.success(`Devis envoyé à ${sent.value.to}.`)
          onClose()
        } else toast.error(labels.errors[sent.error])
        await router.invalidate()
      } catch {
        toast.error(unexpectedError)
      }
    }
  })

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={dialogPanel}>
        <DialogTitle className={dialogTitle}>
          Envoyer le devis {quote.quoteNumber}
        </DialogTitle>
        <QuoteField id="m-to" label="À" className={stacked}>
          <FieldInput
            id="m-to"
            value={quote.clientEmail}
            readOnly
            className="font-normal"
          />
        </QuoteField>
        <form.Field name="subject">
          {(field) => {
            const error = firstError(field.state.meta.errors)
            return (
              <div className="grid gap-1">
                <QuoteField id="m-sub" label="Objet" className={stacked}>
                  <FieldInput
                    id="m-sub"
                    value={field.state.value}
                    maxLength={EMAIL_SUBJECT_MAX_LENGTH}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "m-sub-error" : undefined}
                    className="font-normal"
                  />
                </QuoteField>
                <FieldError id="m-sub" error={error} />
              </div>
            )
          }}
        </form.Field>
        <form.Field name="message">
          {(field) => {
            const error = firstError(field.state.meta.errors)
            return (
              <>
                <Label
                  htmlFor="m-body"
                  className="font-normal text-muted-foreground"
                >
                  Message
                </Label>
                <Textarea
                  id="m-body"
                  value={field.state.value}
                  maxLength={EMAIL_MESSAGE_MAX_LENGTH}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "m-body-error" : undefined}
                  className="field-sizing-fixed h-29 resize-y bg-card leading-normal"
                />
                <FieldError id="m-body" error={error} />
              </>
            )
          }}
        </form.Field>
        <Badge variant="outline" className="h-6.5 text-muted-foreground">
          {quote.quoteNumber}.pdf joint
        </Badge>
        <div className="flex justify-end gap-2">
          <DialogClose render={<Button variant="ghost" size="lg" />}>
            Annuler
          </DialogClose>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(sending) => (
              <Button
                size="lg"
                disabled={sending}
                onClick={() => void saveForm(form)}
              >
                Envoyer
              </Button>
            )}
          </form.Subscribe>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// White company document: what the client receives, prepared by the server
// without any cost, margin or profit.
export function PdfDialog({
  quoteNumber,
  pdf,
  open,
  onClose
}: {
  quoteNumber: string
  pdf: QuotePdf
  open: boolean
  onClose: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100%-2rem)] flex-col gap-2.5 overflow-y-auto rounded-none bg-transparent p-0 ring-0 sm:max-w-[560px]"
      >
        <article className="flex flex-col gap-3 bg-paper p-6.5 text-[12.5px] leading-[1.45] text-paper-foreground">
          <div className="flex flex-wrap justify-between gap-4">
            <div className="min-w-0 break-words">
              {pdf.logo ? (
                <img
                  src={pdf.logo}
                  alt="Logo"
                  className="mb-1.5 block max-h-14 max-w-40 object-contain"
                />
              ) : null}
              <p>
                {pdf.company.name ? (
                  <b className="text-[15px]">{pdf.company.name}</b>
                ) : null}
                {pdf.company.lines.map((line, index) => (
                  <span key={`${index}-${line}`} className="block">
                    {line}
                  </span>
                ))}
              </p>
            </div>
            <p className="min-w-0 text-right break-words">
              <b>{pdf.client.name}</b>
              {pdf.client.lines.map((line, index) => (
                <span key={`${index}-${line}`} className="block">
                  {line}
                </span>
              ))}
            </p>
          </div>
          <div>
            <DialogTitle className="text-xl font-bold tabular-nums">
              {pdf.title}
            </DialogTitle>
            <p>{pdf.intro}</p>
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
              {pdf.lines.map((line) => (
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
                    {line.unitPrice}
                  </TableCell>
                  <TableCell className="py-1.25 pr-0 text-right">
                    {line.total}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pdf.totals.map((total) => (
            <p key={total.label} className="text-right tabular-nums">
              {total.label} <b className="whitespace-nowrap">{total.value}</b>
            </p>
          ))}
          <p className="break-words whitespace-pre-line">
            {pdf.terms.join(" ")}
          </p>
          <div className="h-17.5 w-55 max-w-full self-end border border-paper-foreground p-1.5">
            {pdf.approval}
          </div>
        </article>
        <div className="flex justify-end gap-2">
          <DialogClose render={<Button variant="outline" size="lg" />}>
            Fermer
          </DialogClose>
          <a
            href={`/quotes/${quoteNumber}/pdf`}
            download={pdf.fileName}
            className={buttonVariants({ size: "lg" })}
          >
            Télécharger le PDF
          </a>
        </div>
      </DialogContent>
    </Dialog>
  )
}
