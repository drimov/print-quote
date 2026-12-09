import { Link } from "@tanstack/react-router"
import { cn } from "cn"
import { Layers } from "lucide-react"
import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { labels } from "@/lib/labels"
import {
  EmailDialog,
  PdfDialog,
  PrintDialog
} from "@/routes/quotes/-components/quote-detail-dialogs"
import type {
  QuoteDetail,
  QuoteStatus
} from "@/routes/quotes/-components/quote-detail.fixtures"
import { FieldInput, QuoteField } from "@/routes/quotes/-components/quote-field"
import { QuoteLinePanel } from "@/routes/quotes/-components/quote-line-panel"

type DialogName = "email" | "pdf" | "print"

type Action = {
  label: string
  variant: "default" | "outline" | "ghost"
  dialog?: DialogName
}

const actionsByStatus: Record<QuoteStatus, Action[]> = {
  draft: [
    { label: "Envoyer au client", variant: "default", dialog: "email" },
    { label: "Aperçu du PDF", variant: "outline", dialog: "pdf" }
  ],
  sent: [
    { label: "Marquer accepté", variant: "default" },
    { label: "Marquer refusé", variant: "outline" },
    { label: "Modifier", variant: "ghost" },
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

export function QuoteDetailScreen({ quote }: { quote: QuoteDetail }) {
  const [selected, setSelected] = useState(0)
  const [dialog, setDialog] = useState<DialogName | null>(null)
  const line = quote.lines[selected] ?? quote.lines[0]
  const status = labels.status[quote.status]
  const close = () => setDialog(null)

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
          <h1 className="font-heading text-[26px] font-bold tabular-nums">
            {quote.quoteNumber}
          </h1>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
        <p className="text-muted-foreground">
          {quote.clientName}, {quote.subject}. Émis le {quote.issuedOn}, valable
          jusqu’au {quote.validUntil}.
        </p>
      </header>

      {quote.settingsChanged && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-status-draft bg-status-draft/10 px-3 py-2.5">
          <span className="font-semibold">
            Réglages modifiés depuis le calcul de ce brouillon.
          </span>
          <Button variant="outline" size="lg" className="bg-card">
            Recalculer
          </Button>
        </div>
      )}
      {quote.cancelNote && (
        <p className="rounded-lg border border-dashed border-status-cancelled px-3 py-2.5 font-semibold text-muted-foreground">
          {quote.cancelNote}
        </p>
      )}
      {quote.stockWarning && (
        <p className="rounded-lg border border-status-declined bg-status-declined/10 px-3 py-2.5 font-semibold text-status-declined">
          {quote.stockWarning}
        </p>
      )}

      <div className="@container">
        <div className="grid items-start gap-4 @2xl:grid-cols-[minmax(0,1fr)_290px] @4xl:grid-cols-[300px_minmax(0,1fr)_290px]">
          <section className="flex min-w-0 flex-col gap-2.5 @2xl:col-span-full @4xl:col-span-1">
            <h2 className="font-heading text-base font-bold">Pièces</h2>
            {quote.lines.map((piece, index) => (
              <Button
                key={piece.name}
                variant="outline"
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
                className={cn(
                  "h-auto items-start justify-start gap-3 bg-card p-3 text-left font-normal whitespace-normal hover:bg-card",
                  index === selected &&
                    "border-primary shadow-[inset_3px_0_0_var(--primary)] dark:border-primary"
                )}
              >
                <span
                  aria-hidden
                  className="grid size-13 flex-none place-items-center rounded-lg pei-plate"
                >
                  <Layers className="size-7.5" strokeWidth={1.6} />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-bold break-words">
                    {piece.quantity} × {piece.name}
                  </span>
                  <span className="text-[13px] text-muted-foreground">
                    {piece.origin}
                  </span>
                  <span className="text-[13px] text-muted-foreground tabular-nums">
                    Marge réelle {piece.realMargin}
                  </span>
                  <span className="text-[13px] text-muted-foreground tabular-nums">
                    {piece.spool}, {piece.grams}
                  </span>
                  <span className="text-[13px] text-muted-foreground tabular-nums">
                    {piece.printer}, {piece.plates}
                  </span>
                </span>
              </Button>
            ))}
            <Link
              to="/quotes/new"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "border-dashed bg-card font-semibold"
              })}
            >
              Ajouter une pièce
            </Link>
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3.5">
              <h2 className="font-heading text-[15px] font-bold">
                Ajustements du devis
              </h2>
              <QuoteField id="q-urg" label="Urgence">
                <FieldInput
                  id="q-urg"
                  defaultValue={quote.adjustments.rushSurcharge}
                />
              </QuoteField>
              <QuoteField id="q-rem" label="Remise sur le total">
                <FieldInput
                  id="q-rem"
                  defaultValue={quote.adjustments.discount}
                />
              </QuoteField>
              <QuoteField id="q-dep" label="Acompte demandé">
                <FieldInput
                  id="q-dep"
                  defaultValue={quote.adjustments.deposit}
                />
              </QuoteField>
              <QuoteField id="q-valid" label="Validité">
                <FieldInput
                  id="q-valid"
                  defaultValue={quote.adjustments.validity}
                />
              </QuoteField>
              <QuoteField id="q-delay" label="Délai de réalisation">
                <FieldInput
                  id="q-delay"
                  defaultValue={quote.adjustments.leadTime}
                />
              </QuoteField>
              <QuoteField
                id="q-title"
                label="Objet"
                className="grid-cols-1 gap-1"
              >
                <FieldInput
                  id="q-title"
                  defaultValue={quote.subject}
                  maxLength={80}
                />
              </QuoteField>
            </div>
          </section>

          {line && <QuoteLinePanel key={selected} line={line} />}

          <aside className="order-first flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4 @2xl:order-none">
            <div>
              <p className="text-[13px] text-muted-foreground">Total HT</p>
              <p className="font-heading text-[clamp(28px,8cqi,36px)] leading-tight font-bold whitespace-nowrap tabular-nums">
                {quote.total}
              </p>
            </div>
            <dl className="flex flex-col text-sm">
              {quote.summaryLines.map((figure) => (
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
                {quote.netProfit}
              </span>
              <dl className="mt-1.5 flex flex-col text-[13px]">
                {[
                  ["Coût de revient", quote.costPrice],
                  ["Marge réelle", quote.realMargin],
                  ["Gain horaire", quote.hourlyEarnings],
                  ["Temps passé", quote.timeSpent]
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-2 border-t border-pei-foreground/25 py-0.75"
                  >
                    <dt>{label}</dt>
                    <dd className="font-bold whitespace-nowrap tabular-nums">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            {actionsByStatus[quote.status].map((action) => (
              <Button
                key={action.label}
                variant={action.variant}
                size="lg"
                className={cn(
                  "font-semibold",
                  action.variant === "outline" && "bg-card"
                )}
                onClick={() => action.dialog && setDialog(action.dialog)}
              >
                {action.label}
              </Button>
            ))}
            {quote.prints.length > 0 && (
              <div className="flex flex-col gap-1 text-[13px]">
                <span className="text-muted-foreground">
                  Impressions enregistrées
                </span>
                {quote.prints.map((print) => (
                  <span
                    key={print}
                    className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5"
                  >
                    <span className="min-w-0">{print}</span>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-[13px] text-destructive underline"
                    >
                      Supprimer
                    </Button>
                  </span>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>

      <EmailDialog quote={quote} open={dialog === "email"} onClose={close} />
      <PdfDialog quote={quote} open={dialog === "pdf"} onClose={close} />
      <PrintDialog quote={quote} open={dialog === "print"} onClose={close} />
    </>
  )
}
