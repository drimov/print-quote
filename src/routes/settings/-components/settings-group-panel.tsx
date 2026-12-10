import { Fragment, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  formatBusinessDays,
  formatCents,
  formatDays,
  formatFactor,
  formatKwhPrice,
  formatPercent,
  formatRate,
  parseBusinessDays,
  parseCents,
  parseDays,
  parseFactor,
  parseKwhPrice,
  parsePercent,
  parseRate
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
import type { Choice } from "@/services/settings.service"
import type { CheckResult } from "@/services/settings.validator"

// A typed text kept as is, trimmed; an empty one is null.
const optionalText = (text: string) => text.trim() || null

type Kind = {
  // How a value is shown, in the currency of the settings for an amount.
  format: (value: never, currency: string) => string
  // How a typed text is read: undefined when it is not a value of this kind.
  parse: (text: string, currency: string) => unknown
  // The message for a text that is not a value of this kind, with an example
  // in the currency of the settings.
  invalid: (currency: string) => string
}

const kinds = {
  amount: {
    format: formatCents,
    parse: parseCents,
    invalid: (currency) =>
      `Montant invalide, par exemple ${formatCents(10, currency)}.`
  },
  rate: {
    format: formatRate,
    parse: parseRate,
    invalid: (currency) =>
      `Taux invalide, par exemple ${formatRate(3000, currency)}.`
  },
  kwhPrice: {
    format: formatKwhPrice,
    parse: parseKwhPrice,
    invalid: (currency) =>
      `Prix invalide, par exemple ${formatKwhPrice(1948, currency)}.`
  },
  percent: {
    format: formatPercent,
    parse: parsePercent,
    invalid: () => "Pourcentage entier invalide, par exemple 5 %."
  },
  factor: {
    format: formatFactor,
    parse: parseFactor,
    invalid: () => "Coefficient invalide, par exemple × 1,5."
  },
  days: {
    format: formatDays,
    parse: parseDays,
    invalid: () => "Nombre de jours invalide, par exemple 30 jours."
  },
  businessDays: {
    format: formatBusinessDays,
    parse: parseBusinessDays,
    invalid: () => "Nombre de jours invalide, par exemple 10 jours ouvrés."
  },
  // A line of text, or several (the legal notices): never invalid as typed.
  text: { format: String, parse: optionalText, invalid: () => "" },
  longText: { format: String, parse: optionalText, invalid: () => "" },
  // A value picked in the field's options.
  select: { format: String, parse: String, invalid: () => "" }
} satisfies Record<string, Kind>

export type GroupField<V> = {
  id: string
  name: keyof V & string
  label: string
  kind: keyof typeof kinds
  maxLength?: number
  // The list of a select field.
  options?: Choice[]
}

// Fields under an optional subtitle (the labor steps of one frequency).
export type GroupSection<V> = { title: string | null; fields: GroupField<V>[] }

// A settings group, saved with its own button: the typed texts are read,
// checked against the schema shared with the server, then sent.
export function SettingsGroupPanel<V extends Record<string, unknown>>({
  title,
  sections,
  values,
  check,
  save,
  savedMessage,
  note,
  stacked = false,
  children
}: {
  title: string
  sections: GroupSection<V>[]
  // Null while the group was never saved: its fields start empty. A value
  // never saved is null too.
  values: { [K in keyof V]?: V[K] | null } | null
  check: (input: unknown) => CheckResult<V>
  save: (input: V) => Promise<void>
  savedMessage: string
  note?: string
  // Labels above the fields (the PDF header) instead of on their left.
  stacked?: boolean
  // Shown after the fields, saved on its own (the logo of the PDF header).
  children?: ReactNode
}) {
  const currency = useCurrency()
  const fields = sections.flatMap((section) => section.fields)
  const { saving, run } = useSavePanel(savedMessage)
  const defaultValues: Record<string, string> = Object.fromEntries(
    fields.map((field) => {
      const value = values?.[field.name]
      return [
        field.name,
        value === null || value === undefined
          ? ""
          : kinds[field.kind].format(value as never, currency)
      ]
    })
  )

  function readForm(texts: Record<string, string>): CheckResult<V> {
    const typed: Record<string, unknown> = {}
    const invalid: Partial<Record<keyof V, string>> = {}
    for (const field of fields) {
      typed[field.name] = kinds[field.kind].parse(
        texts[field.name] ?? "",
        currency
      )
      if (typed[field.name] === undefined)
        invalid[field.name] = kinds[field.kind].invalid(currency)
    }
    if (Object.keys(invalid).length > 0) return { ok: false, errors: invalid }
    return check(typed)
  }

  const form = useAppForm({
    defaultValues,
    ...checkedOnSubmit(readForm),
    onSubmit: async ({ value }) => {
      const result = readForm(value)
      if (result.ok) await run(() => save(result.value))
    }
  })

  return (
    <section className={panel}>
      <h2 className="font-heading text-base font-bold">{title}</h2>
      {sections.map((section, index) => (
        <Fragment key={section.title ?? index}>
          {section.title && (
            <h3 className="pt-1.5 text-xs font-bold tracking-[0.04em] text-muted-foreground uppercase">
              {section.title}
            </h3>
          )}
          {section.fields.map((field) => (
            <form.Field key={field.id} name={field.name as string}>
              {(input) => {
                const error = firstError(input.state.meta.errors)
                const described = {
                  "aria-invalid": error ? true : undefined,
                  "aria-describedby": error ? `${field.id}-error` : undefined
                }
                const label = (
                  <Label
                    htmlFor={field.id}
                    className="leading-snug font-normal text-muted-foreground"
                  >
                    {field.label}
                  </Label>
                )
                const text = input.state.value
                let control
                if (field.kind === "select")
                  control = (
                    <Select
                      items={field.options}
                      value={text}
                      onValueChange={(value) =>
                        input.handleChange(String(value))
                      }
                    >
                      <SelectTrigger
                        id={field.id}
                        className="w-full min-w-0 font-medium"
                        {...described}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {field.options?.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )
                else if (field.kind === "longText")
                  control = (
                    <Textarea
                      id={field.id}
                      value={text}
                      maxLength={field.maxLength}
                      onChange={(event) =>
                        input.handleChange(event.target.value)
                      }
                      className="field-sizing-fixed h-27.5 resize-y leading-normal"
                      {...described}
                    />
                  )
                else
                  control = (
                    <Input
                      id={field.id}
                      value={text}
                      maxLength={field.maxLength}
                      onChange={(event) =>
                        input.handleChange(event.target.value)
                      }
                      className={
                        field.kind === "text" ? undefined : "tabular-nums"
                      }
                      {...described}
                    />
                  )
                return (
                  <div key={field.id} className="grid gap-1">
                    {stacked || field.kind === "longText" ? (
                      <div className="grid gap-1 text-sm">
                        {label}
                        {control}
                      </div>
                    ) : (
                      <div className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_128px]">
                        {label}
                        {control}
                      </div>
                    )}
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
        </Fragment>
      ))}
      {children}
      {note && <p className="border-t pt-1.5 text-[13px]">{note}</p>}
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
