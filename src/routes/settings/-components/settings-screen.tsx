import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { InlineField } from "@/routes/-components/form-dialog"
import type {
  SettingGroup,
  SettingsData
} from "@/routes/settings/-components/settings.fixtures"

const panel =
  "mb-4 flex break-inside-avoid flex-col gap-2 rounded-lg border bg-card p-4"

export function SettingsScreen({ intro, groups, printTimeNote }: SettingsData) {
  const [rounded, setRounded] = useState(false)

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-[30px] leading-tight font-bold">
          Réglages
        </h1>
        <p className="text-sm text-muted-foreground">{intro}</p>
      </div>
      <div className="gap-x-4 lg:columns-[3_300px]">
        {groups.map((group) => (
          <SettingGroupPanel key={group.title} group={group} />
        ))}
        <section className={panel}>
          <h2 className="font-heading text-base font-bold">
            Temps d’impression
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <Button
              variant={rounded ? "outline" : "default"}
              className="h-9 px-3.5 font-semibold"
              aria-pressed={!rounded}
              onClick={() => setRounded(false)}
            >
              Temps exact
            </Button>
            <Button
              variant={rounded ? "default" : "outline"}
              className="h-9 px-3.5 font-semibold"
              aria-pressed={rounded}
              onClick={() => setRounded(true)}
            >
              Arrondi à l’heure supérieure
            </Button>
          </div>
          <p className="text-[13px] text-muted-foreground">{printTimeNote}</p>
        </section>
      </div>
    </>
  )
}

function SettingGroupPanel({ group }: { group: SettingGroup }) {
  return (
    <section className={panel}>
      <h2 className="font-heading text-base font-bold">{group.title}</h2>
      {group.fields.map((field) =>
        group.stacked ? (
          <div key={field.id} className="grid gap-1 text-sm">
            <Label
              htmlFor={field.id}
              className="leading-snug font-normal text-muted-foreground"
            >
              {field.label}
            </Label>
            <Input
              id={field.id}
              defaultValue={field.value}
              maxLength={field.maxLength}
            />
          </div>
        ) : (
          <InlineField key={field.id} field={field} />
        )
      )}
      {group.legalNotice && (
        <>
          <Label
            htmlFor="s-legal"
            className="font-normal text-muted-foreground"
          >
            Mentions légales du PDF
          </Label>
          <Textarea
            id="s-legal"
            defaultValue={group.legalNotice}
            maxLength={2000}
            className="field-sizing-fixed h-27.5 resize-y leading-normal"
          />
        </>
      )}
      {group.note && (
        <p className="border-t pt-1.5 text-[13px]">{group.note}</p>
      )}
      <Button
        variant="outline"
        className="mt-1 h-9 self-end bg-card px-3.5 font-semibold"
      >
        Enregistrer
      </Button>
    </section>
  )
}
