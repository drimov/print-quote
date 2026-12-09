import { useRouter } from "@tanstack/react-router"
import { cn } from "cn"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle
} from "@/components/ui/dialog"
import {
  formatCents,
  formatGrams,
  formatMonth,
  formatShortDay,
  parseGrams
} from "@/lib/format"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import { useCurrency } from "@/routes/-components/currency"
import {
  ChoiceSelect,
  FieldError,
  FieldInput,
  QuoteField
} from "@/routes/quotes/-components/quote-field"
import type {
  DeletedPrint,
  PrintRow,
  QuotePrints,
  RecordedPrint
} from "@/services/prints.service"
import { checkPrint, type PrintFields } from "@/services/prints.validator"
import type { Result } from "@/services/result"

// Records a print of an accepted quote (recordPrintFn): the spool, the month
// and the cost of its failed prints, or the tag of its error.
export type RecordPrint = (
  number: string,
  fields: PrintFields
) => Promise<Result<RecordedPrint, keyof typeof labels.errors>>

// "d’" before a vowel, "de " otherwise: "d’ASA", "de PETG", "d’octobre".
const of = (word: string) =>
  /^[aeiouyàâäéèêëîïôöûüù]/i.test(word) ? "d’" : "de "

// A recorded print, as the prototype lists it: "8 déc. : support, 95 g
// d’ASA, réussie".
export function printText(print: PrintRow) {
  const outcome = labels.printOutcome[print.failed ? "failed" : "succeeded"]
  return `${formatShortDay(print.printedOn)} : ${print.lineName}, ${formatGrams(print.grams)} ${of(print.material)}${print.material}, ${outcome.toLocaleLowerCase("fr-FR")}`
}

// The toast of a recorded print (prototype); a failed one gives the cost of
// the failed prints of its month.
function recordedText(
  grams: number,
  failed: boolean,
  recorded: RecordedPrint,
  currency: string
) {
  const deducted = `${formatGrams(grams)} déduits de la bobine ${recorded.spoolName}.`
  if (!failed) return deducted
  const month = formatMonth(recorded.month)
  return `Impression ratée enregistrée : ${deducted} Impressions ratées ${of(month)}${month} : ${formatCents(recorded.failedCostCents, currency)}.`
}

type Texts = { printedOn: string; grams: string }
type Errors = Partial<Record<keyof PrintFields, string>>

const field = "grid-cols-[minmax(0,1fr)_minmax(0,210px)]"

