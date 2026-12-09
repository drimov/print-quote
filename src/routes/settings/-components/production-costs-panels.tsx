import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  SettingsGroupPanel,
  type GroupSection
} from "@/routes/settings/-components/settings-group-panel"
import type {
  Electricity,
  FailureRates,
  LaborRates,
  PrintTimeRounding,
  ProductionCostsView,
  WearFactors
} from "@/services/settings.service"
import {
  checkElectricity,
  checkFailureRates,
  checkLaborRates,
  checkWearFactors
} from "@/services/settings.validator"

export type SaveProductionCosts = {
  laborRates: (input: LaborRates) => Promise<void>
  electricity: (input: Electricity) => Promise<void>
  failureRates: (input: FailureRates) => Promise<void>
  wearFactors: (input: WearFactors) => Promise<void>
  printTimeRounding: (input: PrintTimeRounding) => Promise<void>
}

// The labor steps, grouped by how often they are counted.
const laborSections: GroupSection<LaborRates>[] = [
  {
    title: "Une fois par lot",
    fields: [
      {
        id: "s-r0",
        name: "laborRateDesignCents",
        label: "Design et réparation",
        kind: "rate"
      },
      {
        id: "s-r1",
        name: "laborRateSlicerCents",
        label: "Préparation dans le slicer",
        kind: "rate"
      }
    ]
  },
  {
    title: "À chaque plateau",
    fields: [
      {
        id: "s-r2",
        name: "laborRateLaunchCents",
        label: "Lancement",
        kind: "rate"
      }
    ]
  },
  {
    title: "À chaque pièce",
    fields: [
      {
        id: "s-r3",
        name: "laborRateRemovalCents",
        label: "Retrait et supports",
        kind: "rate"
      },
      {
        id: "s-r4",
        name: "laborRateFinishingCents",
        label: "Finition",
        kind: "rate"
      },
      {
        id: "s-r5",
        name: "laborRateQualityCents",
        label: "Contrôle qualité",
        kind: "rate"
      }
    ]
  }
]

const electricitySections: GroupSection<Electricity>[] = [
  {
    title: null,
    fields: [
      {
        id: "s-kwh",
        name: "kwhPriceTenThousandths",
        label: "Prix du kWh",
        kind: "kwhPrice"
      },
      {
        id: "s-cons",
        name: "consumablesCentsPerHour",
        label: "Consommables (colle, alcool…) par heure",
        kind: "amount"
      }
    ]
  }
]

const failureSections: GroupSection<FailureRates>[] = [
  {
    title: null,
    fields: [
      { id: "s-e1", name: "failurePercentPla", label: "PLA", kind: "percent" },
      {
        id: "s-e2",
        name: "failurePercentPetg",
        label: "PETG",
        kind: "percent"
      },
      {
        id: "s-e3",
        name: "failurePercentAbsAsa",
        label: "ABS et ASA",
        kind: "percent"
      },
      { id: "s-e4", name: "failurePercentTpu", label: "TPU", kind: "percent" }
    ]
  }
]

const wearSections: GroupSection<WearFactors>[] = [
  {
    title: null,
    fields: [
      {
        id: "s-w1",
        name: "wearFactorNormalHundredths",
        label: "PLA, PETG, ABS, ASA (normale)",
        kind: "factor"
      },
      {
        id: "s-w2",
        name: "wearFactorTpuHundredths",
        label: "TPU",
        kind: "factor"
      },
      {
        id: "s-w3",
        name: "wearFactorAbrasiveHundredths",
        label: "PLA-CF, PETG-CF (abrasif)",
        kind: "factor"
      },
      {
        id: "s-w4",
        name: "wearFactorGlowHundredths",
        label: "Phosphorescent",
        kind: "factor"
      }
    ]
  }
]

// Labor, electricity, failed prints and nozzle wear: one panel each, each
// saved with its own button. A panel restarts from its values once they are saved.
export function ProductionCostsPanels({
  productionCosts,
  save
}: {
  productionCosts: ProductionCostsView
  save: SaveProductionCosts
}) {
  return (
    <>
      <SettingsGroupPanel
        title="Taux de main-d’œuvre par étape"
        sections={laborSections}
        key={JSON.stringify(productionCosts.laborRates)}
        values={productionCosts.laborRates}
        check={checkLaborRates}
        save={save.laborRates}
        savedMessage="Taux de main-d’œuvre enregistrés."
        note="Taux horaire de chaque étape. Les minutes se règlent sur chaque produit, ou sur la pièce ponctuelle d’un devis."
      />
      <SettingsGroupPanel
        title="Électricité et consommables"
        sections={electricitySections}
        key={JSON.stringify(productionCosts.electricity)}
        values={productionCosts.electricity}
        check={checkElectricity}
        save={save.electricity}
        savedMessage="Électricité et consommables enregistrés."
      />
      <SettingsGroupPanel
        title="Impressions ratées, par matériau"
        sections={failureSections}
        key={JSON.stringify(productionCosts.failureRates)}
        values={productionCosts.failureRates}
        check={checkFailureRates}
        save={save.failureRates}
        savedMessage="Taux d’échec enregistrés."
      />
      <SettingsGroupPanel
        title="Usure de la buse, selon le filament"
        sections={wearSections}
        key={JSON.stringify(productionCosts.wearFactors)}
        values={productionCosts.wearFactors}
        check={checkWearFactors}
        save={save.wearFactors}
        savedMessage="Coefficients d’usure enregistrés."
      />
    </>
  )
}

const panel =
  "mb-4 flex break-inside-avoid flex-col gap-2 rounded-lg border bg-card p-4"

// Print time: exact, or rounded up to the hour for each plate.
export function PrintTimePanel({
  roundPrintTimeUp,
  save
}: {
  roundPrintTimeUp: boolean
  save: SaveProductionCosts["printTimeRounding"]
}) {
  const router = useRouter()
  const [rounded, setRounded] = useState(roundPrintTimeUp)
  const [saving, setSaving] = useState(false)

  async function onSave() {
    setSaving(true)
    try {
      await save({ roundPrintTimeUp: rounded })
      toast.success("Temps d’impression enregistré.")
      await router.invalidate()
    } catch {
      toast.error("Une erreur inattendue est survenue.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={panel}>
      <h2 className="font-heading text-base font-bold">Temps d’impression</h2>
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
      <p className="text-[13px] text-muted-foreground">
        Arrondi à l’heure supérieure, chaque plateau compte en heures pleines.
      </p>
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
