import { createFileRoute } from "@tanstack/react-router"

import { SettingsScreen } from "@/routes/settings/-components/settings-screen"
import { settingsFixture } from "@/routes/settings/-components/settings.fixtures"

export const Route = createFileRoute("/settings/")({
  loader: () => settingsFixture,
  component: Settings
})

function Settings() {
  const data = Route.useLoaderData()
  return <SettingsScreen {...data} />
}
