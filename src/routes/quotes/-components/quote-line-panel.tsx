import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table"
import type {
  ChartColor,
  QuoteLine
} from "@/routes/quotes/-components/quote-detail.fixtures"
import {
  FieldInput,
  OptionSelect,
  QuoteField
} from "@/routes/quotes/-components/quote-field"

const swatch: Record<ChartColor, string> = {
  "chart-1": "bg-chart-1",
  "chart-2": "bg-chart-2",
  "chart-3": "bg-chart-3",
  "chart-4": "bg-chart-4",
  "chart-5": "bg-chart-5"
}

const wideField =
  "grid-cols-1 gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)] sm:gap-2"

// Middle column: the picked piece, its cost breakdown and its labor steps.
export function QuoteLinePanel({ line }: { line: QuoteLine }) {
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
            <FieldInput id="l-qty" defaultValue={line.quantity} />
          </QuoteField>
          <QuoteField
            id="l-margin"
            label="Marge réelle"
            className="grid-cols-[minmax(0,1fr)_80px]"
          >
            <FieldInput id="l-margin" defaultValue={line.realMargin} />
          </QuoteField>
        </div>
        <div className="flex flex-col gap-2">
          <QuoteField id="l-spool" label="Bobine" className={wideField}>
            <OptionSelect
              id="l-spool"
              options={[line.spool]}
              defaultValue={line.spool}
            />
          </QuoteField>
          <QuoteField id="l-printer" label="Imprimante" className={wideField}>
            <OptionSelect
              id="l-printer"
              options={[line.printer]}
              defaultValue={line.printer}
            />
          </QuoteField>
          <QuoteField id="l-other" label="Autres coûts" className={wideField}>
            <span className="flex min-w-0 gap-1.5">
              <FieldInput
                aria-label="Libellé des autres coûts"
                placeholder="Libellé, ex. inserts laiton"
                className="min-w-0 font-normal"
              />
              <FieldInput
                id="l-other"
                defaultValue="0,00 €"
                className="w-22.5 flex-none"
              />
            </span>
          </QuoteField>
        </div>
        <dl className="flex flex-col text-sm">
          <div className="flex justify-between gap-2 border-t border-border py-1.25">
            <dt className="text-muted-foreground">Prix de vente HT</dt>
            <dd className="font-semibold whitespace-nowrap tabular-nums">
              {line.salePrice}
            </dd>
          </div>
          <div className="flex justify-between gap-2 border-t border-border py-1.25">
            <dt className="text-muted-foreground">Prix d’une pièce</dt>
            <dd className="font-semibold whitespace-nowrap tabular-nums">
              {line.unitPrice}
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
              <TableRow key={cost.label} className="hover:bg-transparent">
                <TableCell className="px-3 py-2 whitespace-normal">
                  <span
                    aria-hidden
                    className={`mr-2 inline-block size-2 ${swatch[cost.chart]}`}
                  />
                  {cost.label}
                </TableCell>
                <TableCell className="px-3 py-2 text-right">
                  {cost.amount}
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="font-bold hover:bg-transparent">
              <TableCell className="px-3 py-2">Coût de revient</TableCell>
              <TableCell className="px-3 py-2 text-right">
                {line.costPrice}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <section className="rounded-lg border border-border bg-card">
        <h3 className="bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground">
          Main-d’œuvre, par étape
        </h3>
        {line.laborSteps.map((step) => (
          <div
            key={step.label}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-t border-border px-3 py-2 text-sm"
          >
            <span className="min-w-0">{step.label}</span>
            <span className="text-right font-semibold whitespace-nowrap tabular-nums">
              {step.amount}
            </span>
            <span className="col-span-full flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <FieldInput
                aria-label={`Minutes, ${step.label}`}
                defaultValue={step.minutes}
                className="h-7 w-19"
              />
              à {step.rate}
            </span>
          </div>
        ))}
      </section>

      <p className="text-[13px] text-muted-foreground">
        Usure, échecs, consommables et frais de l’atelier sont comptés pour
        chaque pièce : rien n’est oublié dans le prix.
      </p>
    </div>
  )
}
