import { createFileRoute } from "@tanstack/react-router"

import { DashboardScreen } from "@/routes/(dashboard)/-components/dashboard-screen"
import { getDashboardFn } from "@/services/dashboard.functions"

export const Route = createFileRoute("/(dashboard)/")({
  loader: () => getDashboardFn(),
  component: DashboardPage
})

function DashboardPage() {
  const data = Route.useLoaderData()
  return <DashboardScreen {...data} />
}
