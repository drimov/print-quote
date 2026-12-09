import { useRouter } from "@tanstack/react-router"
import { Fragment, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  formatCents,
  formatFactor,
  formatKwhPrice,
  formatPercent,
  formatRate,
  parseCents,
  parseFactor,
  parseKwhPrice,
  parsePercent,
  parseRate
} from "@/lib/format"
import type { CheckResult } from "@/services/settings.validator"

// How a value is shown and typed, with the message for a text that is not one.
const kinds = {
  amount: {
    format: formatCents,
    parse: parseCents,
    invalid: "Montant invalide, par exemple 0,10 €."
  },
  rate: {
    format: formatRate,
    parse: parseRate,
    invalid: "Taux invalide, par exemple 30,00 €/h."
  },
  kwhPrice: {
    format: formatKwhPrice,
    parse: parseKwhPrice,
    invalid: "Prix invalide, par exemple 0,1948 €."
  },
  percent: {
    format: formatPercent,
    parse: parsePercent,
    invalid: "Pourcentage entier invalide, par exemple 5 %."
  },
  factor: {
    format: formatFactor,
    parse: parseFactor,
    invalid: "Coefficient invalide, par exemple × 1,5."
  }
}

export type GroupField<V> = {
  id: string
  name: keyof V & string
  label: string
  kind: keyof typeof kinds
}

// Fields under an optional subtitle (the labor steps of one frequency).
export type GroupSection<V> = { title: string | null; fields: GroupField<V>[] }

const panel =
  "mb-4 flex break-inside-avoid flex-col gap-2 rounded-lg border bg-card p-4"

// A settings group of number fields, saved with its own button: the typed
// texts are read, checked against the schema shared with the server, then sent.
export function SettingsGroupPanel<V extends Record<string, number>>({
  title,
  sections,
  values,
  check,
  save,
  savedMessage,
  note
}: {
  title: string
  sections: GroupSection<V>[]
  // Null while the group was never saved: its fields start empty.
  values: V | null
  check: (input: unknown) => CheckResult<V>
  save: (input: V) => Promise<void>
  savedMessage: string
  note?: string
}) {
  const router = useRouter()
  const fields = sections.flatMap((section) => section.fields)
  const [texts, setTexts] = useState(() =>
    Object.fromEntries(
      fields.map((field) => [
        field.name,
        values ? kinds[field.kind].format(values[field.name]) : ""
      ])
    )
  )
  const [errors, setErrors] = useState<Partial<Record<keyof V, string>>>({})
  const [saving, setSaving] = useState(false)

  function readForm(): CheckResult<V> {
    const typed: Record<string, number | undefined> = {}
    const invalid: Partial<Record<keyof V, string>> = {}
    for (const field of fields) {
      typed[field.name] = kinds[field.kind].parse(texts[field.name] ?? "")
      if (typed[field.name] === undefined)
        invalid[field.name] = kinds[field.kind].invalid
    }
    if (Object.keys(invalid).length > 0) return { ok: false, errors: invalid }
    return check(typed)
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
      await save(result.value)
      toast.success(savedMessage)
      await router.invalidate()
    } catch {
      toast.error("Une erreur inattendue est survenue.")
    } finally {
      setSaving(false)
    }
  }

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
          {section.fields.map((field) => {
            const error = errors[field.name]
            return (
              <div key={field.id} className="grid gap-1">
                <div className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_128px]">
                  <Label
                    htmlFor={field.id}
                    className="leading-snug font-normal text-muted-foreground"
                  >
                    {field.label}
                  </Label>
                  <Input
                    id={field.id}
                    value={texts[field.name]}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${field.id}-error` : undefined}
                    onChange={(event) =>
                      setTexts({ ...texts, [field.name]: event.target.value })
                    }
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
          })}
        </Fragment>
      ))}
      {note && <p className="border-t pt-1.5 text-[13px]">{note}</p>}
      <Button
        variant="outline"
        className="mt-1 h-9 self-end bg-card px-3.5 font-semibold"
        disabled={saving}
        onClick={() => void onSave()}
      >
        Enregistrer
      </Button>
    </section>
  )
}
