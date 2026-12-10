import { Link, useRouter } from "@tanstack/react-router"
import { cn } from "cn"
import { Layers, TriangleAlert } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@/components/ui/popover"
import {
  formatCents,
  formatDay,
  formatGrams,
  formatMinutes,
  formatMonth,
  formatPercent,
  formatPlates,
  formatRate,
  formatShortDay
} from "@/lib/format"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import { useCurrency } from "@/routes/-components/currency"
import {
  PrintDialog,
  RecordedPrints,
  type DeletePrint,
  type RecordPrint
} from "@/routes/quotes/-components/print-dialog"
import {
  QuoteAdjustmentsPanel,
  type AdjustQuote
} from "@/routes/quotes/-components/quote-adjustments-panel"
import {
  EmailDialog,
  PdfDialog,
  type SendQuote
} from "@/routes/quotes/-components/quote-detail-dialogs"
import {
  QuoteDetailsPanel,
  type EditQuote
} from "@/routes/quotes/-components/quote-details-panel"
import {
  QuoteLinePanel,
  type EditQuoteLine,
  type SetLineMinutes
} from "@/routes/quotes/-components/quote-line-panel"
import type { QuotePrints } from "@/services/prints.service"
import type { QuotePdf } from "@/services/quote-pdf.service"
import type {
  QuoteChoices,
  QuoteDecision,
  QuoteView,
  StockShortage
} from "@/services/quotes.service"
import type { Result } from "@/services/result"

type DialogName = "email" | "pdf" | "print"

type Action = {
  label: string
  variant: "default" | "outline" | "ghost" | "destructive"
  dialog?: DialogName
  // The answer of the client it marks.
  decision?: QuoteDecision
  // Modifies the sent quote into a new draft.
  revise?: true
  // Deletes the draft.
  remove?: true
  // Marks the draft sent, without any email.
  markSent?: true
}

// Modifies a sent quote (reviseQuoteFn): the number of its draft copy, or the
// tag of its error.
export type ReviseQuote = (
  number: string
) => Promise<Result<string, keyof typeof labels.errors>>

// Deletes a draft (deleteQuoteFn): nothing, or the tag of its error.
export type DeleteQuote = (
  number: string
) => Promise<Result<void, keyof typeof labels.errors>>

// Marks a sent quote accepted or declined (decideQuoteFn): the month of the
// decision ("2026-12"), or the tag of its error.
export type DecideQuote = (
  number: string,
  decision: QuoteDecision
) => Promise<Result<{ month: string }, keyof typeof labels.errors>>

// Marks a draft sent without any email (markQuoteSentFn), when none is
// configured: nothing, or the tag of its error.
export type MarkQuoteSent = (
  number: string
) => Promise<Result<void, keyof typeof labels.errors>>

// Recalculates a draft with the settings of the moment (recalculateQuoteFn):
// nothing, or the tag of its error.
export type RecalculateQuote = (
  number: string
) => Promise<Result<void, keyof typeof labels.errors>>

// The actions of each status.
const actionsByStatus: Record<QuoteView["status"], Action[]> = {
  draft: [
    { label: "Envoyer au client", variant: "default", dialog: "email" },
    { label: "Aperçu du PDF", variant: "outline", dialog: "pdf" },
    { label: "Supprimer le brouillon", variant: "destructive", remove: true }
  ],
  sent: [
    { label: "Marquer accepté", variant: "default", decision: "accepted" },
    { label: "Marquer refusé", variant: "outline", decision: "declined" },
    { label: "Modifier", variant: "ghost", revise: true },
    { label: "Renvoyer par email", variant: "ghost", dialog: "email" }
  ],
  accepted: [
    {
      label: "Enregistrer une impression",
      variant: "default",
      dialog: "print"
    },
    { label: "Aperçu du PDF", variant: "outline", dialog: "pdf" }
  ],
  declined: [{ label: "Aperçu du PDF", variant: "outline", dialog: "pdf" }],
  cancelled: [{ label: "Aperçu du PDF", variant: "outline", dialog: "pdf" }]
}

// Without any email configured (issue #216): the draft is marked sent, its PDF
// sent by the printer himself, and a sent quote offers its PDF again instead
// of an email.
const actionsWithoutEmail: Record<QuoteView["status"], Action[]> = {
  ...actionsByStatus,
  draft: [
    { label: "Marquer envoyé", variant: "default", markSent: true },
    ...actionsByStatus.draft.slice(1)
  ],
  sent: [
    ...actionsByStatus.sent.filter((action) => action.dialog !== "email"),
    { label: "Aperçu du PDF", variant: "ghost", dialog: "pdf" }
  ]
}

