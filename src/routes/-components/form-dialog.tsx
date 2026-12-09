import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export type FormFieldData = {
  id: string
  label: string
  value?: string
  placeholder?: string
  // Longest accepted text, from INTENT.md.
  maxLength?: number
  // Shown, not edited (a value whose editing comes in a later story).
  readOnly?: boolean
}

// Record form in a dialog. With `onSave`, "Enregistrer" calls it and the
// caller closes the dialog; without it (screens still on fixtures), both
// buttons close it.
export function FormDialog({
  open,
  onOpenChange,
  title,
  children,
  onSave,
  saving = false
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: React.ReactNode
  onSave?: () => void
  saving?: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-2.5 overflow-y-auto rounded-lg p-5 sm:max-w-[500px]"
      >
        <DialogTitle className="text-xl leading-tight font-bold">
          {title}
        </DialogTitle>
        {children}
        <div className="flex justify-end gap-2 pt-1.5">
          <DialogClose
            render={
              <Button
                variant="ghost"
                className="h-9 font-semibold"
                disabled={saving}
              />
            }
          >
            Annuler
          </DialogClose>
          {onSave ? (
            <Button
              className="h-9 px-3.5 font-semibold"
              disabled={saving}
              onClick={onSave}
            >
              Enregistrer
            </Button>
          ) : (
            <DialogClose
              render={<Button className="h-9 px-3.5 font-semibold" />}
            >
              Enregistrer
            </DialogClose>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Label on the left, input on the right; stacked on a phone. With `onChange`,
// the input is controlled by `text` (or `field.value`); `error` shows under it.
export function FormField({
  field,
  type,
  text,
  onChange,
  error
}: {
  field: FormFieldData
  type?: React.HTMLInputTypeAttribute
  text?: string
  onChange?: (value: string) => void
  error?: string
}) {
  const errorId = `${field.id}-error`
  return (
    <div className="grid gap-1 text-sm md:grid-cols-[minmax(0,1fr)_190px] md:items-center md:gap-2">
      <Label
        htmlFor={field.id}
        className="leading-[1.45] font-normal text-muted-foreground"
      >
        {field.label}
      </Label>
      <Input
        id={field.id}
        type={type}
        placeholder={field.placeholder}
        maxLength={field.maxLength}
        {...(onChange
          ? {
              value: text ?? field.value ?? "",
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                onChange(event.target.value)
            }
          : { defaultValue: field.value })}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className="text-[13px] text-destructive md:col-start-2">
          {error}
        </p>
      )}
    </div>
  )
}

export function DialogNote({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] text-muted-foreground">{children}</p>
}

// Label on the left, input on the right, inside a card (printers, settings).
export function InlineField({
  field,
  className
}: {
  field: FormFieldData
  className?: string
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 text-sm md:grid-cols-[minmax(0,1fr)_128px]",
        className
      )}
    >
      <Label
        htmlFor={field.id}
        className="leading-[1.45] font-normal text-muted-foreground"
      >
        {field.label}
      </Label>
      <Input
        id={field.id}
        defaultValue={field.value}
        maxLength={field.maxLength}
        readOnly={field.readOnly}
        className="tabular-nums"
      />
    </div>
  )
}
