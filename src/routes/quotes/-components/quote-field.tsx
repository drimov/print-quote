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

// A select showing the chosen value; choosing another one changes nothing else.
export function OptionSelect({
  id,
  options,
  defaultValue,
  className
}: {
  id: string
  options: string[]
  defaultValue: string
  className?: string
}) {
  return (
    <Select
      items={options.map((option) => ({ value: option, label: option }))}
      defaultValue={defaultValue}
    >
      <SelectTrigger
        id={id}
        className={cn("w-full min-w-0 bg-card", className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