// A figure, or a dash when there is none (no total, no time spent).
const orDash = (value: string | null) => value ?? "—"

// "Stock d’ABS Artillery turquoise insuffisant : 666 g nécessaires, 642 g en
// bobine." (prototype), "de" before a consonant.
function shortageText({
  spoolName,
  neededGrams,
  remainingGrams
}: StockShortage) {
  const of = /^[aeiouyàâäéèêëîïôöûüù]/i.test(spoolName) ? "d’" : "de "
  return `Stock ${of}${spoolName} insuffisant : ${formatGrams(neededGrams)} nécessaires, ${formatGrams(remainingGrams)} en bobine.`
}

// The toast of a decision (prototype): "D-20261209-01 accepté : il compte
// dans le chiffre d’affaires de décembre.", "d’" before a vowel (avril, août,
// octobre); "D-20261209-01 refusé."
function decisionText(number: string, decision: QuoteDecision, month: string) {
  if (decision === "declined") return `${number} refusé.`
  const name = formatMonth(month)
  const of = /^[aeiou]/.test(name) ? "d’" : "de "
  return `${number} accepté : il compte dans le chiffre d’affaires ${of}${name}.`
}

export function QuoteDetailScreen({
  quote,
  selectedLineId,
  pdf,
  choices,
  adjustQuote,
  editQuote,
  editQuoteLine,
  setLineMinutes,
  sendQuote,
  markQuoteSent,
  decideQuote,
  reviseQuote,
  deleteQuote,
  prints,
  recordPrint,
  deletePrint,
  recalculateQuote
}: {
  quote: QuoteView
  // The line to open first, the one just added; the first line otherwise.
  selectedLineId?: number
  // What the PDF shows, prepared by the server without any cost.
  pdf: QuotePdf
  choices: QuoteChoices
  adjustQuote: AdjustQuote
  editQuote: EditQuote
  editQuoteLine: EditQuoteLine
  setLineMinutes: SetLineMinutes
  sendQuote: SendQuote
  // Given when no email is configured: « Marquer envoyé » replaces the email.
  markQuoteSent?: MarkQuoteSent
  decideQuote: DecideQuote
  reviseQuote: ReviseQuote
  deleteQuote: DeleteQuote
  recalculateQuote: RecalculateQuote
  // The prints of the quote and what its print dialog offers (story 31).
  prints?: QuotePrints
  recordPrint?: RecordPrint
  // Deletes a print recorded by mistake (story 32).
  deletePrint?: DeletePrint
}) {
  const currency = useCurrency()
  const router = useRouter()
  const money = (cents: number) => formatCents(cents, currency)
  const [selected, setSelected] = useState(selectedLineId)
  // The address leads: when ?line= changes (browser back and forward), the
  // open piece follows it.
  const [followed, setFollowed] = useState(selectedLineId)
  if (followed !== selectedLineId) {
    setFollowed(selectedLineId)
    setSelected(selectedLineId)
  }
  const [dialog, setDialog] = useState<DialogName | null>(null)
  const line =
    quote.lines.find((each) => each.id === selected) ?? quote.lines[0]
  const status = labels.status[quote.status]
  const close = () => setDialog(null)
  // An answer being marked, or the quote being modified or deleted.
  const [running, setRunning] = useState(false)

  async function decide(decision: QuoteDecision) {
    setRunning(true)
    try {
      const decided = await decideQuote(quote.quoteNumber, decision)
      if (decided.ok)
        toast.success(
          decisionText(quote.quoteNumber, decision, decided.value.month)
        )
      else toast.error(labels.errors[decided.error])
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    } finally {
      setRunning(false)
    }
  }

  // « Modifier » on a sent quote: it is cancelled, and its draft copy opens.
  async function revise() {
    setRunning(true)
    try {
      const revised = await reviseQuote(quote.quoteNumber)
      if (revised.ok) {
        toast.success(
          `${quote.quoteNumber} annulé. Brouillon ${revised.value} créé pour le modifier, à renvoyer.`
        )
        // The navigation loads the copy: no second reload behind it.
        await router.navigate({
          to: "/quotes/$number",
          params: { number: revised.value }
        })
      } else {
        toast.error(labels.errors[revised.error])
        await router.invalidate()
      }
    } catch {
      toast.error(unexpectedError)
    } finally {
      setRunning(false)
    }
  }

  // « Supprimer le brouillon »: the draft is deleted, back to the list.
  async function remove() {
    setRunning(true)
    try {
      const deleted = await deleteQuote(quote.quoteNumber)
      if (deleted.ok) {
        toast.success(`${quote.quoteNumber} supprimé.`)
        // The navigation loads the list: no second reload behind it.
        await router.navigate({ to: "/quotes" })
      } else {
        toast.error(labels.errors[deleted.error])
        await router.invalidate()
      }
    } catch {
      toast.error(unexpectedError)
    } finally {
      setRunning(false)
    }
  }

  // « Marquer envoyé », without any email configured.
  async function markSent() {
    if (!markQuoteSent) return
    setRunning(true)
    try {
      const marked = await markQuoteSent(quote.quoteNumber)
      if (marked.ok) toast.success(`${quote.quoteNumber} marqué envoyé.`)
      else toast.error(labels.errors[marked.error])
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    } finally {
      setRunning(false)
    }
  }

  // « Recalculer »: the draft takes the settings of the moment.
  async function recalculate() {
    setRunning(true)
    try {
      const recalculated = await recalculateQuote(quote.quoteNumber)
      if (recalculated.ok)
        toast.success("Brouillon recalculé avec les réglages actuels.")
      else toast.error(labels.errors[recalculated.error])
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    } finally {
      setRunning(false)
    }
  }

  // Opens the dialog of an action, marks the answer of the client, modifies
  // the sent quote, or deletes the draft.
  const runAction = (action: Action) => {
    if (action.dialog) setDialog(action.dialog)
    else if (action.decision) void decide(action.decision)
    else if (action.revise) void revise()
    else if (action.remove) void remove()
    else if (action.markSent) void markSent()
  }
  const actions = (markQuoteSent ? actionsWithoutEmail : actionsByStatus)[
    quote.status
  ]
  const primaryAction = actions[0]
  const stockWarnings = quote.stockShortages.map(shortageText)
  // The bar below `lg` gathers every warning of the quote (prototype).
  const warnings = [
    ...stockWarnings,
    ...(quote.settingsChanged
      ? ["Réglages modifiés depuis le calcul : à recalculer."]
      : [])
  ]
  const realMargin = orDash(
    quote.realMarginPercent === null
      ? null
      : formatPercent(quote.realMarginPercent)
  )
  // Under the total: the subtotal and the adjustments that change it, the
  // minimum price when it applies, then the deposit and the balance.
  const adjusted = quote.rushSurchargePercent > 0 || quote.discountPercent > 0
  const summaryLines = [
    ...(adjusted
      ? [
          {
            label: "Sous-total des pièces",
            value: money(quote.subtotalCents)
          }
        ]
      : []),
    ...(quote.rushSurchargePercent > 0
      ? [
          {
            label: "Urgence",
            value: `+ ${formatPercent(quote.rushSurchargePercent)}, soit ${money(quote.rushSurchargeCents)}`
          }
        ]
      : []),
    ...(quote.discountPercent > 0
      ? [
          {
            label: "Remise",
            value: `− ${formatPercent(quote.discountPercent)}, soit ${money(quote.discountCents)}`
          }
        ]
      : []),
    ...(quote.minimumPriceApplied
      ? [
          {
            label: "Prix minimum appliqué",
            value: money(quote.minimumPriceCents)
          }
        ]
      : []),
    {
      label: `Acompte de ${formatPercent(quote.depositPercent)}`,
      value: money(quote.depositCents)
    },
    { label: "Solde", value: money(quote.balanceCents) }
  ]

  return (
    <>
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/quotes"
            className={buttonVariants({
              variant: "ghost",
              size: "lg",
              className: "px-1.5 font-semibold"
            })}
          >
            Devis
          </Link>
          <span className="text-muted-foreground">/</span>
          <h1 className="font-heading text-[26px] leading-[1.45] font-bold tabular-nums">
            {quote.quoteNumber}
          </h1>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
        <p className="text-muted-foreground">
          {quote.clientName}, {quote.subject}. Émis le{" "}
          {formatShortDay(quote.issuedOn)}, valable jusqu’au{" "}
          {formatDay(quote.validUntil)}.
        </p>
      </header>

      {quote.replacement && (
        <output className="block rounded-lg border border-dashed border-status-cancelled px-3 py-2.5 font-semibold text-muted-foreground">
          Annulé le {formatShortDay(quote.replacement.cancelledOn)} : remplacé
          par{" "}
          <Link
            to="/quotes/$number"
            params={{ number: quote.replacement.quoteNumber }}
            className="text-foreground underline underline-offset-2"
          >
            {quote.replacement.quoteNumber}
          </Link>
          .
        </output>
      )}

      {quote.settingsChanged && (
        <output className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-status-draft bg-status-draft/10 px-3 py-2.5">
          <span className="min-w-0 font-semibold">
            Réglages modifiés depuis le calcul de ce brouillon.
          </span>
          <Button
            variant="outline"
            size="lg"
            className="bg-card font-semibold"
            disabled={running}
            onClick={() => void recalculate()}
          >
            Recalculer
          </Button>
        </output>
      )}

      {stockWarnings.map((warning) => (
        <output
          key={warning}
          className="block rounded-lg border border-status-declined bg-status-declined/10 px-3 py-2.5 font-semibold text-status-declined"
        >
          {warning}
        </output>
      ))}

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_290px] lg:grid-cols-[minmax(220px,300px)_minmax(260px,1fr)_minmax(220px,290px)]">
        <section className="flex min-w-0 flex-col gap-2.5 md:col-span-full lg:col-span-1">
          <QuoteDetailsPanel
            key={`${quote.clientId} ${quote.subject}`}
            quote={quote}
            clients={choices.clients}
            editQuote={editQuote}
          />
          <h2 className="font-heading text-base font-bold">Pièces</h2>
          {quote.lines.map((piece) => (
            <Button
              key={piece.id}
              variant="outline"
              aria-pressed={piece === line}
              onClick={() => setSelected(piece.id)}
              className={cn(
                "h-auto items-start justify-start gap-3 bg-card p-3 text-left text-[15px] leading-[1.45] font-normal whitespace-normal hover:bg-card",
                piece === line &&
                  "border-primary shadow-[inset_3px_0_0_var(--primary)] dark:border-primary"
              )}
            >
              <span
                aria-hidden
                className="grid size-13 flex-none place-items-center rounded-lg pei-plate"
              >
                <Layers className="size-7.5" strokeWidth={1.6} />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5 [overflow-wrap:anywhere]">
                <span className="font-bold break-words">
                  {piece.quantity} × {piece.name}
                </span>
                <span className="text-[13px] text-muted-foreground">
                  {piece.fromProduct
                    ? "Produit du catalogue"
                    : "Pièce ponctuelle"}
                </span>
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  Marge réelle {formatPercent(piece.realMarginPercent)}
                </span>
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  {piece.spoolName},{" "}
                  <span className="whitespace-nowrap">
                    {formatGrams(piece.filamentGrams)}
                  </span>
                </span>
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  {piece.printerModel},{" "}
                  {formatPlates(piece.plates, piece.plateMinutes)}
                </span>
              </span>
            </Button>
          ))}
          {quote.status === "draft" ? (
            <Link
              to="/quotes/new"
              search={{ quote: quote.quoteNumber }}
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "border-dashed border-border bg-card font-semibold"
              })}
            >
              Ajouter une pièce
            </Link>
          ) : null}
          <QuoteAdjustmentsPanel quote={quote} adjustQuote={adjustQuote} />
        </section>

        {line && (
          <QuoteLinePanel
            key={line.id}
            quoteNumber={quote.quoteNumber}
            line={line}
            editable={quote.status === "draft"}
            choices={choices}
            editQuoteLine={editQuoteLine}
            setLineMinutes={setLineMinutes}
          />
        )}

        <aside className="order-last flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4 md:order-none lg:sticky lg:top-0">
          <div>
            <p className="text-[13px] text-muted-foreground">Total HT</p>
            <p className="font-heading text-4xl leading-[1.1] font-bold whitespace-nowrap tabular-nums">
              {money(quote.totalCents)}
            </p>
          </div>
          <dl className="flex flex-col text-sm">
            {summaryLines.map((figure) => (
              <div
                key={figure.label}
                className="flex justify-between gap-2 border-b border-border py-1.5"
              >
                <dt className="text-muted-foreground">{figure.label}</dt>
                <dd className="text-right font-semibold tabular-nums">
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-0.5 px-3.5 py-3 pei-plate corner-cut">
            <span className="text-[13px] font-semibold">Bénéfice net</span>
            <span className="font-heading text-[26px] font-bold whitespace-nowrap tabular-nums">
              {money(quote.netProfitCents)}
            </span>
            <dl className="mt-1.5 mb-3.25 flex flex-col text-[13px]">
              {[
                ["Coût de revient", money(quote.costPriceCents)],
                ["Marge réelle", realMargin],
                [
                  "Gain horaire",
                  orDash(
                    quote.hourlyEarningsCents === null
                      ? null
                      : formatRate(quote.hourlyEarningsCents, currency)
                  )
                ],
                ["Temps passé", formatMinutes(quote.timeSpentMinutes)]
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-2 border-t border-pei-foreground/25 py-0.75"
                >
                  <dt>{label}</dt>
                  <dd className="ms-10 font-bold whitespace-nowrap tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          {actions.map((action) => (
            <ActionButton
              key={action.label}
              action={action}
              onRun={runAction}
              disabled={running}
            />
          ))}
          {prints ? (
            <RecordedPrints
              quoteNumber={quote.quoteNumber}
              prints={prints.prints}
              deletePrint={deletePrint}
            />
          ) : null}
        </aside>
      </div>

      {primaryAction && (
        <section
          aria-label="Résumé du devis"
          className="sticky bottom-0 z-10 -mx-4 -mb-4 grid items-center gap-3 border-t border-border bg-card px-4 py-2.5 shadow-[0_-6px_18px_rgb(0_0_0/0.12)] md:-mx-7 md:-mb-6 md:grid-cols-2 md:px-5 lg:hidden"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-around gap-x-2.5 gap-y-1.5 md:justify-center md:gap-x-4">
            <div className="flex min-w-0 flex-col">
              <span className="text-xs text-muted-foreground">Total HT</span>
              <span className="font-heading text-[22px] leading-[1.1] font-bold whitespace-nowrap tabular-nums">
                {money(quote.totalCents)}
              </span>
            </div>
            <div className="flex flex-col px-2.5 py-1.5 pei-plate [--cut-size:8px] corner-cut">
              <span className="text-[11px] font-semibold">Bénéfice net</span>
              <span className="font-heading text-[15px] font-bold whitespace-nowrap tabular-nums">
                {money(quote.netProfitCents)} · {realMargin}
              </span>
            </div>
            {warnings.length > 0 ? (
              <WarningIcon warning={warnings.join(" ")} />
            ) : null}
          </div>
          <div className="flex min-w-0 justify-center">
            <ActionButton
              action={primaryAction}
              onRun={runAction}
              disabled={running}
              className="w-full md:max-w-70"
            />
          </div>
        </section>
      )}

      <EmailDialog
        // Prefilled again once the subject or the validity changed.
        key={`${quote.subject} ${quote.validUntil}`}
        quote={quote}
        open={dialog === "email"}
        onClose={close}
        sendQuote={sendQuote}
      />
      {dialog === "print" && prints && recordPrint ? (
        <PrintDialog
          quoteNumber={quote.quoteNumber}
          prints={prints}
          onClose={close}
          recordPrint={recordPrint}
        />
      ) : null}
      <PdfDialog
        quoteNumber={quote.quoteNumber}
        pdf={pdf}
        open={dialog === "pdf"}
        onClose={close}
      />
    </>
  )
}

// One status action; the summary column and the bottom bar share it.
function ActionButton({
  action,
  onRun,
  disabled,
  className
}: {
  action: Action
  onRun: (action: Action) => void
  disabled: boolean
  className?: string
}) {
  return (
    <Button
      variant={action.variant}
      size="lg"
      className={cn(
        "font-semibold",
        action.variant === "outline" && "bg-card",
        className
      )}
      disabled={
        disabled &&
        (action.decision !== undefined ||
          action.revise === true ||
          action.remove === true ||
          action.markSent === true)
      }
      onClick={() => onRun(action)}
    >
      {action.label}
    </Button>
  )
}

// The quote's warnings in the summary bar: an icon, the detail on hover or
// touch.
function WarningIcon({ warning }: { warning: string }) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        aria-label={warning}
        className="inline-flex flex-none cursor-help text-status-declined"
      >
        <TriangleAlert
          aria-hidden="true"
          className="size-5"
          strokeWidth={2.2}
        />
      </PopoverTrigger>
      <PopoverContent>{warning}</PopoverContent>
    </Popover>
  )
}
