import { createFileRoute } from "@tanstack/react-router"

import { SettingsScreen } from "@/routes/settings/-components/settings-screen"
import { settingsFixture } from "@/routes/settings/-components/settings.fixtures"
import {
  getFixedCostsFn,
  saveFixedCostsFn
} from "@/services/settings.functions"
import type { FixedCostsInput } from "@/services/settings.service"

// The fixed costs come from the database; the other groups keep their
// fixtures until their own stories.
export const Route = createFileRoute("/settings/")({
  loader: async () => ({
    ...settingsFixture,
    fixedCosts: await getFixedCostsFn()
  }),
  component: Settings
})

const saveFixedCosts = (input: FixedCostsInput) =>
  saveFixedCostsFn({ data: input })

function Settings() {
  const data = Route.useLoaderData()
  return <SettingsScreen {...data} saveFixedCosts={saveFixedCosts} />
}
