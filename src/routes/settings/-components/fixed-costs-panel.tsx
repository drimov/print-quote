import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  formatCents,
  formatMinutes,
  parseCents,
  parseMinutes
} from "@/lib/format"
import {
  checkedOnSubmit,
  firstError,
  saveForm,
  useAppForm
} from "@/routes/-components/app-form"
import { useCurrency } from "@/routes/-components/currency"
import {
  panel,
  useSavePanel
} from "@/routes/settings/-components/settings-panel"
import type {
  FixedCostsInput,
  FixedCostsView
} from "@/services/settings.service"
import { checkFixedCosts } from "@/services/settings.validator"

type Field = keyof FixedCostsInput

const costFields: { id: string; name: Field; label: string }[] = [
  { id: "s-f1", name: "rentCents", label: "Loyer, part de l’atelier" },
  { id: "s-f2", name: "propertyTaxCents", label: "Taxe foncière, part" },
  { id: "s-f3", name: "chargesCents", label: "Charges" },
  { id: "s-f4", name: "insuranceCents", label: "Assurances" },
  { id: "s-f5", name: "softwareCents", label: "Logiciels" },
  { id: "s-f6", name: "internetPhoneCents", label: "Internet et téléphone" },
  { id: "s-f7", name: "equipmentCents", label: "Équipement amorti" }
]
const hoursField = {
  id: "s-hours",
  name: "printMinutesPerMonth",
  label: "Heures d’impression par mois"
} as const
const fields = [...costFields, hoursField]

function initialTexts(fixedCosts: FixedCostsView | null, currency: string) {
  const texts = {} as Record<Field, string>
  for (const field of costFields)
    texts[field.name] = fixedCosts
      ? formatCents(fixedCosts.values[field.name], currency)
      : ""
  texts.printMinutesPerMonth = fixedCosts
    ? formatMinutes(fixedCosts.values.printMinutesPerMonth)
    : ""
  return texts
}

// Reads the typed texts: a text that is not an amount or a duration is refused
// here; the values are then checked against the schema shared with the server.
function readForm(texts: Record<Field, string>, currency: string) {
  const errors: Partial<Record<Field, string>> = {}
  const values = {} as Record<Field, number | undefined>
  for (const field of costFields) {
    values[field.name] = parseCents(texts[field.name], currency)
    if (values[field.name] === undefined)
      errors[field.name] =
        `Montant invalide, par exemple ${formatCents(15000, currency)}.`
  }
  values.printMinutesPerMonth = parseMinutes(texts.printMinutesPerMonth)
  if (values.printMinutesPerMonth === undefined)
    errors.printMinutesPerMonth =
      "Durée invalide, par exemple 200 h ou 200 h 30."
  if (Object.keys(errors).length > 0) return { ok: false as const, errors }
  return checkFixedCosts(values)
}

export function FixedCostsPanel({
  fixedCosts,
  saveFixedCosts
}: {
  fixedCosts: FixedCostsView | null
  saveFixedCosts: (input: FixedCostsInput) => Promise<void>
}) {
  const currency = useCurrency()
  const { saving, run } = useSavePanel("Frais fixes enregistrés.")
  const form = useAppForm({
    defaultValues: initialTexts(fixedCosts, currency),
    ...checkedOnSubmit((value: Record<Field, string>) =>
      readForm(value, currency)
    ),
    onSubmit: async ({ value }) => {
      const result = readForm(value, currency)
      if (result.ok) await run(() => saveFixedCosts(result.value))
    }
  })

  return (
    <section className={panel}>
      <h2 className="font-heading text-base font-bold">
        Frais fixes de l’atelier, par mois
      </h2>
      {fields.map((field) => (
        <form.Field key={field.id} name={field.name}>
          {(input) => {
            const error = firstError(input.state.meta.errors)
            return (
              <div className="grid gap-1">
                <div className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_128px]">
                  <Label
                    htmlFor={field.id}
                    className="leading-snug font-normal text-muted-foreground"
                  >
                    {field.label}
                  </Label>
                  <Input
                    id={field.id}
                    value={input.state.value}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${field.id}-error` : undefined}
                    onChange={(event) => input.handleChange(event.target.value)}
                    className="tabular-nums"
                  />
                </div>
                {error && (
                  <p
                    id={`${field.id}-error`}
                    className="text-[13px] text-destructive"
                  >
                    {error}
                  </p>
                )}
              </div>
            )
          }}
        </form.Field>
      ))}
      <p className="border-t pt-1.5 text-[13px]">
        {fixedCosts
          ? `Soit ${formatCents(fixedCosts.perHourCents, currency)} ajoutés par heure d’impression (${formatCents(fixedCosts.totalCents, currency)} ÷ ${formatMinutes(fixedCosts.values.printMinutesPerMonth)}).`
          : "Renseignez vos frais fixes : chaque heure d’impression en portera sa part."}
      </p>
      <Button
        variant="outline"
        className="mt-1 h-9 self-end bg-card px-3.5 font-semibold"
        disabled={saving}
        onClick={() => void saveForm(form)}
      >
        Enregistrer
      </Button>
    </section>
  )
}
