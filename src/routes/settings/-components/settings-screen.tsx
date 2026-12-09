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
import { InlineField } from "@/routes/-components/form-dialog"
import { FixedCostsPanel } from "@/routes/settings/-components/fixed-costs-panel"
import {
  PrintTimePanel,
  ProductionCostsPanels,
  type SaveProductionCosts
} from "@/routes/settings/-components/production-costs-panels"
import type {
  SettingGroup,
  SettingSelect,
  SettingsData
} from "@/routes/settings/-components/settings.fixtures"
import type {
  FixedCostsInput,
  FixedCostsView,
  ProductionCostsView
} from "@/services/settings.service"

const panel =
  "mb-4 flex break-inside-avoid flex-col gap-2 rounded-lg border bg-card p-4"

export function SettingsScreen({
  intro,
  groups,
  fixedCosts,
  saveFixedCosts,
  productionCosts,
  saveProductionCosts
}: SettingsData & {
  fixedCosts: FixedCostsView | null
  saveFixedCosts: (input: FixedCostsInput) => Promise<void>
  productionCosts: ProductionCostsView
  saveProductionCosts: SaveProductionCosts
}) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-[30px] leading-[1.45] font-bold">
          Réglages
        </h1>
        <p className="text-sm text-muted-foreground">{intro}</p>
      </div>
      <div className="columns-[3_300px] gap-x-4">
        {/* The PDF header comes first, then the fixed costs, as on the prototype. */}
        {groups.slice(0, 1).map((group) => (
          <SettingGroupPanel key={group.title} group={group} />
        ))}
        <FixedCostsPanel
          key={JSON.stringify(fixedCosts)}
          fixedCosts={fixedCosts}
          saveFixedCosts={saveFixedCosts}
        />
        <ProductionCostsPanels
          productionCosts={productionCosts}
          save={saveProductionCosts}
        />
        {groups.slice(1).map((group) => (
          <SettingGroupPanel key={group.title} group={group} />
        ))}
        <PrintTimePanel
          key={String(productionCosts.roundPrintTimeUp)}
          roundPrintTimeUp={productionCosts.roundPrintTimeUp}
          save={saveProductionCosts.printTimeRounding}
        />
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
              className="leading-[1.45] font-normal text-muted-foreground"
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
      {group.selects.map((select) => (
        <SelectField key={select.id} select={select} />
      ))}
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

// Label on the left, a list on the right (currency, time zone).
function SelectField({ select }: { select: SettingSelect }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 text-sm md:grid-cols-[minmax(0,1fr)_128px]">
      <Label
        htmlFor={select.id}
        className="leading-[1.45] font-normal text-muted-foreground"
      >
        {select.label}
      </Label>
      <Select
        items={select.options.map((option) => ({
          value: option,
          label: option
        }))}
        defaultValue={select.value}
      >
        <SelectTrigger id={select.id} className="w-full min-w-0 font-medium">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {select.options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
