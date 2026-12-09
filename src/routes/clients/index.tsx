import { createFileRoute } from "@tanstack/react-router"

import { ClientsScreen } from "@/routes/clients/-components/clients-screen"
import { clientsFixture } from "@/routes/clients/-components/clients.fixtures"

export const Route = createFileRoute("/clients/")({
  loader: () => clientsFixture,
  component: Clients
})

function Clients() {
  const data = Route.useLoaderData()
  return <ClientsScreen {...data} />
}
