import { createFileRoute } from "@tanstack/react-router"

import { PrintersScreen } from "@/routes/printers/-components/printers-screen"
import { printersFixture } from "@/routes/printers/-components/printers.fixtures"

export const Route = createFileRoute("/printers/")({
  loader: () => printersFixture,
  component: Printers
})

function Printers() {
  const data = Route.useLoaderData()
  return <PrintersScreen {...data} />
}
