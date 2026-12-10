import { useRouter } from "@tanstack/react-router"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { labels } from "@/lib/labels"
import { unexpectedError } from "@/lib/messages"
import type { Result } from "@/services/result"
import type { LogoTooLarge, UnsupportedLogo } from "@/services/settings.service"
import { isLogoTooLarge } from "@/services/settings.validator"
import { uploadField } from "@/services/upload.validator"

export type SaveCompanyLogo = {
  // Sends the chosen file (saveCompanyLogoFn).
  logo: (
    form: FormData
  ) => Promise<Result<void, (LogoTooLarge | UnsupportedLogo)["_tag"]>>
  removeLogo: () => Promise<void>
}

// The logo of the PDF header, saved as soon as it is chosen or removed: a PNG
// or a JPEG of 1 Mo at most. A file over 1 Mo is refused before sending; the
// server checks it again, with its type.
export function CompanyLogoField({
  logo,
  save
}: {
  logo: string | null
  save: SaveCompanyLogo
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)

  async function run(action: () => Promise<string | undefined>) {
    setSaving(true)
    try {
      const saved = await action()
      if (saved) {
        toast.success(saved)
        await router.invalidate()
      }
    } catch {
      toast.error(unexpectedError)
    } finally {
      setSaving(false)
    }
  }

  function upload(file: File | undefined) {
    if (!file) return
    if (isLogoTooLarge(file.size)) {
      toast.error(labels.errors.LogoTooLarge)
      return
    }
    const form = new FormData()
    form.set(uploadField, file)
    void run(async () => {
      const result = await save.logo(form)
      if (result.ok) return "Logo enregistré."
      toast.error(labels.errors[result.error])
      return undefined
    })
  }

  function remove() {
    void run(async () => {
      await save.removeLogo()
      return "Logo retiré."
    })
  }

  return (
    <div className="relative grid gap-1 text-sm">
      <Label
        htmlFor="s-logo"
        className="leading-snug font-normal text-muted-foreground"
      >
        Logo
      </Label>
      <Input
        ref={input}
        id="s-logo"
        type="file"
        accept="image/png,image/jpeg"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          upload(file)
        }}
      />
      {logo ? (
        <img
          src={logo}
          alt="Logo"
          className="max-h-16 max-w-40 rounded-sm border object-contain"
        />
      ) : (
        <p className="text-[13px] text-muted-foreground">Aucun logo.</p>
      )}
      <p className="text-[13px] text-muted-foreground">
        PNG ou JPEG, 1 Mo au plus.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="h-9 bg-card px-3.5 font-semibold"
          disabled={saving}
          onClick={() => input.current?.click()}
        >
          {logo ? "Remplacer le logo" : "Choisir un logo"}
        </Button>
        {logo && (
          <Button
            variant="outline"
            className="h-9 bg-card px-3.5 font-semibold"
            disabled={saving}
            onClick={remove}
          >
            Retirer le logo
          </Button>
        )}
      </div>
    </div>
  )
}