// The print dialog of an accepted quote (prototype): the day (today), the
// piece (the first line), the spool used (the line's while it is in stock),
// the filament used (the weight of one plate) and the outcome. It closes once
// the print is recorded.
export function PrintDialog({
  quoteNumber,
  prints,
  onClose,
  recordPrint
}: {
  quoteNumber: string
  prints: QuotePrints
  onClose: () => void
  recordPrint: RecordPrint
}) {
  const router = useRouter()
  const currency = useCurrency()
  const spoolOf = (lineId: number | undefined) => {
    const line = prints.lines.find((each) => each.id === lineId)
    return prints.spools.some((spool) => spool.id === line?.spoolId)
      ? (line?.spoolId ?? 0)
      : (prints.spools[0]?.id ?? 0)
  }
  const gramsOf = (lineId: number | undefined) => {
    const line = prints.lines.find((each) => each.id === lineId)
    return line ? formatGrams(line.plateGrams) : ""
  }
  const firstLine = prints.lines[0]?.id ?? 0
  const [lineId, setLineId] = useState(firstLine)
  const [spoolId, setSpoolId] = useState(() => spoolOf(firstLine))
  const [texts, setTexts] = useState<Texts>(() => ({
    printedOn: prints.today,
    grams: gramsOf(firstLine)
  }))
  const [failed, setFailed] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  function choosePiece(id: number) {
    setLineId(id)
    setSpoolId(spoolOf(id))
    setTexts({ ...texts, grams: gramsOf(id) })
  }

  // Reads the typed weight: empty or unreadable, it is refused here; the
  // values are then checked against the schema shared with the server.
  function readForm() {
    const text = texts.grams.trim()
    if (text === "")
      return {
        ok: false as const,
        errors: { grams: "Poids obligatoire, par exemple 95 g." }
      }
    const grams = parseGrams(text)
    if (grams === undefined)
      return {
        ok: false as const,
        errors: { grams: "Poids invalide, par exemple 95 g." }
      }
    return checkPrint({
      quoteLineId: lineId,
      spoolId,
      printedOn: texts.printedOn,
      grams,
      failed
    })
  }

  async function save() {
    const result = readForm()
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)
    try {
      const recorded = await recordPrint(quoteNumber, result.value)
      if (recorded.ok) {
        toast.success(
          recordedText(
            result.value.grams,
            result.value.failed,
            recorded.value,
            currency
          )
        )
        onClose()
      } else toast.error(labels.errors[recorded.error])
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    } finally {
      setSaving(false)
    }
  }

  const outcomes = [
    { failed: false, label: labels.printOutcome.succeeded },
    { failed: true, label: labels.printOutcome.failed }
  ]

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-2.5 overflow-y-auto rounded-lg bg-card p-5 ring-border sm:max-w-[460px]">
        <DialogTitle className="font-heading text-xl leading-tight font-bold">
          Enregistrer une impression
        </DialogTitle>
        <QuoteField id="pr-date" label="Date" className={field}>
          <FieldInput
            id="pr-date"
            type="date"
            value={texts.printedOn}
            onChange={(event) =>
              setTexts({ ...texts, printedOn: event.target.value })
            }
            aria-invalid={errors.printedOn ? true : undefined}
            aria-describedby={errors.printedOn ? "pr-date-error" : undefined}
          />
        </QuoteField>
        <FieldError id="pr-date" error={errors.printedOn} />
        <QuoteField id="pr-piece" label="Pièce" className={field}>
          <ChoiceSelect
            id="pr-piece"
            choices={prints.lines.map((line) => ({
              id: line.id,
              label: line.name
            }))}
            value={lineId}
            onChange={choosePiece}
            disabled={saving}
            error={errors.quoteLineId}
          />
        </QuoteField>
        <QuoteField id="pr-spool" label="Bobine utilisée" className={field}>
          <ChoiceSelect
            id="pr-spool"
            choices={prints.spools.map((spool) => ({
              id: spool.id,
              label: `${spool.name}, ${formatGrams(spool.remainingGrams)}`
            }))}
            value={spoolId}
            onChange={setSpoolId}
            disabled={saving}
            error={errors.spoolId}
          />
        </QuoteField>
        <FieldError id="pr-spool" error={errors.spoolId} />
        <QuoteField id="pr-g" label="Filament utilisé" className={field}>
          <FieldInput
            id="pr-g"
            inputMode="numeric"
            value={texts.grams}
            onChange={(event) =>
              setTexts({ ...texts, grams: event.target.value })
            }
            aria-invalid={errors.grams ? true : undefined}
            aria-describedby={errors.grams ? "pr-g-error" : undefined}
          />
        </QuoteField>
        <FieldError id="pr-g" error={errors.grams} />
        <div className="flex gap-1.5">
          {outcomes.map((outcome) => (
            <Button
              key={outcome.label}
              variant={outcome.failed === failed ? "default" : "outline"}
              aria-pressed={outcome.failed === failed}
              className={cn(
                "font-semibold",
                outcome.failed !== failed && "bg-card"
              )}
              onClick={() => setFailed(outcome.failed)}
            >
              {outcome.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="ghost" size="lg" />}>
            Annuler
          </DialogClose>
          <Button size="lg" disabled={saving} onClick={() => void save()}>
            Enregistrer et déduire
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Deletes a print recorded by mistake (deletePrintFn): the spool and the
// grams given back to it.
export type DeletePrint = (
  number: string,
  printId: number
) => Promise<DeletedPrint>

// The toast of a deleted print (prototype): the weight given back, or the
// last weighing the spool keeps.
function deletedText(deleted: DeletedPrint) {
  return deleted.returnedGrams > 0
    ? `Impression supprimée : ${formatGrams(deleted.returnedGrams)} rendus à la bobine ${deleted.spoolName}.`
    : `Impression supprimée : la bobine ${deleted.spoolName} garde le poids de sa dernière pesée.`
}

// The prints recorded on the quote, under its actions, each with its
// « Supprimer » (prototype, no confirmation); nothing before the first one.
export function RecordedPrints({
  quoteNumber,
  prints,
  deletePrint
}: {
  quoteNumber: string
  prints: PrintRow[]
  deletePrint?: DeletePrint
}) {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)
  if (prints.length === 0) return null

  async function remove(printId: number) {
    if (!deletePrint) return
    setDeleting(true)
    try {
      toast.success(deletedText(await deletePrint(quoteNumber, printId)))
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section
      aria-labelledby="recorded-prints"
      className="flex min-w-0 flex-col gap-1 text-[13px]"
    >
      <h2 id="recorded-prints" className="font-normal text-muted-foreground">
        Impressions enregistrées
      </h2>
      <ul className="flex flex-col gap-1">
        {prints.map((print) => (
          <li
            key={print.id}
            className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5"
          >
            <span className="min-w-0 break-words">{printText(print)}</span>
            {deletePrint ? (
              <Button
                variant="ghost"
                size="xs"
                className="px-1.5 text-[13px] text-destructive underline"
                disabled={deleting}
                onClick={() => void remove(print.id)}
              >
                Supprimer
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
