import { createFileRoute } from "@tanstack/react-router"

import type { SaveProductionCosts } from "@/routes/settings/-components/production-costs-panels"
import { SettingsScreen } from "@/routes/settings/-components/settings-screen"
import { settingsFixture } from "@/routes/settings/-components/settings.fixtures"
import {
  getFixedCostsFn,
  getProductionCostsFn,
  saveElectricityFn,
  saveFailureRatesFn,
  saveFixedCostsFn,
  saveLaborRatesFn,
  savePrintTimeRoundingFn,
  saveWearFactorsFn
} from "@/services/settings.functions"
import type { FixedCostsInput } from "@/services/settings.service"

// The fixed costs and the production costs come from the database; the other
// groups keep their fixtures until their own story.
export const Route = createFileRoute("/settings/")({
  loader: async () => {
    const [fixedCosts, productionCosts] = await Promise.all([
      getFixedCostsFn(),
      getProductionCostsFn()
    ])
    return { ...settingsFixture, fixedCosts, productionCosts }
  },
  component: Settings
})

const saveFixedCosts = (input: FixedCostsInput) =>
  saveFixedCostsFn({ data: input })

const saveProductionCosts: SaveProductionCosts = {
  laborRates: (data) => saveLaborRatesFn({ data }),
  electricity: (data) => saveElectricityFn({ data }),
  failureRates: (data) => saveFailureRatesFn({ data }),
  wearFactors: (data) => saveWearFactorsFn({ data }),
  printTimeRounding: (data) => savePrintTimeRoundingFn({ data })
}

function Settings() {
  const data = Route.useLoaderData()
  return (
    <SettingsScreen
      {...data}
      saveFixedCosts={saveFixedCosts}
      saveProductionCosts={saveProductionCosts}
    />
  )
}
