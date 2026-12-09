import { createFileRoute } from "@tanstack/react-router"

import { ClientsScreen } from "@/routes/clients/-components/clients-screen"
import { archivedClientsFixture } from "@/routes/clients/-components/clients.fixtures"
import { addClientFn, listClientsFn } from "@/services/clients.functions"
import type { NewClient } from "@/services/clients.service"

// The clients come from the database; the archives keep their fixtures until
// story 12.
export const Route = createFileRoute("/clients/")({
  loader: async () => ({
    clients: await listClientsFn(),
    archived: archivedClientsFixture
  }),
  component: Clients
})

const addClient = (input: NewClient) => addClientFn({ data: input })

function Clients() {
  const data = Route.useLoaderData()
  return <ClientsScreen {...data} addClient={addClient} />
}
