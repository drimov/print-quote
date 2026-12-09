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
}

// Record form in a dialog. Without onSubmit, saving changes nothing yet: both
// buttons close it. With it, "Enregistrer" submits the form and the caller
// closes the dialog once saved.
export function FormDialog({
  open,
  onOpenChange,
  title,
  onSubmit,
  saving = false,
  children
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  onSubmit?: (form: FormData) => void
  saving?: boolean
  children: React.ReactNode
}) {
  const cancel = (
    <DialogClose
      render={<Button variant="ghost" className="h-9 font-semibold" />}
    >
      Annuler
    </DialogClose>
  )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-2.5 overflow-y-auto rounded-lg p-5 sm:max-w-[500px]"
      >
        <DialogTitle className="text-xl leading-tight font-bold">
          {title}
        </DialogTitle>
        {onSubmit ? (
          // The form only groups the fields: it lays nothing out itself.
          <form
            className="contents"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              onSubmit(new FormData(event.currentTarget))
            }}
          >
            {children}
            <div className="flex justify-end gap-2 pt-1.5">
              {cancel}
              <Button
                type="submit"
                disabled={saving}
                className="h-9 px-3.5 font-semibold"
              >
                Enregistrer
              </Button>
            </div>
          </form>
        ) : (
          <>
            {children}
            <div className="flex justify-end gap-2 pt-1.5">
              {cancel}
              <DialogClose
                render={<Button className="h-9 px-3.5 font-semibold" />}
              >
                Enregistrer
              </DialogClose>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// Label on the left, input on the right; stacked on a phone. The input is
// named after its id; its error, if any, shows below it.
export function FormField({
  field,
  error
}: {
  field: FormFieldData
  error?: string
}) {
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
        name={field.id}
        defaultValue={field.value}
        placeholder={field.placeholder}
        maxLength={field.maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${field.id}-error` : undefined}
      />
      {error && (
        <p
          id={`${field.id}-error`}
          className="text-[13px] text-destructive md:col-span-2"
        >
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
        className="tabular-nums"
      />
    </div>
  )
}
