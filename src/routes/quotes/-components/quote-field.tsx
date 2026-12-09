import { cn } from "cn"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"

// A label on the left, its control on the right (the prototype's .field).
export function QuoteField({
  id,
  label,
  className,
  children
}: {
  id: string
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_128px] items-center gap-2 text-sm",
        className
      )}
    >
      <Label
        htmlFor={id}
        className="leading-[1.45] font-normal text-muted-foreground"
      >
        {label}
      </Label>
      {children}
    </div>
  )
}

export function FieldInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <Input
      className={cn("h-8 bg-card font-medium tabular-nums", className)}
      {...props}
    />
  )
}

// A select of the rows a draft offers (clients, spools, printers), by id; 0
// when none is chosen, as when the row of the quote was archived since.
export function ChoiceSelect({
  id,
  choices,
  value,
  onChange,
  disabled,
  error,
  className
}: {
  id: string
  choices: { id: number; label: string }[]
  value: number
  onChange: (id: number) => void
  disabled: boolean
  error: string | undefined
  className?: string
}) {
  const items = choices.map((choice) => ({
    value: String(choice.id),
    label: choice.label
  }))
  const chosen = items.some((item) => item.value === String(value))
    ? String(value)
    : null
  return (
    <Select
      items={items}
      value={chosen}
      disabled={disabled}
      onValueChange={(picked) => onChange(Number(picked))}
    >
      <SelectTrigger
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn("w-full min-w-0 bg-card", className)}
      >
        <SelectValue placeholder="Choisir" />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// The message of a refused field, under it; the field points to it with
// aria-describedby={`${id}-error`}.
export function FieldError({
  id,
  error
}: {
  id: string
  error: string | undefined
}) {
  if (!error) return null
  return (
    <p id={`${id}-error`} className="text-[13px] text-destructive">
      {error}
    </p>
  )
}
