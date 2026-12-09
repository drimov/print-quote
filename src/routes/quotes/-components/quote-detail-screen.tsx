import { Link } from "@tanstack/react-router"
import { cn } from "cn"
import { Layers, TriangleAlert } from "lucide-react"
import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@/components/ui/popover"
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
import {
  FieldInput,
  OptionSelect,
  QuoteField
} from "@/routes/quotes/-components/quote-field"
import { QuoteLinePanel } from "@/routes/quotes/-components/quote-line-panel"

// Label above its control, across the whole width.
const stacked = "grid-cols-1 gap-1"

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
  const primaryAction = actionsByStatus[quote.status][0]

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
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3.5">
              <QuoteField id="q-client" label="Client" className={stacked}>
                <OptionSelect
                  id="q-client"
                  options={[quote.clientName]}
                  defaultValue={quote.clientName}
                />
              </QuoteField>
              <QuoteField id="q-title" label="Objet" className={stacked}>
                <FieldInput
                  id="q-title"
                  defaultValue={quote.subject}
                  maxLength={80}
                />
              </QuoteField>
            </div>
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
            </div>
          </section>

          {line && <QuoteLinePanel key={selected} line={line} />}

          <aside className="order-last flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4 lg:sticky lg:top-0 @2xl:order-none">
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
              <ActionButton
                key={action.label}
                action={action}
                onOpen={setDialog}
              />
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

      {primaryAction && (
        <section
          aria-label="Résumé du devis"
          className="sticky bottom-0 z-10 -mx-4 -mb-5 grid items-center gap-3 border-t border-border bg-card px-4 py-2.5 shadow-[0_-6px_18px_rgb(0_0_0/0.12)] sm:-mx-7 sm:-mb-6 sm:grid-cols-2 sm:px-5 lg:hidden"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-around gap-x-2.5 gap-y-1.5 sm:justify-center sm:gap-x-4">
            <div className="flex min-w-0 flex-col">
              <span className="text-xs text-muted-foreground">Total HT</span>
              <span className="font-heading text-[22px] leading-[1.1] font-bold whitespace-nowrap tabular-nums">
                {quote.total}
              </span>
            </div>
            <div className="flex flex-col px-2.5 py-1.5 pei-plate [--cut-size:8px] corner-cut">
              <span className="text-[11px] font-semibold">Bénéfice net</span>
              <span className="font-heading text-[15px] font-bold whitespace-nowrap tabular-nums">
                {quote.netProfit} · {quote.realMargin}
              </span>
            </div>
            {quote.issues && (
              <Popover>
                <PopoverTrigger
                  openOnHover
                  aria-label={quote.issues}
                  className="inline-flex cursor-help text-status-declined"
                >
                  <TriangleAlert
                    aria-hidden
                    className="size-5"
                    strokeWidth={2.2}
                  />
                </PopoverTrigger>
                <PopoverContent>{quote.issues}</PopoverContent>
              </Popover>
            )}
          </div>
          <div className="flex min-w-0 justify-center">
            <ActionButton
              action={primaryAction}
              onOpen={setDialog}
              className="w-full sm:max-w-70"
            />
          </div>
        </section>
      )}

      <EmailDialog quote={quote} open={dialog === "email"} onClose={close} />
      <PdfDialog quote={quote} open={dialog === "pdf"} onClose={close} />
      <PrintDialog quote={quote} open={dialog === "print"} onClose={close} />
    </>
  )
}

// One status action; the summary column and the bottom bar share it.
function ActionButton({
  action,
  onOpen,
  className
}: {
  action: Action
  onOpen: (dialog: DialogName) => void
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
      onClick={() => action.dialog && onOpen(action.dialog)}
    >
      {action.label}
    </Button>
  )
}
