import { Fragment } from "react"

import { Button } from "@/components/ui/button"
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
  formatMinutes,
  parseCents,
  parsePercent,
  parseWholeNumber
} from "@/lib/format"
import { labels } from "@/lib/labels"
import { marginMessage, quantityMessage } from "@/lib/messages"
import {
  checkedOnSubmit,
  firstError,
  messageOf,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import { useCurrency } from "@/routes/-components/currency"
import {
  ChoiceSelect,
  FieldError,
  FieldInput,
  QuoteField
} from "@/routes/quotes/-components/quote-field"
import { useSave, type SaveResult } from "@/routes/quotes/-components/use-save"
import type {
  CostItem,
  LaborStep,
  QuoteChoices,
  QuoteLineView
} from "@/services/quotes.service"
import {
  checkLaborMinutes,
  checkQuoteLineChanges,
  type LaborMinutesFields,
  type QuoteLineChangesFields
} from "@/services/quotes.validator"

// Saves the spool, the printer, the other costs, the quantity and the real
// margin of a line (editQuoteLineFn).
export type EditQuoteLine = (
  number: string,
  lineId: number,
  changes: QuoteLineChangesFields
) => SaveResult<{ repriced: boolean }>

// Saves the labor minutes of a line (setLineMinutesFn).
export type SetLineMinutes = (
  number: string,
  lineId: number,
  minutes: LaborMinutesFields
) => SaveResult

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

// The line's form: its typed texts, its chosen spool and printer.
type LineValues = {
  spoolId: number
  printerId: number
  otherCosts: string
  quantity: string
  margin: string
}

// Middle column: the picked piece, its cost breakdown and its labor steps. On
// a draft, its quantity, real margin (a product's stays the product's), spool,
// printer and other costs are saved with their button, its minutes with
// theirs.
export function QuoteLinePanel({
  quoteNumber,
  line,
  editable,
  choices,
  editQuoteLine,
  setLineMinutes
}: {
  quoteNumber: string
  line: QuoteLineView
  editable: boolean
  choices: Pick<QuoteChoices, "spools" | "printers">
  editQuoteLine: EditQuoteLine
  setLineMinutes: SetLineMinutes
}) {
  const currency = useCurrency()
  const money = (cents: number) => formatCents(cents, currency)
  const { saving, save } = useSave()
  const titleId = `line-${line.id}-title`
  const defaultValues: LineValues = {
    spoolId: line.spoolId,
    printerId: line.printerId,
    otherCosts: money(line.otherCostsCents),
    quantity: String(line.quantity),
    margin: formatPercent(line.realMarginPercent)
  }

  // Reads the typed texts, then checks the line against the schema shared
  // with the server and the spools and printers in service.
  function readLine({
    spoolId,
    printerId,
    otherCosts,
    quantity,
    margin
  }: LineValues) {
    const otherCostsCents = parseCents(otherCosts, currency)
    const typedQuantity = parseWholeNumber(quantity, "pièces")
    const realMarginPercent = line.fromProduct
      ? line.realMarginPercent
      : parsePercent(margin)
    const unreadable: Partial<Record<keyof QuoteLineChangesFields, string>> = {}
    if (otherCostsCents === undefined)
      unreadable.otherCostsCents = `Montant invalide, par exemple ${money(1250)}.`
    if (typedQuantity === undefined) unreadable.quantity = quantityMessage
    if (realMarginPercent === undefined)
      unreadable.realMarginPercent = marginMessage
    if (
      otherCostsCents === undefined ||
      typedQuantity === undefined ||
      realMarginPercent === undefined
    )
      return { ok: false as const, errors: unreadable }
    const result = checkQuoteLineChanges({
      spoolId,
      printerId,
      otherCostsCents,
      quantity: typedQuantity,
      realMarginPercent
    })
    if (!result.ok) return result
    // An archived spool or printer is not offered: the line cannot be saved
    // until one in service is chosen.
    const missing: Partial<Record<keyof QuoteLineChangesFields, string>> = {}
    if (!choices.spools.some((each) => each.id === spoolId))
      missing.spoolId = "Choisissez la bobine."
    if (!choices.printers.some((each) => each.id === printerId))
      missing.printerId = "Choisissez l’imprimante."
    if (Object.keys(missing).length > 0)
      return { ok: false as const, errors: missing }
    return result
  }

  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit(readLine),
    onSubmit: async ({ value }) => {
      const result = readLine(value)
      if (!result.ok) return
      await save(
        () => editQuoteLine(quoteNumber, line.id, result.value),
        ({ repriced }) =>
          repriced
            ? "Pièce enregistrée, recalculée avec les réglages actuels."
            : "Pièce enregistrée."
      )
    }
  })

  return (
    <form.Subscribe
      selector={(state) => ({
        values: state.values,
        fieldMeta: state.fieldMeta
      })}
    >
      {({ values, fieldMeta }) => {
        const error = (name: keyof QuoteLineChangesFields) =>
          messageOf(fieldMeta, name)
        const errors = {
          quantity: error("quantity"),
          realMarginPercent: error("realMarginPercent"),
          spoolId: error("spoolId"),
          printerId: error("printerId"),
          otherCostsCents: error("otherCostsCents")
        }
        return (
          <div className="flex min-w-0 flex-col gap-3.5">
            <section
              aria-labelledby={titleId}
              className="flex flex-col gap-2.5 border border-border bg-card p-4 corner-cut"
            >
              <h2 id={titleId} className="font-heading text-base font-bold">
                {line.quantity} × {line.name}
              </h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
                <div className="grid content-start gap-1">
                  <QuoteField
                    id="l-qty"
                    label="Quantité"
                    className="grid-cols-[minmax(0,1fr)_80px]"
                  >
                    <FieldInput
                      id="l-qty"
                      value={values.quantity}
                      maxLength={20}
                      inputMode="numeric"
                      disabled={!editable}
                      onChange={(event) =>
                        form.setFieldValue("quantity", event.target.value)
                      }
                      aria-invalid={errors.quantity ? true : undefined}
                      aria-describedby={
                        errors.quantity ? "l-qty-error" : undefined
                      }
                    />
                  </QuoteField>
                  <FieldError id="l-qty" error={errors.quantity} />
                </div>
                <div className="grid content-start gap-1">
                  <QuoteField
                    id="l-margin"
                    label="Marge réelle"
                    className="grid-cols-[minmax(0,1fr)_80px]"
                  >
                    {/* A product's real margin is the product's: shown, not typed. */}
                    <FieldInput
                      id="l-margin"
                      value={values.margin}
                      maxLength={20}
                      readOnly={line.fromProduct}
                      disabled={!editable}
                      onChange={(event) =>
                        form.setFieldValue("margin", event.target.value)
                      }
                      aria-invalid={errors.realMarginPercent ? true : undefined}
                      aria-describedby={
                        errors.realMarginPercent ? "l-margin-error" : undefined
                      }
                    />
                  </QuoteField>
                  <FieldError id="l-margin" error={errors.realMarginPercent} />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="grid gap-1">
                  <QuoteField id="l-spool" label="Bobine" className={wideField}>
                    <ChoiceSelect
                      id="l-spool"
                      choices={choices.spools.map((spool) => ({
                        id: spool.id,
                        label: spool.name
                      }))}
                      value={values.spoolId}
                      onChange={(id) => form.setFieldValue("spoolId", id)}
                      disabled={!editable}
                      error={errors.spoolId}
                    />
                  </QuoteField>
                  <FieldError id="l-spool" error={errors.spoolId} />
                </div>
                <div className="grid gap-1">
                  <QuoteField
                    id="l-printer"
                    label="Imprimante"
                    className={wideField}
                  >
                    <ChoiceSelect
                      id="l-printer"
                      choices={choices.printers.map((printer) => ({
                        id: printer.id,
                        label: printer.model
                      }))}
                      value={values.printerId}
                      onChange={(id) => form.setFieldValue("printerId", id)}
                      disabled={!editable}
                      error={errors.printerId}
                    />
                  </QuoteField>
                  <FieldError id="l-printer" error={errors.printerId} />
                </div>
                <div className="grid gap-1">
                  <QuoteField
                    id="l-other"
                    label="Autres coûts"
                    className={wideField}
                  >
                    <FieldInput
                      id="l-other"
                      value={values.otherCosts}
                      maxLength={20}
                      disabled={!editable}
                      onChange={(event) =>
                        form.setFieldValue("otherCosts", event.target.value)
                      }
                      aria-invalid={errors.otherCostsCents ? true : undefined}
                      aria-describedby={
                        errors.otherCostsCents ? "l-other-error" : undefined
                      }
                      className="max-w-30 justify-self-end"
                    />
                  </QuoteField>
                  <FieldError id="l-other" error={errors.otherCostsCents} />
                </div>
              </div>
              {editable && (
                <Button
                  variant="outline"
                  className="h-9 self-end bg-card px-3.5 font-semibold"
                  disabled={saving}
                  onClick={() => void saveForm(form)}
                >
                  Enregistrer
                </Button>
              )}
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
                <LaborMinutesFields
                  quoteNumber={quoteNumber}
                  line={line}
                  setLineMinutes={setLineMinutes}
                />
              ) : (
                <LaborSteps line={line} />
              )}
            </section>

            <p className="text-[13px] text-muted-foreground">
              Usure, échecs, consommables et frais de l’atelier sont comptés
              pour chaque pièce : rien n’est oublié dans le prix.
            </p>
          </div>
        )
      }}
    </form.Subscribe>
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

