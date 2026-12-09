import { createFileRoute } from "@tanstack/react-router"

import { SpoolsScreen } from "@/routes/spools/-components/spools-screen"
import { spoolsFixture } from "@/routes/spools/-components/spools.fixtures"

export const Route = createFileRoute("/spools/")({
  loader: () => spoolsFixture,
  component: Spools
})

function Spools() {
  const data = Route.useLoaderData()
  return <SpoolsScreen {...data} />
}
