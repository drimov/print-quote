import { Fragment } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table"
import {
  formatCents,
  formatPercent,
  formatRate,
  formatWholeNumber,
  formatMinutes
} from "@/lib/format"
import { labels } from "@/lib/labels"
import { useCurrency } from "@/routes/-components/currency"
import {
  FieldInput,
  OptionSelect,
  QuoteField
} from "@/routes/quotes/-components/quote-field"
import type { CostItem, QuoteLineView } from "@/services/quotes.service"

// The chart color of each cost item, as on the prototype.
const swatch: Record<CostItem, string> = {
  filament: "bg-chart-1",
  electricity: "bg-chart-3",
  machineWear: "bg-chart-2",
  failures: "bg-chart-3",
  consumables: "bg-chart-4",
  fixedCosts: "bg-chart-4",
  labor: "bg-chart-5",
  otherCosts: "bg-chart-2"
}

// 10 → "10 min", 200 → "3 h 20".
const minutesText = (minutes: number) =>
  minutes < 60 ? formatWholeNumber(minutes, "min") : formatMinutes(minutes)

const wideField =
  "grid-cols-1 gap-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)] md:gap-2"

// Middle column: the picked piece, its cost breakdown and its labor steps.
export function QuoteLinePanel({ line }: { line: QuoteLineView }) {
  const currency = useCurrency()
  const money = (cents: number) => formatCents(cents, currency)
  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      <section className="flex flex-col gap-2.5 border border-border bg-card p-4 corner-cut">
        <h2 className="font-heading text-base font-bold">
          {line.quantity} × {line.name}
        </h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
          <QuoteField
            id="l-qty"
            label="Quantité"
            className="grid-cols-[minmax(0,1fr)_80px]"
          >
            <FieldInput id="l-qty" defaultValue={String(line.quantity)} />
          </QuoteField>
          <QuoteField
            id="l-margin"
            label="Marge réelle"
            className="grid-cols-[minmax(0,1fr)_80px]"
          >
            <FieldInput
              id="l-margin"
              defaultValue={formatPercent(line.realMarginPercent)}
            />
          </QuoteField>
        </div>
        <div className="flex flex-col gap-2">
          <QuoteField id="l-spool" label="Bobine" className={wideField}>
            <OptionSelect
              id="l-spool"
              options={[line.spoolName]}
              defaultValue={line.spoolName}
            />
          </QuoteField>
          <QuoteField id="l-printer" label="Imprimante" className={wideField}>
            <OptionSelect
              id="l-printer"
              options={[line.printerModel]}
              defaultValue={line.printerModel}
            />
          </QuoteField>
          <QuoteField id="l-other" label="Autres coûts" className={wideField}>
            <FieldInput
              id="l-other"
              defaultValue={money(line.otherCostsCents)}
              className="max-w-30 justify-self-end"
            />
          </QuoteField>
        </div>
        <dl className="my-3.75 flex flex-col text-sm">
          <div className="flex justify-between gap-2 border-t border-border py-1.25">
            <dt className="text-muted-foreground">Prix de vente HT</dt>
            <dd className="font-semibold whitespace-nowrap tabular-nums">
              {money(line.salePriceCents)}
            </dd>
          </div>
          <div className="flex justify-between gap-2 border-t border-border py-1.25">
            <dt className="text-muted-foreground">Prix d’une pièce</dt>
            <dd className="font-semibold whitespace-nowrap tabular-nums">
              {money(line.unitPriceCents)}
            </dd>
          </div>
        </dl>
      </section>

      <div className="rounded-lg border border-border bg-card">
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow className="border-0 hover:bg-transparent">
              <TableHead className="h-auto bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground">
                Détail du coût de revient
              </TableHead>
              <TableHead className="h-auto bg-muted px-3 py-2 text-right text-xs font-semibold text-muted-foreground">
                Montant
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="[&_tr:last-child]:border-t">
            {line.costs.map((cost) => (
              <TableRow key={cost.item} className="hover:bg-transparent">
                <TableCell className="px-3 py-2 whitespace-normal">
                  <span
                    aria-hidden
                    className={`mr-2 inline-block size-2 ${swatch[cost.item]}`}
                  />
                  {labels.costItem[cost.item]}
                </TableCell>
                <TableCell className="px-3 py-2 text-right">
                  {money(cost.amountCents)}
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="font-bold hover:bg-transparent">
              <TableCell className="px-3 py-2">Coût de revient</TableCell>
              <TableCell className="px-3 py-2 text-right">
                {money(line.costPriceCents)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <section
        aria-labelledby="labor-title"
        className="rounded-lg border border-border bg-card"
      >
        <h3
          id="labor-title"
          className="bg-muted px-3 py-2 text-xs leading-[normal] font-semibold text-muted-foreground"
        >
          Main-d’œuvre, par étape
        </h3>
        {line.laborEditable ? (
          <LaborMinutesFields line={line} />
        ) : (
          <LaborSteps line={line} />
        )}
      </section>

      <p className="text-[13px] text-muted-foreground">
        Usure, échecs, consommables et frais de l’atelier sont comptés pour
        chaque pièce : rien n’est oublié dans le prix.
      </p>
    </div>
  )
}

// The labor steps shown without being typed: those of a product, or of a
// quote no longer a draft.
function LaborSteps({ line }: { line: QuoteLineView }) {
  const currency = useCurrency()
  const money = (cents: number) => formatCents(cents, currency)
  return (
    <>
      {line.laborGroups.map((group) => {
        // A step without minutes is left out, and a group without steps.
        const steps = group.steps.filter((step) => step.minutes > 0)
        if (steps.length === 0) return null
        return (
          <div key={group.unit}>
            <h4 className="px-3 py-1.5 text-xs font-bold tracking-[0.04em] text-muted-foreground uppercase">
              {labels.laborUnit[group.unit]}
            </h4>
            {steps.map((step) => (
              <div
                key={step.step}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-t border-border px-3 py-2 text-sm"
              >
                <span className="min-w-0">{labels.laborStep[step.step]}</span>
                <span className="text-right font-semibold whitespace-nowrap tabular-nums">
                  {money(step.amountCents)}
                </span>
                <span className="col-span-full text-[13px] text-muted-foreground tabular-nums">
                  {minutesText(step.minutes)} à{" "}
                  {formatRate(step.rateCents, currency)}
                </span>
              </div>
            ))}
          </div>
        )
      })}
      {line.fromProduct ? (
        <p className="px-3 pt-2 pb-3 text-[13px] text-muted-foreground">
          Minutes du produit, à modifier dans Produits.
        </p>
      ) : null}
    </>
  )
}

// Minutes of a one-off piece on a draft: one field per step, its minutes for
// one batch, plate or piece, its amount beside. Saving them comes with story 17.
function LaborMinutesFields({ line }: { line: QuoteLineView }) {
  const currency = useCurrency()
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_84px_72px] items-center gap-x-2.5 gap-y-1.5 px-3 pb-2">
        {line.laborGroups.map((group) => (
          <Fragment key={group.unit}>
            <h4 className="col-span-full pt-1.5 text-xs font-bold tracking-[0.04em] text-muted-foreground uppercase">
              {labels.laborUnit[group.unit]}
            </h4>
            {group.steps.map((step) => (
              <Fragment key={step.step}>
                <Label
                  htmlFor={`q-m-${step.step}`}
                  className="leading-[1.45] font-normal"
                >
                  {labels.laborStep[step.step]}
                </Label>
                <Input
                  id={`q-m-${step.step}`}
                  defaultValue={formatWholeNumber(step.minutesPerUnit, "min")}
                  className="bg-card tabular-nums"
                />
                <span className="text-right text-[13px] whitespace-nowrap text-muted-foreground tabular-nums">
                  {formatCents(step.amountCents, currency)}
                </span>
              </Fragment>
            ))}
          </Fragment>
        ))}
      </div>
      <p className="px-3 pb-3 text-[13px] text-muted-foreground">
        Minutes de cette pièce ponctuelle, par lot, par plateau ou par pièce ;
        le taux vient des Réglages.
      </p>
    </>
  )
}
