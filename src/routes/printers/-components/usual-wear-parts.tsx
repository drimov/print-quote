import { X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  formatCents,
  formatMinutes,
  parseCents,
  parseMinutes
} from "@/lib/format"
import {
  checkWearPart,
  usualWearParts,
  type WearPartFields
} from "@/services/printers.validator"

// A usual wear part as typed in the new printer form.
export type UsualPartTexts = {
  name: string
  price: string
  lifetime: string
  errors: { price?: string; lifetime?: string }
}

export function initialUsualParts(currency: string): UsualPartTexts[] {
  return usualWearParts.map((part) => ({
    name: part.name,
    price: formatCents(part.priceCents, currency),
    lifetime: formatMinutes(part.lifetimeMinutes),
    errors: {}
  }))
}

// Reads the kept usual parts, new (0 h done): their values, or each row with
// its errors.
export function readUsualParts(
  rows: UsualPartTexts[],
  currency: string
):
  | { ok: true; parts: WearPartFields[] }
  | { ok: false; rows: UsualPartTexts[] } {
  let ok = true
  const parts: WearPartFields[] = []
  const checked = rows.map((row) => {
    const priceCents = parseCents(row.price, currency)
    const lifetimeMinutes = parseMinutes(row.lifetime)
    const errors: UsualPartTexts["errors"] = {}
    if (priceCents === undefined)
      errors.price = `Montant invalide, par exemple ${formatCents(2500, currency)}.`
    if (lifetimeMinutes === undefined)
      errors.lifetime = "Durée invalide, par exemple 2 000 h."
    if (priceCents !== undefined && lifetimeMinutes !== undefined) {
      const result = checkWearPart({
        name: row.name,
        priceCents,
        lifetimeMinutes,
        usedMinutes: 0
      })
      if (result.ok) parts.push(result.value)
      else {
        errors.price = result.errors.priceCents
        errors.lifetime = result.errors.lifetimeMinutes
      }
    }
    if (errors.price || errors.lifetime) ok = false
    return { ...row, errors }
  })
  return ok ? { ok, parts } : { ok, rows: checked }
}

// The usual wear parts proposed with a new printer: price and lifetime
// editable, each part can be left out.
export function UsualWearParts({
  rows,
  onChange
}: {
  rows: UsualPartTexts[]
  onChange: (rows: UsualPartTexts[]) => void
}) {
  const update = (index: number, change: Partial<UsualPartTexts>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...change } : row)))

  return (
    <fieldset className="grid gap-1.5 pt-1.5 text-sm">
      <legend className="pb-1.5 font-semibold">
        Pièces d’usure habituelles
      </legend>
      {rows.map((row, index) => {
        const errorId = `f-usual-${index}-error`
        const error = row.errors.price ?? row.errors.lifetime
        return (
          <div
            key={row.name}
            className="grid grid-cols-[minmax(0,1fr)_80px_80px_auto] items-center gap-2 md:grid-cols-[minmax(0,1fr)_100px_100px_auto]"
          >
            <span className="min-w-0 break-words text-muted-foreground">
              {row.name}
            </span>
            <Input
              aria-label={`Prix : ${row.name}`}
              value={row.price}
              onChange={(event) => update(index, { price: event.target.value })}
              aria-invalid={row.errors.price ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className="tabular-nums"
            />
            <Input
              aria-label={`Durée de vie : ${row.name}`}
              value={row.lifetime}
              onChange={(event) =>
                update(index, { lifetime: event.target.value })
              }
              aria-invalid={row.errors.lifetime ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className="tabular-nums"
            />
            <Button
              variant="ghost"
              className="h-7 w-7 p-0"
              aria-label={`Retirer ${row.name}`}
              title="Retirer"
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
            >
              <X className="size-3.75" aria-hidden />
            </Button>
            {error && (
              <p
                id={errorId}
                className="col-span-full text-[13px] text-destructive"
              >
                {[row.errors.price, row.errors.lifetime]
                  .filter(Boolean)
                  .join(" ")}
              </p>
            )}
          </div>
        )
      })}
    </fieldset>
  )
}