// The column of each labor step's minutes.
const minutesField: Record<LaborStep, keyof LaborMinutesFields> = {
  design: "designMinutes",
  slicer: "slicerMinutes",
  launch: "launchMinutes",
  removal: "removalMinutes",
  finishing: "finishingMinutes",
  quality: "qualityMinutes"
}

const invalidMinutes = "Nombre de minutes invalide, par exemple 10 min."

// Minutes of a one-off piece on a draft: one field per step, its minutes for
// one batch, plate or piece, its amount beside; saved with their own button.
function LaborMinutesFields({
  quoteNumber,
  line,
  setLineMinutes
}: {
  quoteNumber: string
  line: QuoteLineView
  setLineMinutes: SetLineMinutes
}) {
  const currency = useCurrency()
  const steps = line.laborGroups.flatMap((group) => group.steps)
  const { saving, save } = useSave()
  const defaultValues = Object.fromEntries(
    steps.map((step) => [
      step.step,
      formatWholeNumber(step.minutesPerUnit, "min")
    ])
  ) as Record<LaborStep, string>

  // Reads the typed minutes, then checks them against the schema shared with
  // the server: each message on its step.
  function readMinutes(texts: Record<LaborStep, string>) {
    const typed: Partial<Record<keyof LaborMinutesFields, number>> = {}
    const invalid: Partial<Record<LaborStep, string>> = {}
    for (const { step } of steps) {
      const minutes = parseWholeNumber(texts[step], "min")
      if (minutes === undefined) invalid[step] = invalidMinutes
      else typed[minutesField[step]] = minutes
    }
    const result = checkLaborMinutes(typed)
    if (!result.ok)
      for (const { step } of steps)
        invalid[step] ??= result.errors[minutesField[step]]
    if (Object.keys(invalid).length > 0 || !result.ok)
      return { ok: false as const, errors: invalid }
    return result
  }

  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit(readMinutes),
    onSubmit: async ({ value }) => {
      const result = readMinutes(value)
      if (!result.ok) return
      await save(
        () => setLineMinutes(quoteNumber, line.id, result.value),
        "Minutes enregistrées."
      )
    }
  })

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_84px_72px] items-center gap-x-2.5 gap-y-1.5 px-3 pb-2">
        {line.laborGroups.map((group) => (
          <Fragment key={group.unit}>
            <h4 className="col-span-full pt-1.5 text-xs font-bold tracking-[0.04em] text-muted-foreground uppercase">
              {labels.laborUnit[group.unit]}
            </h4>
            {group.steps.map((step) => (
              <form.Field key={step.step} name={step.step}>
                {(field) => {
                  const id = `q-m-${step.step}`
                  const error = firstError(field.state.meta.errors)
                  return (
                    <Fragment>
                      <Label
                        htmlFor={id}
                        className="leading-[1.45] font-normal"
                      >
                        {labels.laborStep[step.step]}
                      </Label>
                      <Input
                        id={id}
                        value={field.state.value}
                        maxLength={20}
                        onChange={(event) =>
                          field.handleChange(event.target.value)
                        }
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${id}-error` : undefined}
                        className="bg-card tabular-nums"
                      />
                      <span className="text-right text-[13px] whitespace-nowrap text-muted-foreground tabular-nums">
                        {formatCents(step.amountCents, currency)}
                      </span>
                      {error && (
                        <p
                          id={`${id}-error`}
                          className="col-span-full text-[13px] text-destructive"
                        >
                          {error}
                        </p>
                      )}
                    </Fragment>
                  )
                }}
              </form.Field>
            ))}
          </Fragment>
        ))}
      </div>
      <p className="px-3 text-[13px] text-muted-foreground">
        Minutes de cette pièce ponctuelle, par lot, par plateau ou par pièce ;
        le taux vient des Réglages.
      </p>
      <div className="flex justify-end p-3">
        <Button
          variant="outline"
          className="h-9 bg-card px-3.5 font-semibold"
          disabled={saving}
          onClick={() => void saveForm(form)}
        >
          Enregistrer
        </Button>
      </div>
    </>
  )
}
