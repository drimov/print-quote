import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  ChoiceSelect,
  FieldError,
  FieldInput,
  QuoteField
} from "@/routes/quotes/-components/quote-field"
import { useSave, type SaveResult } from "@/routes/quotes/-components/use-save"
import type { QuoteChoices, QuoteView } from "@/services/quotes.service"
import {
  checkQuoteDetails,
  type QuoteDetailsFields
} from "@/services/quotes.validator"

// Saves the client and the subject of a quote (editQuoteFn).
export type EditQuote = (
  number: string,
  details: QuoteDetailsFields
) => SaveResult

// Label above its control, across the whole width.
const stacked = "grid-cols-1 gap-1"

// The client and the subject of the quote, at the head of its pieces, saved
// with their own button; only a draft changes.
export function QuoteDetailsPanel({
  quote,
  clients,
  editQuote
}: {
  quote: QuoteView
  clients: QuoteChoices["clients"]
  editQuote: EditQuote
}) {
  const editable = quote.status === "draft"
  const [clientId, setClientId] = useState(quote.clientId)
  const [subject, setSubject] = useState(quote.subject)
  const [errors, setErrors] = useState<
    Partial<Record<keyof QuoteDetailsFields, string>>
  >({})
  const { saving, save } = useSave()
  // The client of the quote, even archived since, stays shown by its name.
  const choices = clients.some((client) => client.id === quote.clientId)
    ? clients
    : [{ id: quote.clientId, name: quote.clientName }, ...clients]

  async function onSave() {
    const result = checkQuoteDetails({ clientId, subject })
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    await save(
      () => editQuote(quote.quoteNumber, result.value),
      "Devis enregistré."
    )
  }

  return (
    <section
      aria-label="Client et objet du devis"
      className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3.5"
    >
      <div className="grid gap-1">
        <QuoteField id="q-client" label="Client" className={stacked}>
          <ChoiceSelect
            id="q-client"
            choices={choices.map((client) => ({
              id: client.id,
              label: client.name
            }))}
            value={clientId}
            onChange={setClientId}
            disabled={!editable}
            error={errors.clientId}
          />
        </QuoteField>
        <FieldError id="q-client" error={errors.clientId} />
      </div>
      <div className="grid gap-1">
        <QuoteField id="q-title" label="Objet" className={stacked}>
          <FieldInput
            id="q-title"
            value={subject}
            maxLength={80}
            disabled={!editable}
            onChange={(event) => setSubject(event.target.value)}
            aria-invalid={errors.subject ? true : undefined}
            aria-describedby={errors.subject ? "q-title-error" : undefined}
          />
        </QuoteField>
        <FieldError id="q-title" error={errors.subject} />
      </div>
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
