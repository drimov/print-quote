import { createFileRoute } from "@tanstack/react-router"

import { DashboardScreen } from "@/routes/(dashboard)/-components/dashboard-screen"
import { dashboardFixture } from "@/routes/(dashboard)/-components/dashboard.fixtures"

export const Route = createFileRoute("/(dashboard)/")({
  loader: () => dashboardFixture,
  component: DashboardPage
})

function DashboardPage() {
  const data = Route.useLoaderData()
  return <DashboardScreen {...data} />
}
