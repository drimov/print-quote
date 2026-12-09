import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  formatBusinessDays,
  formatDays,
  formatPercent,
  parseBusinessDays,
  parsePercent
} from "@/lib/format"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import { FieldInput, QuoteField } from "@/routes/quotes/-components/quote-field"
import type { QuoteView } from "@/services/quotes.service"
import {
  checkQuoteAdjustments,
  type QuoteAdjustmentsFields
} from "@/services/quotes.validator"
import type { Result } from "@/services/result"

// Saves the adjustments of a quote (adjustQuoteFn).
export type AdjustQuote = (
  number: string,
  adjustments: QuoteAdjustmentsFields
) => Promise<Result<void, keyof typeof labels.errors>>

type Field = keyof QuoteAdjustmentsFields

const invalidPercent = "Pourcentage entier invalide, par exemple 5 %."

// Each adjustment: its input, its label, how it is shown and read.
const fields: {
  name: Field
  id: string
  label: string
  format: (value: number) => string
  parse: (text: string) => number | undefined
  invalid: string
}[] = [
  {
    name: "rushSurchargePercent",
    id: "q-urg",
    label: "Urgence",
    format: formatPercent,
    parse: parsePercent,
    invalid: invalidPercent
  },
  {
    name: "discountPercent",
    id: "q-rem",
    label: "Remise sur le total",
    format: formatPercent,
    parse: parsePercent,
    invalid: invalidPercent
  },
  {
    name: "depositPercent",
    id: "q-dep",
    label: "Acompte demandé",
    format: formatPercent,
    parse: parsePercent,
    invalid: invalidPercent
  },
  {
    name: "leadTimeBusinessDays",
    id: "q-delay",
    label: "Délai de réalisation",
    format: formatBusinessDays,
    parse: parseBusinessDays,
    invalid: "Nombre de jours invalide, par exemple 10 jours ouvrés."
  }
]

// The adjustments of the quote, saved together with their own button; only a
// draft is adjusted. The validity is changed with the subject (story 17).
export function QuoteAdjustmentsPanel({
  quote,
  adjustQuote
}: {
  quote: QuoteView
  adjustQuote: AdjustQuote
}) {
  const router = useRouter()
  const editable = quote.status === "draft"
  const [texts, setTexts] = useState<Record<Field, string>>(() => ({
    rushSurchargePercent: formatPercent(quote.rushSurchargePercent),
    discountPercent: formatPercent(quote.discountPercent),
    depositPercent: formatPercent(quote.depositPercent),
    leadTimeBusinessDays: formatBusinessDays(quote.leadTimeBusinessDays)
  }))
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [saving, setSaving] = useState(false)

  function readForm() {
    const typed: Partial<Record<Field, number>> = {}
    const invalid: Partial<Record<Field, string>> = {}
    for (const field of fields) {
      const value = field.parse(texts[field.name])
      if (value === undefined) invalid[field.name] = field.invalid
      else typed[field.name] = value
    }
    if (Object.keys(invalid).length > 0)
      return { ok: false as const, errors: invalid }
    return checkQuoteAdjustments(typed)
  }

  async function onSave() {
    const result = readForm()
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)
    try {
      const saved = await adjustQuote(quote.quoteNumber, result.value)
      if (saved.ok) toast.success("Ajustements enregistrés.")
      else toast.error(labels.errors[saved.error])
      await router.invalidate()
    } catch {
      toast.error(unexpectedError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      aria-labelledby="q-adjustments"
      className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3.5"
    >
      <h2 id="q-adjustments" className="font-heading text-[15px] font-bold">
        Ajustements du devis
      </h2>
      {fields.slice(0, 3).map((field) => (
        <AdjustmentField
          key={field.id}
          id={field.id}
          label={field.label}
          text={texts[field.name]}
          error={errors[field.name]}
          disabled={!editable}
          onChange={(text) => setTexts({ ...texts, [field.name]: text })}
        />
      ))}
      <QuoteField id="q-valid" label="Validité">
        <FieldInput
          id="q-valid"
          value={formatDays(quote.validityDays)}
          readOnly
          disabled={!editable}
        />
      </QuoteField>
      {fields.slice(3).map((field) => (
        <AdjustmentField
          key={field.id}
          id={field.id}
          label={field.label}
          text={texts[field.name]}
          error={errors[field.name]}
          disabled={!editable}
          onChange={(text) => setTexts({ ...texts, [field.name]: text })}
        />
      ))}
      {editable && (
        <Button
          variant="outline"
          className="mt-1 h-9 self-end bg-card px-3.5 font-semibold"
          disabled={saving}
          onClick={() => void onSave()}
        >
          Enregistrer
        </Button>
      )}
    </section>
  )
}

function AdjustmentField({
  id,
  label,
  text,
  error,
  disabled,
  onChange
}: {
  id: string
  label: string
  text: string
  error: string | undefined
  disabled: boolean
  onChange: (text: string) => void
}) {
  return (
    <div className="grid gap-1">
      <QuoteField id={id} label={label}>
        <FieldInput
          id={id}
          value={text}
          maxLength={20}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      </QuoteField>
      {error && (
        <p id={`${id}-error`} className="text-[13px] text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
